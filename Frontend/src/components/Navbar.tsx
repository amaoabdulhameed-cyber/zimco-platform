import React, { useState, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { 
  Menu, 
  X, 
  Landmark, 
  ShieldCheck, 
  ChevronDown, 
  ArrowRight,
  PhoneCall
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoginHovered, setIsLoginHovered] = useState(false);
  const loginTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const location = useLocation();

  const handleLoginMouseEnter = () => {
    if (loginTimeoutRef.current) clearTimeout(loginTimeoutRef.current);
    setIsLoginHovered(true);
  };

  const handleLoginMouseLeave = () => {
    loginTimeoutRef.current = setTimeout(() => {
      setIsLoginHovered(false);
    }, 150);
  };

  return (
    <nav className="fixed top-0 w-full z-50 bg-white/90 backdrop-blur-xl shadow-[0px_20px_40px_rgba(25,28,29,0.04)] border-b border-slate-100">
      <div className="flex justify-between items-center px-4 sm:px-8 py-3.5 sm:py-4 max-w-7xl mx-auto w-full">
        <Link to="/" className="flex items-center gap-2.5 text-xl sm:text-2xl font-extrabold text-emerald-900 tracking-tighter font-headline group">
          <img 
            src={zimcoLogo} 
            alt="ZIMCO Logo" 
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover shadow-sm ring-1 ring-emerald-500/20 shrink-0 transition-transform group-hover:scale-105" 
            referrerPolicy="no-referrer" 
          />
          <span className="leading-none flex items-center justify-center self-center my-auto tracking-tight">ZIMCO</span>
        </Link>

        {/* Desktop Nav - Clean, Non-redundant */}
        <div className="hidden md:flex items-center space-x-7 lg:space-x-8">
          <Link
            to="/"
            className={cn(
              "text-xs sm:text-sm font-semibold tracking-tight transition-all pb-1 border-b-2",
              location.pathname === '/'
                ? "text-primary border-primary font-bold"
                : "text-on-surface-variant border-transparent hover:text-primary"
            )}
          >
            Home
          </Link>

          <Link
            to="/services"
            className={cn(
              "text-xs sm:text-sm font-semibold tracking-tight transition-all pb-1 border-b-2",
              location.pathname === '/services'
                ? "text-primary border-primary font-bold"
                : "text-on-surface-variant border-transparent hover:text-primary"
            )}
          >
            Services
          </Link>

          <Link
            to="/contact"
            className={cn(
              "text-xs sm:text-sm font-semibold tracking-tight transition-all pb-1 border-b-2",
              location.pathname === '/contact'
                ? "text-primary border-primary font-bold"
                : "text-on-surface-variant border-transparent hover:text-primary"
            )}
          >
            Contact & Support
          </Link>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          {/* Desktop Hoverable Portal Login Control */}
          <div 
            className="relative hidden sm:block"
            onMouseEnter={handleLoginMouseEnter}
            onMouseLeave={handleLoginMouseLeave}
          >
            <button 
              type="button"
              onClick={() => setIsLoginHovered(!isLoginHovered)}
              className={cn(
                "flex items-center gap-2 text-xs sm:text-sm font-bold tracking-tight px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl transition-all cursor-pointer shadow-xs",
                isLoginHovered || location.pathname.startsWith('/login')
                  ? "bg-emerald-900 text-white ring-2 ring-emerald-700/30"
                  : "bg-emerald-800 hover:bg-emerald-900 text-white"
              )}
              aria-expanded={isLoginHovered}
              aria-haspopup="true"
            >
              <span>Portal Login</span>
              <ChevronDown 
                className={cn(
                  "w-4 h-4 text-emerald-200 transition-transform duration-200",
                  isLoginHovered && "rotate-180 text-white"
                )} 
              />
            </button>

            {/* Hover Floating Dropdown Menu */}
            <AnimatePresence>
              {isLoginHovered && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="absolute right-0 top-full pt-2 w-72 z-50 origin-top-right"
                >
                  <div className="bg-white rounded-2xl p-2 shadow-xl border border-slate-200 space-y-1">
                    {/* Member Login Option */}
                    <Link
                      to="/login/member"
                      onClick={() => setIsLoginHovered(false)}
                      className="group flex items-start gap-3 p-3 rounded-xl hover:bg-emerald-50 text-slate-900 hover:text-emerald-900 transition-all"
                    >
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-emerald-800 group-hover:text-white transition-colors">
                        <Landmark className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-emerald-900">Member Portal</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-800 group-hover:translate-x-0.5 transition-all" />
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          Passbook, loans & commodities
                        </p>
                      </div>
                    </Link>

                    {/* Staff Login Option */}
                    <Link
                      to="/login/staff"
                      onClick={() => setIsLoginHovered(false)}
                      className="group flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 text-slate-900 hover:text-slate-900 transition-all border-t border-slate-100/80"
                    >
                      <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-slate-900 group-hover:text-white transition-colors">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs sm:text-sm text-slate-900">Staff & Admin</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-800 group-hover:translate-x-0.5 transition-all" />
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          Bursary, Loan Officer, Stock & HR
                        </p>
                      </div>
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          {/* Mobile Toggle */}
          <button 
            className="md:hidden p-1.5 sm:p-2 text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Toggle navigation menu"
          >
            {isOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden bg-white border-t border-slate-100 px-6 py-6 space-y-5 shadow-xl max-h-[85vh] overflow-y-auto"
          >
            <div className="space-y-3">
              <Link
                to="/"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "block text-base font-bold py-1",
                  location.pathname === '/' ? "text-emerald-700" : "text-slate-700"
                )}
              >
                Home
              </Link>
              <Link
                to="/services"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "block text-base font-bold py-1",
                  location.pathname === '/services' ? "text-emerald-700" : "text-slate-700"
                )}
              >
                Services
              </Link>
              
              <Link
                to="/contact"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "block text-base font-bold py-1",
                  location.pathname === '/contact' ? "text-emerald-700" : "text-slate-700"
                )}
              >
                Contact & Support
              </Link>
            </div>

            {/* Mobile Portals Breakdown */}
            <div className="pt-4 border-t border-outline-variant/40">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-on-surface-variant block mb-2.5">
                Login Options
              </span>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login/member"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl bg-primary/10 text-primary hover:bg-primary/15 transition-colors font-bold text-xs sm:text-sm"
                >
                  <Landmark className="w-4 h-4" />
                  <span>Member Portal</span>
                </Link>

                <Link
                  to="/login/staff"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl bg-surface-container-low text-on-surface hover:bg-surface-container transition-colors font-bold text-xs sm:text-sm border border-outline-variant/50"
                >
                  <ShieldCheck className="w-4 h-4 text-on-surface-variant" />
                  <span>Staff Portal</span>
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

