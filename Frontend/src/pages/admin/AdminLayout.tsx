import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import SessionTimeoutListener from '../../components/SessionTimeoutListener';
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';
import {
  Menu,
  LogOut,
  Users,
  FileSpreadsheet,
  Package,
  CreditCard,
  ShieldCheck,
  Settings,
  UserCircle,
  CheckCircle2,
  AlertCircle,
  Bell,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { UserMenu } from '../../components/shared/UserMenu';

export interface NavItem {
  to?: string;
  icon?: React.ReactNode;
  label: string;
  onClick?: () => void;
  active?: boolean;
  badge?: string | number;
}

export interface AdminLayoutProps {
  children: React.ReactNode;
  portalName?: 'Admin' | 'Bursary' | 'Stock' | 'Loans' | 'Audit' | string;
  title?: string;
  subtitle?: string;
  role?: string;
  icon?: string;
  customNavItems?: NavItem[];
}

export default function AdminLayout({
  children,
  portalName,
  title,
  subtitle,
  role,
  customNavItems
}: AdminLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [toast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('zimco_sidebar_collapsed') === 'true';
  });

  const staffName = localStorage.getItem('zimco_name') || 'Staff Administrator';
  const staffId = localStorage.getItem('zimco_id') || 'ZIM-STAFF-001';

  useEffect(() => {
    localStorage.setItem('zimco_sidebar_collapsed', isCollapsed ? 'true' : 'false');
  }, [isCollapsed]);

  // Global Keyboard Shortcut: Ctrl/Cmd+B to toggle desktop sidebar, Escape to close drawers/popovers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        setIsCollapsed(prev => !prev);
      } else if (e.key === 'Escape') {
        if (isNotificationsOpen) setIsNotificationsOpen(false);
        if (isMobileOpen) setIsMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNotificationsOpen, isMobileOpen]);

  // Close notifications popover on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    if (isNotificationsOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isNotificationsOpen]);

  // Auto close mobile drawer on route change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    navigate('/portal');
  };

  // TODO: Connect notifications
  const handleToggleNotifications = () => {
    setIsNotificationsOpen(prev => !prev);
  };

  // Derive portal display name if not passed directly
  const displayPortalName = portalName || (
    role?.toLowerCase().includes('bursary') ? 'Bursary' :
    role?.toLowerCase().includes('stock') ? 'Stock' :
    role?.toLowerCase().includes('audit') ? 'Audit' :
    role?.toLowerCase().includes('loan') ? 'Loans' : 'Admin'
  );

  // Default sidebar navigation items
  const getNavItems = (): NavItem[] => {
    if (customNavItems && customNavItems.length > 0) {
      return customNavItems;
    }

    const path = location.pathname.toLowerCase();
    const portalLower = displayPortalName.toLowerCase();

    // 1. Bursary Portal Navigation
    if (portalLower.includes('bursary') || path.startsWith('/admin/bursary')) {
      return [
        {
          to: '/admin/bursary',
          icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
          label: 'Bursary operations',
          active: location.pathname === '/admin/bursary'
        },
        {
          to: '/admin/profile',
          icon: <UserCircle className="w-4 h-4 shrink-0" />,
          label: 'My Profile',
          active: location.pathname === '/admin/profile'
        }
      ];
    }

    // 2. Stock Portal Navigation
    if (portalLower.includes('stock') || path.startsWith('/admin/stock') || path === '/stock') {
      return [
        {
          to: '/admin/stock',
          icon: <Package className="w-4 h-4 shrink-0" />,
          label: 'Stock management',
          active: location.pathname === '/admin/stock' || location.pathname.startsWith('/admin/stock')
        },
        {
          to: '/admin/profile',
          icon: <UserCircle className="w-4 h-4 shrink-0" />,
          label: 'My Profile',
          active: location.pathname === '/admin/profile'
        }
      ];
    }

    // 3. Loans Portal Navigation
    if (portalLower.includes('loan') || path.startsWith('/admin/loans')) {
      return [
        {
          to: '/admin/loans',
          icon: <CreditCard className="w-4 h-4 shrink-0" />,
          label: 'Loans & credit',
          active: location.pathname.startsWith('/admin/loans')
        },
        {
          to: '/admin/profile',
          icon: <UserCircle className="w-4 h-4 shrink-0" />,
          label: 'My Profile',
          active: location.pathname === '/admin/profile'
        }
      ];
    }

    // 4. Audit Portal Navigation
    if (portalLower.includes('audit') || path.startsWith('/admin/audit') || path.startsWith('/auditor')) {
      return [
        {
          to: '/admin/audit',
          icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
          label: 'Audit logs',
          active: location.pathname.startsWith('/admin/audit') || location.pathname.startsWith('/auditor')
        },
        {
          to: '/admin/profile',
          icon: <UserCircle className="w-4 h-4 shrink-0" />,
          label: 'My Profile',
          active: location.pathname === '/admin/profile'
        }
      ];
    }

    // 5. Admin Portal Navigation
    return [
      {
        to: '/admin/staff',
        icon: <Users className="w-4 h-4 shrink-0" />,
        label: 'Staff management',
        active: location.pathname === '/admin/staff' || location.pathname === '/admin/dashboard'
      },
      {
        to: '/admin/members',
        icon: <Users className="w-4 h-4 shrink-0" />,
        label: 'Member database',
        active: location.pathname === '/admin/members'
      },
      {
        to: '/admin/settings',
        icon: <Settings className="w-4 h-4 shrink-0" />,
        label: 'Settings',
        active: location.pathname === '/admin/settings'
      },
      {
        to: '/admin/profile',
        icon: <UserCircle className="w-4 h-4 shrink-0" />,
        label: 'My Profile',
        active: location.pathname === '/admin/profile'
      }
    ];
  };

  const navItems = getNavItems();

  const userInitials = (staffName || localStorage.getItem('zimco_name') || role || 'GA')
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase() || 'GA';

  const desktopCollapsed = isCollapsed;

  return (
    <div className="bg-[#fafbfb] text-slate-700 antialiased flex min-h-screen relative font-sans">
      <SessionTimeoutListener onLogout={handleLogout} />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 right-4 z-[120] px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-medium border ${
              toast.type === 'success'
                ? 'bg-[#0d5236] text-white border-[#0d5236]'
                : toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-slate-800 text-white border-slate-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-300" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Backdrop Overlay */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[80] lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Left-Side Navigation Bar (w-72 expanded / w-20 collapsed on desktop, w-72 drawer on mobile) */}
      <aside
        aria-label="Staff portal navigation"
        className={`
          fixed inset-y-0 left-0 bg-[#0d3b2c] text-white border-r border-[#08261c] flex flex-col justify-between
          transition-[width,transform] duration-300 ease-in-out shrink-0 z-40 select-none shadow-xl w-72
          ${desktopCollapsed ? 'lg:w-20' : 'lg:w-72'}
          ${isMobileOpen ? 'translate-x-0 shadow-2xl z-[90]' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Top Group: Cooperative Header Card & Nav Links */}
        <div className={`flex flex-col flex-1 min-h-0 p-4 ${desktopCollapsed ? 'lg:px-3 lg:space-y-4 space-y-5' : 'space-y-5'}`}>
          {/* Collapsed Desktop Top Header: Centered Expand Toggle Only (zero logo/title remnant) */}
          {desktopCollapsed && (
            <div className="hidden lg:flex items-center justify-center py-1">
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                aria-expanded={false}
                title="Expand sidebar (Ctrl+B)"
                aria-label="Expand navigation sidebar"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Expanded Header Card (Desktop when !isCollapsed, and Mobile slide-over drawer when open) */}
          {(!desktopCollapsed || isMobileOpen) && (
            <div
              className={`rounded-2xl bg-white/10 border border-white/15 p-3 transition-all ${
                desktopCollapsed ? 'lg:hidden' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={zimcoLogo}
                    alt="ZIMCO Cooperative Logo"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-contain bg-white/95 p-0.5 border border-white/25 shadow-xs shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-serif text-lg font-bold tracking-tight text-white leading-tight truncate">
                      ZIMCO Society
                    </span>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-300/20 text-amber-200 border border-amber-300/30 text-[10px] font-bold uppercase tracking-wider truncate">
                        {displayPortalName} Portal
                      </span>
                    </div>
                  </div>
                </div>

                {/* Desktop Collapse Toggle Button */}
                <button
                  type="button"
                  onClick={() => setIsCollapsed(true)}
                  aria-expanded={true}
                  title="Collapse sidebar (Ctrl+B)"
                  aria-label="Collapse navigation sidebar"
                  className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Mobile Drawer Close Button */}
                <button
                  type="button"
                  onClick={() => setIsMobileOpen(false)}
                  className="lg:hidden p-1.5 rounded-lg text-emerald-200/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  aria-label="Close navigation menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-white/10" aria-hidden="true" />

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto space-y-1.5 px-0.5 py-0.5" aria-label="Portal navigation">
            {navItems.map((item, idx) => {
              const isActive = item.active !== undefined
                ? item.active
                : (item.to ? location.pathname === item.to : false);

              const hasBadge = item.badge !== undefined && item.badge !== null && item.badge !== '';

              const className = `
                group relative flex items-center justify-between gap-2.5 w-full px-3.5 py-2.5 rounded-xl text-sm transition-all cursor-pointer
                focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none
                ${desktopCollapsed ? 'lg:justify-center lg:px-0 lg:py-3' : ''}
                ${isActive
                  ? 'bg-emerald-500/25 text-white font-semibold shadow-sm border border-emerald-300/35 ring-1 ring-inset ring-white/10'
                  : 'text-emerald-100/80 hover:text-white hover:bg-white/10 font-medium border border-transparent'
                }
              `;

              const innerContent = (
                <>
                  <div className={`flex items-center gap-3 min-w-0 ${desktopCollapsed ? 'lg:justify-center lg:flex-none' : 'flex-1'}`}>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className={`w-1 h-4 rounded-full bg-amber-300 shrink-0 -ml-1.5 ${desktopCollapsed ? 'lg:hidden' : ''}`}
                      />
                    )}
                    <span className={`shrink-0 transition-colors ${isActive ? 'text-amber-200' : 'text-emerald-200/80 group-hover:text-white'}`}>
                      {item.icon}
                    </span>
                    <span className={`truncate text-[13px] leading-snug ${desktopCollapsed ? 'lg:hidden' : ''}`}>
                      {item.label}
                    </span>
                  </div>

                  {hasBadge && (
                    <span
                      className={`shrink-0 min-w-[22px] h-5 px-1.5 rounded-md text-[10px] font-bold font-mono tabular-nums inline-flex items-center justify-center transition-colors ${
                        desktopCollapsed ? 'lg:absolute lg:top-1 lg:right-1.5 lg:min-w-[16px] lg:h-4 lg:px-1 lg:text-[9px]' : ''
                      } ${
                        isActive
                          ? 'bg-amber-300 text-[#092b20] shadow-2xs'
                          : 'bg-white/15 text-emerald-100 border border-white/10 group-hover:bg-white/25'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              );

              if (item.onClick) {
                return (
                  <button
                    key={item.label + idx}
                    type="button"
                    title={desktopCollapsed ? item.label : undefined}
                    onClick={() => {
                      item.onClick?.();
                      setIsMobileOpen(false);
                    }}
                    className={className}
                  >
                    {innerContent}
                  </button>
                );
              }

              return (
                <Link
                  key={item.to || item.label + idx}
                  to={item.to || '#'}
                  title={desktopCollapsed ? item.label : undefined}
                  onClick={() => setIsMobileOpen(false)}
                  className={className}
                >
                  {innerContent}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Group: Compact Staff Identity & Sign-Out Footer Card (Completely omitted when collapsed) */}
        {(!desktopCollapsed || isMobileOpen) && (
          <div
            className={`p-3.5 border-t border-white/10 space-y-2.5 mt-auto bg-[#0a2f23]/90 ${
              desktopCollapsed ? 'lg:hidden' : ''
            }`}
          >
            {/* Staff Identity Card */}
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/10 border border-white/10">
              <div className="w-9 h-9 rounded-full bg-emerald-700/75 border border-emerald-300/35 flex items-center justify-center text-xs font-bold text-white tracking-wider shrink-0">
                {userInitials}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate">{staffName}</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span className="text-[10px] text-emerald-200/85 font-medium tracking-wide truncate">
                    {displayPortalName} • {staffId}
                  </span>
                </div>
              </div>
            </div>

            {/* Sign Out Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-emerald-100 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl border border-white/15 transition-colors shadow-xs cursor-pointer focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 bg-[#fbfcfb] transition-[padding] duration-300 ease-in-out ${
          desktopCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        {/* Top Sticky Header */}
        <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-8 py-3 min-h-[64px] flex items-center justify-between gap-4 sticky top-0 z-30 shadow-2xs">
          {/* Left Side: Mobile Hamburger Trigger + Portal Badge */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden p-2 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-[#0d3b2c] rounded-xl transition-colors cursor-pointer shrink-0 border border-slate-200/80 flex items-center justify-center focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
              title="Open navigation menu"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-emerald-50 text-[#0d5236] font-bold text-[11px] rounded-md uppercase tracking-wider border border-emerald-100/80">
                {displayPortalName} Portal
              </span>
            </div>
          </div>

          {/* Right Header Utilities: Notifications Bell Popover & UserMenu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notifications Bell Popover (UI Shell) */}
            <div className="relative" ref={notificationsRef}>
              <button
                type="button"
                onClick={handleToggleNotifications}
                aria-expanded={isNotificationsOpen}
                aria-haspopup="true"
                aria-label="Toggle portal notifications"
                className={`min-w-[38px] min-h-[38px] p-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-center focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none ${
                  isNotificationsOpen
                    ? 'bg-emerald-50 text-[#0d5236] border-emerald-200'
                    : 'bg-white text-slate-600 hover:text-[#0d5236] hover:bg-slate-50 border-slate-200/80'
                }`}
              >
                <Bell className="w-4 h-4" />
              </button>

              {isNotificationsOpen && (
                <div
                  role="dialog"
                  aria-label="Portal notifications"
                  className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-white shadow-xl border border-slate-200/90 overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">Notifications</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#0d5236] border border-emerald-100 text-[10px] font-bold uppercase tracking-wider">
                        {displayPortalName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsNotificationsOpen(false)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
                      aria-label="Close notifications"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* // TODO: Connect notifications */}
                  <div className="p-6 text-center space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0d5236] border border-emerald-100 flex items-center justify-center mx-auto">
                      <Bell className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-bold text-slate-900">
                      No new {displayPortalName.toLowerCase()} alerts
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Operational notices, pending approvals, and workflow alerts will appear here.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

            <UserMenu
              personId={staffId}
              name={staffName}
              roleOrDepartment={displayPortalName}
              isStaff={true}
              avatarSize="sm"
              showNameBeside={true}
              onLogout={handleLogout}
            />
          </div>
        </header>

        {/* Main Body Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-7 overflow-y-auto">
          <div className="max-w-[1240px] mx-auto w-full">
            {title && (
              <div className="mb-6 pb-2 border-b border-slate-200/60">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-600 shrink-0"></span>
                    <span>{subtitle}</span>
                  </p>
                )}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}