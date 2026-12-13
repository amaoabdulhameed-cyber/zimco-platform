import React, { useState, useRef, useEffect } from 'react';
import { 
  LogOut, 
  ChevronDown
} from 'lucide-react';
import Avatar from './Avatar';
import ProfilePhotoEditor from './ProfilePhotoEditor';
import StaffProfilePanel from './StaffProfilePanel';

export interface UserMenuProps {
  personId: string;
  name?: string | null;
  roleOrDepartment?: string | null;
  isStaff?: boolean;
  avatarSize?: 'sm' | 'md' | 'lg';
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  onLogout: () => void;
  align?: 'left' | 'right';
  showNameBeside?: boolean;
  className?: string;
}

export const UserMenu: React.FC<UserMenuProps> = ({
  personId,
  name,
  roleOrDepartment,
  isStaff = false,
  avatarSize = 'md',
  onLogout,
  align = 'right',
  showNameBeside = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isPhotoEditorOpen, setIsPhotoEditorOpen] = useState(false);
  const [isStaffPanelOpen, setIsStaffPanelOpen] = useState(false);
  const [staffPanelSection] = useState<'profile' | 'settings'>('profile');
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleLogoutClick = () => {
    setIsOpen(false);
    onLogout();
  };

  const getRoleAbbreviation = (roleOrDept?: string | null): string => {
    const r = (roleOrDept || '').toLowerCase();
    if (r.includes('bursary') || r.includes('bur')) return 'BO';
    if (r.includes('loan')) return 'LO';
    if (r.includes('stock')) return 'SM';
    if (r.includes('admin') || r.includes('hr')) return 'AD';
    if (r.includes('audit')) return 'AU';
    return 'BO';
  };

  const displayName = name || (isStaff ? 'Staff Officer' : 'Cooperative Member');
  const displayId = personId || '';

  // Typographic tokens: >= 16px on member side, >= 14px on staff side
  const menuItemTextClass = isStaff ? 'text-sm font-semibold' : 'text-base font-semibold';
  const subtextClass = isStaff ? 'text-xs' : 'text-sm';

  return (
    <>
      <div className={`relative inline-block text-left ${className}`} ref={menuRef}>
        {/* Avatar Trigger Button (Easy to tap, at least 44px) */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-haspopup="true"
          aria-label={`User account menu for ${displayName}`}
          className="min-w-[44px] min-h-[44px] p-1 rounded-full flex items-center gap-2 transition-all hover:ring-2 hover:ring-emerald-600/30 focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:outline-none cursor-pointer select-none group"
        >
          <div className="relative">
            <Avatar
              personId={personId}
              name={displayName}
              size={avatarSize}
              className="ring-2 ring-emerald-700/20 shadow-xs group-hover:scale-105 transition-transform"
            />
          </div>

          {showNameBeside && (
            <div className="hidden sm:block text-left pr-1">
              {isStaff ? (
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 font-extrabold text-xs rounded-lg uppercase tracking-wider inline-block">
                  {getRoleAbbreviation(roleOrDepartment)}
                </span>
              ) : (
                <>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 line-clamp-1 leading-tight">
                    {displayName}
                  </p>
                  <p className="text-[10px] sm:text-xs font-mono text-slate-500 leading-tight">
                    {roleOrDepartment ? `${roleOrDepartment} • ` : ''}{displayId}
                  </p>
                </>
              )}
            </div>
          )}

          {showNameBeside && (
            <ChevronDown size={14} className="text-slate-400 group-hover:text-slate-700 transition-colors hidden sm:block" />
          )}
        </button>

        {/* Small Dropdown Menu with exact 3 entries: My profile, Settings, Log out */}
        {isOpen && (
          <div
            className={`absolute z-50 mt-2 w-64 rounded-2xl bg-white shadow-xl border border-slate-200 p-2 animate-in fade-in slide-in-from-top-2 duration-150 ${
              align === 'left' ? 'left-0' : 'right-0'
            }`}
            role="menu"
            aria-orientation="vertical"
          >
            {/* Header: Name and ZIM ID / Staff ID */}
            <div className="px-3.5 py-3 border-b border-slate-100 mb-1">
              {isStaff ? (
                <div className="flex items-center justify-between">
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-900 font-extrabold text-xs rounded-lg uppercase tracking-wider">
                    {getRoleAbbreviation(roleOrDepartment)}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">Staff Portal</span>
                </div>
              ) : (
                <>
                  <p className="font-headline text-sm font-bold text-slate-900 truncate">
                    {displayName}
                  </p>
                  <p className="text-xs text-slate-500 font-mono font-medium truncate mt-0.5">
                    {displayId ? `ID: ${displayId}` : 'Authorized User'}
                  </p>
                  {roleOrDepartment && (
                    <span className="inline-block mt-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 uppercase tracking-wider">
                      {roleOrDepartment}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Log out */}
            <div className="py-1">
              <button
                type="button"
                role="menuitem"
                onClick={handleLogoutClick}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-rose-700 hover:bg-rose-50 transition cursor-pointer text-left ${menuItemTextClass}`}
              >
                <LogOut size={18} />
                <span>Log out</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Embedded Profile Photo Editor Modal (for direct photo edit) */}
      <ProfilePhotoEditor
        isOpen={isPhotoEditorOpen}
        onClose={() => setIsPhotoEditorOpen(false)}
        personId={personId}
        personName={displayName}
        isStaff={isStaff}
      />

      {/* Shared Staff Profile & Settings Modal Panel */}
      {isStaff && (
        <StaffProfilePanel
          isOpen={isStaffPanelOpen}
          onClose={() => setIsStaffPanelOpen(false)}
          initialSection={staffPanelSection}
          staffId={personId}
          name={displayName}
          role={roleOrDepartment || undefined}
        />
      )}
    </>
  );
};

export default UserMenu;
