import React from 'react';
import { Menu, Bell } from 'lucide-react';
import zimcoLogo from '@/assets/images/zimco_logo_1780347665840.png';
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
    <header className="sticky top-0 z-30 bg-surface-container-lowest/90 backdrop-blur-md border-b border-outline-variant/40 px-3 sm:px-6 py-3 transition-colors w-full">
      <div className="w-full flex items-center justify-between gap-4">
        {/* Left: 3 Parallel Lines Toggle & Brand/Portal Identity - Positioned at extreme left corner */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleSidebar}
            aria-label="Toggle navigation sidebar"
            title="Toggle sidebar navigation"
            className="flex items-center justify-center p-2.5 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer shrink-0"
          >
            <Menu size={22} className="pointer-events-none" />
          </button>

          <div className="flex items-center gap-2.5">
            <img
              src={zimcoLogo}
              alt="ZIMCO Cooperative Society"
              className="w-11 h-11 sm:w-12 sm:h-12 object-contain rounded-xl shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="hidden sm:block">
              <span className="font-headline font-bold text-sm sm:text-base text-primary tracking-tight block leading-tight">
                ZIMCO Cooperative
              </span>
              <span className="text-[11px] font-medium text-on-surface-variant leading-none">
                Member Self-Service Portal
              </span>
            </div>
          </div>
        </div>

        {/* Right: Notification Center & Member Menu - Positioned at extreme right corner */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          {/* Notifications Button */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`View notifications (${unreadNotificationsCount} unread)`}
            className="relative p-2.5 rounded-xl text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
          >
            <Bell size={20} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-error text-on-error text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          {/* Member Profile UserMenu */}
          <UserMenu
            personId={memberId}
            name={memberName || 'Member'}
            isStaff={false}
            avatarSize="md"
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

