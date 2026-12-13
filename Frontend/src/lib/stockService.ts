import { notifyStoreUpdated } from './frontendStore';
import { API_BASE_URL } from './apiClient';

export interface StockItem {
  id: string;
  name: string;
  category: string; // e.g. Foodstuff, Seasoning, Oils, Dairy & Beverages, Noodles & Grains, Detergents & Toiletries
  imageUrl?: string; // Photo thumbnail (Data URL / uploaded image)
  buyingUnit: string; // e.g. "carton", "keg", "sack", "bag"
  unitsPerBuyingUnit: number; // e.g. 1 carton = 44 packs, 1 keg = 25 litres, 1 bag = 1 bag
  sellingUnit: string; // e.g. "pack", "litre", "piece", "sachet", "tin", "tube", "bottle", "bag", "kg"
  quantityBoughtInBuyingUnits: number; // Cumulative total recorded in buying units
  quantityBought: number; // Converted total quantity bought in selling units (= quantityBoughtInBuyingUnits * unitsPerBuyingUnit)
  quantitySold: number; // Cumulative total units sold to members (in selling units)
  buyingPrice: number; // What the cooperative paid per buying unit (₦)
  sellingPrice: number; // What members are charged per selling unit (₦)
  lowStockThreshold?: number; // Configurable threshold in selling units for warning tag (default 10)
  createdAt?: string;
  updatedAt?: string;
}

export interface StockSaleTransaction {
  id?: string;
  itemId: string;
  itemName: string;
  memberId: string;
  memberName: string;
  units: number; // in selling units
  unitPrice: number; // selling price per selling unit
  totalAmount: number;
  cycle: string;
  timestamp: string;
}

export const STOCK_CATEGORIES = [
  'Foodstuff',
  'Seasoning',
  'Oils',
  'Dairy & Beverages',
  'Noodles & Grains',
  'Detergents & Toiletries',
  'Other Goods',
] as const;

const STOCK_STORAGE_KEY = 'zimco_stock_items_v2';

/**
 * Computes remaining quantity purely as: (quantityBought in selling units - quantitySold in selling units).
 * Guaranteed to never drift out of sync.
 */
export function getQuantityRemaining(item: Pick<StockItem, 'quantityBought' | 'quantitySold'>): number {
  const bought = Number(item.quantityBought) || 0;
  const sold = Number(item.quantitySold) || 0;
  return Math.max(0, bought - sold);
}

/**
 * Checks if stock item is low on quantity based on configured threshold in selling units.
 */
export function isLowStock(item: StockItem): boolean {
  const remaining = getQuantityRemaining(item);
  const threshold = item.lowStockThreshold !== undefined ? Number(item.lowStockThreshold) : 10;
  return remaining <= threshold;
}

function normalizeStockItemDoc(docId: string, data: any): StockItem {
  const buyingUnit = data.buyingUnit || 'unit';
  const unitsPerBuyingUnit = Math.max(1, Math.floor(Number(data.unitsPerBuyingUnit) || 1));
  const sellingUnit = data.sellingUnit || 'unit';

  let quantityBoughtInBuyingUnits = Number(data.quantityBoughtInBuyingUnits);
  let quantityBought = Number(data.quantityBought);

  if (isNaN(quantityBoughtInBuyingUnits) || quantityBoughtInBuyingUnits <= 0) {
    if (!isNaN(quantityBought) && quantityBought > 0) {
      quantityBoughtInBuyingUnits = Math.round(quantityBought / unitsPerBuyingUnit);
    } else {
      quantityBoughtInBuyingUnits = 0;
      quantityBought = 0;
    }
  }

  if (isNaN(quantityBought) || quantityBought <= 0) {
    quantityBought = quantityBoughtInBuyingUnits * unitsPerBuyingUnit;
  }

  return {
    id: docId,
    name: data.name || 'Unnamed Commodity',
    category: data.category || 'Other Goods',
    imageUrl: data.imageUrl || undefined,
    buyingUnit,
    unitsPerBuyingUnit,
    sellingUnit,
    quantityBoughtInBuyingUnits,
    quantityBought,
    quantitySold: Math.max(0, Number(data.quantitySold) || 0),
    buyingPrice: Math.max(0, Number(data.buyingPrice) || 0),
    sellingPrice: Math.max(0, Number(data.sellingPrice) || 0),
    lowStockThreshold: data.lowStockThreshold !== undefined ? Number(data.lowStockThreshold) : 10,
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt || new Date().toISOString(),
  };
}

