import React from 'react';
import { Menu, Bell } from 'lucide-react';
import { UserMenu } from '../shared/UserMenu';

interface MemberTopNavbarProps {
  memberName: string;
  memberId: string;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
  onToggleMobileSidebar: () => void;
  onToggleDesktopSidebar?: () => void;
  isSidebarCollapsed?: boolean;
  isBalancesHidden?: boolean;
  onToggleHideBalances?: () => void;
  isProfileMenuOpen?: boolean;
  setIsProfileMenuOpen?: (open: boolean) => void;
  profileMenuRef?: React.RefObject<HTMLDivElement | null>;
  getUserInitials?: (name?: string) => string;
}

export const MemberTopNavbar: React.FC<MemberTopNavbarProps> = ({
  memberName,
  memberId,
  unreadNotificationsCount,
  onOpenNotifications,
  onOpenProfile,
  onOpenSecurity,
  onLogout,
  onToggleMobileSidebar,
  onToggleDesktopSidebar,
}) => {
  const handleToggleSidebar = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleDesktopSidebar) {
      onToggleDesktopSidebar();
    }
    if (onToggleMobileSidebar) {
      onToggleMobileSidebar();
    }
  };

  return (
    <header className="print:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E9E7] px-4 sm:px-6 h-16 flex items-center transition-colors w-full">
      <div className="w-full flex items-center justify-between gap-4">
        {/* Left: Sidebar Toggle & Page Context (no repeated logo in top bar) */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleToggleSidebar}
            aria-label="Toggle navigation sidebar"
            title="Toggle sidebar navigation"
            className="flex items-center justify-center w-10 h-10 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F4F6F5] border border-[#E5E9E7] transition-colors focus-visible:ring-2 focus-visible:ring-[#059669]/30 focus-visible:outline-none cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4 pointer-events-none" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-headline font-bold text-sm sm:text-base text-[#0F172A] tracking-tight truncate">
              Member Self-Service Portal
            </h1>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5] text-[11px] font-semibold whitespace-nowrap shrink-0">
              Member
            </span>
          </div>
        </div>

        {/* Right: Notification Center & Member Menu */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`View notifications (${unreadNotificationsCount} unread)`}
            title="Notifications"
            className="relative w-10 h-10 rounded-lg border border-[#E5E9E7] text-[#64748B] hover:text-[#059669] hover:bg-[#F4F6F5] transition-colors flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#059669]/30 focus-visible:outline-none cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#B91C1C] text-white text-[10px] font-bold font-mono tabular-nums rounded-full flex items-center justify-center">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <div className="h-6 w-px bg-[#E5E9E7] hidden sm:block" aria-hidden="true" />

          <UserMenu
            personId={memberId}
            name={memberName || 'Member'}
            isStaff={false}
            avatarSize="sm"
            showNameBeside={true}
            onOpenProfile={onOpenProfile}
            onOpenSettings={onOpenSecurity}
            onLogout={onLogout}
          />
        </div>
      </div>
    </header>
  );
};
