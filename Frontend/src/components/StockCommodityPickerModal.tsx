import React, { useState, useMemo } from 'react';
import { 
  X, 
  Search, 
  ShoppingCart, 
  AlertTriangle, 
  Plus, 
  Minus, 
  Check, 
  Package, 
  Image as ImageIcon 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { StockItem, getQuantityRemaining } from '../lib/stockService';

interface StockCommodityPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockItems: StockItem[];
  memberName?: string;
  onApply: (selectedItems: { item: StockItem; units: number; subtotal: number }[], totalAmount: number) => void;
}

export default function StockCommodityPickerModal({
  isOpen,
  onClose,
  stockItems,
  memberName,
  onApply
}: StockCommodityPickerModalProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedUnits, setSelectedUnits] = useState<{ [itemId: string]: number }>({});
  const [allowOverStock, setAllowOverStock] = useState(false);

  // Group categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    stockItems.forEach(item => {
      if (item.category) set.add(item.category);
    });
    return ['All', ...Array.from(set)];
  }, [stockItems]);

  const filteredItems = useMemo(() => {
    return stockItems.filter(item => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch = !search.trim() || 
        item.name.toLowerCase().includes(search.toLowerCase()) || 
        (item.category && item.category.toLowerCase().includes(search.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [stockItems, selectedCategory, search]);

  const cartSummary = useMemo(() => {
    let total = 0;
    let hasOverStock = false;
    const itemsList: { item: StockItem; units: number; subtotal: number; isOver: boolean }[] = [];

    (Object.entries(selectedUnits) as [string, number][]).forEach(([id, rawUnits]) => {
      const units = Number(rawUnits);
      const item = stockItems.find(i => i.id === id);
      if (item && units > 0) {
        const subtotal = units * item.sellingPrice;
        total += subtotal;
        const remaining = getQuantityRemaining(item);
        const isOver = units > remaining;
        if (isOver) hasOverStock = true;
        itemsList.push({ item, units, subtotal, isOver });
      }
    });

    return { total, hasOverStock, itemsList };
  }, [selectedUnits, stockItems]);

  const handleUnitChange = (itemId: string, delta: number) => {
    setSelectedUnits(prev => {
      const current = prev[itemId] || 0;
      const nextVal = Math.max(0, current + delta);
      const next = { ...prev };
      if (nextVal === 0) {
        delete next[itemId];
      } else {
        next[itemId] = nextVal;
      }
      return next;
    });
  };

  const handleDirectUnitInput = (itemId: string, val: number) => {
    const safeVal = Math.max(0, isNaN(val) ? 0 : val);
    setSelectedUnits(prev => {
      const next = { ...prev };
      if (safeVal === 0) {
        delete next[itemId];
      } else {
        next[itemId] = safeVal;
      }
      return next;
    });
  };

  const handleConfirm = () => {
    if (cartSummary.itemsList.length === 0) return;
    if (cartSummary.hasOverStock && !allowOverStock) {
      return;
    }
    onApply(
      cartSummary.itemsList.map(i => ({ item: i.item, units: i.units, subtotal: i.subtotal })),
      cartSummary.total
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <motion.div 
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-emerald-100 text-emerald-800 rounded-xl">
                <Package size={18} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Select Commodities for Member</h2>
                <p className="text-xs text-slate-500">
                  {memberName ? `Assigning purchased goods to ${memberName}` : 'Assign goods to member commodity deduction'}
                </p>
              </div>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search & Categories Bar */}
        <div className="p-4 border-b border-slate-100 bg-white flex flex-col sm:flex-row items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Search store inventory..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto w-full pb-1 sm:pb-0 custom-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === cat 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Content: Stock Grid & Cart Drawer */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left / Center: Available Stock Items */}
          <div className="md:col-span-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredItems.length === 0 ? (
                <div className="col-span-2 py-12 text-center text-slate-400">
                  <Package className="mx-auto text-slate-300 mb-2" size={32} />
                  <p className="font-semibold text-sm">No stock items match your search.</p>
                </div>
              ) : (
                filteredItems.map(item => {
                  const remaining = getQuantityRemaining(item);
                  const selectedCount = selectedUnits[item.id] || 0;
                  const isLow = remaining > 0 && remaining <= 5;
                  const isOut = remaining <= 0;

                  return (
                    <div 
                      key={item.id} 
                      className={`p-3.5 rounded-2xl border transition flex flex-col justify-between ${
                        selectedCount > 0 
                          ? 'border-emerald-500 bg-emerald-50/20' 
                          : 'border-slate-150 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200/60 overflow-hidden flex items-center justify-center shrink-0">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon className="text-slate-300" size={20} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider block truncate">
                            {item.category || 'General'}
                          </span>
                          <h4 className="text-xs font-bold text-slate-900 truncate" title={item.name}>
                            {item.name}
                          </h4>
                          <p className="text-xs font-black text-emerald-700 mt-0.5 font-mono">
                            ₦{item.sellingPrice.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">/ {item.sellingUnit}</span>
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                        <span className={`text-[10px] font-bold ${
                          isOut ? 'text-rose-600' : isLow ? 'text-amber-600' : 'text-slate-500'
                        }`}>
                          {isOut ? '0 left in store' : `${remaining} ${item.sellingUnit} left`}
                        </span>

                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => handleUnitChange(item.id, -1)}
                            disabled={selectedCount === 0}
                            className="p-1 rounded-lg hover:bg-white text-slate-600 disabled:opacity-30 transition cursor-pointer"
                          >
                            <Minus size={12} />
                          </button>
                          <input 
                            type="number"
                            value={selectedCount === 0 ? '' : selectedCount}
                            placeholder="0"
                            onChange={(e) => handleDirectUnitInput(item.id, parseInt(e.target.value) || 0)}
                            className="w-10 text-center text-xs font-bold font-mono bg-transparent outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleUnitChange(item.id, 1)}
                            className="p-1 rounded-lg hover:bg-white text-emerald-700 transition cursor-pointer"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Selected Cart Summary */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-150 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <span className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <ShoppingCart size={14} /> Selected Goods
                </span>
                <span className="text-xs font-bold text-slate-500">{cartSummary.itemsList.length} items</span>
              </div>

              <div className="mt-3 space-y-2.5 max-h-64 overflow-y-auto custom-scrollbar">
                {cartSummary.itemsList.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center italic">
                    Use the [+] controls on the items to pick goods for this deduction.
                  </p>
                ) : (
                  cartSummary.itemsList.map(({ item, units, subtotal, isOver }) => (
                    <div key={item.id} className="bg-white p-2.5 rounded-xl border border-slate-200/80 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 truncate pr-2">{item.name}</span>
                        <span className="font-mono font-bold text-slate-900 shrink-0">₦{subtotal.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                        <span>{units} {item.sellingUnit} × ₦{item.sellingPrice.toLocaleString()}</span>
                        {isOver && (
                          <span className="text-amber-600 font-bold flex items-center gap-0.5">
                            <AlertTriangle size={10} /> Exceeds stock
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Total & Warnings */}
            <div className="mt-4 pt-3 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Total Commodity Amount</span>
                <span className="text-lg font-black text-emerald-800 font-mono">
                  ₦{cartSummary.total.toLocaleString()}
                </span>
              </div>

              {cartSummary.hasOverStock && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                  <p className="text-[11px] font-semibold text-amber-800 leading-snug">
                    ⚠️ One or more items exceed current store stock. You can still apply if shipment is arriving.
                  </p>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="checkbox"
                      checked={allowOverStock}
                      onChange={(e) => setAllowOverStock(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-[10px] font-bold text-amber-900 uppercase">Override Stock Warning</span>
                  </label>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={cartSummary.itemsList.length === 0 || (cartSummary.hasOverStock && !allowOverStock)}
                  className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-xl text-xs font-black uppercase tracking-wider transition shadow cursor-pointer disabled:cursor-not-allowed"
                >
                  Apply ₦{cartSummary.total.toLocaleString()}
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