function readLocalStock(): StockItem[] {
  const cached = localStorage.getItem(STOCK_STORAGE_KEY);
  if (!cached) return [];
  try {
    const parsed = JSON.parse(cached);
    if (Array.isArray(parsed)) {
      return parsed.map((item: any) => normalizeStockItemDoc(item.id, item));
    }
  } catch {
    // Ignore parse error
  }
  return [];
}

function writeLocalStock(items: StockItem[]): void {
  localStorage.setItem(STOCK_STORAGE_KEY, JSON.stringify(items));
  notifyStoreUpdated('stockItems');
}

export async function fetchStockItems(): Promise<StockItem[]> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/stock/items`);
      if (res.ok) {
        const rawList = await res.json();
        if (Array.isArray(rawList)) {
          const normalized = rawList
            .map((item: any) => normalizeStockItemDoc(item.id, item))
            .sort((a, b) => a.name.localeCompare(b.name));
          writeLocalStock(normalized);
          return normalized;
        }
      }
    } catch (err) {
      console.warn('Error fetching stock from backend API, using local store:', err);
    }
  }

  const localItems = readLocalStock();
  localItems.sort((a, b) => a.name.localeCompare(b.name));
  return localItems;
}

export async function createStockItem(
  itemData: Omit<StockItem, 'id' | 'quantitySold' | 'quantityBought' | 'createdAt' | 'updatedAt'> & {
    id?: string;
    initialQuantityBoughtInBuyingUnits?: number;
  }
): Promise<StockItem> {
  const cleanId =
    itemData.id?.trim() ||
    `STK-${itemData.name.replace(/[^a-zA-Z0-9]/g, '-').toUpperCase().slice(0, 16)}-${Date.now().toString().slice(-4)}`;
  const now = new Date().toISOString();

  const buyingUnits = Math.max(
    0,
    Math.floor(Number(itemData.quantityBoughtInBuyingUnits ?? itemData.initialQuantityBoughtInBuyingUnits) || 0)
  );
  const unitsPerBuyingUnit = Math.max(1, Math.floor(Number(itemData.unitsPerBuyingUnit) || 1));
  const totalSellingUnitsBought = buyingUnits * unitsPerBuyingUnit;

  const newItem: StockItem = {
    id: cleanId,
    name: itemData.name.trim(),
    category: itemData.category?.trim() || 'Other Goods',
    imageUrl: itemData.imageUrl?.trim() || undefined,
    buyingUnit: itemData.buyingUnit?.trim() || 'carton',
    unitsPerBuyingUnit,
    sellingUnit: itemData.sellingUnit?.trim() || 'pack',
    quantityBoughtInBuyingUnits: buyingUnits,
    quantityBought: totalSellingUnitsBought,
    quantitySold: 0,
    buyingPrice: Math.max(0, Number(itemData.buyingPrice) || 0),
    sellingPrice: Math.max(0, Number(itemData.sellingPrice) || 0),
    lowStockThreshold: itemData.lowStockThreshold !== undefined ? Math.max(0, Number(itemData.lowStockThreshold)) : 10,
    createdAt: now,
    updatedAt: now,
  };

  if (API_BASE_URL) {
    try {
      await fetch(`${API_BASE_URL}/api/stock/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItem),
      });
    } catch (err) {
      console.warn('Failed to sync new stock item to backend:', err);
    }
  }

  const list = readLocalStock();
  writeLocalStock([newItem, ...list.filter((i) => i.id !== newItem.id)]);
  return newItem;
}

