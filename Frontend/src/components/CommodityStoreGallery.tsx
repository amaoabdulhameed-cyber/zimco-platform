import React, { useState } from 'react';
import { 
  StorePhoto, 
  ZIMCO_STORE_PHOTOS 
} from '../data/storePhotos';
import { 
  Package, 
  ShoppingBag, 
  CheckCircle2, 
  Maximize2, 
  X, 
  Layers, 
  MapPin, 
  Sparkles 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CommodityStoreGalleryProps {
  layout?: 'featured' | 'compact' | 'grid';
  showHeading?: boolean;
}

export default function CommodityStoreGallery({
  layout = 'featured',
  showHeading = true
}: CommodityStoreGalleryProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<StorePhoto>(ZIMCO_STORE_PHOTOS[0]);
  const [lightboxPhoto, setLightboxPhoto] = useState<StorePhoto | null>(null);

  return (
    <div className="w-full">
      {showHeading && (
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-3">
              <MapPin size={12} />
              <span>ZIMCO On-Site Commodity Store</span>
            </div>
            <h2 className="font-headline text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              Real store shelves. Real wholesale savings.
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl leading-relaxed">
              Every month, members access staple foodstuffs, provisions, and cooking oils directly from our cooperative store—procured in bulk and deducted smoothly via payroll.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 bg-slate-100 px-3 py-2 rounded-xl">
            <Package size={14} className="text-emerald-700" />
            <span>Photographed on-site at ZIMCO Store</span>
          </div>
        </div>
      )}

      {layout === 'featured' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Main Featured Photo */}
          <div className="lg:col-span-7">
            <div className="relative rounded-3xl overflow-hidden border border-slate-200 bg-slate-900 shadow-md group">
              <img 
                src={selectedPhoto.src} 
                alt={selectedPhoto.alt}
                referrerPolicy="no-referrer"
                className="w-full h-[320px] sm:h-[400px] md:h-[440px] object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <span className="text-[11px] uppercase tracking-wider font-extrabold text-emerald-300">
                  {selectedPhoto.category}
                </span>
                <h3 className="text-lg sm:text-xl font-bold font-headline mt-1">
                  {selectedPhoto.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-lg leading-relaxed">
                  {selectedPhoto.description}
                </p>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(selectedPhoto)}
                  className="mt-4 self-start inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 backdrop-blur-md rounded-xl text-xs font-bold text-white transition cursor-pointer"
                >
                  <Maximize2 size={13} />
                  <span>Enlarge Store View</span>
                </button>
              </div>
            </div>
          </div>

          {/* Thumbnails & Store Highlights */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {ZIMCO_STORE_PHOTOS.map((photo) => {
                const isSelected = selectedPhoto.id === photo.id;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setSelectedPhoto(photo)}
                    className={`relative rounded-2xl overflow-hidden border text-left transition cursor-pointer p-1.5 ${
                      isSelected 
                        ? 'border-emerald-600 bg-emerald-50/50 shadow-sm ring-2 ring-emerald-500/20' 
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="h-24 sm:h-28 rounded-xl overflow-hidden bg-slate-100">
                      <img 
                        src={photo.src} 
                        alt={photo.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-2">
                      <p className="text-[11px] font-bold text-slate-900 truncate">
                        {photo.title}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {photo.category}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Member Store Benefits List */}
            <div className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/60 space-y-3">
              <span className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                <ShoppingBag size={14} /> Member Commodity Privileges
              </span>
              <ul className="space-y-2 text-xs text-on-surface-variant font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  <span>Direct supplier procurement — <strong>Mama Gold</strong>, <strong>Golden Penny</strong>, <strong>Laziz</strong>, <strong>Good Mama</strong>.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  <span>Palm & vegetable oils decanted and sold transparently by the litre.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  <span>Convenient monthly salary deductions with 0% credit markup.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {layout === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ZIMCO_STORE_PHOTOS.map((photo) => (
            <div 
              key={photo.id}
              className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-xs flex flex-col group hover:border-slate-300 transition"
            >
              <div className="relative h-48 overflow-hidden bg-slate-100">
                <img 
                  src={photo.src} 
                  alt={photo.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  className="absolute bottom-2 right-2 p-1.5 bg-slate-900/70 hover:bg-slate-900 text-white rounded-lg backdrop-blur-xs transition cursor-pointer"
                  title="View full image"
                >
                  <Maximize2 size={13} />
                </button>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">
                    {photo.category}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 mt-1 leading-snug">
                    {photo.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                    {photo.description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxPhoto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl overflow-hidden max-w-4xl w-full border border-slate-800 shadow-2xl flex flex-col"
            >
              <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-emerald-400">
                    {lightboxPhoto.category}
                  </span>
                  <h3 className="text-sm font-bold">{lightboxPhoto.title}</h3>
                </div>
                <button
                  onClick={() => setLightboxPhoto(null)}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-full text-slate-300 hover:text-white transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="bg-slate-950 flex items-center justify-center max-h-[70vh] overflow-hidden">
                <img 
                  src={lightboxPhoto.src} 
                  alt={lightboxPhoto.alt}
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] w-auto object-contain"
                />
              </div>
              <div className="p-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                <p className="max-w-xl">{lightboxPhoto.description}</p>
                <span className="text-[11px] font-bold text-emerald-800">
                  ZIMCO Co-op Store Physical Inventory
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
