import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  X,
  Package,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ArrowLeft,
  Tag,
} from 'lucide-react';
import {
  fetchStockItems,
  recordCommoditySale,
  getQuantityRemaining,
  isLowStock,
  STOCK_CATEGORIES,
  StockItem,
} from '../../lib/stockService';
import { apiClient } from '../../lib/apiClient';

export interface CommodityCartItem {
  item: StockItem;
  quantity: number;
}

interface MemberCommodityStoreViewProps {
  memberData: any;
  cart: CommodityCartItem[];
  setCart: React.Dispatch<React.SetStateAction<CommodityCartItem[]>>;
  isBalancesHidden?: boolean;
  onBackToOverview: () => void;
}

const STORAGE_KEYS = {
  COMMODITY_ORDERS: 'zimco_store_commodity_orders_v1',
} as const;

export const MemberCommodityStoreView: React.FC<MemberCommodityStoreViewProps> = ({
  memberData,
  cart,
  setCart,
  isBalancesHidden = false,
  onBackToOverview,
}) => {
  const [items, setItems] = useState<StockItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [orderFeedback, setOrderFeedback] = useState<{
    status: 'idle' | 'submitting' | 'success' | 'error';
    message?: string;
    reference?: string;
  }>({ status: 'idle' });
  const [recentOrders, setRecentOrders] = useState<
    Array<{
      reference: string;
      createdAt: string;
      totalAmount: number;
      itemCount: number;
      itemsSummary: string;
    }>
  >([]);

  const memberId =
    memberData?.id || localStorage.getItem('zimco_id') || 'ZIM-MEMBER';
  const memberName =
    memberData?.fullName ||
    memberData?.name ||
    localStorage.getItem('zimco_name') ||
    'Cooperative Member';

  const cpBalance = Number(
    memberData?.commodityPurchase ?? memberData?.commoditySavings ?? 0
  );

  const loadStock = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fetched = await fetchStockItems();
      setItems(Array.isArray(fetched) ? fetched : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load cooperative commodity inventory.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStock();

    const handleStoreUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (
        !detail ||
        detail === 'stockItems' ||
        detail === 'all' ||
        detail?.collection === 'stockItems'
      ) {
        loadStock();
      }
    };
    window.addEventListener('zimco:store-updated', handleStoreUpdate);
    return () => window.removeEventListener('zimco:store-updated', handleStoreUpdate);
  }, []);

  const formatCurrency = (val: number, allowHide = false) => {
    if (allowHide && isBalancesHidden) return '₦ ••••••';
    return `₦${Number(val || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const categories = useMemo(() => {
    const present = Array.from(new Set(items.map((i) => i.category).filter(Boolean)));
    const combined = Array.from(new Set([...STOCK_CATEGORIES, ...present]));
    return ['All', ...combined];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [items, selectedCategory, searchQuery]);

  const getItemStepperQty = (itemId: string) => quantities[itemId] ?? 1;

  const updateStepperQty = (itemId: string, nextQty: number, maxAvailable: number) => {
    const clamped = Math.max(1, Math.min(nextQty, Math.max(1, maxAvailable)));
    setQuantities((prev) => ({ ...prev, [itemId]: clamped }));
  };

  const handleAddToCart = (item: StockItem) => {
    const available = getQuantityRemaining(item);
    if (available <= 0) return;

    const addQty = Math.min(getItemStepperQty(item.id), available);
    setOrderFeedback({ status: 'idle' });

    setCart((prev) => {
      const existing = prev.find((entry) => entry.item.id === item.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + addQty, available);
        return prev.map((entry) =>
          entry.item.id === item.id ? { ...entry, quantity: nextQty } : entry
        );
      }
      return [...prev, { item, quantity: addQty }];
    });

    setIsCartOpen(true);
  };

  const handleUpdateCartQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((entry) => {
          if (entry.item.id !== itemId) return entry;
          const available = getQuantityRemaining(entry.item);
          const nextQty = Math.min(available, entry.quantity + delta);
          return { ...entry, quantity: nextQty };
        })
        .filter((entry) => entry.quantity > 0)
    );
  };

  const handleRemoveFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((entry) => entry.item.id !== itemId));
  };

  const totalCartUnits = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const totalCartAmount = useMemo(
    () =>
      cart.reduce(
        (sum, entry) => sum + entry.quantity * Number(entry.item.sellingPrice || 0),
        0
      ),
    [cart]
  );

  const projectedCpBalance = cpBalance - totalCartAmount;
  const usesOverdraft = projectedCpBalance < 0;

  const handleSubmitOrder = async () => {
    if (cart.length === 0) return;

    setOrderFeedback({ status: 'submitting' });

    try {
      const refCode = `CMD-${new Date().getFullYear()}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;
      const summaryText = cart
        .map((c) => `${c.quantity}× ${c.item.name}`)
        .join(', ');

      // Persist stock deduction in FastAPI backend (/api/stock/{id}/sale)
      for (const entry of cart) {
        await recordCommoditySale(
          entry.item.id,
          entry.quantity,
          memberId,
          memberName
        );
      }

      // Queue order in StockManagement Orders tab
      try {
        const rawOrders = localStorage.getItem(STORAGE_KEYS.COMMODITY_ORDERS);
        const existingOrders = rawOrders ? JSON.parse(rawOrders) : [];
        const nextOrders = [
          {
            id: refCode,
            memberId,
            memberName,
            itemsSummary: summaryText,
            quantity: totalCartUnits,
            totalAmount: totalCartAmount,
            paymentMethod: 'Commodity Purchase Balance (CP)',
            status: 'Pending',
            createdAt: new Date().toISOString(),
          },
          ...(Array.isArray(existingOrders) ? existingOrders : []),
        ];
        localStorage.setItem(
          STORAGE_KEYS.COMMODITY_ORDERS,
          JSON.stringify(nextOrders)
        );
        window.dispatchEvent(
          new CustomEvent('zimco:store-updated', {
            detail: { collection: 'commodityOrders' },
          })
        );
      } catch {
        // Non-blocking queue update
      }

      // Log audit event in PostgreSQL
      try {
        await apiClient.audit.log({
          action: 'MEMBER_COMMODITY_ORDER',
          memberId,
          details: `Order ${refCode} placed by ${memberName} — ${formatCurrency(
            totalCartAmount
          )} (${summaryText})`,
        });
      } catch {
        // Non-blocking audit
      }

      setRecentOrders((prev) => [
        {
          reference: refCode,
          createdAt: new Date().toLocaleString(),
          totalAmount: totalCartAmount,
          itemCount: totalCartUnits,
          itemsSummary: summaryText,
        },
        ...prev,
      ]);

      // Update cached member CP balance immediately so negative overdraft reflects in UI
      try {
        const nextCp = cpBalance - totalCartAmount;
        if (memberData) {
          memberData.commodityPurchase = nextCp;
          memberData.commoditySavings = nextCp;
        }
        const rawCached = localStorage.getItem('zimco_cached_member_data');
        if (rawCached) {
          const parsed = JSON.parse(rawCached);
          parsed.commodityPurchase = nextCp;
          parsed.commoditySavings = nextCp;
          if (parsed.savings) {
            parsed.savings.commodity_purchase_balance = nextCp;
          }
          localStorage.setItem('zimco_cached_member_data', JSON.stringify(parsed));
        }
        window.dispatchEvent(new CustomEvent('zimco:store-updated', { detail: 'members' }));
      } catch {
        // Non-blocking cache sync
      }

      setCart([]);
      await loadStock();
      setOrderFeedback({
        status: 'success',
        reference: refCode,
        message:
          cpBalance - totalCartAmount < 0
            ? `Commodity order (${refCode}) submitted for ${formatCurrency(
                totalCartAmount
              )}. Your CP account is now in overdraft (${formatCurrency(
                cpBalance - totalCartAmount
              )}), to be settled automatically from future Bursary payroll deductions.`
            : `Commodity order (${refCode}) submitted against your CP balance for ${formatCurrency(
                totalCartAmount
              )}.`,
      });
    } catch (err: any) {
      setOrderFeedback({
        status: 'error',
        message: err?.message || 'Unable to submit commodity order.',
      });
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Breadcrumb & Cart Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold border border-outline-variant/50 transition cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Overview</span>
          </button>
          <span className="text-xs text-on-surface-variant">/</span>
          <span className="text-xs font-bold text-on-surface">Commodity Storefront</span>
        </div>

        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition shadow-xs cursor-pointer self-start sm:self-auto"
        >
          <ShoppingCart size={16} />
          <span>Order Cart</span>
          <span className="px-2 py-0.5 rounded-md bg-on-primary/20 font-mono text-[11px]">
            {totalCartUnits}
          </span>
        </button>
      </div>

      {/* Store Header & CP Wallet Strip */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-primary-container text-on-primary-container text-[10px] font-bold uppercase tracking-wider">
              Member Commodity Store
            </span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
            Cooperative Commodity Storefront
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant max-w-2xl">
            Browse verified society foodstuff, household provisions, and bulk staples. Orders settle directly from your Commodity Purchase (CP) allocation.
          </p>
        </div>

        <div className="bg-surface-container-low border border-outline-variant/50 rounded-2xl px-5 py-4 shrink-0 min-w-[250px]">
          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">
            {cpBalance < 0 ? 'CP Overdraft Balance' : 'Available CP Balance'}
          </span>
          <p
            className={`font-headline text-2xl font-extrabold font-mono tabular-nums mt-1 ${
              cpBalance < 0 ? 'text-amber-700' : 'text-primary'
            }`}
          >
            {formatCurrency(cpBalance, true)}
          </p>
          <span className="text-[11px] text-on-surface-variant block mt-1">
            {cpBalance < 0
              ? 'Overdraft active • Settled via Bursary deduction'
              : 'Commodity Purchase Account (CP) • Overdraft enabled'}
          </span>
        </div>
      </div>

      {/* Search & Category Filters */}
      <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search rice, cooking oil, provisions, detergents..."
              className="w-full bg-surface-container-low border border-outline-variant/60 rounded-xl pl-10 pr-8 py-2.5 text-xs text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface cursor-pointer"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={loadStock}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant/60 text-xs font-bold transition cursor-pointer"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh Inventory</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-outline-variant/50'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-error-container/80 border border-error/30 text-on-error-container rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle size={16} className="text-error shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Failed to load storefront inventory</p>
              <p className="opacity-90 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadStock}
            className="px-3.5 py-1.5 rounded-xl bg-error text-on-error text-xs font-bold hover:opacity-90 transition cursor-pointer self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {/* Product Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-surface-container-lowest border border-outline-variant/50 rounded-2xl p-4 animate-pulse space-y-3"
            >
              <div className="h-36 w-full bg-surface-container rounded-xl" />
              <div className="h-4 w-3/4 bg-surface-container-high rounded" />
              <div className="h-6 w-1/2 bg-surface-container-high rounded" />
              <div className="h-9 w-full bg-surface-container-low rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-surface-container-lowest border border-dashed border-outline-variant/70 rounded-2xl p-10 text-center space-y-2">
          <Package size={32} className="mx-auto text-on-surface-variant opacity-60" />
          <h3 className="font-headline font-bold text-base text-on-surface">
            No Commodities Available
          </h3>
          <p className="text-xs text-on-surface-variant max-w-md mx-auto">
            {items.length === 0
              ? 'No commodity stock has been published to the cooperative store yet. Check back after the next supply arrival.'
              : 'No items match your active search or category filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const remaining = getQuantityRemaining(item);
            const low = isLowStock(item);
            const outOfStock = remaining <= 0;
            const qty = getItemStepperQty(item.id);
            const showFallbackIcon = !item.imageUrl || brokenImages[item.id];

            return (
              <div
                key={item.id}
                className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-4 shadow-xs hover:border-primary/40 transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Product Visual */}
                  <div className="relative h-40 w-full rounded-xl bg-surface-container-low border border-outline-variant/40 overflow-hidden flex items-center justify-center">
                    {showFallbackIcon ? (
                      <div className="flex flex-col items-center gap-1.5 text-on-surface-variant/60">
                        <ShoppingBag size={30} />
                        <span className="text-[10px] font-semibold uppercase tracking-wider">
                          {item.category}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    )}

                    {/* Stock Badge */}
                    <span
                      className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold border shadow-xs ${
                        outOfStock
                          ? 'bg-rose-100 text-rose-900 border-rose-200'
                          : low
                          ? 'bg-amber-100 text-amber-900 border-amber-200'
                          : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                      }`}
                    >
                      {outOfStock
                        ? 'Out of Stock'
                        : low
                        ? `Low Stock: ${remaining} ${item.sellingUnit}`
                        : `${remaining} ${item.sellingUnit}s left`}
                    </span>
                  </div>

                  {/* Details */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-primary uppercase tracking-wider">
                      <Tag size={11} />
                      <span>{item.category}</span>
                    </div>
                    <h3 className="font-headline font-bold text-base text-on-surface line-clamp-2">
                      {item.name}
                    </h3>
                    <div className="flex items-baseline gap-1.5 pt-1">
                      <span className="font-headline text-xl font-extrabold text-primary font-mono tabular-nums">
                        {formatCurrency(item.sellingPrice)}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        / {item.sellingUnit}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quantity Stepper & Add to Cart */}
                <div className="pt-3 border-t border-outline-variant/40 flex items-center gap-2.5">
                  <div className="flex items-center border border-outline-variant/60 rounded-xl bg-surface-container-low overflow-hidden">
                    <button
                      type="button"
                      disabled={outOfStock || qty <= 1}
                      onClick={() => updateStepperQty(item.id, qty - 1, remaining)}
                      className="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container disabled:opacity-40 cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="px-2.5 text-xs font-mono font-bold text-on-surface min-w-[28px] text-center">
                      {outOfStock ? 0 : qty}
                    </span>
                    <button
                      type="button"
                      disabled={outOfStock || qty >= remaining}
                      onClick={() => updateStepperQty(item.id, qty + 1, remaining)}
                      className="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container disabled:opacity-40 cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => handleAddToCart(item)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <ShoppingCart size={14} />
                    <span>{outOfStock ? 'Unavailable' : 'Add to Cart'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Submitted Orders in Session */}
      {recentOrders.length > 0 && (
        <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 shadow-xs space-y-3">
          <h2 className="font-headline font-bold text-base text-on-surface">
            Recent Commodity Orders (This Session)
          </h2>
          <div className="divide-y divide-outline-variant/30">
            {recentOrders.map((ord) => (
              <div
                key={ord.reference}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-on-surface">
                    {ord.reference} • {ord.itemCount} unit(s)
                  </p>
                  <p className="text-on-surface-variant mt-0.5">{ord.itemsSummary}</p>
                </div>
                <div className="sm:text-right">
                  <p className="font-mono font-bold text-primary">
                    {formatCurrency(ord.totalAmount)}
                  </p>
                  <p className="text-[10px] text-on-surface-variant">{ord.createdAt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Slide-Over Order Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <div className="w-full max-w-md bg-surface-container-lowest h-full shadow-2xl border-l border-outline-variant/60 flex flex-col">
            {/* Drawer Header */}
            <div className="p-5 border-b border-outline-variant/50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <ShoppingCart size={18} />
                </div>
                <div>
                  <h2 className="font-headline font-bold text-base text-on-surface">
                    Commodity Order Cart
                  </h2>
                  <p className="text-[11px] text-on-surface-variant">
                    {totalCartUnits} item(s) selected
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
                aria-label="Close order cart"
              >
                <X size={18} />
              </button>
            </div>

            {/* Cart Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
              {orderFeedback.status === 'success' && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 size={16} className="text-emerald-700" />
                    <span>Order Prepared</span>
                  </div>
                  <p className="leading-relaxed">{orderFeedback.message}</p>
                </div>
              )}

              {orderFeedback.status === 'error' && (
                <div className="p-3.5 rounded-xl bg-error-container text-on-error-container text-xs flex items-start gap-2">
                  <AlertTriangle size={15} className="text-error shrink-0 mt-0.5" />
                  <span>{orderFeedback.message}</span>
                </div>
              )}

              {cart.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <ShoppingBag
                    size={32}
                    className="mx-auto text-on-surface-variant opacity-50"
                  />
                  <p className="text-sm font-bold text-on-surface">Your cart is empty</p>
                  <p className="text-xs text-on-surface-variant">
                    Add commodities from the storefront to review and submit via your CP balance.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map(({ item, quantity }) => {
                    const available = getQuantityRemaining(item);
                    const lineTotal = quantity * Number(item.sellingPrice || 0);
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/50 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-on-surface">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-on-surface-variant font-mono">
                              {formatCurrency(item.sellingPrice)} / {item.sellingUnit}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFromCart(item.id)}
                            className="p-1 text-on-surface-variant hover:text-error cursor-pointer"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center border border-outline-variant/60 rounded-lg bg-surface-container-lowest">
                            <button
                              type="button"
                              onClick={() => handleUpdateCartQty(item.id, -1)}
                              className="px-2 py-1 text-on-surface-variant hover:text-on-surface cursor-pointer"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="px-2.5 text-xs font-mono font-bold">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              disabled={quantity >= available}
                              onClick={() => handleUpdateCartQty(item.id, 1)}
                              className="px-2 py-1 text-on-surface-variant hover:text-on-surface disabled:opacity-40 cursor-pointer"
                            >
                              <Plus size={12} />
                            </button>
                          </div>

                          <span className="font-mono font-bold text-xs text-primary">
                            {formatCurrency(lineTotal)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cart Footer */}
            <div className="p-5 border-t border-outline-variant/50 bg-surface-container-low space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-on-surface-variant">
                  <span>Current CP Balance</span>
                  <span className="font-mono font-bold text-on-surface">
                    {formatCurrency(cpBalance, true)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-on-surface pt-1 border-t border-outline-variant/40">
                  <span>Order Total</span>
                  <span className="font-mono text-primary">
                    {formatCurrency(totalCartAmount)}
                  </span>
                </div>
                {cart.length > 0 && (
                  <div className="flex justify-between text-xs pt-1 text-on-surface-variant">
                    <span>Projected Post-Order CP Balance</span>
                    <span
                      className={`font-mono font-bold ${
                        usesOverdraft ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(projectedCpBalance, true)}
                    </span>
                  </div>
                )}
              </div>

              {usesOverdraft && cart.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-900 leading-relaxed">
                  <strong>CP Overdraft Notice:</strong> This order exceeds your current CP balance and will record a negative CP balance of{' '}
                  <span className="font-mono font-bold">{formatCurrency(projectedCpBalance)}</span>, which will be recovered automatically from your Bursary payroll deductions.
                </div>
              )}

              <button
                type="button"
                disabled={
                  cart.length === 0 ||
                  orderFeedback.status === 'submitting'
                }
                onClick={handleSubmitOrder}
                className="w-full py-3 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {orderFeedback.status === 'submitting'
                  ? 'Submitting Order...'
                  : usesOverdraft
                  ? 'Submit Order (CP Overdraft)'
                  : 'Submit Order via CP Balance'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
