import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import AdminLayout, { NavItem } from './AdminLayout';
import {
  Package,
  Plus,
  Minus,
  Search,
  X,
  Camera,
  AlertTriangle,
  ChevronRight,
  ShoppingCart,
  Truck,
  Edit3,
  ShoppingBag,
  Inbox,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  RefreshCw,
  Printer,
  LayoutGrid,
  List,
  Receipt,
  PackageCheck,
  TrendingUp,
  Layers,
  UserCircle,
} from 'lucide-react';
import StaffProfile from './StaffProfile';
import {
  StockItem,
  STOCK_CATEGORIES,
  fetchStockItems,
  fetchStockTransactions,
  createStockItem,
  updateStockItem,
  recordStockArrival,
  recordCommoditySale,
  deleteStockItem,
  getQuantityRemaining,
  isLowStock,
} from '../../lib/stockService';
import { apiClient } from '../../lib/apiClient';
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';

type ActiveNavSection = 'stock_levels' | 'add_stock' | 'record_sale' | 'orders' | 'requests' | 'profile';
type StatusFilter = 'all' | 'low' | 'out';
type AddStockTab = 'new_item' | 'restock';
type ViewMode = 'grid' | 'table';
type OrderQueueFilter = 'all' | 'Pending' | 'Ready for Pickup' | 'Fulfilled';

const STORAGE_KEYS = {
  COMMODITY_ORDERS: 'zimco_store_commodity_orders_v1',
  ITEM_REQUESTS: 'zimco_store_item_requests_v1',
} as const;

const STORE_UPDATED_EVENT = 'zimco:store-updated';

interface ArrivalRecord {
  id: string;
  itemId: string;
  itemName: string;
  quantityAddedInBuyingUnits: number;
  quantityAddedInSellingUnits: number;
  buyingUnit: string;
  sellingUnit: string;
  unitCost?: number;
  totalCost?: number;
  date: string;
  recordedBy: string;
  timestamp?: string;
  note?: string;
}

interface SaleLineItemSnapshot {
  itemId: string;
  itemName: string;
  quantity: number;
  sellingUnit: string;
  unitPrice: number;
  lineTotal: number;
}

interface SaleRecord {
  id: string;
  memberId: string;
  memberName: string;
  itemsSummary: string;
  lineItems?: SaleLineItemSnapshot[];
  totalAmount: number;
  paymentMethod: 'Add to Commodity Purchase' | 'Paid now';
  date: string;
  recordedBy: string;
  timestamp?: string;
}

interface CommodityOrderRecord {
  id: string;
  memberId?: string;
  memberName?: string;
  itemName?: string;
  itemsSummary?: string;
  quantity?: number;
  totalAmount?: number;
  paymentMethod?: string;
  status?: 'Pending' | 'Ready for Pickup' | 'Fulfilled' | string;
  createdAt?: string;
  updatedAt?: string;
}

interface ItemRequestRecord {
  id: string;
  memberId?: string;
  memberName?: string;
  itemName?: string;
  title?: string;
  notes?: string;
  status?: string;
  createdAt?: string;
}

interface CartItem {
  stockItem: StockItem;
  quantity: number;
  lineTotal: number;
}

interface MemberLookupOption {
  id: string;
  name: string;
  department?: string;
}

function readLocalCollection<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCollection<T>(key: string, collectionName: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(STORE_UPDATED_EVENT, { detail: { collection: collectionName } }));
  } catch {
    // Ignore storage quota errors
  }
}

