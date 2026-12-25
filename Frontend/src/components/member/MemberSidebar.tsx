import React from 'react';
import {
  LayoutDashboard,
  Wallet,
  CreditCard,
  ShieldCheck,
  Lock,
  LifeBuoy,
  ChevronDown,
  ChevronRight,
  User,
  FileText,
  X,
} from 'lucide-react';
import { ZimcoWordmark } from '../shared/ZimcoWordmark';
import { getActiveMemberSavingsAccounts } from '../../lib/memberAccounts';

export type MemberViewType =
  | 'dashboard'
  | 'monthly'
  | 'yearly'
  | 'os'
  | 'ss'
  | 'ia'
  | 'mca'
  | 'loans'
  | 'statement'
  | 'profile'
  | 'settings'
  | 'planning'
  | 'kyc'
  | 'helpdesk';

interface MemberSidebarProps {
  activeView: MemberViewType;
  setActiveView: (view: MemberViewType) => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
  isSavingsOpen: boolean;
  setIsSavingsOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
  kycStatus: 'draft' | 'submitted' | 'failed' | 'verified';
  outstandingLoans: number;
  memberData?: Record<string, any> | null;
}

export const MemberSidebar: React.FC<MemberSidebarProps> = ({
  activeView,
  setActiveView,
  isSidebarOpen,
  setIsSidebarOpen,
  isSavingsOpen,
  setIsSavingsOpen,
  isSidebarCollapsed,
  outstandingLoans,
  memberData,
}) => {
  const activeSavingsAccounts = getActiveMemberSavingsAccounts(memberData);
  const isAccountActive = activeSavingsAccounts.some((acc) => acc.viewKey === activeView);

  const handleNavClick = (view: MemberViewType) => {
    setActiveView(view);
    setIsSidebarOpen(false);
  };

  const navItemClass = (isActive: boolean) => `
    flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] transition-colors select-none cursor-pointer
    ${isActive
      ? 'bg-[#059669] text-white font-semibold'
      : 'text-emerald-100/80 hover:text-white hover:bg-[#064E3B] font-medium'
    }
  `;

  const subNavItemClass = (isActive: boolean) => `
    flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer
    ${isActive
      ? 'bg-[#064E3B] text-white font-semibold'
      : 'text-emerald-200/75 hover:text-white hover:bg-[#064E3B]/70 font-medium'
    }
  `;

  return (
    <>
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-[#062C22]/60 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`
          print:hidden
          fixed lg:sticky top-0 lg:top-16 inset-y-0 left-0 z-40
          bg-gradient-to-b from-[#062C22] to-[#042119] text-white border-r border-[#0D4A3A]
          flex flex-col h-screen lg:h-[calc(100vh-4rem)] shrink-0 self-start
          transition-all duration-200 ease-in-out
          ${isSidebarCollapsed ? 'lg:!hidden' : 'lg:flex lg:w-64'}
          ${isSidebarOpen ? 'translate-x-0 w-64 flex' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Compact Wordmark Header inside Sidebar */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-[#0D4A3A]">
          <ZimcoWordmark variant="dark" size="md" />
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-emerald-200/80 hover:text-white hover:bg-[#064E3B] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6 custom-scrollbar min-h-0">
          <div>
            <p className="px-3 text-[11px] font-semibold text-emerald-300/60 uppercase tracking-wider mb-2">
              Main
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className={`w-full text-left ${navItemClass(activeView === 'dashboard')}`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>Overview</span>
              </button>

              {activeSavingsAccounts.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setIsSavingsOpen((prev) => !prev)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] transition-colors select-none cursor-pointer ${
                      isAccountActive && activeView !== 'dashboard'
                        ? 'text-white bg-[#064E3B] font-semibold'
                        : 'text-emerald-100/80 hover:text-white hover:bg-[#064E3B] font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Wallet className="w-4 h-4 shrink-0" />
                      <span>My Accounts</span>
                    </div>
                    {isSavingsOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>

                  {isSavingsOpen && (
                    <div className="pl-5 pr-1 pt-1 pb-1 space-y-0.5 ml-4 mt-1 border-l border-[#0D4A3A]">
                      {activeSavingsAccounts.map((acc) => (
                        <button
                          key={acc.key}
                          type="button"
                          onClick={() => handleNavClick(acc.viewKey)}
                          className={`w-full text-left ${subNavItemClass(activeView === acc.viewKey)}`}
                        >
                          <span>{acc.label}</span>
                          <span className="text-[10px] font-mono opacity-75">{acc.code}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <p className="px-3 text-[11px] font-semibold text-emerald-300/60 uppercase tracking-wider mb-2">
              Financing &amp; Growth
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleNavClick('loans')}
                className={`w-full text-left justify-between ${navItemClass(activeView === 'loans')}`}
              >
                <div className="flex items-center gap-3">
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span>Loans &amp; Credit</span>
                </div>
                {outstandingLoans > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#FEF3C7] text-[#B45309] font-semibold">
                    Active
                  </span>
                )}
              </button>
            </div>
          </div>

          <div>
            <p className="px-3 text-[11px] font-semibold text-emerald-300/60 uppercase tracking-wider mb-2">
              Account &amp; Support
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleNavClick('profile')}
                className={`w-full text-left ${navItemClass(activeView === 'profile' || activeView === 'kyc')}`}
              >
                <User className="w-4 h-4 shrink-0" />
                <span>Profile</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('statement')}
                className={`w-full text-left ${navItemClass(activeView === 'statement')}`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Statement &amp; Security</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('settings')}
                className={`w-full text-left ${navItemClass(activeView === 'settings')}`}
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>Security &amp; Sessions</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('helpdesk')}
                className={`w-full text-left ${navItemClass(activeView === 'helpdesk')}`}
              >
                <LifeBuoy className="w-4 h-4 shrink-0" />
                <span>Help &amp; Support</span>
              </button>
            </div>
          </div>
        </div>

        <div className="p-3.5 border-t border-[#0D4A3A] bg-[#041E17]">
          <div className="flex items-center gap-2 text-emerald-200/80">
            <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
            <span className="text-[11px] leading-tight">256-Bit Encrypted Portal</span>
          </div>
        </div>
      </aside>
    </>
  );
};