export async function updateStockItem(
  id: string,
  updates: Partial<Omit<StockItem, 'id' | 'quantitySold'>>
): Promise<void> {
  const cleanUpdates: Record<string, any> = {
    updatedAt: new Date().toISOString(),
  };

  if (updates.name !== undefined) cleanUpdates.name = updates.name.trim();
  if (updates.category !== undefined) cleanUpdates.category = updates.category.trim();
  if (updates.imageUrl !== undefined) cleanUpdates.imageUrl = updates.imageUrl ? updates.imageUrl.trim() : null;
  if (updates.buyingUnit !== undefined) cleanUpdates.buyingUnit = updates.buyingUnit.trim();
  if (updates.sellingUnit !== undefined) cleanUpdates.sellingUnit = updates.sellingUnit.trim();

  if (updates.unitsPerBuyingUnit !== undefined) {
    cleanUpdates.unitsPerBuyingUnit = Math.max(1, Math.floor(Number(updates.unitsPerBuyingUnit)));
  }

  if (updates.quantityBoughtInBuyingUnits !== undefined) {
    const bUnits = Math.max(0, Math.floor(Number(updates.quantityBoughtInBuyingUnits)));
    cleanUpdates.quantityBoughtInBuyingUnits = bUnits;
    const factor = cleanUpdates.unitsPerBuyingUnit || updates.unitsPerBuyingUnit || 1;
    cleanUpdates.quantityBought = bUnits * factor;
  }

  if (updates.buyingPrice !== undefined) cleanUpdates.buyingPrice = Math.max(0, Number(updates.buyingPrice));
  if (updates.sellingPrice !== undefined) cleanUpdates.sellingPrice = Math.max(0, Number(updates.sellingPrice));
  if (updates.lowStockThreshold !== undefined) cleanUpdates.lowStockThreshold = Math.max(0, Number(updates.lowStockThreshold));

  if (API_BASE_URL) {
    try {
      await fetch(`${API_BASE_URL}/api/stock/items/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanUpdates),
      });
    } catch (err) {
      console.warn('Failed to update stock item on backend:', err);
    }
  }

  const list = readLocalStock();
  const updatedList = list.map((item) => {
    if (item.id === id) {
      const merged = { ...item, ...cleanUpdates };
      if (cleanUpdates.imageUrl === null) delete merged.imageUrl;
      return normalizeStockItemDoc(item.id, merged);
    }
    return item;
  });
  writeLocalStock(updatedList);
}

export async function recordStockArrival(
  id: string,
  additionalBuyingUnits: number
): Promise<{ addedBuyingUnits: number; addedSellingUnits: number }> {
  const bUnitsToAdd = Math.max(0, Math.floor(additionalBuyingUnits));
  if (bUnitsToAdd <= 0) return { addedBuyingUnits: 0, addedSellingUnits: 0 };

  let addedSellingUnits = bUnitsToAdd;
  const list = readLocalStock();
  const updatedList = list.map((item) => {
    if (item.id === id) {
      const factor = Math.max(1, Math.floor(Number(item.unitsPerBuyingUnit) || 1));
      const addSell = bUnitsToAdd * factor;
      addedSellingUnits = addSell;
      return {
        ...item,
        quantityBoughtInBuyingUnits: (item.quantityBoughtInBuyingUnits || 0) + bUnitsToAdd,
        quantityBought: (item.quantityBought || 0) + addSell,
        updatedAt: new Date().toISOString(),
      };
    }
    return item;
  });
  writeLocalStock(updatedList);

  if (API_BASE_URL) {
    try {
      await fetch(`${API_BASE_URL}/api/stock/items/${encodeURIComponent(id)}/arrival`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ additionalBuyingUnits: bUnitsToAdd }),
      });
    } catch (err) {
      console.warn('Failed to sync stock arrival to backend:', err);
    }
  }

  return { addedBuyingUnits: bUnitsToAdd, addedSellingUnits };
}

export async function recordCommoditySale(
  itemId: string,
  unitsSoldInSellingUnits: number,
  memberId?: string,
  _memberName?: string,
  _cycle: string = 'Current Cycle'
): Promise<{ success: boolean; newQuantitySold: number }> {
  const units = Math.max(0, Math.floor(unitsSoldInSellingUnits));
  if (units <= 0) return { success: false, newQuantitySold: 0 };

  let currentSold = 0;
  const list = readLocalStock();
  const updatedList = list.map((item) => {
    if (item.id === itemId) {
      const newSold = (item.quantitySold || 0) + units;
      currentSold = newSold;
      return {
        ...item,
        quantitySold: newSold,
        updatedAt: new Date().toISOString(),
      };
    }
    return item;
  });
  writeLocalStock(updatedList);

  if (API_BASE_URL) {
    try {
      await fetch(`${API_BASE_URL}/api/stock/items/${encodeURIComponent(itemId)}/sale`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitsSoldInSellingUnits: units, memberId: memberId && memberId !== 'OVER-THE-COUNTER' ? memberId : null }),
      });
    } catch (err) {
      console.warn('Failed to sync commodity sale to backend:', err);
    }
  }

  return { success: true, newQuantitySold: currentSold };
}

export async function deleteStockItem(id: string): Promise<void> {
  if (API_BASE_URL) {
    try {
      await fetch(`${API_BASE_URL}/api/stock/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (err) {
      console.warn('Failed to delete stock item on backend:', err);
    }
  }

  const list = readLocalStock();
  writeLocalStock(list.filter((i) => i.id !== id));
}


export async function fetchStockTransactions(limit = 50): Promise<any[]> {
  if (!API_BASE_URL) return [];
  try {
    const res = await fetch(`${API_BASE_URL}/api/stock/transactions?limit=${limit}`);
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    }
  } catch (err) {
    console.warn('Error fetching stock transactions from backend API:', err);
  }
  return [];
}