export default function StockManagement() {
  const location = useLocation();

  // Navigation section: 'stock_levels' (primary), 'add_stock', 'record_sale', 'orders', 'requests', 'profile'
  const [activeNav, setActiveNav] = useState<ActiveNavSection>('stock_levels');

  useEffect(() => {
    const path = location.pathname.toLowerCase();
    if (path.includes('/add')) {
      setActiveNav('add_stock');
    } else if (path.includes('/sale')) {
      setActiveNav('record_sale');
    } else if (path.includes('/orders')) {
      setActiveNav('orders');
    } else if (path.includes('/requests')) {
      setActiveNav('requests');
    } else if (path.includes('/profile')) {
      setActiveNav('profile');
    } else {
      setActiveNav('stock_levels');
    }
  }, [location.pathname]);

  // Main Stock State
  const [items, setItems] = useState<StockItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search, Filtering & View Mode for Stock levels
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Slide-out Detail Panel State
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<StockItem | null>(null);
  const [isPanelEditing, setIsPanelEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Photo Zoom Lightbox
  const [zoomedPhoto, setZoomedPhoto] = useState<{ url: string; title: string } | null>(null);

  // Printable POS Sale Receipt Modal & Stock Additions Report Modal
  const [receiptModalSale, setReceiptModalSale] = useState<SaleRecord | null>(null);
  const [isAdditionsReportOpen, setIsAdditionsReportOpen] = useState(false);
  const [additionsMonthFilter, setAdditionsMonthFilter] = useState<string>('all');

  // Members list for sales auto-complete (backed by apiClient.members.list)
  const [membersList, setMembersList] = useState<MemberLookupOption[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);

  // --------------------------------------------------------------------------
  // SECTION 2: ADD STOCK STATE
  // --------------------------------------------------------------------------
  const [addStockTab, setAddStockTab] = useState<AddStockTab>('new_item');

  const [newForm, setNewForm] = useState({
    name: '',
    category: 'Foodstuff',
    imageUrl: '',
    buyingUnit: 'carton',
    unitsPerBuyingUnit: '24',
    sellingUnit: 'pack',
    buyingPrice: '',
    sellingPrice: '',
    initialQuantity: '10',
    lowStockThreshold: '10',
  });

  const [restockSelectedItemId, setRestockSelectedItemId] = useState('');
  const [restockArrivingBuyingUnits, setRestockArrivingBuyingUnits] = useState('1');
  const [restockBuyingPrice, setRestockBuyingPrice] = useState('');
  const [restockSellingPrice, setRestockSellingPrice] = useState('');
  const [restockNote, setRestockNote] = useState('');

  const [allArrivals, setAllArrivals] = useState<ArrivalRecord[]>([]);
  const [arrivalsHistory, setArrivalsHistory] = useState<ArrivalRecord[]>([]);

  const newFileInputRef = useRef<HTMLInputElement>(null);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // --------------------------------------------------------------------------
  // SECTION 3: RECORD SALE (POS) STATE
  // --------------------------------------------------------------------------
  const [saleMemberQuery, setSaleMemberQuery] = useState('');
  const [saleSelectedMemberId, setSaleSelectedMemberId] = useState('');
  const [saleSelectedMemberName, setSaleSelectedMemberName] = useState('');
  const [salePaymentMethod, setSalePaymentMethod] = useState<'Add to Commodity Purchase' | 'Paid now'>(
    'Add to Commodity Purchase'
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartItemSelectId, setCartItemSelectId] = useState('');
  const [cartItemQuantity, setCartItemQuantity] = useState('1');
  const [saleOverrideWarning, setSaleOverrideWarning] = useState(false);
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);

  const [salesHistory, setSalesHistory] = useState<SaleRecord[]>([]);

  // --------------------------------------------------------------------------
  // SECTION 4 & 5: ORDERS QUEUE & ITEM REQUESTS
  // --------------------------------------------------------------------------
  const [orders, setOrders] = useState<CommodityOrderRecord[]>([]);
  const [orderQueueFilter, setOrderQueueFilter] = useState<OrderQueueFilter>('all');
  const [itemRequests, setItemRequests] = useState<ItemRequestRecord[]>([]);

  // Feedback Banner
  const [banner, setBanner] = useState<{ type: 'success' | 'warn' | 'error'; message: string } | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const showBanner = useCallback((message: string, type: 'success' | 'warn' | 'error' = 'success') => {
    setBanner({ message, type });
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => setBanner(null), 4500);
  }, []);

  // --------------------------------------------------------------------------
  // LOAD DATA & REACTIVE LISTENERS (PostgreSQL stockService + apiClient)
  // --------------------------------------------------------------------------
  const loadStock = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchStockItems();
      setItems(data);
    } catch {
      showBanner('Could not load stock inventory', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showBanner]);

  const loadMembers = useCallback(async () => {
    setMembersLoading(true);
    try {
      const rawMembers = await apiClient.members.list();
      const list = Array.isArray(rawMembers)
        ? rawMembers
            .filter(
              (d: any) =>
                !d?.isAlias &&
                !d?.isStaff &&
                (d.role || 'member').toLowerCase() === 'member'
            )
            .map((d: any) => ({
              id: String(d.id || d.memberId || ''),
              name: String(d.fullName || d.name || 'Cooperative Member'),
              department: d.department ? String(d.department) : undefined,
            }))
            .filter((m) => m.id)
        : [];
      setMembersList(list);
      return list;
    } catch (e) {
      console.warn('Member fetch note:', e);
      return [];
    } finally {
      setMembersLoading(false);
    }
  }, []);

  const loadStoreCollections = useCallback(
    async (explicitLookup?: Map<string, string>) => {
      setOrders(readLocalCollection<CommodityOrderRecord>(STORAGE_KEYS.COMMODITY_ORDERS));
      setItemRequests(readLocalCollection<ItemRequestRecord>(STORAGE_KEYS.ITEM_REQUESTS));

      const lookup =
        explicitLookup || new Map<string, string>(membersList.map((m) => [m.id, m.name]));

      try {
        const txs = await fetchStockTransactions(100);
        const arrivals: ArrivalRecord[] = txs
          .filter((t: any) => t.transactionType === 'RESTOCK')
          .map((t: any) => {
            const sellingAdded = Math.abs(Number(t.quantityChange || 0));
            const factor = Math.max(1, Number(t.unitsPerBuyingUnit || 1));
            const buyingAdded = Math.max(1, Math.round(sellingAdded / factor));
            const unitCost =
              typeof t.unitCost === 'number' && !isNaN(t.unitCost)
                ? Number(t.unitCost)
                : typeof t.buyingPrice === 'number' && !isNaN(t.buyingPrice)
                ? Number(t.buyingPrice)
                : undefined;
            const totalCost =
              typeof t.totalValue === 'number' && !isNaN(t.totalValue) && Number(t.totalValue) > 0
                ? Number(t.totalValue)
                : unitCost !== undefined
                ? buyingAdded * unitCost
                : undefined;

            return {
              id: String(t.id),
              itemId: String(t.stockItemId || ''),
              itemName: String(t.itemName || 'Stock Item'),
              quantityAddedInBuyingUnits: buyingAdded,
              quantityAddedInSellingUnits: sellingAdded,
              buyingUnit: t.buyingUnit || 'unit',
              sellingUnit: t.sellingUnit || 'unit',
              unitCost,
              totalCost,
              date: t.createdAt
                ? new Date(t.createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Recent',
              recordedBy: t.performedBy || 'STK-OFFICER',
              timestamp: t.createdAt || new Date().toISOString(),
              note: t.notes || undefined,
            };
          });

        const sales: SaleRecord[] = txs
          .filter((t: any) => t.transactionType === 'PURCHASE')
          .slice(0, 10)
          .map((t: any) => {
            const qtySold = Math.abs(Number(t.quantityChange || 0));
            const memId = t.memberId || 'OVER-THE-COUNTER';
            const totalAmt = Number(t.totalValue || 0);
            const unitPrice = qtySold > 0 ? totalAmt / qtySold : 0;

            return {
              id: String(t.id),
              memberId: memId,
              memberName:
                t.memberName ||
                lookup.get(memId) ||
                (memId === 'OVER-THE-COUNTER' ? 'Counter Customer' : memId),
              itemsSummary: `${qtySold} ${t.sellingUnit || 'unit'}(s) ${t.itemName}`,
              lineItems: [
                {
                  itemId: String(t.stockItemId || t.id),
                  itemName: String(t.itemName || 'Commodity'),
                  quantity: qtySold,
                  sellingUnit: t.sellingUnit || 'unit',
                  unitPrice,
                  lineTotal: totalAmt,
                },
              ],
              totalAmount: totalAmt,
              paymentMethod:
                t.paymentMethod === 'Paid now' || memId === 'OVER-THE-COUNTER'
                  ? 'Paid now'
                  : 'Add to Commodity Purchase',
              date: t.createdAt
                ? new Date(t.createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'Recent',
              recordedBy: t.performedBy || 'STK-OFFICER',
              timestamp: t.createdAt || new Date().toISOString(),
            };
          });

        setAllArrivals(arrivals);
        setArrivalsHistory(arrivals.slice(0, 10));
        setSalesHistory(sales);
      } catch (e) {
        console.warn('Stock transactions fetch note:', e);
      }
    },
    [membersList]
  );

  useEffect(() => {
    (async () => {
      await loadStock();
      const loadedMembers = await loadMembers();
      const lookup = new Map<string, string>(loadedMembers.map((m) => [m.id, m.name]));
      await loadStoreCollections(lookup);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handleStoreUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ collection?: string }>).detail;
      const col = detail?.collection;
      if (!col || ['stockArrivals', 'commoditySales', 'commodityOrders', 'itemRequests'].includes(col)) {
        loadStoreCollections();
      }
      if (!col || col === 'members') {
        loadMembers();
      }
    };

    const handleStorageChange = () => {
      loadStoreCollections();
    };

    window.addEventListener(STORE_UPDATED_EVENT, handleStoreUpdate as EventListener);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener(STORE_UPDATED_EVENT, handleStoreUpdate as EventListener);
      window.removeEventListener('storage', handleStorageChange);
      if (bannerTimerRef.current) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, [loadMembers, loadStoreCollections]);

  // Sync active item when items array updates
  useEffect(() => {
    if (activeItem) {
      const updated = items.find((i) => i.id === activeItem.id);
      if (updated) {
        setActiveItem(updated);
      }
    }
  }, [items, activeItem?.id]);

  // Image compressor helper (max 400px JPEG thumbnail)
  const handleCompressImage = (file: File, callback: (dataUrl: string) => void) => {
    if (!file.type.startsWith('image/')) {
      showBanner('Please select an image file (JPG, PNG, WebP)', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 400;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          callback(dataUrl);
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // --------------------------------------------------------------------------
  // SIDEBAR NAVIGATION ITEMS (Locked in AdminLayout Left Sidebar)
  // --------------------------------------------------------------------------
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => (o.status || 'Pending') !== 'Fulfilled').length,
    [orders]
  );

  const customNavItems = useMemo(() => {
    const navs: NavItem[] = [
      {
        label: 'Stock levels',
        icon: <Package className="w-5 h-5 shrink-0" />,
        active: activeNav === 'stock_levels',
        onClick: () => setActiveNav('stock_levels'),
      },
      {
        label: 'Add stock',
        icon: <Truck className="w-5 h-5 shrink-0" />,
        active: activeNav === 'add_stock',
        onClick: () => setActiveNav('add_stock'),
      },
      {
        label: 'Record sale',
        icon: <ShoppingCart className="w-5 h-5 shrink-0" />,
        active: activeNav === 'record_sale',
        onClick: () => setActiveNav('record_sale'),
      },
      {
        label: 'Orders',
        icon: <ShoppingBag className="w-5 h-5 shrink-0" />,
        active: activeNav === 'orders',
        onClick: () => setActiveNav('orders'),
        badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
      },
    ];

    if (itemRequests.length > 0) {
      navs.push({
        label: 'Item requests',
        icon: <Inbox className="w-5 h-5 shrink-0" />,
        active: activeNav === 'requests',
        onClick: () => setActiveNav('requests'),
        badge: itemRequests.length,
      });
    }

    navs.push({
      label: 'My Profile',
      icon: <UserCircle className="w-5 h-5 shrink-0" />,
      active: activeNav === 'profile',
      onClick: () => setActiveNav('profile'),
    });

    return navs;
  }, [activeNav, pendingOrdersCount, itemRequests.length]);

  // Categories list & counts
  const categoriesList = useMemo(() => {
    const set = new Set<string>(STOCK_CATEGORIES);
    items.forEach((i) => {
      if (i.category) set.add(i.category);
    });
    return ['All', ...Array.from(set)];
  }, [items]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: items.length };
    items.forEach((i) => {
      const cat = i.category || 'Other Goods';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [items]);

  // Stock summary metrics
  const totalCount = items.length;
  const lowCount = useMemo(
    () => items.filter((i) => isLowStock(i) && getQuantityRemaining(i) > 0).length,
    [items]
  );
  const outCount = useMemo(() => items.filter((i) => getQuantityRemaining(i) <= 0).length, [items]);
  const totalRetailValue = useMemo(
    () => items.reduce((sum, i) => sum + getQuantityRemaining(i) * (Number(i.sellingPrice) || 0), 0),
    [items]
  );

  // Filtered Stock Items for Section 1
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const remaining = getQuantityRemaining(item);

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sellingUnit.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }

      if (statusFilter === 'low') {
        return isLowStock(item) && remaining > 0;
      }
      if (statusFilter === 'out') {
        return remaining <= 0;
      }

      return true;
    });
  }, [items, searchQuery, selectedCategory, statusFilter]);

  // Group items by category
  const groupedCategories = useMemo(() => {
    const map = new Map<string, StockItem[]>();
    filteredItems.forEach((item) => {
      const cat = item.category || 'Other Goods';
      if (!map.has(cat)) {
        map.set(cat, []);
      }
      map.get(cat)!.push(item);
    });
    return Array.from(map.entries());
  }, [filteredItems]);

  // Selected restock item
  const selectedRestockItem = useMemo(() => {
    return items.find((i) => i.id === restockSelectedItemId) || null;
  }, [items, restockSelectedItemId]);

  useEffect(() => {
    if (selectedRestockItem) {
      setRestockBuyingPrice(selectedRestockItem.buyingPrice.toString());
      setRestockSellingPrice(selectedRestockItem.sellingPrice.toString());
    }
  }, [selectedRestockItem]);

  // Live conversion & margin preview for New Item
  const newItemPreview = useMemo(() => {
    const unitsPer = Math.max(1, parseInt(newForm.unitsPerBuyingUnit, 10) || 1);
    const initialBUnits = Math.max(0, parseInt(newForm.initialQuantity, 10) || 0);
    const buyingPrice = Math.max(0, parseFloat(newForm.buyingPrice) || 0);
    const sellingPrice = Math.max(0, parseFloat(newForm.sellingPrice) || 0);
    const totalSellingUnits = initialBUnits * unitsPer;
    const unitCost = buyingPrice > 0 ? buyingPrice / unitsPer : 0;
    const unitMargin = sellingPrice > 0 && unitCost > 0 ? sellingPrice - unitCost : 0;
    const marginPct = sellingPrice > 0 && unitCost > 0 ? (unitMargin / sellingPrice) * 100 : 0;
    const batchCost = initialBUnits * buyingPrice;
    const projectedRetail = totalSellingUnits * sellingPrice;

    return {
      unitsPer,
      initialBUnits,
      totalSellingUnits,
      unitCost,
      unitMargin,
      marginPct,
      batchCost,
      projectedRetail,
    };
  }, [newForm]);

  // Filtered Members for Sale Section
  const filteredMembersSuggestions = useMemo(() => {
    if (!saleMemberQuery.trim()) return membersList.slice(0, 6);
    const q = saleMemberQuery.toLowerCase().trim();
    return membersList
      .filter((m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q))
      .slice(0, 8);
  }, [membersList, saleMemberQuery]);

  // Selected cart item preview
  const selectedCartPreviewItem = useMemo(
    () => items.find((i) => i.id === cartItemSelectId) || null,
    [items, cartItemSelectId]
  );

  // Cart total price
  const cartTotalAmount = useMemo(() => {
    return cart.reduce((sum, line) => sum + line.lineTotal, 0);
  }, [cart]);

  const cartTotalUnits = useMemo(() => {
    return cart.reduce((sum, line) => sum + line.quantity, 0);
  }, [cart]);

  // Check if any cart item exceeds remaining stock
  const cartHasInsufficientStock = useMemo(() => {
    return cart.some((line) => line.quantity > getQuantityRemaining(line.stockItem));
  }, [cart]);

  // Filtered Orders for Member Online Order Queue
  const filteredOrders = useMemo(() => {
    if (orderQueueFilter === 'all') return orders;
    return orders.filter((ord) => (ord.status || 'Pending') === orderQueueFilter);
  }, [orders, orderQueueFilter]);

  const orderQueueCounts = useMemo(() => {
    return {
      all: orders.length,
      Pending: orders.filter((o) => (o.status || 'Pending') === 'Pending').length,
      'Ready for Pickup': orders.filter((o) => o.status === 'Ready for Pickup').length,
      Fulfilled: orders.filter((o) => o.status === 'Fulfilled').length,
    };
  }, [orders]);

  // Available months and computed audit rows for Printable Stock Additions Report
  const getArrivalMonthKey = useCallback((arr: ArrivalRecord): string | null => {
    const candidate = arr.timestamp || arr.date;
    if (!candidate) return null;
    const parsed = new Date(candidate);
    if (isNaN(parsed.getTime())) return null;
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const availableArrivalMonths = useMemo(() => {
    const monthMap = new Map<string, string>();
    allArrivals.forEach((arr) => {
      const key = getArrivalMonthKey(arr);
      if (key && !monthMap.has(key)) {
        const [yearStr, monthStr] = key.split('-');
        const labelDate = new Date(Number(yearStr), Number(monthStr) - 1, 1);
        monthMap.set(
          key,
          labelDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
        );
      }
    });
    return Array.from(monthMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, label]) => ({ value, label }));
  }, [allArrivals, getArrivalMonthKey]);

  const additionsReportData = useMemo(() => {
    const itemLookup = new Map(items.map((item) => [item.id, item]));
    const filtered =
      additionsMonthFilter === 'all'
        ? allArrivals
        : allArrivals.filter((arr) => getArrivalMonthKey(arr) === additionsMonthFilter);

    const rows = filtered.map((arr) => {
      const matchedItem = itemLookup.get(arr.itemId);
      const unitCost =
        typeof arr.unitCost === 'number' && !isNaN(arr.unitCost)
          ? arr.unitCost
          : matchedItem?.buyingPrice ?? 0;
      const totalAmount =
        typeof arr.totalCost === 'number' && !isNaN(arr.totalCost)
          ? arr.totalCost
          : arr.quantityAddedInBuyingUnits * unitCost;

      return {
        ...arr,
        skuCode: matchedItem?.id || arr.itemId,
        unitCost,
        totalAmount,
        supplierRef: arr.note?.trim() || 'Cooperative Store Restock',
      };
    });

    const totalBuyingUnits = rows.reduce((sum, r) => sum + (Number(r.quantityAddedInBuyingUnits) || 0), 0);
    const totalSellingUnits = rows.reduce((sum, r) => sum + (Number(r.quantityAddedInSellingUnits) || 0), 0);
    const grandTotalAmount = rows.reduce((sum, r) => sum + (Number(r.totalAmount) || 0), 0);

    return {
      rows,
      totalBuyingUnits,
      totalSellingUnits,
      grandTotalAmount,
    };
  }, [allArrivals, items, additionsMonthFilter, getArrivalMonthKey]);

  // --------------------------------------------------------------------------
  // HANDLERS FOR SECTION 1 (PANEL ACTIONS)
  // --------------------------------------------------------------------------
  const handleOpenItemPanel = (item: StockItem) => {
    setActiveItem(item);
    setIsPanelEditing(false);
    setShowDeleteConfirm(false);
    setIsPanelOpen(true);
  };

  const handleSavePanelEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;

    try {
      await updateStockItem(activeItem.id, {
        name: activeItem.name,
        category: activeItem.category,
        imageUrl: activeItem.imageUrl,
        buyingUnit: activeItem.buyingUnit,
        unitsPerBuyingUnit: activeItem.unitsPerBuyingUnit,
        sellingUnit: activeItem.sellingUnit,
        buyingPrice: activeItem.buyingPrice,
        sellingPrice: activeItem.sellingPrice,
        lowStockThreshold: activeItem.lowStockThreshold,
      });

      await loadStock();
      await loadStoreCollections();
      showBanner(`Updated "${activeItem.name}"`);
      setIsPanelEditing(false);
    } catch {
      showBanner('Failed to save changes', 'error');
    }
  };

  const handleDeleteItem = async () => {
    if (!activeItem) return;
    try {
      await deleteStockItem(activeItem.id);
      await loadStock();
      await loadStoreCollections();
      showBanner(`Deleted "${activeItem.name}" from stock`);
      setIsPanelOpen(false);
      setActiveItem(null);
    } catch {
      showBanner('Failed to delete item', 'error');
    }
  };

  const handleShortcutAddStock = (item: StockItem) => {
    setIsPanelOpen(false);
    setRestockSelectedItemId(item.id);
    setAddStockTab('restock');
    setActiveNav('add_stock');
  };

  const handleShortcutRecordSale = (item: StockItem) => {
    setIsPanelOpen(false);
    if (!cart.some((c) => c.stockItem.id === item.id)) {
      setCart((prev) => [
        ...prev,
        {
          stockItem: item,
          quantity: 1,
          lineTotal: item.sellingPrice,
        },
      ]);
    }
    setActiveNav('record_sale');
  };

  // --------------------------------------------------------------------------
  // HANDLERS FOR SECTION 2 (ADD STOCK)
  // --------------------------------------------------------------------------
  const handleCreateNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newForm.name.trim();
    const buyingPrice = parseFloat(newForm.buyingPrice);
    const sellingPrice = parseFloat(newForm.sellingPrice);
    const unitsPer = Math.max(1, parseInt(newForm.unitsPerBuyingUnit, 10) || 1);
    const initialQty = Math.max(0, parseInt(newForm.initialQuantity, 10) || 0);
    const lowThreshold = Math.max(0, parseInt(newForm.lowStockThreshold, 10) || 10);

    if (!name) {
      showBanner('Please enter an item name', 'error');
      return;
    }
    if (isNaN(buyingPrice) || buyingPrice < 0) {
      showBanner('Please enter a valid buying price', 'error');
      return;
    }
    if (isNaN(sellingPrice) || sellingPrice < 0) {
      showBanner('Please enter a valid selling price', 'error');
      return;
    }

    try {
      const created = await createStockItem({
        name,
        category: newForm.category.trim() || 'Foodstuff',
        imageUrl: newForm.imageUrl || undefined,
        buyingUnit: newForm.buyingUnit.trim() || 'carton',
        unitsPerBuyingUnit: unitsPer,
        sellingUnit: newForm.sellingUnit.trim() || 'pack',
        initialQuantityBoughtInBuyingUnits: initialQty,
        quantityBoughtInBuyingUnits: initialQty,
        buyingPrice,
        sellingPrice,
        lowStockThreshold: lowThreshold,
      });

      const staffId = localStorage.getItem('zimco_id') || 'STK-OFFICER';

      try {
        await apiClient.audit.log({
          action: 'STOCK_ITEM_CREATED',
          staffId,
          details: `Registered ${created.name} (${initialQty} ${created.buyingUnit}s = ${initialQty * unitsPer} ${created.sellingUnit}s)`,
        });
      } catch {
        // Non-blocking audit log
      }

      await loadStock();
      await loadStoreCollections();
      showBanner(`Added "${created.name}" to stock`);
      setNewForm({
        name: '',
        category: 'Foodstuff',
        imageUrl: '',
        buyingUnit: 'carton',
        unitsPerBuyingUnit: '24',
        sellingUnit: 'pack',
        buyingPrice: '',
        sellingPrice: '',
        initialQuantity: '10',
        lowStockThreshold: '10',
      });
      setActiveNav('stock_levels');
    } catch {
      showBanner('Failed to add new item', 'error');
    }
  };

  const handleRestockExistingItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestockItem) {
      showBanner('Please select an item to restock', 'error');
      return;
    }

    const additionalBUnits = parseInt(restockArrivingBuyingUnits, 10);
    if (isNaN(additionalBUnits) || additionalBUnits <= 0) {
      showBanner('Please enter a valid quantity in buying units', 'error');
      return;
    }

    try {
      await recordStockArrival(selectedRestockItem.id, additionalBUnits);

      const newBP = parseFloat(restockBuyingPrice);
      const newSP = parseFloat(restockSellingPrice);
      if (!isNaN(newBP) || !isNaN(newSP)) {
        await updateStockItem(selectedRestockItem.id, {
          buyingPrice: !isNaN(newBP) ? newBP : selectedRestockItem.buyingPrice,
          sellingPrice: !isNaN(newSP) ? newSP : selectedRestockItem.sellingPrice,
        });
      }

      const staffId = localStorage.getItem('zimco_id') || 'STK-OFFICER';

      try {
        await apiClient.audit.log({
          action: 'STOCK_RESTOCK_RECORDED',
          staffId,
          details: `Restocked +${additionalBUnits} ${selectedRestockItem.buyingUnit}(s) of ${selectedRestockItem.name}${
            restockNote.trim() ? ` — ${restockNote.trim()}` : ''
          }`,
        });
      } catch {
        // Non-blocking audit log
      }

      await loadStock();
      await loadStoreCollections();
      showBanner(
        `Restocked +${additionalBUnits} ${selectedRestockItem.buyingUnit}(s) for "${selectedRestockItem.name}"`
      );
      setRestockArrivingBuyingUnits('1');
      setRestockNote('');
      setActiveNav('stock_levels');
    } catch {
      showBanner('Failed to record stock arrival', 'error');
    }
  };

  // --------------------------------------------------------------------------
  // HANDLERS FOR SECTION 3 (RECORD SALE / POS)
  // --------------------------------------------------------------------------
  const handleAddToCart = () => {
    if (!cartItemSelectId) {
      showBanner('Please select an item to sell', 'error');
      return;
    }
    const item = items.find((i) => i.id === cartItemSelectId);
    if (!item) return;

    const qty = parseInt(cartItemQuantity, 10);
    if (isNaN(qty) || qty <= 0) {
      showBanner('Please enter a valid quantity', 'error');
      return;
    }

    const existingIndex = cart.findIndex((c) => c.stockItem.id === item.id);
    if (existingIndex >= 0) {
      setCart((prev) =>
        prev.map((line, idx) => {
          if (idx === existingIndex) {
            const newQty = line.quantity + qty;
            return {
              ...line,
              quantity: newQty,
              lineTotal: newQty * item.sellingPrice,
            };
          }
          return line;
        })
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          stockItem: item,
          quantity: qty,
          lineTotal: qty * item.sellingPrice,
        },
      ]);
    }

    setCartItemSelectId('');
    setCartItemQuantity('1');
  };

  const handleRemoveFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateCartQuantity = (index: number, newQtyStr: string) => {
    const qty = Math.max(1, parseInt(newQtyStr, 10) || 1);
    setCart((prev) =>
      prev.map((line, idx) => {
        if (idx === index) {
          return {
            ...line,
            quantity: qty,
            lineTotal: qty * line.stockItem.sellingPrice,
          };
        }
        return line;
      })
    );
  };

  const handleRecordCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      showBanner('Your sale cart is empty. Please add at least one item.', 'error');
      return;
    }

    if (cartHasInsufficientStock && !saleOverrideWarning) {
      showBanner('One or more items exceed available stock. Check the override option to proceed.', 'warn');
      return;
    }

    const memberId = saleSelectedMemberId || 'OVER-THE-COUNTER';
    const memberName = saleSelectedMemberName.trim() || saleMemberQuery.trim() || 'Counter Customer';
    const staffId = localStorage.getItem('zimco_id') || 'STK-OFFICER';

    setIsSubmittingSale(true);
    try {
      const itemsSummaryList: string[] = [];
      const lineItemsSnapshot: SaleLineItemSnapshot[] = [];

      for (const line of cart) {
        await recordCommoditySale(line.stockItem.id, line.quantity, memberId, memberName);
        itemsSummaryList.push(`${line.quantity} ${line.stockItem.sellingUnit}(s) ${line.stockItem.name}`);
        lineItemsSnapshot.push({
          itemId: line.stockItem.id,
          itemName: line.stockItem.name,
          quantity: line.quantity,
          sellingUnit: line.stockItem.sellingUnit,
          unitPrice: line.stockItem.sellingPrice,
          lineTotal: line.lineTotal,
        });
      }

      const summaryText = itemsSummaryList.join(', ');
      const saleRecord: SaleRecord = {
        id: `SAL-${Date.now()}`,
        memberId,
        memberName,
        itemsSummary: summaryText,
        lineItems: lineItemsSnapshot,
        totalAmount: cartTotalAmount,
        paymentMethod: salePaymentMethod,
        date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        recordedBy: staffId,
        timestamp: new Date().toISOString(),
      };

      try {
        await apiClient.audit.log({
          action: 'COMMODITY_SALE_RECORDED',
          staffId,
          memberId,
          details: `POS Sale ${saleRecord.id} — ₦${cartTotalAmount.toLocaleString()} (${summaryText})`,
        });
      } catch {
        // Non-blocking audit log
      }

      await loadStock();
      await loadStoreCollections();
      showBanner(`Recorded sale of ₦${cartTotalAmount.toLocaleString()} to ${memberName}`);

      // Reset cart & member form and open printable receipt modal
      setCart([]);
      setSaleMemberQuery('');
      setSaleSelectedMemberId('');
      setSaleSelectedMemberName('');
      setSaleOverrideWarning(false);
      setReceiptModalSale(saleRecord);
    } catch {
      showBanner('Failed to record sale', 'error');
    } finally {
      setIsSubmittingSale(false);
    }
  };

  // --------------------------------------------------------------------------
  // HANDLERS FOR SECTION 4 & 5 (ORDER QUEUE & ITEM REQUESTS)
  // --------------------------------------------------------------------------
  const handleUpdateOrderStatus = (orderId: string, nextStatus: 'Pending' | 'Ready for Pickup' | 'Fulfilled') => {
    const updated = orders.map((o) =>
      o.id === orderId ? { ...o, status: nextStatus, updatedAt: new Date().toISOString() } : o
    );
    setOrders(updated);
    writeLocalCollection(STORAGE_KEYS.COMMODITY_ORDERS, 'commodityOrders', updated);
    showBanner(`Order ${orderId} marked as ${nextStatus}`);
  };

  const handleUpdateRequestStatus = (reqId: string, nextStatus: string) => {
    const updated = itemRequests.map((r) =>
      r.id === reqId ? { ...r, status: nextStatus, updatedAt: new Date().toISOString() } : r
    );
    setItemRequests(updated);
    writeLocalCollection(STORAGE_KEYS.ITEM_REQUESTS, 'itemRequests', updated);
    showBanner(`Request updated to ${nextStatus}`);
  };

  const { title, subtitle } = useMemo(() => {
    switch (activeNav) {
      case 'add_stock':
        return {
          title: 'Add stock',
          subtitle: 'Register a brand new commodity or record stock arriving from suppliers',
        };
      case 'record_sale':
        return {
          title: 'Record sale',
          subtitle: 'Point-of-sale counter checkout and receipt issuance for cooperative members',
        };
      case 'orders':
        return {
          title: 'Orders',
          subtitle: 'Member online commodity order queue and pickup fulfillment',
        };
      case 'requests':
        return {
          title: 'Item requests',
          subtitle: 'Review custom item requests submitted by cooperative members',
        };
      case 'profile':
        return {
          title: 'My Profile',
          subtitle: 'Manage your staff identity, security credentials, and portal permissions',
        };
      case 'stock_levels':
      default:
        return {
          title: 'Stock levels',
          subtitle: 'Live shelf inventory, valuation, and reorder alerts across store categories',
        };
    }
  }, [activeNav]);

  return (
    <AdminLayout portalName="Stock" title={title} subtitle={subtitle} customNavItems={customNavItems}>
      {/* Scoped Print Styles for POS Receipt & Stock Additions Ledger */}
      {(receiptModalSale || isAdditionsReportOpen) && (
        <style>{`
          @media print {
            body * {
              visibility: hidden !important;
            }
            ${
              receiptModalSale
                ? `
            #zimco-pos-receipt,
            #zimco-pos-receipt * {
              visibility: visible !important;
            }
            #zimco-pos-receipt {
              position: fixed !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: 460px !important;
              margin: 0 auto !important;
              padding: 24px !important;
              background: #ffffff !important;
              box-shadow: none !important;
              border: none !important;
            }
            `
                : `
            #zimco-stock-additions-backdrop {
              position: static !important;
              background: #ffffff !important;
              padding: 0 !important;
            }
            #zimco-stock-additions-report,
            #zimco-stock-additions-report * {
              visibility: visible !important;
            }
            #zimco-stock-additions-report {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: none !important;
              max-height: none !important;
              overflow: visible !important;
              margin: 0 !important;
              padding: 16px !important;
              background: #ffffff !important;
              box-shadow: none !important;
              border: none !important;
              border-radius: 0 !important;
            }
            `
            }
            .print\\:hidden {
              display: none !important;
            }
          }
        `}</style>
      )}

      <div className="space-y-6 pb-16">
        {/* Banner Alert */}
        {banner && (
          <div
            className={`p-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-3 border transition ${
              banner.type === 'error'
                ? 'bg-rose-50 text-rose-900 border-rose-200'
                : banner.type === 'warn'
                ? 'bg-amber-50 text-amber-900 border-amber-200'
                : 'bg-emerald-50 text-emerald-900 border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {banner.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              ) : banner.type === 'warn' ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* ====================================================================
            SECTION 1: STOCK LEVELS (DEFAULT VIEW)
           ==================================================================== */}
        {activeNav === 'stock_levels' && (
          <div className="space-y-6">
            {/* 4-Card Inventory KPI Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
                  statusFilter === 'all'
                    ? 'border-emerald-700/50 ring-2 ring-emerald-700/10'
                    : 'border-slate-200/90 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total SKUs</span>
                  <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                    <Package size={16} />
                  </span>
                </div>
                <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                  {isLoading ? '—' : totalCount}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-medium">
                  Across {Math.max(0, categoriesList.length - 1)} categories
                </p>
              </button>

              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Shelf value</span>
                  <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <Layers size={16} />
                  </span>
                </div>
                <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums truncate">
                  {isLoading ? '—' : `₦${totalRetailValue.toLocaleString()}`}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-medium">Estimated retail value</p>
              </div>

              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'low' ? 'all' : 'low')}
                className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
                  statusFilter === 'low'
                    ? 'border-[#b98928] ring-2 ring-[#b98928]/15'
                    : 'border-slate-200/90 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Running low</span>
                  <span className="w-8 h-8 rounded-xl bg-amber-50 text-[#b98928] flex items-center justify-center shrink-0">
                    <AlertTriangle size={16} />
                  </span>
                </div>
                <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-[#b98928] tabular-nums">
                  {isLoading ? '—' : lowCount}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-medium">At or below alert level</p>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'out' ? 'all' : 'out')}
                className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition cursor-pointer ${
                  statusFilter === 'out'
                    ? 'border-rose-600 ring-2 ring-rose-600/15'
                    : 'border-slate-200/90 hover:border-rose-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Out of stock</span>
                  <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                    <AlertCircle size={16} />
                  </span>
                </div>
                <p className="mt-2 font-headline text-2xl sm:text-3xl font-extrabold text-rose-700 tabular-nums">
                  {isLoading ? '—' : outCount}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-medium">Needs immediate restock</p>
              </button>
            </div>

            {/* Search, Quick Filter & View Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-xl">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 pointer-events-none">
                  <Search size={18} />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search commodity name, category, or unit..."
                  className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 outline-none transition"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Status Filter Segmented Strip */}
                <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
                  {([
                    { key: 'all', label: `All (${totalCount})` },
                    { key: 'low', label: `Low (${lowCount})` },
                    { key: 'out', label: `Out (${outCount})` },
                  ] as const).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setStatusFilter(opt.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${
                        statusFilter === opt.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Grid / Table Toggle */}
                <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-2 rounded-lg transition cursor-pointer ${
                      viewMode === 'grid' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                    title="Card grid view"
                    aria-label="Card grid view"
                  >
                    <LayoutGrid size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`p-2 rounded-lg transition cursor-pointer ${
                      viewMode === 'table' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                    title="Compact table view"
                    aria-label="Compact table view"
                  >
                    <List size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await loadStock();
                    await loadStoreCollections();
                  }}
                  disabled={isLoading}
                  className="min-h-[40px] px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {categoriesList.map((cat) => {
                const isSelected = selectedCategory === cat;
                const count = categoryCounts[cat] || 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer shrink-0 border inline-flex items-center gap-2 ${
                      isSelected
                        ? 'bg-emerald-800 text-white border-emerald-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Loading Skeleton State */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4 animate-pulse"
                  >
                    <div className="w-full aspect-[4/3] rounded-xl bg-slate-100" />
                    <div className="space-y-2">
                      <div className="h-4 bg-slate-200 rounded w-3/4" />
                      <div className="h-3 bg-slate-100 rounded w-1/2" />
                    </div>
                    <div className="h-7 bg-slate-200 rounded w-1/3" />
                    <div className="space-y-1.5">
                      <div className="h-2 bg-slate-100 rounded-full w-full" />
                      <div className="h-3 bg-slate-100 rounded w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-14 text-center text-slate-400 space-y-3">
                <Package className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
                <p className="text-base font-bold text-slate-700">No inventory items yet</p>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Register your first cooperative commodity item to track shelf levels, restock arrivals, and member sales.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveNav('add_stock')}
                  className="min-h-[44px] px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-bold transition inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus size={18} />
                  <span>Add first stock item</span>
                </button>
              </div>
            ) : groupedCategories.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-slate-400 space-y-2">
                <p className="text-base font-bold text-slate-700">No items match your current filters</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setStatusFilter('all');
                  }}
                  className="text-sm font-bold text-emerald-800 hover:underline cursor-pointer"
                >
                  Clear search and filters
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="space-y-9">
                {groupedCategories.map(([categoryName, categoryItems]) => (
                  <div key={categoryName} className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                      <h2 className="font-headline font-bold text-lg text-slate-900">{categoryName}</h2>
                      <span className="text-xs font-semibold text-slate-500 tabular-nums">
                        {categoryItems.length} item{categoryItems.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                      {categoryItems.map((item) => {
                        const remaining = getQuantityRemaining(item);
                        const isLow = isLowStock(item) && remaining > 0;
                        const isOut = remaining <= 0;

                        const totalBought = Math.max(item.quantityBought, remaining, 1);
                        const barPct = isOut ? 0 : Math.min(100, Math.round((remaining / totalBought) * 100));

                        const statusLabel = isOut ? 'Out of stock' : isLow ? 'Running low' : 'Plenty';
                        const badgeClass = isOut
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : isLow
                          ? 'bg-amber-50 text-[#9c711b] border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200';
                        const barColor = isOut ? 'bg-rose-600' : isLow ? 'bg-[#b98928]' : 'bg-[#164b33]';

                        return (
                          <div
                            key={item.id}
                            onClick={() => handleOpenItemPanel(item)}
                            className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 hover:border-emerald-700/50 hover:shadow-sm transition cursor-pointer flex flex-col justify-between group"
                          >
                            <div className="space-y-3.5">
                              {/* Product Thumbnail & Status Badge */}
                              <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/60 flex items-center justify-center relative">
                                {item.imageUrl ? (
                                  <img
                                    src={item.imageUrl}
                                    alt={item.name}
                                    className="w-full h-full object-cover group-hover:scale-102 transition duration-200"
                                  />
                                ) : (
                                  <div className="text-center p-4">
                                    <span className="font-headline font-bold text-2xl text-slate-400">
                                      {item.name.slice(0, 2).toUpperCase()}
                                    </span>
                                  </div>
                                )}
                                <span
                                  className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 shadow-2xs ${badgeClass}`}
                                >
                                  {isOut ? (
                                    <AlertCircle size={12} />
                                  ) : isLow ? (
                                    <AlertTriangle size={12} />
                                  ) : (
                                    <CheckCircle2 size={12} />
                                  )}
                                  <span>{statusLabel}</span>
                                </span>
                              </div>

                              {/* Item Name & Pack Info */}
                              <div>
                                <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-emerald-800 transition line-clamp-1">
                                  {item.name}
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {item.unitsPerBuyingUnit > 1
                                    ? `1 ${item.buyingUnit} = ${item.unitsPerBuyingUnit} ${item.sellingUnit}s`
                                    : `Per ${item.sellingUnit}`}
                                </p>
                              </div>

                              {/* Remaining Quantity */}
                              <div className="flex items-baseline justify-between gap-2 pt-0.5">
                                <div>
                                  <span className="font-headline text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-none tabular-nums">
                                    {remaining.toLocaleString()}
                                  </span>
                                  <span className="text-xs font-medium text-slate-500 ml-1.5">
                                    {item.sellingUnit}
                                    {remaining === 1 ? '' : 's'} left
                                  </span>
                                </div>
                                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                                  {barPct}%
                                </span>
                              </div>

                              {/* Stock Level Progress Bar */}
                              <div className="space-y-1">
                                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${barColor} rounded-full transition-all duration-300`}
                                    style={{ width: `${isOut ? 0 : Math.max(barPct, 6)}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                                  <span>Alert &le; {item.lowStockThreshold ?? 10}</span>
                                  <span>Sold {item.quantitySold.toLocaleString()}</span>
                                </div>
                              </div>
                            </div>

                            {/* Selling Price Footer */}
                            <div className="pt-3.5 border-t border-slate-100 mt-3.5 flex items-center justify-between">
                              <span className="font-semibold text-sm text-slate-900 tabular-nums">
                                ₦{item.sellingPrice.toLocaleString()}
                                <span className="text-xs text-slate-400 font-normal"> / {item.sellingUnit}</span>
                              </span>
                              <ChevronRight
                                size={16}
                                className="text-slate-300 group-hover:text-emerald-800 transition"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Compact High-Density Table View */
              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Item</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Pack Conversion</th>
                        <th className="py-3 px-4 text-right">Remaining</th>
                        <th className="py-3 px-4 w-44">Stock Level</th>
                        <th className="py-3 px-4 text-right">Unit Price</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredItems.map((item) => {
                        const remaining = getQuantityRemaining(item);
                        const isLow = isLowStock(item) && remaining > 0;
                        const isOut = remaining <= 0;
                        const totalBought = Math.max(item.quantityBought, remaining, 1);
                        const barPct = isOut ? 0 : Math.min(100, Math.round((remaining / totalBought) * 100));
                        const statusLabel = isOut ? 'Out of stock' : isLow ? 'Running low' : 'Plenty';
                        const badgeClass = isOut
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : isLow
                          ? 'bg-amber-50 text-[#9c711b] border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200';
                        const barColor = isOut ? 'bg-rose-600' : isLow ? 'bg-[#b98928]' : 'bg-[#164b33]';

                        return (
                          <tr
                            key={item.id}
                            onClick={() => handleOpenItemPanel(item)}
                            className="hover:bg-slate-50/90 cursor-pointer transition"
                          >
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200/70 overflow-hidden shrink-0 flex items-center justify-center">
                                  {item.imageUrl ? (
                                    <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <span className="text-xs font-bold text-slate-400">
                                      {item.name.slice(0, 2).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <span className="font-bold text-slate-900">{item.name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-xs font-medium text-slate-600">{item.category}</td>
                            <td className="py-2.5 px-4 text-xs text-slate-500">
                              1 {item.buyingUnit} = {item.unitsPerBuyingUnit} {item.sellingUnit}s
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              {remaining.toLocaleString()} {item.sellingUnit}s
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${barColor} rounded-full`}
                                    style={{ width: `${isOut ? 0 : Math.max(barPct, 6)}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-semibold text-slate-500 tabular-nums w-8 text-right">
                                  {barPct}%
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              ₦{item.sellingPrice.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 whitespace-nowrap ${badgeClass}`}
                              >
                                {isOut ? (
                                  <AlertCircle size={12} />
                                ) : isLow ? (
                                  <AlertTriangle size={12} />
                                ) : (
                                  <CheckCircle2 size={12} />
                                )}
                                <span>{statusLabel}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            SECTION 2: ADD STOCK (TWO-COLUMN FORM + UNIT CONVERSION PREVIEW)
           ==================================================================== */}
        {activeNav === 'add_stock' && (
          <div className="space-y-6">
            {/* Top Header Row: New item / Restock toggle + Print Stock Additions CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="bg-slate-100 p-1 rounded-2xl inline-flex items-center gap-1 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setAddStockTab('new_item')}
                  className={`min-h-[42px] px-5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                    addStockTab === 'new_item'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  New item
                </button>
                <button
                  type="button"
                  onClick={() => setAddStockTab('restock')}
                  className={`min-h-[42px] px-5 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                    addStockTab === 'restock'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Restock an item
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsAdditionsReportOpen(true)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/60 text-slate-800 hover:text-emerald-900 text-xs sm:text-sm font-bold transition inline-flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Printer size={16} className="text-emerald-700" />
                <span>Print Stock Additions</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Form */}
              <div className="lg:col-span-7">
                {addStockTab === 'new_item' ? (
                  <form
                    onSubmit={handleCreateNewItem}
                    className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 space-y-5"
                  >
                    <div className="border-b border-slate-100 pb-3">
                      <h2 className="font-headline font-bold text-lg sm:text-xl text-slate-900">
                        Register new stock item
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Configure wholesale buying units, retail selling units, and initial inventory.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                      <div className="sm:col-span-7 space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">Item name</label>
                        <input
                          type="text"
                          required
                          value={newForm.name}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, name: e.target.value }))}
                          placeholder="e.g. Mama Gold Parboiled Rice (50kg)"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                        />
                      </div>

                      <div className="sm:col-span-5 space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">Category</label>
                        <select
                          value={newForm.category}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, category: e.target.value }))}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-700 cursor-pointer"
                        >
                          {STOCK_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Product Photo */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-800">Product photo</label>
                      <div className="flex items-center gap-3">
                        {newForm.imageUrl ? (
                          <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <img src={newForm.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[11px] shrink-0 font-medium">
                            No photo
                          </div>
                        )}
                        <input
                          type="file"
                          ref={newFileInputRef}
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file)
                              handleCompressImage(file, (dataUrl) =>
                                setNewForm((prev) => ({ ...prev, imageUrl: dataUrl }))
                              );
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => newFileInputRef.current?.click()}
                          className="min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-2"
                        >
                          <Camera size={15} />
                          <span>Choose photo</span>
                        </button>
                        {newForm.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setNewForm((prev) => ({ ...prev, imageUrl: '' }))}
                            className="px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-semibold transition cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Unit Conversion */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">Buying unit</label>
                        <input
                          type="text"
                          required
                          value={newForm.buyingUnit}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, buyingUnit: e.target.value }))}
                          placeholder="carton, bag, keg"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">Selling unit</label>
                        <input
                          type="text"
                          required
                          value={newForm.sellingUnit}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, sellingUnit: e.target.value }))}
                          placeholder="pack, bottle, kg"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">
                          {newForm.sellingUnit || 'Units'} per {newForm.buyingUnit || 'unit'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={newForm.unitsPerBuyingUnit}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, unitsPerBuyingUnit: e.target.value }))}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Prices */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">
                          Buying price per {newForm.buyingUnit || 'buying unit'} (₦)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={newForm.buyingPrice}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, buyingPrice: e.target.value }))}
                          placeholder="e.g. 45000"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">
                          Selling price per {newForm.sellingUnit || 'selling unit'} (₦)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={newForm.sellingPrice}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, sellingPrice: e.target.value }))}
                          placeholder="e.g. 2200"
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Initial Quantity & Alert Threshold */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">
                          How many {newForm.buyingUnit || 'buying units'} arrived now?
                        </label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={newForm.initialQuantity}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, initialQuantity: e.target.value }))}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-800">
                          Low-stock alert level (in {newForm.sellingUnit || 'selling units'})
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={newForm.lowStockThreshold}
                          onChange={(e) => setNewForm((prev) => ({ ...prev, lowStockThreshold: e.target.value }))}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        className="min-h-[46px] w-full px-6 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Plus size={18} />
                        <span>Add item to stock</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <form
                    onSubmit={handleRestockExistingItem}
                    className="bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-7 space-y-5"
                  >
                    <div className="border-b border-slate-100 pb-3">
                      <h2 className="font-headline font-bold text-lg sm:text-xl text-slate-900">
                        Restock an existing item
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Log incoming wholesale deliveries and optionally update unit pricing.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-800">Select item to restock</label>
                      <select
                        value={restockSelectedItemId}
                        onChange={(e) => setRestockSelectedItemId(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-700 cursor-pointer"
                      >
                        <option value="">Select an item...</option>
                        {items.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({getQuantityRemaining(item)} {item.sellingUnit}s available)
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedRestockItem && (
                      <>
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 flex items-center justify-center">
                              {selectedRestockItem.imageUrl ? (
                                <img
                                  src={selectedRestockItem.imageUrl}
                                  alt={selectedRestockItem.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="font-bold text-slate-500 text-sm">
                                  {selectedRestockItem.name.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 text-sm">{selectedRestockItem.name}</p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Conversion: 1 {selectedRestockItem.buyingUnit} = {selectedRestockItem.unitsPerBuyingUnit}{' '}
                                {selectedRestockItem.sellingUnit}s
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[11px] font-semibold text-slate-400 uppercase block">On shelf</span>
                            <span className="font-bold text-slate-900 tabular-nums text-sm">
                              {getQuantityRemaining(selectedRestockItem)} {selectedRestockItem.sellingUnit}s
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-slate-800">
                              Arriving ({selectedRestockItem.buyingUnit}s)
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              value={restockArrivingBuyingUnits}
                              onChange={(e) => setRestockArrivingBuyingUnits(e.target.value)}
                              placeholder="e.g. 10"
                              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-slate-800">
                              Buying price / {selectedRestockItem.buyingUnit} (₦)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={restockBuyingPrice}
                              onChange={(e) => setRestockBuyingPrice(e.target.value)}
                              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-bold text-slate-800">
                              Selling price / {selectedRestockItem.sellingUnit} (₦)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={restockSellingPrice}
                              onChange={(e) => setRestockSellingPrice(e.target.value)}
                              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-800">Arrival note (optional)</label>
                          <input
                            type="text"
                            value={restockNote}
                            onChange={(e) => setRestockNote(e.target.value)}
                            placeholder="e.g. Waybill #9042 from BUA Flour Mills"
                            className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 outline-none focus:bg-white focus:border-emerald-700"
                          />
                        </div>

                        <div className="pt-2">
                          <button
                            type="submit"
                            className="min-h-[46px] w-full px-6 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Truck size={18} />
                            <span>Save stock arrival</span>
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}
              </div>

              {/* Right Column: Live Unit Conversion & Margin Preview + Recent Arrivals */}
              <div className="lg:col-span-5 space-y-5">
                {addStockTab === 'new_item' ? (
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="font-headline font-bold text-base text-slate-900 flex items-center gap-2">
                        <TrendingUp size={17} className="text-emerald-700" />
                        <span>Unit conversion preview</span>
                      </h3>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Live calculation
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Pack breakdown
                      </span>
                      <p className="text-sm font-bold text-slate-900 tabular-nums">
                        1 {newForm.buyingUnit || 'buying unit'} = {newItemPreview.unitsPer}{' '}
                        {newForm.sellingUnit || 'selling unit'}
                        {newItemPreview.unitsPer === 1 ? '' : 's'}
                      </p>
                      <p className="text-xs text-slate-600 tabular-nums">
                        Initial stock: {newItemPreview.initialBUnits} {newForm.buyingUnit || 'unit'}(s) &rarr;{' '}
                        <strong className="text-emerald-800">
                          {newItemPreview.totalSellingUnits.toLocaleString()} {newForm.sellingUnit || 'unit'}s
                        </strong>{' '}
                        on shelf
                      </p>
                    </div>

                    <div className="divide-y divide-slate-100 text-xs sm:text-sm">
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-slate-500">Cost per {newForm.sellingUnit || 'unit'}</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          ₦{newItemPreview.unitCost.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-slate-500">Estimated unit margin</span>
                        <span
                          className={`font-bold tabular-nums ${
                            newItemPreview.unitMargin >= 0 ? 'text-emerald-800' : 'text-rose-700'
                          }`}
                        >
                          ₦{newItemPreview.unitMargin.toLocaleString(undefined, { maximumFractionDigits: 2 })} (
                          {newItemPreview.marginPct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-slate-500">Total procurement cost</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          ₦{newItemPreview.batchCost.toLocaleString()}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between">
                        <span className="text-slate-500">Projected retail value</span>
                        <span className="font-bold text-emerald-800 tabular-nums">
                          ₦{newItemPreview.projectedRetail.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="font-headline font-bold text-base text-slate-900 flex items-center gap-2">
                        <TrendingUp size={17} className="text-emerald-700" />
                        <span>Restock calculation preview</span>
                      </h3>
                    </div>

                    {selectedRestockItem ? (
                      (() => {
                        const arrivingBUnits = Math.max(0, parseInt(restockArrivingBuyingUnits, 10) || 0);
                        const addedSelling = arrivingBUnits * selectedRestockItem.unitsPerBuyingUnit;
                        const currentRemaining = getQuantityRemaining(selectedRestockItem);
                        const projectedTotal = currentRemaining + addedSelling;
                        const batchCost = arrivingBUnits * (parseFloat(restockBuyingPrice) || 0);

                        return (
                          <div className="space-y-4">
                            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                              <p className="text-xs font-bold text-emerald-900">
                                +{arrivingBUnits} {selectedRestockItem.buyingUnit}(s) = +{addedSelling.toLocaleString()}{' '}
                                {selectedRestockItem.sellingUnit}s
                              </p>
                              <p className="text-sm font-extrabold text-emerald-950 tabular-nums">
                                New shelf balance: {projectedTotal.toLocaleString()} {selectedRestockItem.sellingUnit}s
                              </p>
                            </div>
                            <div className="divide-y divide-slate-100 text-xs sm:text-sm">
                              <div className="py-2.5 flex items-center justify-between">
                                <span className="text-slate-500">Current on shelf</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                  {currentRemaining.toLocaleString()} {selectedRestockItem.sellingUnit}s
                                </span>
                              </div>
                              <div className="py-2.5 flex items-center justify-between">
                                <span className="text-slate-500">Incoming units</span>
                                <span className="font-bold text-emerald-800 tabular-nums">
                                  +{addedSelling.toLocaleString()} {selectedRestockItem.sellingUnit}s
                                </span>
                              </div>
                              <div className="py-2.5 flex items-center justify-between">
                                <span className="text-slate-500">Estimated arrival cost</span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                  ₦{batchCost.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        Select an inventory item on the left to preview unit conversion and projected stock level.
                      </p>
                    )}
                  </div>
                )}

                {/* Recent Arrivals History */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline font-bold text-base text-slate-900 flex items-center gap-2">
                      <Clock size={17} className="text-slate-400" />
                      <span>Recent arrivals (last 10)</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsAdditionsReportOpen(true)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs font-bold transition cursor-pointer"
                    >
                      <Printer size={13} />
                      <span>Print</span>
                    </button>
                  </div>

                  {arrivalsHistory.length === 0 ? (
                    <p className="text-xs text-slate-400 py-5 text-center">No arrival history recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {arrivalsHistory.map((arr) => (
                        <div key={arr.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{arr.itemName}</p>
                            <p className="text-[11px] text-slate-500">
                              {arr.date} • {arr.recordedBy}
                            </p>
                            {arr.note && <p className="text-[11px] text-slate-400 italic truncate mt-0.5">{arr.note}</p>}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono font-bold text-emerald-800 text-xs block tabular-nums">
                              +{arr.quantityAddedInBuyingUnits} {arr.buyingUnit}s
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              (+{arr.quantityAddedInSellingUnits} {arr.sellingUnit}s)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            SECTION 3: RECORD SALE (TWO-COLUMN POS CHECKOUT + RECEIPT MODAL)
           ==================================================================== */}
        {activeNav === 'record_sale' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Member Lookup + Cart Builder */}
            <div className="lg:col-span-7 space-y-5">
              {/* Member Lookup Card */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    1. Member lookup
                  </label>
                  {membersLoading && <span className="text-[11px] text-slate-400">Syncing directory...</span>}
                </div>

                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 pointer-events-none">
                    <User size={17} />
                  </span>
                  <input
                    type="text"
                    value={saleMemberQuery}
                    onChange={(e) => {
                      setSaleMemberQuery(e.target.value);
                      setSaleSelectedMemberId('');
                      setSaleSelectedMemberName('');
                    }}
                    placeholder="Search member name or ZIM ID (leave blank for Walk-in)..."
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>

                {filteredMembersSuggestions.length > 0 && !saleSelectedMemberId && (
                  <div className="border border-slate-200 rounded-xl bg-white overflow-hidden divide-y divide-slate-100 max-h-48 overflow-y-auto">
                    {filteredMembersSuggestions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSaleSelectedMemberId(m.id);
                          setSaleSelectedMemberName(m.name);
                          setSaleMemberQuery(`${m.name} (${m.id})`);
                        }}
                        className="w-full p-3 text-left text-xs sm:text-sm hover:bg-emerald-50/80 cursor-pointer flex items-center justify-between gap-2 transition"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 block truncate">{m.name}</span>
                          {m.department && <span className="text-[11px] text-slate-500">{m.department}</span>}
                        </div>
                        <span className="font-mono text-slate-600 text-xs shrink-0">{m.id}</span>
                      </button>
                    ))}
                  </div>
                )}

                {saleSelectedMemberId && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-bold flex items-center justify-between">
                    <span>
                      Selected: {saleSelectedMemberName} ({saleSelectedMemberId})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSaleSelectedMemberId('');
                        setSaleSelectedMemberName('');
                        setSaleMemberQuery('');
                      }}
                      className="text-emerald-800 hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                )}
              </div>

              {/* Cart Builder Card */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Add commodities to cart
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-7">
                    <select
                      value={cartItemSelectId}
                      onChange={(e) => setCartItemSelectId(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-700 cursor-pointer"
                    >
                      <option value="">Choose commodity...</option>
                      {items.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} — ₦{i.sellingPrice.toLocaleString()}/{i.sellingUnit} ({getQuantityRemaining(i)} left)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <input
                      type="number"
                      min="1"
                      value={cartItemQuantity}
                      onChange={(e) => setCartItemQuantity(e.target.value)}
                      placeholder="Qty"
                      className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-semibold text-slate-900 outline-none focus:bg-white focus:border-emerald-700 tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="w-full min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus size={15} />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {selectedCartPreviewItem && (
                  <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Unit price:{' '}
                      <strong className="text-slate-900 tabular-nums">
                        ₦{selectedCartPreviewItem.sellingPrice.toLocaleString()}
                      </strong>{' '}
                      / {selectedCartPreviewItem.sellingUnit}
                    </span>
                    <span className="tabular-nums">
                      Shelf stock:{' '}
                      <strong className="text-slate-900">
                        {getQuantityRemaining(selectedCartPreviewItem)} {selectedCartPreviewItem.sellingUnit}s
                      </strong>
                    </span>
                  </div>
                )}

                {/* Cart Line Items */}
                {cart.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                    Cart is empty. Select a commodity above to begin checkout.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {cart.map((line, idx) => (
                      <div
                        key={line.stockItem.id + idx}
                        className="p-3.5 bg-slate-50/40 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs sm:text-sm"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-900 truncate">{line.stockItem.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            ₦{line.stockItem.sellingPrice.toLocaleString()} / {line.stockItem.sellingUnit} • Available:{' '}
                            {getQuantityRemaining(line.stockItem)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
                            <button
                              type="button"
                              onClick={() => handleUpdateCartQuantity(idx, String(Math.max(1, line.quantity - 1)))}
                              className="p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus size={13} />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={line.quantity}
                              onChange={(e) => handleUpdateCartQuantity(idx, e.target.value)}
                              className="w-12 py-1 text-xs font-mono font-bold text-center outline-none tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateCartQuantity(idx, String(line.quantity + 1))}
                              className="p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus size={13} />
                            </button>
                          </div>

                          <span className="font-bold text-slate-900 min-w-[78px] text-right tabular-nums">
                            ₦{line.lineTotal.toLocaleString()}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemoveFromCart(idx)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                            aria-label="Remove item"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {cartHasInsufficientStock && (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-2">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-amber-700 shrink-0" />
                      <span>One or more items exceed currently recorded shelf stock.</span>
                    </p>
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={saleOverrideWarning}
                        onChange={(e) => setSaleOverrideWarning(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-800"
                      />
                      <span>Allow sale anyway (backorder override)</span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: POS Checkout Summary + Recent Sales */}
            <div className="lg:col-span-5 space-y-5">
              <form
                onSubmit={handleRecordCompleteSale}
                className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="font-headline font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                    <Receipt size={18} className="text-emerald-700" />
                    <span>Checkout summary</span>
                  </h2>
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {cartTotalUnits} unit{cartTotalUnits === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-2 text-xs sm:text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Customer</span>
                    <span className="font-bold text-slate-900 truncate max-w-[200px]">
                      {saleSelectedMemberName || saleMemberQuery.trim() || 'Counter Customer'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Line items</span>
                    <span className="font-semibold text-slate-800 tabular-nums">{cart.length}</span>
                  </div>
                </div>

                <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">Sale Total</span>
                  <span className="font-headline text-2xl font-black text-emerald-900 tabular-nums">
                    ₦{cartTotalAmount.toLocaleString()}
                  </span>
                </div>

                {/* Payment Method */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800">Payment method</label>
                  <div className="grid grid-cols-1 gap-2.5">
                    <label
                      className={`p-3 border rounded-xl flex items-center gap-3 cursor-pointer transition ${
                        salePaymentMethod === 'Add to Commodity Purchase'
                          ? 'bg-emerald-50/70 border-emerald-700 text-emerald-900 font-bold'
                          : 'bg-white border-slate-200 text-slate-700 font-medium'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={salePaymentMethod === 'Add to Commodity Purchase'}
                        onChange={() => setSalePaymentMethod('Add to Commodity Purchase')}
                        className="w-4 h-4 text-emerald-800"
                      />
                      <span className="text-xs sm:text-sm">Add to Commodity Purchase (Payroll)</span>
                    </label>

                    <label
                      className={`p-3 border rounded-xl flex items-center gap-3 cursor-pointer transition ${
                        salePaymentMethod === 'Paid now'
                          ? 'bg-emerald-50/70 border-emerald-700 text-emerald-900 font-bold'
                          : 'bg-white border-slate-200 text-slate-700 font-medium'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={salePaymentMethod === 'Paid now'}
                        onChange={() => setSalePaymentMethod('Paid now')}
                        className="w-4 h-4 text-emerald-800"
                      />
                      <span className="text-xs sm:text-sm">Paid now (Cash / POS / Transfer)</span>
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={cart.length === 0 || isSubmittingSale}
                  className="min-h-[46px] w-full px-6 py-3 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white rounded-xl text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShoppingCart size={17} />
                  <span>{isSubmittingSale ? 'Recording sale...' : 'Complete & Print Receipt'}</span>
                </button>
              </form>

              {/* Recent Sales History with View / Print Receipt */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-4">
                <h3 className="font-headline font-bold text-base text-slate-900 flex items-center gap-2">
                  <Clock size={17} className="text-slate-400" />
                  <span>Recent sales (last 10)</span>
                </h3>

                {salesHistory.length === 0 ? (
                  <p className="text-xs text-slate-400 py-5 text-center">No sale transactions recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {salesHistory.map((s) => (
                      <div key={s.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {s.memberName} <span className="font-mono font-normal text-slate-500">({s.memberId})</span>
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{s.itemsSummary}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {s.date} • {s.paymentMethod}
                          </p>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <span className="font-bold text-slate-900 text-xs block tabular-nums">
                            ₦{s.totalAmount.toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReceiptModalSale(s)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-[11px] font-bold transition cursor-pointer"
                          >
                            <Printer size={12} />
                            <span>View / Print Receipt</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            SECTION 4: ORDERS & MEMBER ONLINE ORDER QUEUE UI SHELL
           ==================================================================== */}
        {activeNav === 'orders' && (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-headline font-bold text-base sm:text-lg text-slate-900">
                  Member Online Order Queue
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Prepare online commodity requests for counter collection and update pickup readiness.
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 gap-1">
                {(['all', 'Pending', 'Ready for Pickup', 'Fulfilled'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setOrderQueueFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer tabular-nums ${
                      orderQueueFilter === tab
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'all' ? 'All' : tab} ({orderQueueCounts[tab]})
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="p-12 text-center bg-white border border-slate-200/90 rounded-2xl space-y-2">
                <ShoppingBag className="w-10 h-10 mx-auto text-slate-300 stroke-1" />
                <p className="text-sm font-bold text-slate-700">
                  {orderQueueFilter === 'all' ? 'No online member orders yet' : `No orders in "${orderQueueFilter}"`}
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Online commodity orders submitted by members will queue here for packing, pickup notification, and fulfillment.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden divide-y divide-slate-100">
                {filteredOrders.map((ord) => {
                  const status = ord.status || 'Pending';
                  const isReady = status === 'Ready for Pickup';
                  const isFulfilled = status === 'Fulfilled';

                  return (
                    <div
                      key={ord.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-500">{ord.id}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 ${
                              isFulfilled
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : isReady
                                ? 'bg-sky-50 text-sky-800 border-sky-200'
                                : 'bg-amber-50 text-[#9c711b] border-amber-200'
                            }`}
                          >
                            {isFulfilled ? (
                              <CheckCircle2 size={12} />
                            ) : isReady ? (
                              <PackageCheck size={12} />
                            ) : (
                              <Clock size={12} />
                            )}
                            <span>{status}</span>
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 text-sm">
                          {ord.itemsSummary || ord.itemName || 'Commodity Package'}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {ord.memberName || ord.memberId || 'Cooperative Member'} • {ord.quantity || 1} unit(s)
                          {ord.totalAmount ? ` • ₦${Number(ord.totalAmount).toLocaleString()}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!isReady && !isFulfilled && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrderStatus(ord.id, 'Ready for Pickup')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer"
                          >
                            Mark Ready
                          </button>
                        )}
                        {!isFulfilled && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrderStatus(ord.id, 'Fulfilled')}
                            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                          >
                            Mark Fulfilled
                          </button>
                        )}
                        {isFulfilled && (
                          <button
                            type="button"
                            onClick={() => handleUpdateOrderStatus(ord.id, 'Pending')}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold transition cursor-pointer"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            SECTION 5: ITEM REQUESTS (UNSTOCKED MEMBER REQUESTS)
           ==================================================================== */}
        {activeNav === 'requests' && (
          <div className="space-y-5">
            {itemRequests.length === 0 ? (
              <div className="p-12 text-center text-slate-400 bg-white border border-slate-200/90 rounded-2xl">
                No item requests yet.
              </div>
            ) : (
              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden divide-y divide-slate-100">
                {itemRequests.map((req) => (
                  <div key={req.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{req.itemName || req.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {req.memberName || req.memberId} • Requested
                      </p>
                      {req.notes && <p className="text-xs text-slate-400 mt-1">{req.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold px-3 py-1 bg-amber-50 text-[#9c711b] rounded-lg border border-amber-200">
                        {req.status || 'Under review'}
                      </span>
                      {req.status !== 'Stocked' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateRequestStatus(req.id, 'Stocked')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition cursor-pointer"
                        >
                          Mark Stocked
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            SECTION 6: MY PROFILE
           ==================================================================== */}
        {activeNav === 'profile' && <StaffProfile />}

        {/* ====================================================================
            SLIDE-OUT ITEM DETAIL PANEL
           ==================================================================== */}
        {isPanelOpen && activeItem && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex justify-end animate-in fade-in duration-200"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 overflow-y-auto">
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  {isPanelEditing && (
                    <button
                      type="button"
                      onClick={() => setIsPanelEditing(false)}
                      className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 font-bold text-xs flex items-center gap-1 cursor-pointer mr-1"
                    >
                      &larr; Back
                    </button>
                  )}
                  <h2 className="font-headline font-bold text-xl text-slate-900">
                    {isPanelEditing ? 'Edit item' : 'Item details'}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setIsPanelOpen(false)}
                  className="min-h-[40px] min-w-[40px] p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition flex items-center justify-center cursor-pointer"
                  aria-label="Close panel"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Panel Content */}
              <div className="flex-1 p-6 space-y-6">
                {!isPanelEditing ? (
                  <div className="space-y-6">
                    <div className="space-y-4">
                      <div
                        onClick={() =>
                          activeItem.imageUrl && setZoomedPhoto({ url: activeItem.imageUrl, title: activeItem.name })
                        }
                        className={`w-full h-52 sm:h-56 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 flex items-center justify-center relative ${
                          activeItem.imageUrl ? 'cursor-zoom-in' : ''
                        }`}
                      >
                        {activeItem.imageUrl ? (
                          <img src={activeItem.imageUrl} alt={activeItem.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center p-4">
                            <span className="font-headline font-bold text-3xl text-slate-400 block mb-1">
                              {activeItem.name.slice(0, 2).toUpperCase()}
                            </span>
                            <span className="text-xs text-slate-400">No photo uploaded</span>
                          </div>
                        )}
                        {activeItem.imageUrl && (
                          <span className="absolute bottom-3 right-3 px-2.5 py-1 bg-black/60 backdrop-blur-xs text-white text-[11px] font-semibold rounded-lg">
                            Tap to enlarge
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                          {activeItem.category}
                        </span>
                        <h3 className="font-headline font-bold text-2xl text-slate-900 leading-tight">
                          {activeItem.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          Pack size: 1 {activeItem.buyingUnit} holds {activeItem.unitsPerBuyingUnit}{' '}
                          {activeItem.sellingUnit}s
                        </p>
                      </div>

                      {/* Remaining Quantity */}
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                            Remaining
                          </span>
                          <div className="flex items-baseline mt-0.5">
                            <span className="font-headline text-3xl font-extrabold text-slate-900 tabular-nums">
                              {getQuantityRemaining(activeItem).toLocaleString()}
                            </span>
                            <span className="text-sm font-medium text-slate-600 ml-1.5">
                              {activeItem.sellingUnit}s
                            </span>
                          </div>
                        </div>

                        <div>
                          {getQuantityRemaining(activeItem) <= 0 ? (
                            <span className="px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-lg text-xs font-bold inline-flex items-center gap-1">
                              <AlertCircle size={13} />
                              <span>Out of stock</span>
                            </span>
                          ) : isLowStock(activeItem) ? (
                            <span className="px-3 py-1 bg-amber-50 text-[#9c711b] border border-amber-200 rounded-lg text-xs font-bold inline-flex items-center gap-1">
                              <AlertTriangle size={13} />
                              <span>Running low</span>
                            </span>
                          ) : (
                            <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold inline-flex items-center gap-1">
                              <CheckCircle2 size={13} />
                              <span>Plenty</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Shortcuts & Edit button */}
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleShortcutAddStock(activeItem)}
                          className="min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Truck size={16} />
                          <span>Add stock</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleShortcutRecordSale(activeItem)}
                          className="min-h-[44px] px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <ShoppingCart size={16} />
                          <span>Record sale</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsPanelEditing(true)}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Edit3 size={16} />
                        <span>Edit item</span>
                      </button>
                    </div>

                    {/* Specifications List */}
                    <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 text-sm">
                      <div className="p-3.5 bg-white flex justify-between">
                        <span className="text-slate-500">Bought</span>
                        <strong className="font-mono text-slate-800 tabular-nums">
                          {activeItem.quantityBoughtInBuyingUnits} {activeItem.buyingUnit}s ({activeItem.quantityBought}{' '}
                          {activeItem.sellingUnit}s)
                        </strong>
                      </div>

                      <div className="p-3.5 bg-white flex justify-between">
                        <span className="text-slate-500">Sold</span>
                        <strong className="font-mono text-slate-800 tabular-nums">
                          {activeItem.quantitySold} {activeItem.sellingUnit}s
                        </strong>
                      </div>

                      <div className="p-3.5 bg-white flex justify-between">
                        <span className="text-slate-500">Buying price</span>
                        <strong className="font-bold text-slate-800 tabular-nums">
                          ₦{activeItem.buyingPrice.toLocaleString()} / {activeItem.buyingUnit}
                        </strong>
                      </div>

                      <div className="p-3.5 bg-white flex justify-between">
                        <span className="text-slate-500">Selling price</span>
                        <strong className="font-bold text-slate-800 tabular-nums">
                          ₦{activeItem.sellingPrice.toLocaleString()} / {activeItem.sellingUnit}
                        </strong>
                      </div>

                      <div className="p-3.5 bg-white flex justify-between">
                        <span className="text-slate-500">Low-stock level</span>
                        <strong className="font-mono text-slate-800 tabular-nums">
                          {activeItem.lowStockThreshold ?? 10} {activeItem.sellingUnit}s
                        </strong>
                      </div>

                      <div className="p-3.5 bg-white flex justify-between">
                        <span className="text-slate-500">Unit conversion</span>
                        <span className="text-slate-700 font-medium">
                          1 {activeItem.buyingUnit} = {activeItem.unitsPerBuyingUnit} {activeItem.sellingUnit}s
                        </span>
                      </div>
                    </div>

                    {/* Delete Item button */}
                    <div className="pt-4 border-t border-slate-100 text-center">
                      {!showDeleteConfirm ? (
                        <button
                          type="button"
                          onClick={() => setShowDeleteConfirm(true)}
                          className="text-xs text-rose-700 hover:text-rose-800 font-semibold p-2 transition cursor-pointer"
                        >
                          Delete item
                        </button>
                      ) : (
                        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-3">
                          <p className="text-xs text-rose-900 font-bold">
                            Are you sure you want to delete "{activeItem.name}"?
                          </p>
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowDeleteConfirm(false)}
                              className="px-4 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleDeleteItem}
                              className="px-4 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                            >
                              Yes, delete item
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Edit Form Inside Panel */
                  <form onSubmit={handleSavePanelEdit} className="space-y-4">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Item name</label>
                      <input
                        type="text"
                        required
                        value={activeItem.name}
                        onChange={(e) => setActiveItem({ ...activeItem, name: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white focus:border-emerald-700"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Category</label>
                      <select
                        value={activeItem.category}
                        onChange={(e) => setActiveItem({ ...activeItem, category: e.target.value })}
                        className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white cursor-pointer"
                      >
                        {STOCK_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">Product photo</label>
                      <div className="flex items-center gap-3">
                        {activeItem.imageUrl ? (
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <img src={activeItem.imageUrl} alt={activeItem.name} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 text-[11px] shrink-0">
                            None
                          </div>
                        )}
                        <input
                          type="file"
                          ref={editFileInputRef}
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file)
                              handleCompressImage(file, (dataUrl) =>
                                setActiveItem({ ...activeItem, imageUrl: dataUrl })
                              );
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => editFileInputRef.current?.click()}
                          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Camera size={14} />
                          <span>Change photo</span>
                        </button>
                        {activeItem.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setActiveItem({ ...activeItem, imageUrl: '' })}
                            className="px-2.5 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Buying unit</label>
                        <input
                          type="text"
                          required
                          value={activeItem.buyingUnit}
                          onChange={(e) => setActiveItem({ ...activeItem, buyingUnit: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Selling unit</label>
                        <input
                          type="text"
                          required
                          value={activeItem.sellingUnit}
                          onChange={(e) => setActiveItem({ ...activeItem, sellingUnit: e.target.value })}
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Selling units per buying unit</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={activeItem.unitsPerBuyingUnit}
                        onChange={(e) =>
                          setActiveItem({
                            ...activeItem,
                            unitsPerBuyingUnit: Math.max(1, parseInt(e.target.value, 10) || 1),
                          })
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white tabular-nums"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Buying price (₦)</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={activeItem.buyingPrice}
                          onChange={(e) =>
                            setActiveItem({ ...activeItem, buyingPrice: parseFloat(e.target.value) || 0 })
                          }
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white tabular-nums"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Selling price (₦)</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={activeItem.sellingPrice}
                          onChange={(e) =>
                            setActiveItem({ ...activeItem, sellingPrice: parseFloat(e.target.value) || 0 })
                          }
                          className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Low-stock level</label>
                      <input
                        type="number"
                        min="0"
                        value={activeItem.lowStockThreshold ?? 10}
                        onChange={(e) =>
                          setActiveItem({ ...activeItem, lowStockThreshold: parseInt(e.target.value, 10) || 0 })
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:bg-white tabular-nums"
                      />
                    </div>

                    <div className="flex items-center gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsPanelEditing(false)}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 flex-1 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold flex-1 cursor-pointer"
                      >
                        Save changes
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PRINTABLE POS SALE RECEIPT MODAL
           ==================================================================== */}
        {receiptModalSale && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            onClick={() => setReceiptModalSale(null)}
          >
            <div
              id="zimco-pos-receipt"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden"
            >
              {/* Modal Top Bar (hidden on print) */}
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between print:hidden">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Receipt size={15} className="text-emerald-700" />
                  <span>Commodity POS Receipt</span>
                </span>
                <button
                  type="button"
                  onClick={() => setReceiptModalSale(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                  aria-label="Close receipt"
                >
                  <X size={17} />
                </button>
              </div>

              {/* Printable Receipt Body */}
              <div className="p-6 space-y-5 text-slate-900">
                <div className="text-center border-b border-dashed border-slate-300 pb-4 space-y-1.5">
                  <img
                    src={zimcoLogo}
                    alt="ZIMCO Cooperative Society Logo"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 mx-auto rounded-xl object-contain border border-slate-200 bg-white p-1"
                  />
                  <h3 className="font-headline font-extrabold text-base tracking-tight text-slate-900">
                    ZIMCO Cooperative Society
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500">
                    Commodity Store • Official Point-of-Sale Receipt
                  </p>
                </div>

                {/* Receipt Metadata */}
                <div className="grid grid-cols-2 gap-y-2 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Receipt No</span>
                    <span className="font-mono font-bold text-slate-800">{receiptModalSale.id}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block text-[11px]">Date</span>
                    <span className="font-semibold text-slate-800 tabular-nums">{receiptModalSale.date}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Member / Buyer</span>
                    <span className="font-bold text-slate-900 block">{receiptModalSale.memberName}</span>
                    <span className="font-mono text-[11px] text-slate-500">{receiptModalSale.memberId}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 block text-[11px]">Issued By</span>
                    <span className="font-mono font-semibold text-slate-800">{receiptModalSale.recordedBy}</span>
                  </div>
                </div>

                {/* Itemized Lines */}
                <div className="border-t border-b border-dashed border-slate-300 py-3">
                  {receiptModalSale.lineItems && receiptModalSale.lineItems.length > 0 ? (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-slate-400 uppercase text-[10px] border-b border-slate-100">
                          <th className="py-1.5 text-left font-bold">Item</th>
                          <th className="py-1.5 text-center font-bold">Qty</th>
                          <th className="py-1.5 text-right font-bold">Rate</th>
                          <th className="py-1.5 text-right font-bold">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {receiptModalSale.lineItems.map((line, idx) => (
                          <tr key={line.itemId + idx}>
                            <td className="py-2 pr-2 font-semibold text-slate-800">{line.itemName}</td>
                            <td className="py-2 text-center tabular-nums text-slate-600">
                              {line.quantity} {line.sellingUnit}
                            </td>
                            <td className="py-2 text-right tabular-nums text-slate-600">
                              ₦{line.unitPrice.toLocaleString()}
                            </td>
                            <td className="py-2 text-right font-bold tabular-nums text-slate-900">
                              ₦{line.lineTotal.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="space-y-1 text-xs">
                      <span className="text-slate-400 text-[11px] uppercase font-bold block">Items Purchased</span>
                      <p className="font-medium text-slate-800">{receiptModalSale.itemsSummary}</p>
                    </div>
                  )}
                </div>

                {/* Totals & Payment Method */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Payment Method</span>
                    <span className="font-bold text-slate-800">{receiptModalSale.paymentMethod}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Total Amount</span>
                    <span className="font-headline text-xl font-black text-emerald-900 tabular-nums">
                      ₦{receiptModalSale.totalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-dashed border-slate-200 space-y-2">
                  <p className="text-[11px] text-center text-slate-500 font-medium">
                    Thank you for patronizing the ZIMCO Cooperative Store.
                  </p>
                  <div className="grid grid-cols-2 gap-4 pt-3 text-[10px] text-slate-400">
                    <div className="border-t border-slate-300 pt-1 text-center">Store Officer Sign</div>
                    <div className="border-t border-slate-300 pt-1 text-center">Member Sign</div>
                  </div>
                </div>

                {/* Action Buttons (hidden on print) */}
                <div className="flex items-center gap-2.5 pt-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => setReceiptModalSale(null)}
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer size={15} />
                    <span>Print Receipt</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            PRINTABLE STOCK ADDITIONS & RESTOCK LEDGER MODAL
           ==================================================================== */}
        {isAdditionsReportOpen && (
          <div
            id="zimco-stock-additions-backdrop"
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            onClick={() => setIsAdditionsReportOpen(false)}
          >
            <div
              id="zimco-stock-additions-report"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl shadow-2xl"
            >
              {/* Modal Control Bar (hidden on print) */}
              <div className="sticky top-0 z-10 px-5 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
                  <Printer size={15} className="text-emerald-700" />
                  <span>Stock Additions & Restock Ledger</span>
                </span>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={additionsMonthFilter}
                    onChange={(e) => setAdditionsMonthFilter(e.target.value)}
                    aria-label="Filter stock additions by month"
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-emerald-700 cursor-pointer"
                  >
                    <option value="all">All recorded months</option>
                    {availableArrivalMonths.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer size={14} />
                    <span>Print / Save PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsAdditionsReportOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
                    aria-label="Close stock additions report"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Printable Cooperative Accounting Sheet */}
              <div className="p-6 sm:p-8 space-y-6 text-slate-900">
                {/* Official ZIMCO Document Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-emerald-900/20 pb-5">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={zimcoLogo}
                      alt="ZIMCO Cooperative Society Logo"
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
                    />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                        ZIMCO Cooperative Society
                      </p>
                      <h2 className="font-headline font-extrabold text-xl sm:text-2xl text-slate-900 leading-tight">
                        Stock Additions & Restock Ledger
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Commodity Store • Official Inventory Procurement & Receiving Record
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right text-xs space-y-1 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3 shrink-0">
                    <div>
                      <span className="text-slate-400">Generated: </span>
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {new Date().toLocaleString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Generated By: </span>
                      <span className="font-bold text-slate-900">
                        {localStorage.getItem('zimco_name') || 'Stock Officer'}
                      </span>{' '}
                      <span className="font-mono text-slate-500">
                        ({localStorage.getItem('zimco_id') || 'STK-OFFICER'})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Period: </span>
                      <span className="font-semibold text-emerald-900">
                        {additionsMonthFilter === 'all'
                          ? 'All Recorded Additions'
                          : availableArrivalMonths.find((m) => m.value === additionsMonthFilter)?.label ||
                            additionsMonthFilter}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Accounting Table or Clean Empty State */}
                {additionsReportData.rows.length === 0 ? (
                  <div className="py-12 px-6 text-center border border-dashed border-slate-300 rounded-2xl bg-slate-50/70 space-y-2">
                    <Package className="w-10 h-10 mx-auto text-slate-300 stroke-1" />
                    <p className="text-sm font-bold text-slate-700">No stock additions recorded for this period</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Register a new inventory item or log a restock arrival to include procurement entries in this ledger.
                    </p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
                            <th className="py-3 px-3.5 text-left font-bold">Date</th>
                            <th className="py-3 px-3.5 text-left font-bold">Item Name & SKU / Code</th>
                            <th className="py-3 px-3.5 text-left font-bold">Quantity Added</th>
                            <th className="py-3 px-3.5 text-right font-bold">Unit Cost (₦)</th>
                            <th className="py-3 px-3.5 text-right font-bold">Total Amount (₦)</th>
                            <th className="py-3 px-3.5 text-left font-bold">Supplier / Reference</th>
                            <th className="py-3 px-3.5 text-left font-bold">Recorded By</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80">
                          {additionsReportData.rows.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/60">
                              <td className="py-3 px-3.5 whitespace-nowrap font-medium text-slate-700 tabular-nums">
                                {row.date}
                              </td>
                              <td className="py-3 px-3.5">
                                <p className="font-bold text-slate-900">{row.itemName}</p>
                                <p className="font-mono text-[10px] text-slate-500">{row.skuCode}</p>
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap tabular-nums">
                                <span className="font-bold text-emerald-900">
                                  +{row.quantityAddedInBuyingUnits} {row.buyingUnit}
                                  {row.quantityAddedInBuyingUnits === 1 ? '' : 's'}
                                </span>
                                <span className="block text-[10px] text-slate-500">
                                  ({row.quantityAddedInSellingUnits.toLocaleString()} {row.sellingUnit}s)
                                </span>
                              </td>
                              <td className="py-3 px-3.5 text-right whitespace-nowrap font-mono text-slate-700 tabular-nums">
                                ₦
                                {row.unitCost.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </td>
                              <td className="py-3 px-3.5 text-right whitespace-nowrap font-mono font-bold text-slate-900 tabular-nums">
                                ₦
                                {row.totalAmount.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </td>
                              <td className="py-3 px-3.5 text-slate-600 max-w-[200px]">
                                <span className="block truncate" title={row.supplierRef}>
                                  {row.supplierRef}
                                </span>
                              </td>
                              <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-700">
                                {row.recordedBy}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-emerald-50/80 border-t-2 border-emerald-900/20 font-bold text-slate-900">
                            <td
                              colSpan={2}
                              className="py-3.5 px-3.5 text-left uppercase tracking-wider text-[11px] text-emerald-950"
                            >
                              Summary Totals ({additionsReportData.rows.length} entr
                              {additionsReportData.rows.length === 1 ? 'y' : 'ies'})
                            </td>
                            <td className="py-3.5 px-3.5 whitespace-nowrap tabular-nums text-emerald-900">
                              {additionsReportData.totalBuyingUnits.toLocaleString()} buying units
                              <span className="block text-[10px] font-semibold text-slate-600">
                                ({additionsReportData.totalSellingUnits.toLocaleString()} retail units)
                              </span>
                            </td>
                            <td className="py-3.5 px-3.5 text-right text-[11px] text-slate-500 uppercase">
                              Grand Total
                            </td>
                            <td className="py-3.5 px-3.5 text-right whitespace-nowrap font-mono text-sm font-black text-emerald-950 tabular-nums">
                              ₦
                              {additionsReportData.grandTotalAmount.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                            <td colSpan={2} className="py-3.5 px-3.5" />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {/* Audit Sign-Off Footer */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6 border-t border-slate-200 text-xs text-slate-600">
                  <div className="space-y-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Prepared By (Store Officer)
                    </p>
                    <div className="border-b border-slate-400 h-6" />
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Name &amp; Signature</span>
                      <span>Date: _______________</span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Verified By (Internal Audit / Manager)
                    </p>
                    <div className="border-b border-slate-400 h-6" />
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Name &amp; Signature</span>
                      <span>Date: _______________</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Photo Zoom Lightbox */}
        {zoomedPhoto && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
            onClick={() => setZoomedPhoto(null)}
          >
            <div className="max-w-2xl max-h-[85vh] relative" onClick={(e) => e.stopPropagation()}>
              <img
                src={zoomedPhoto.url}
                alt={zoomedPhoto.title}
                className="max-h-[80vh] max-w-full rounded-2xl shadow-2xl object-contain bg-white"
              />
              <p className="text-white text-center font-bold text-sm mt-3">{zoomedPhoto.title}</p>
              <button
                type="button"
                onClick={() => setZoomedPhoto(null)}
                className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-slate-800 flex items-center justify-center shadow-md hover:bg-slate-100 cursor-pointer"
                aria-label="Close photo preview"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}