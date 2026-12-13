import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import {
  Landmark,
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowRight,
  CreditCard,
  Lock,
} from 'lucide-react';
import { frontendStore, notifyAuthChanged } from '../lib/frontendStore';
import {
  deriveDefaultPassword,
  isExactOrTokenNameMatch,
} from '../lib/deductionNormalizer';
import { resolveEmployeeDestination } from '../lib/staffAuth';
import { apiClient } from '../lib/apiClient';

const normalizeClean = (str: string) => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default function Portal() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'member' | 'employee'>('member');

  const [memberIdInput, setMemberIdInput] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberRememberMe, setMemberRememberMe] = useState(true);
  const [showMemberPassword, setShowMemberPassword] = useState(false);

  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [employeePassword, setEmployeePassword] = useState('');
  const [employeeRememberMe, setEmployeeRememberMe] = useState(true);
  const [showEmployeePassword, setShowEmployeePassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    const inputClean = memberIdInput.trim();
    const passwordClean = memberPassword.trim();

    if (!inputClean || !passwordClean) {
      setErrorMessage('Please enter both your Member ID / Email and Password.');
      setIsLoading(false);
      return;
    }

    try {
      const backendMember = await apiClient.auth.login(inputClean, passwordClean);

      const targetId = backendMember.id;
      const resolvedName = backendMember.fullName || targetId;
      const email = (backendMember.email || '').toLowerCase();

      localStorage.setItem('zimco_role', 'member');
      localStorage.setItem('zimco_id', targetId);
      localStorage.setItem('zimco_doc_id', targetId);
      localStorage.setItem('zimco_name', resolvedName);
      localStorage.setItem('zimco_email', email);
      localStorage.setItem('zimco_remember_me', memberRememberMe ? 'true' : 'false');
      localStorage.setItem('zimco_login_time', new Date().toISOString());

      localStorage.setItem(
        'zimco_cached_member_data',
        JSON.stringify({
          ...backendMember,
          id: targetId,
          fullName: resolvedName,
          email,
        })
      );

      notifyAuthChanged();
      navigate('/dashboard');
    } catch (err: any) {
      localStorage.removeItem('zimco_token');
      localStorage.removeItem('zimco_role');
      localStorage.removeItem('zimco_id');
      setErrorMessage(err?.message || 'Invalid Member ID / Email or Password.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    const inputClean = employeeIdInput.trim();
    const passwordClean = employeePassword.trim();

    if (!inputClean || !passwordClean) {
      setErrorMessage('Please enter both Staff ID or Official Email and Password.');
      setIsLoading(false);
      return;
    }

    try {
      const backendStaff = await apiClient.auth.staffLogin(inputClean, passwordClean);
      const rawRole = backendStaff.role.toLowerCase();

      if (rawRole === 'auditor') {
        localStorage.removeItem('zimco_token');
        throw new Error('The Auditor dashboard interface is currently under development and unavailable.');
      }

      const resolvedRole =
        rawRole === 'admin'
          ? 'Admin'
          : rawRole === 'dataadmin'
          ? 'Data Admin'
          : rawRole === 'bursary'
          ? 'Bursary'
          : rawRole === 'loanofficer'
          ? 'Loan Officer'
          : rawRole === 'stockmanager'
          ? 'Stock Manager'
          : 'Admin';

      const staffId = backendStaff.id;
      const email = (backendStaff.email || '').toLowerCase();
      const staffName = backendStaff.fullName || staffId;

      localStorage.setItem('zimco_role', resolvedRole);
      localStorage.setItem('zimco_id', staffId);
      localStorage.setItem('zimco_email', email);
      localStorage.setItem('zimco_name', staffName);
      localStorage.setItem('zimco_admin_auth', 'true');
      localStorage.setItem('zimco_officer_role', resolvedRole);
      localStorage.setItem('zimco_remember_me', employeeRememberMe ? 'true' : 'false');
      localStorage.setItem(
        'zimco_cached_admin_data',
        JSON.stringify({
          ...backendStaff,
          staffId,
          fullName: staffName,
          role: resolvedRole,
          email,
        })
      );
      localStorage.setItem('zimco_login_time', new Date().toISOString());

      notifyAuthChanged();

      const dest = resolveEmployeeDestination(staffId, resolvedRole);
      navigate(dest);
    } catch (err: any) {
      localStorage.removeItem('zimco_token');
      localStorage.removeItem('zimco_admin_auth');
      localStorage.removeItem('zimco_role');
      localStorage.removeItem('zimco_officer_role');
      setErrorMessage(err?.message || 'Invalid Staff ID / Email or Password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-surface font-body text-on-surface min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-grow flex flex-col items-center justify-center pt-24 sm:pt-28 pb-16 px-4 relative">
        <div className="w-full max-w-[480px]">
          <div className="rounded-3xl shadow-sm overflow-hidden border border-outline-variant/60 bg-surface-container-lowest">
            <div className="bg-primary p-6 sm:p-7 text-on-primary relative">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-on-primary text-[10px] font-bold border border-white/20">
                  {activeTab === 'member' ? 'Member Portal' : 'Staff access'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold font-headline text-on-primary">
                {activeTab === 'member' ? 'Member Sign In' : 'Staff Sign In'}
              </h1>
              <p className="text-xs text-on-primary/80 mt-1">
                {activeTab === 'member'
                  ? 'Access your co-operative savings & passbook ledger'
                  : 'Authorized officers & bursary administration'}
              </p>
              <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center absolute top-6 right-6 text-on-primary">
                {activeTab === 'member' ? <Landmark className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="bg-surface-container-low p-1 rounded-xl flex mb-6 border border-outline-variant/40">
                <button
                  onClick={() => {
                    setActiveTab('member');
                    setErrorMessage('');
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'member'
                      ? 'bg-surface-container-lowest text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Member Sign In
                </button>
                <button
                  onClick={() => {
                    setActiveTab('employee');
                    setErrorMessage('');
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'employee'
                      ? 'bg-surface-container-lowest text-primary shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Staff Sign In
                </button>
              </div>

              {errorMessage && (
                <div className="mb-6 p-4 bg-error-container text-on-error-container rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-error shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {activeTab === 'member' ? (
                <form className="space-y-4" onSubmit={handleMemberLogin}>
                  <div>
                    <label className="block text-xs font-semibold text-on-surface mb-1.5">
                      Member ID or registered email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                        <CreditCard className="h-4 w-4" />
                      </div>
                      <input
                        className="w-full pl-10 pr-4 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest transition-colors text-sm font-medium text-on-surface"
                        placeholder="e.g. ZIM-2026-001 or name@example.com"
                        type="text"
                        value={memberIdInput}
                        onChange={(e) => setMemberIdInput(e.target.value)}
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-semibold text-on-surface">Password</label>
                      <Link to="/login" className="text-xs font-semibold text-primary hover:underline">
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                        <Lock className="h-4 w-4" />
                      </div>
                      <input
                        className="w-full pl-10 pr-10 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest transition-colors text-sm font-medium text-on-surface"
                        placeholder="Enter password"
                        type={showMemberPassword ? 'text' : 'password'}
                        value={memberPassword}
                        onChange={(e) => setMemberPassword(e.target.value)}
                        required
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowMemberPassword(!showMemberPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-on-surface-variant hover:text-on-surface cursor-pointer"
                      >
                        {showMemberPassword ? <EyeOff className="h-4 w-4 text-primary" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center pt-1">
                    <input
                      id="rem-mem"
                      type="checkbox"
                      checked={memberRememberMe}
                      onChange={(e) => setMemberRememberMe(e.target.checked)}
                      className="h-4 w-4 text-primary focus:ring-primary border-outline-variant rounded cursor-pointer"
                    />
                    <label htmlFor="rem-mem" className="ml-2 block text-xs text-on-surface-variant cursor-pointer select-none">
                      Remember session on this device
                    </label>
                  </div>

                  <button
                    disabled={isLoading}
                    className="w-full mt-2 bg-primary hover:bg-primary/90 text-on-primary font-bold py-3.5 px-4 rounded-xl flex justify-center items-center gap-2 transition-colors shadow-xs disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                    type="submit"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form className="space-y-4" onSubmit={handleEmployeeLogin}>
                  <div className="p-3.5 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-emerald-900 uppercase tracking-wider flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Demo Staff Credentials</span>
                      </span>
                      <span className="text-[9px] bg-emerald-200/60 text-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                        Member Database GUI
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEmployeeIdInput('admin@zimco.org');
                          setEmployeePassword('44884488');
                        }}
                        className="p-2 bg-white border border-emerald-200 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-2xs cursor-pointer"
                      >
                        <p className="font-bold text-slate-900 text-[11px]">Admin / Database</p>
                        <p className="text-[10px] text-slate-500 font-mono">admin@zimco.org</p>
                        <p className="text-[10px] text-slate-500 font-mono">44884488</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEmployeeIdInput('BUR-2026-571');
                          setEmployeePassword('89546998aA@');
                        }}
                        className="p-2 bg-white border border-emerald-200 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-2xs cursor-pointer"
                      >
                        <p className="font-bold text-slate-900 text-[11px]">Bursary Officer</p>
                        <p className="text-[10px] text-slate-500 font-mono">BUR-2026-571</p>
                        <p className="text-[10px] text-slate-500 font-mono">89546998aA@</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEmployeeIdInput('LOAN_01');
                          setEmployeePassword('Loan@2026!');
                        }}
                        className="p-2 bg-white border border-slate-200 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-2xs cursor-pointer"
                      >
                        <p className="font-bold text-slate-900 text-[11px]">Loan Officer</p>
                        <p className="text-[10px] text-slate-500 font-mono">LOAN_01</p>
                        <p className="text-[10px] text-slate-500 font-mono">Loan@2026!</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEmployeeIdInput('STK-001');
                          setEmployeePassword('Stock@2026!');
                        }}
                        className="p-2 bg-white border border-slate-200 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-2xs cursor-pointer"
                      >
                        <p className="font-bold text-slate-900 text-[11px]">Stock Manager</p>
                        <p className="text-[10px] text-slate-500 font-mono">STK-001</p>
                        <p className="text-[10px] text-slate-500 font-mono">Stock@2026!</p>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-on-surface mb-1.5">
                      Staff ID or official email
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <input
                        className="w-full pl-10 pr-4 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest transition-colors text-sm font-medium text-on-surface"
                        placeholder="e.g. BUR-001 or admin@zimco.org"
                        type="text"
                        value={employeeIdInput}
                        onChange={(e) => setEmployeeIdInput(e.target.value)}
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-on-surface mb-1.5">Password</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                        <Lock className="h-4 w-4" />
                      </div>
                      <input
                        className="w-full pl-10 pr-10 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest transition-colors text-sm font-medium text-on-surface"
                        placeholder="Enter staff password"
                        type={showEmployeePassword ? 'text' : 'password'}
                        value={employeePassword}
                        onChange={(e) => setEmployeePassword(e.target.value)}
                        required
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmployeePassword(!showEmployeePassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-on-surface-variant hover:text-on-surface cursor-pointer"
                      >
                        {showEmployeePassword ? <EyeOff className="h-4 w-4 text-primary" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center pt-1">
                    <input
                      id="rem-emp"
                      type="checkbox"
                      checked={employeeRememberMe}
                      onChange={(e) => setEmployeeRememberMe(e.target.checked)}
                      className="h-4 w-4 text-primary focus:ring-primary border-outline-variant rounded cursor-pointer"
                    />
                    <label htmlFor="rem-emp" className="ml-2 block text-xs text-on-surface-variant cursor-pointer select-none">
                      Remember session on this device
                    </label>
                  </div>

                  <button
                    disabled={isLoading}
                    className="w-full mt-2 bg-primary hover:bg-primary/90 text-on-primary font-bold py-3.5 px-4 rounded-xl flex justify-center items-center gap-2 transition-colors shadow-xs disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                    type="submit"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}

              <div className="mt-8 pt-6 border-t border-outline-variant/40 flex flex-col items-center gap-2 text-center">
                <p className="text-xs text-on-surface-variant">
                  {activeTab === 'member' ? (
                    <span>Official member account sign-in portal.</span>
                  ) : (
                    <span>Restricted to authorized cooperative officers only.</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
