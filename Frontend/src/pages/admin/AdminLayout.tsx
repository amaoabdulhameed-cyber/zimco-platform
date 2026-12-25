import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import SessionTimeoutListener from '../../components/SessionTimeoutListener';
import {
  Menu,
  LogOut,
  UserCircle,
  CheckCircle2,
  AlertCircle,
  Bell,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { UserMenu } from '../../components/shared/UserMenu';
import { ZimcoWordmark } from '../../components/shared/ZimcoWordmark';
import { renderDashboardIcon } from '../../components/shared/AllowedDashboardsGrid';
import {
  DASHBOARD_PERMISSION_OPTIONS,
  DashboardPermission,
  hasDashboardPermission,
} from '../../lib/staffAuth';
import {
  frontendStore,
  subscribeAuth,
  STORE_UPDATED_EVENT,
} from '../../lib/frontendStore';

export interface NavItem {
  to?: string;
  icon?: React.ReactNode;
  label: string;
  onClick?: () => void;
  active?: boolean;
  badge?: string | number;
  permission?: DashboardPermission;
}

export interface AdminLayoutProps {
  children: React.ReactNode;
  portalName?: 'Admin' | 'Bursary' | 'Loans' | string;
  title?: string;
  subtitle?: string;
  role?: string;
  icon?: string;
  customNavItems?: NavItem[];
}

function readCurrentStaffRecord() {
  const id = (localStorage.getItem('zimco_id') || '').trim();
  const email = (localStorage.getItem('zimco_email') || '').trim();
  const storedRole =
    localStorage.getItem('zimco_role') ||
    localStorage.getItem('zimco_officer_role') ||
    '';

  const liveRecord =
    (id ? frontendStore.findStaff(id) : null) ||
    (email ? frontendStore.findStaff(email) : null);

  let storedPermissions: unknown = undefined;
  try {
    const rawPerms = localStorage.getItem('zimco_permissions');
    if (rawPerms) storedPermissions = JSON.parse(rawPerms);
  } catch {
    storedPermissions = undefined;
  }

  let cachedData: any = null;
  try {
    const rawCache = localStorage.getItem('zimco_cached_admin_data');
    if (rawCache) cachedData = JSON.parse(rawCache);
  } catch {
    cachedData = null;
  }

  const effectiveRole =
    liveRecord?.role || cachedData?.role || storedRole || '';
  const effectivePermissions = Array.isArray(liveRecord?.permissions)
    ? liveRecord.permissions
    : Array.isArray(storedPermissions)
    ? storedPermissions
    : Array.isArray(cachedData?.permissions)
    ? cachedData.permissions
    : undefined;

  return {
    id,
    email,
    role: effectiveRole,
    permissions: effectivePermissions,
  };
}

export default function AdminLayout({
  children,
  portalName,
  title,
  subtitle,
  role,
  customNavItems,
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

  const [currentStaff, setCurrentStaff] = useState(() => readCurrentStaffRecord());

  const staffName = localStorage.getItem('zimco_name') || 'Staff Administrator';
  const staffId = localStorage.getItem('zimco_id') || 'ZIM-STAFF-001';

  useEffect(() => {
    const refreshStaff = () => setCurrentStaff(readCurrentStaffRecord());
    const unsubAuth = subscribeAuth(refreshStaff);
    const onStoreUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ collection?: string }>).detail;
      if (!detail?.collection || detail.collection === 'staff') {
        refreshStaff();
      }
    };
    window.addEventListener(STORE_UPDATED_EVENT, onStoreUpdate as EventListener);
    return () => {
      unsubAuth();
      window.removeEventListener(STORE_UPDATED_EVENT, onStoreUpdate as EventListener);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('zimco_sidebar_collapsed', isCollapsed ? 'true' : 'false');
  }, [isCollapsed]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        setIsCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (isNotificationsOpen) setIsNotificationsOpen(false);
        if (isMobileOpen) setIsMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNotificationsOpen, isMobileOpen]);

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

  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    navigate('/portal');
  };

  // TODO: Connect notifications
  const handleToggleNotifications = () => {
    setIsNotificationsOpen((prev) => !prev);
  };

  const displayPortalName =
    portalName ||
    (role?.toLowerCase().includes('bursary')
      ? 'Bursary'
      : role?.toLowerCase().includes('audit')
      ? 'Audit'
      : role?.toLowerCase().includes('loan')
      ? 'Loans'
      : 'Admin');

  const permittedDashboards = DASHBOARD_PERMISSION_OPTIONS.filter((opt) =>
    hasDashboardPermission(currentStaff, opt.key)
  );

  const getCurrentDashboardKey = (): DashboardPermission | null => {
    const path = location.pathname.toLowerCase();
    if (path.startsWith('/admin/members')) return 'members';
    if (path.startsWith('/admin/bursary')) return 'bursary';
    if (path.startsWith('/admin/loans')) return 'loans';
    if (path.startsWith('/admin/audit')) return 'audit';
    if (path.startsWith('/admin/support')) return 'support';
    if (path.startsWith('/admin/staff') || path.startsWith('/admin/dashboard') || path.startsWith('/admin/rbac')) return 'staff';
    if (path.startsWith('/admin/settings')) return 'settings';
    return null;
  };

  const activeDashboardKey = getCurrentDashboardKey();
  const hasCustomNav = Boolean(customNavItems && customNavItems.length > 0);

  const getNavItems = (): NavItem[] => {
    if (hasCustomNav && customNavItems) {
      return customNavItems.filter(
        (item) => !item.permission || hasDashboardPermission(currentStaff, item.permission)
      );
    }

    const portalNav: NavItem[] = DASHBOARD_PERMISSION_OPTIONS.map((opt) => ({
      to: opt.route,
      icon: renderDashboardIcon(opt.icon, 'w-4 h-4 shrink-0'),
      label: opt.label,
      permission: opt.key,
      active:
        opt.key === 'staff'
          ? location.pathname === '/admin/staff' ||
            location.pathname === '/admin/dashboard' ||
            location.pathname === '/admin/rbac'
          : location.pathname.startsWith(opt.route),
    }));

    const filteredPortalNav = portalNav.filter(
      (item) => !item.permission || hasDashboardPermission(currentStaff, item.permission)
    );

    return [
      ...filteredPortalNav,
      {
        to: '/admin/profile',
        icon: <UserCircle className="w-4 h-4 shrink-0" />,
        label: 'My Profile',
        active: location.pathname === '/admin/profile',
      },
    ];
  };

  const navItems = getNavItems();
  const switchableDashboards = hasCustomNav
    ? permittedDashboards.filter((opt) => opt.key !== activeDashboardKey)
    : [];

  const userInitials =
    (staffName || localStorage.getItem('zimco_name') || role || 'GA')
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'GA';

  const desktopCollapsed = isCollapsed;

  return (
    <div className="bg-[#F4F6F5] text-[#0F172A] antialiased flex min-h-screen relative font-body">
      <SessionTimeoutListener onLogout={handleLogout} />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={`fixed top-4 right-4 z-[120] px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-medium border ${
              toast.type === 'success'
                ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                : toast.type === 'error'
                ? 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]'
                : 'bg-[#062C22] text-white border-[#0D4A3A]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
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
            className="fixed inset-0 bg-[#062C22]/60 backdrop-blur-xs z-[80] lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Left-Side Navigation Bar — Deep Forest Obsidian */}
      <aside
        aria-label="Staff portal navigation"
        className={`
          fixed inset-y-0 left-0 bg-gradient-to-b from-[#062C22] to-[#042119] text-white border-r border-[#0D4A3A] flex flex-col justify-between
          transition-[width,transform] duration-300 ease-in-out shrink-0 z-40 select-none w-72
          ${desktopCollapsed ? 'lg:w-20' : 'lg:w-72'}
          ${isMobileOpen ? 'translate-x-0 shadow-2xl z-[90]' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className={`flex flex-col flex-1 min-h-0 p-4 ${desktopCollapsed ? 'lg:px-3 lg:space-y-4 space-y-5' : 'space-y-5'}`}>
          {/* Collapsed Desktop Top Header: Centered Expand Toggle Only (no wordmark, no title) */}
          {desktopCollapsed && (
            <div className="hidden lg:flex items-center justify-center py-1">
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                aria-expanded={false}
                title="Expand sidebar (Ctrl+B)"
                aria-label="Expand navigation sidebar"
                className="w-10 h-10 rounded-lg bg-[#064E3B] hover:bg-[#0A5C46] border border-[#0D4A3A] text-emerald-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:outline-none"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Expanded Header: Compact ZIMCO Wordmark + Portal Label */}
          {(!desktopCollapsed || isMobileOpen) && (
            <div
              className={`px-2 py-1.5 flex items-center justify-between gap-2.5 ${
                desktopCollapsed ? 'lg:hidden' : ''
              }`}
            >
              <div className="flex flex-col gap-1 min-w-0">
                <ZimcoWordmark variant="dark" size="lg" />
                <span className="text-[11px] font-medium text-emerald-200/75 truncate">
                  {displayPortalName} Portal
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                aria-expanded={true}
                title="Collapse sidebar (Ctrl+B)"
                aria-label="Collapse navigation sidebar"
                className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg bg-[#064E3B] hover:bg-[#0A5C46] border border-[#0D4A3A] text-emerald-100 hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:outline-none"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-emerald-200/80 hover:text-white hover:bg-[#064E3B] transition-colors cursor-pointer shrink-0"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="border-t border-[#0D4A3A]" aria-hidden="true" />

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto custom-scrollbar space-y-1 px-0.5 py-0.5" aria-label="Portal navigation">
            {navItems.map((item, idx) => {
              const isActive =
                item.active !== undefined ? item.active : item.to ? location.pathname === item.to : false;

              const hasBadge = item.badge !== undefined && item.badge !== null && item.badge !== '';

              const className = `
                group relative flex items-center justify-between gap-2.5 w-full px-3.5 py-2.5 rounded-lg text-sm transition-colors cursor-pointer
                focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:outline-none
                ${desktopCollapsed ? 'lg:justify-center lg:px-0 lg:py-3' : ''}
                ${isActive
                  ? 'bg-[#059669] text-white font-semibold'
                  : 'text-emerald-100/80 hover:text-white hover:bg-[#064E3B] font-medium'
                }
              `;

              const innerContent = (
                <>
                  <div className={`flex items-center gap-3 min-w-0 ${desktopCollapsed ? 'lg:justify-center lg:flex-none' : 'flex-1'}`}>
                    <span className={`shrink-0 transition-colors ${isActive ? 'text-white' : 'text-emerald-200/70 group-hover:text-white'}`}>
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
                          ? 'bg-white text-[#059669]'
                          : 'bg-[#064E3B] text-emerald-100 border border-[#0D4A3A] group-hover:bg-[#0A5C46]'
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

            {/* Multi-dashboard switcher when inside a specialized portal */}
            {switchableDashboards.length > 0 && (
              <div className="pt-3 mt-3 border-t border-[#0D4A3A] space-y-1">
                {(!desktopCollapsed || isMobileOpen) && (
                  <p className={`px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300/60 ${desktopCollapsed ? 'lg:hidden' : ''}`}>
                    Switch Dashboard
                  </p>
                )}
                {switchableDashboards.map((opt) => (
                  <Link
                    key={opt.key}
                    to={opt.route}
                    title={desktopCollapsed ? opt.label : undefined}
                    onClick={() => setIsMobileOpen(false)}
                    className={`group flex items-center gap-3 w-full px-3.5 py-2 rounded-lg text-emerald-100/80 hover:text-white hover:bg-[#064E3B] transition-colors cursor-pointer ${
                      desktopCollapsed ? 'lg:justify-center lg:px-0 lg:py-2.5' : ''
                    }`}
                  >
                    <span className="text-emerald-200/70 group-hover:text-white shrink-0">
                      {renderDashboardIcon(opt.icon, 'w-4 h-4 shrink-0')}
                    </span>
                    <span className={`truncate text-[13px] font-medium ${desktopCollapsed ? 'lg:hidden' : ''}`}>
                      {opt.shortLabel}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </nav>
        </div>

        {/* Bottom Group: Compact Staff Identity & Sign-Out Footer Card (Completely omitted when collapsed) */}
        {(!desktopCollapsed || isMobileOpen) && (
          <div
            className={`p-3.5 border-t border-[#0D4A3A] space-y-2.5 mt-auto bg-[#041E17] ${
              desktopCollapsed ? 'lg:hidden' : ''
            }`}
          >
            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#064E3B]/70 border border-[#0D4A3A]">
              <div className="w-9 h-9 rounded-lg bg-[#059669] flex items-center justify-center text-xs font-bold text-white tracking-wider shrink-0">
                {userInitials}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate">{staffName}</div>
                <div className="text-[11px] text-emerald-200/75 font-mono truncate mt-0.5">
                  {displayPortalName} · {staffId}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-9 flex items-center justify-center gap-2 px-3 text-xs font-semibold text-emerald-100 hover:text-white bg-[#064E3B] hover:bg-[#0A5C46] rounded-lg border border-[#0D4A3A] transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:outline-none"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 bg-[#F4F6F5] transition-[padding] duration-300 ease-in-out ${
          desktopCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        {/* Top Sticky Header — Strict Page Title, Role Pill, Utility Icons */}
        <header className="bg-white/95 backdrop-blur-md border-b border-[#E5E9E7] px-4 sm:px-8 h-[68px] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden w-10 h-10 bg-[#F4F6F5] text-[#0F172A] hover:bg-[#E5E9E7] rounded-lg transition-colors cursor-pointer shrink-0 border border-[#E5E9E7] flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#059669]/30 focus-visible:outline-none"
              title="Open navigation menu"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-headline text-base sm:text-xl font-bold text-[#0F172A] tracking-tight truncate leading-tight">
                  {title || role || `${displayPortalName} Portal`}
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 bg-[#ECFDF5] text-[#059669] font-semibold text-[11px] rounded-md border border-[#D1FAE5] shrink-0 whitespace-nowrap">
                  {displayPortalName}
                </span>
              </div>
              {subtitle && (
                <p className="text-[11px] sm:text-xs text-[#64748B] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative" ref={notificationsRef}>
              <button
                type="button"
                onClick={handleToggleNotifications}
                aria-expanded={isNotificationsOpen}
                aria-haspopup="true"
                aria-label="Toggle portal notifications"
                title="Notifications"
                className={`w-10 h-10 rounded-lg border transition-colors cursor-pointer flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#059669]/30 focus-visible:outline-none ${
                  isNotificationsOpen
                    ? 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]'
                    : 'bg-white text-[#64748B] hover:text-[#059669] hover:bg-[#F4F6F5] border-[#E5E9E7]'
                }`}
              >
                <Bell className="w-4 h-4" />
              </button>

              {isNotificationsOpen && (
                <div
                  role="dialog"
                  aria-label="Portal notifications"
                  className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-white shadow-lg border border-[#E5E9E7] overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-[#E5E9E7] flex items-center justify-between bg-[#F8FAF9]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#0F172A]">Notifications</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] text-[10px] font-semibold">
                        {displayPortalName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsNotificationsOpen(false)}
                      className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#E5E9E7]/60 transition-colors cursor-pointer"
                      aria-label="Close notifications"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* // TODO: Connect notifications */}
                  <div className="p-6 text-center space-y-2">
                    <div className="w-10 h-10 rounded-lg bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] flex items-center justify-center mx-auto">
                      <Bell className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-semibold text-[#0F172A]">
                      No new {displayPortalName.toLowerCase()} alerts
                    </p>
                    <p className="text-[11px] text-[#64748B] leading-relaxed">
                      Operational notices, pending approvals, and workflow alerts will appear here.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="h-6 w-px bg-[#E5E9E7] hidden sm:block" aria-hidden="true" />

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

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 overflow-y-auto">
          <div className="max-w-[1280px] mx-auto w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
