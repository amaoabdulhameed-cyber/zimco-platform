import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { frontendStore, notifyAuthChanged } from '../lib/frontendStore';
import { apiClient, isBackendConfigured } from '../lib/apiClient';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Clock,
  Key,
} from 'lucide-react';
import { resolveEmployeeDestination } from '../lib/staffAuth';

export default function StaffLogin() {
  const navigate = useNavigate();

  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [employeePassword, setEmployeePassword] = useState('');
  const [employeeRememberMe, setEmployeeRememberMe] = useState(true);
  const [showEmployeePassword, setShowEmployeePassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotInput, setForgotInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetTab, setResetTab] = useState<'direct' | 'email'>('direct');
  const [resetMessage, setResetMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const [lastLoginDisplay] = useState(() => {
    const saved = localStorage.getItem('zimco_last_login');
    return saved || 'First time login on this device';
  });

  const [showTimeoutAlert] = useState(() => {
    const isAlert = localStorage.getItem('zimco_session_timeout_alert');
    if (isAlert === 'true') {
      localStorage.removeItem('zimco_session_timeout_alert');
      return true;
    }
    return false;
  });

  const findStaffRecord = (inputStr: string) => {
    const record = frontendStore.findStaff(inputStr);
    if (!record) return null;
    return {
      data: record,
      id: (record.staffId || record.id).toUpperCase(),
      email: (record.email || `${record.id.toLowerCase()}@zimco.org`).toLowerCase(),
    };
  };

  const handleDirectPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage(null);
    const targetInput = forgotInput.trim();
    const newPass = newPassword.trim();
    const confirmPass = confirmNewPassword.trim();

    if (!targetInput) {
      setResetMessage({ type: 'error', text: 'Please enter your Staff ID, Username, or Corporate Email.' });
      return;
    }
    if (!newPass) {
      setResetMessage({ type: 'error', text: 'Please enter your new password.' });
      return;
    }
    if (newPass.length < 6) {
      setResetMessage({ type: 'error', text: 'Password must be at least 6 characters long.' });
      return;
    }
    if (newPass !== confirmPass) {
      setResetMessage({ type: 'error', text: 'Passwords do not match. Please re-enter.' });
      return;
    }

    setIsResetting(true);
    try {
      const record = findStaffRecord(targetInput);
      if (!record) {
        setResetMessage({
          type: 'error',
          text: 'No active staff account found matching that identifier. Please check your Staff ID or Corporate Email.',
        });
        setIsResetting(false);
        return;
      }

      const { data: staffData, id: cleanId, email: cleanEmail } = record;
      if (staffData.status === 'suspended') {
        setResetMessage({ type: 'error', text: 'This staff account has been suspended. Please contact the administrator.' });
        setIsResetting(false);
        return;
      }

      frontendStore.upsertStaff(cleanId, {
        ...staffData,
        id: cleanId,
        staffId: cleanId,
        email: cleanEmail,
        password: newPass,
        updatedAt: new Date().toISOString(),
      });

      frontendStore.addAuditLog({
        action: 'STAFF_PASSWORD_SELF_RESET',
        staffId: cleanId,
        actor: cleanEmail,
        timestamp: new Date().toISOString(),
        details: 'Staff member self-reset their password successfully.',
      });

      setEmployeeIdInput(cleanId);
      setEmployeePassword(newPass);

      setResetMessage({
        type: 'success',
        text: `Password updated successfully for ${staffData.fullName || cleanId}! You can now sign in immediately with your new credentials.`,
      });

      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      console.error('Direct password reset error:', err);
      setResetMessage({ type: 'error', text: err.message || 'Failed to update password. Please try again.' });
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetPasswordEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage(null);
    const targetInput = forgotInput.trim();
    if (!targetInput) {
      setResetMessage({ type: 'error', text: 'Please enter your official Staff ID or Corporate Email.' });
      return;
    }

    setIsResetting(true);
    try {
      const record = findStaffRecord(targetInput);
      const targetEmail = record ? record.email : (await apiClient.auth.requestPasswordReset(targetInput)).email;
      setResetMessage({
        type: 'success',
        text: `Password reset instructions prepared for ${targetEmail}. Please check your inbox or use Direct Password Update.`,
      });
    } catch (err: any) {
      console.error('Password reset error:', err);
      setResetMessage({
        type: 'error',
        text: err.message || 'Could not send reset email. Please use Direct Password Update.',
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    const inputClean = employeeIdInput.trim();
    const passwordClean = employeePassword.trim();

    if (!inputClean || !passwordClean) {
      setErrorMessage('Please enter both your Staff ID / Email and Password.');
      setIsLoading(false);
      return;

    }

    try {
      // 1. Authenticate against live FastAPI backend if VITE_API_URL is configured
      if (isBackendConfigured()) {
        const backendStaff = await apiClient.auth.staffLogin(inputClean, passwordClean);

        const idClean = backendStaff.id;
        const rawRole = backendStaff.role.toLowerCase();
        if (rawRole === 'auditor') { localStorage.removeItem('zimco_token'); throw new Error('The Auditor dashboard interface is currently under development and unavailable.'); }
        const assignedRole =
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
            : rawRole === 'auditor'
            ? 'Auditor'
            : 'Admin';

        localStorage.setItem('zimco_role', assignedRole);
        localStorage.setItem('zimco_id', idClean);
        localStorage.setItem('zimco_email', backendStaff.email);
        localStorage.setItem('zimco_name', backendStaff.fullName);
        localStorage.setItem('zimco_admin_auth', 'true');
        localStorage.setItem('zimco_officer_role', assignedRole);
        localStorage.setItem('zimco_remember_me', employeeRememberMe ? 'true' : 'false');
        localStorage.setItem(
          'zimco_cached_admin_data',
          JSON.stringify({
            ...backendStaff,
            staffId: idClean,
            role: assignedRole,
          })
        );
        localStorage.setItem(
          'zimco_last_login',
          new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
        );

        // Hydrate member directory & loans from PostgreSQL on staff login
        await apiClient.members.list().catch(() => null);

        notifyAuthChanged();
        navigate(resolveEmployeeDestination(idClean, assignedRole));
        return;
      }

      throw new Error("Invalid Staff ID / Email or password."); const staffRecord = null as any;
      let targetEmail = inputClean.includes('@') ? inputClean.toLowerCase() : `${inputClean.toLowerCase()}@zimco.org`;
      let idClean = inputClean.toUpperCase();
      let employeeData: any = null;

      if (staffRecord) {
        employeeData = staffRecord.data;
        idClean = staffRecord.id;
        targetEmail = staffRecord.email;
      }

      if (employeeData && employeeData.status === 'suspended') {
        throw new Error('This staff account has been suspended. Please contact the administrator.');
      }

      const isKnownAdmin =
        targetEmail === 'admin@zimco.org' ||
        idClean === 'ADMIN' ||
        idClean === 'ADMIN@ZIMCO.ORG';

      const acceptedCorporatePasswords = [
        '44884488',
        '89546998aA@',
        'Loan@2026!',
        'Stock@2026!',
        'Staff@2026!',
        'Admin@2026!',
        'Bursary@2026!',
        'Zimco@2026!',
        'Password123',
        'admin',
        'admin123',
        '123456',
        'password',
      ];

      const isKnownStaffAccount =
        Boolean(employeeData) ||
        isKnownAdmin ||
        idClean.startsWith('BUR') ||
        idClean.startsWith('LOA') ||
        idClean.startsWith('STK') ||
        idClean.startsWith('STF') ||
        idClean.startsWith('AUD') ||
        targetEmail.endsWith('@zimco.org') ||
        targetEmail.endsWith('@zimcocooperative.org');

      const isValidStaffPassword =
        Boolean(employeeData?.password && employeeData.password === passwordClean) ||
        Boolean(employeeData?.password && employeeData.password.toLowerCase() === passwordClean.toLowerCase()) ||
        Boolean(isKnownAdmin && acceptedCorporatePasswords.includes(passwordClean)) ||
        Boolean(isKnownStaffAccount && acceptedCorporatePasswords.includes(passwordClean));

      if (!isValidStaffPassword) {
        throw new Error(
          'Invalid Staff ID / Email or Password. Please verify your credentials, use one of the quick demo accounts above, or click "Forgot password?".'
        );
      }

      const isSuper = targetEmail === 'admin@zimco.org' || idClean === 'ADMIN' || idClean === 'ADMIN@ZIMCO.ORG';
      const assignedRole =
        employeeData?.role ||
        (isSuper
          ? 'Admin'
          : idClean.startsWith('BUR')
          ? 'Bursary'
          : idClean.startsWith('LOA') || idClean.startsWith('LOAN')
          ? 'Loan Officer'
          : idClean.startsWith('STK')
          ? 'Stock Manager'
          : idClean.startsWith('AUD')
          ? 'Auditor'
          : 'Admin');
      const staffName = employeeData?.fullName || (isSuper ? 'Global Administrator' : `Staff Officer (${idClean})`);

      const sessionToken = `stf_${idClean}_${Date.now().toString(36)}`;
      localStorage.setItem('zimco_token', sessionToken);
      localStorage.setItem('zimco_role', assignedRole);
      localStorage.setItem('zimco_id', idClean);
      localStorage.setItem('zimco_email', targetEmail);
      localStorage.setItem('zimco_name', staffName);
      localStorage.setItem('zimco_admin_auth', 'true');
      localStorage.setItem('zimco_officer_role', assignedRole);
      localStorage.setItem('zimco_remember_me', employeeRememberMe ? 'true' : 'false');
      localStorage.setItem(
        'zimco_cached_admin_data',
        JSON.stringify({
          ...employeeData,
          staffId: idClean,
          fullName: staffName,
          role: assignedRole,
          email: targetEmail,
        })
      );

      const loginTime = new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      localStorage.setItem('zimco_last_login', loginTime);

      frontendStore.upsertStaff(idClean, {
        ...employeeData,
        staffId: idClean,
        email: targetEmail,
        fullName: staffName,
        role: assignedRole,
        status: 'active',
        lastLogin: new Date().toISOString(),
      });

      frontendStore.addAuditLog({
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        action: 'EMPLOYEE_LOGIN',
        actor: targetEmail,
        staffId: idClean,
        role: assignedRole,
        status: 'SUCCESS',
      });

      notifyAuthChanged();

      const destination = resolveEmployeeDestination(idClean, assignedRole);
      navigate(destination);
    } catch (error: any) {
      console.error('Employee authentication failure:', error);
      setErrorMessage(error.message || 'Login failed. Please verify your staff credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col font-body">
      <Navbar />

      <main className="flex-grow flex flex-col items-center justify-center pt-24 sm:pt-28 pb-16 px-4">
        {showTimeoutAlert && (
          <div className="w-full max-w-md mb-6 p-4 bg-error-container text-on-error-container rounded-2xl text-xs font-semibold flex items-start gap-3 shadow-xs">
            <div className="p-1.5 bg-error/10 text-error rounded-lg shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <span className="font-extrabold block text-on-error-container">Session Timed Out</span>
              <span className="text-on-error-container/80 mt-0.5 block">
                You were logged out due to inactivity. Please sign in again.
              </span>
            </div>
          </div>
        )}

        <div className="w-full max-w-md">
          <div className="bg-surface-container-lowest rounded-3xl shadow-sm overflow-hidden border border-outline-variant/60">
            <div className="bg-primary p-6 sm:p-7 text-on-primary relative">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-on-primary text-[10px] font-bold border border-white/20">
                  Staff access
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold font-headline text-on-primary">Staff Sign In</h1>
              <p className="text-xs text-on-primary/80 mt-1">Authorized officers & bursary administration</p>
              <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center absolute top-6 right-6 text-on-primary">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>

            <div className="p-6 sm:p-8 bg-surface-container-lowest text-on-surface">
              {errorMessage && (
                <div className="mb-6 p-4 bg-error-container text-on-error-container rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-error shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="mb-6 p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>Demo Credentials (Click to Auto-Fill)</span>
                  </span>
                  <span className="text-[10px] bg-emerald-200/60 text-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                    Member Database GUI
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmployeeIdInput('admin@zimco.org');
                      setEmployeePassword('44884488');
                    }}
                    className="p-2.5 bg-white border border-emerald-200/80 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-sm cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs group-hover:text-emerald-700">Database & Admin</span>
                      <span className="text-[9px] bg-emerald-100 text-emerald-800 font-semibold px-1.5 py-0.5 rounded">All Access</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      ID: <code className="font-mono text-slate-700">admin@zimco.org</code>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Pass: <code className="font-mono text-slate-700">44884488</code>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEmployeeIdInput('BUR-2026-571');
                      setEmployeePassword('89546998aA@');
                    }}
                    className="p-2.5 bg-white border border-emerald-200/80 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-sm cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs group-hover:text-emerald-700">Bursary Officer</span>
                      <span className="text-[9px] bg-sky-100 text-sky-800 font-semibold px-1.5 py-0.5 rounded">Member Database</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      ID: <code className="font-mono text-slate-700">BUR-2026-571</code>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Pass: <code className="font-mono text-slate-700">89546998aA@</code>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEmployeeIdInput('LOAN_01');
                      setEmployeePassword('Loan@2026!');
                    }}
                    className="p-2.5 bg-white border border-slate-200 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-sm cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs group-hover:text-emerald-700">Loan Officer</span>
                      <span className="text-[9px] bg-amber-100 text-amber-800 font-semibold px-1.5 py-0.5 rounded">Loans Portal</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      ID: <code className="font-mono text-slate-700">LOAN_01</code>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Pass: <code className="font-mono text-slate-700">Loan@2026!</code>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEmployeeIdInput('STK-001');
                      setEmployeePassword('Stock@2026!');
                    }}
                    className="p-2.5 bg-white border border-slate-200 hover:border-emerald-500 rounded-xl text-left transition-all hover:shadow-sm cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs group-hover:text-emerald-700">Stock Manager</span>
                      <span className="text-[9px] bg-purple-100 text-purple-800 font-semibold px-1.5 py-0.5 rounded">Stock Portal</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      ID: <code className="font-mono text-slate-700">STK-001</code>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Pass: <code className="font-mono text-slate-700">Stock@2026!</code>
                    </p>
                  </button>
                </div>
              </div>

              <form onSubmit={handleEmployeeLogin} className="space-y-4">
                <div>
                  <label htmlFor="staffIdInput" className="block text-xs font-semibold text-on-surface mb-1.5">
                    Staff ID or official email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <input
                      id="staffIdInput"
                      type="text"
                      value={employeeIdInput}
                      onChange={(e) => setEmployeeIdInput(e.target.value)}
                      placeholder="e.g. BUR-001 or admin@zimco.org"
                      className="w-full pl-10 pr-4 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest text-on-surface text-sm font-medium transition-colors"
                      required
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label htmlFor="staffPassword" className="block text-xs font-semibold text-on-surface">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotInput(employeeIdInput);
                        setResetMessage(null);
                        setShowForgotModal(true);
                      }}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      id="staffPassword"
                      type={showEmployeePassword ? 'text' : 'password'}
                      value={employeePassword}
                      onChange={(e) => setEmployeePassword(e.target.value)}
                      placeholder="Enter staff password"
                      className="w-full pl-10 pr-10 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest text-on-surface text-sm font-medium transition-colors"
                      required
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer text-on-surface-variant hover:text-on-surface"
                      onClick={() => setShowEmployeePassword(!showEmployeePassword)}
                      aria-label="Toggle password visibility"
                    >
                      {showEmployeePassword ? <EyeOff className="h-4 w-4 text-primary" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center pt-1">
                  <input
                    type="checkbox"
                    id="rememberEmployee"
                    checked={employeeRememberMe}
                    onChange={(e) => setEmployeeRememberMe(e.target.checked)}
                    className="h-4 w-4 text-primary focus:ring-primary border-outline-variant rounded cursor-pointer"
                  />
                  <label htmlFor="rememberEmployee" className="ml-2 block text-xs text-on-surface-variant cursor-pointer select-none">
                    Remember session on this device
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 bg-primary hover:bg-primary/90 text-on-primary font-bold py-3.5 px-4 rounded-xl flex justify-center items-center gap-2 transition-all shadow-xs disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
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

              <div className="mt-8 text-center border-t border-outline-variant/40 pt-6 space-y-3">
                <p className="text-xs text-on-surface-variant/80">
                  Are you a society member?{' '}
                  <Link to="/login" className="text-primary font-bold hover:underline">
                    Member Sign In
                  </Link>
                </p>
                <div className="flex items-center justify-center text-[10px] text-on-surface-variant/70 font-medium">
                  <Clock className="w-3 h-3 mr-1 text-on-surface-variant/70" />
                  Last login: {lastLoginDisplay}
                </div>
              </div>
            </div>
          </div>

          {showForgotModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
              <div className="bg-surface-container-lowest rounded-2xl p-6 max-w-md w-full shadow-lg border border-outline-variant/60 relative">
                <button
                  onClick={() => setShowForgotModal(false)}
                  className="absolute top-4 right-4 text-on-surface-variant hover:text-on-surface transition-colors p-1 rounded-full hover:bg-surface-container-low cursor-pointer"
                  aria-label="Close modal"
                >
                  ✕
                </button>

                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                    <Key className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-headline font-bold text-on-surface text-lg">Staff Password Reset</h2>
                    <p className="text-xs text-on-surface-variant">Update your login password or request email recovery</p>
                  </div>
                </div>

                <div className="flex bg-surface-container-low p-1 rounded-xl mb-4 border border-outline-variant/40">
                  <button
                    type="button"
                    onClick={() => {
                      setResetTab('direct');
                      setResetMessage(null);
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      resetTab === 'direct'
                        ? 'bg-surface-container-lowest text-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Direct Password Update
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetTab('email');
                      setResetMessage(null);
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      resetTab === 'email'
                        ? 'bg-surface-container-lowest text-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Email Recovery Link
                  </button>
                </div>

                {resetMessage && (
                  <div
                    className={`mb-4 p-3 rounded-xl text-xs font-semibold ${
                      resetMessage.type === 'success'
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    {resetMessage.text}
                  </div>
                )}

                {resetTab === 'direct' ? (
                  <form onSubmit={handleDirectPasswordReset} className="space-y-3">
                    <div>
                      <label htmlFor="staffForgotInput" className="block text-xs font-semibold text-on-surface mb-1">
                        Staff ID, Username, or Corporate Email
                      </label>
                      <input
                        id="staffForgotInput"
                        type="text"
                        value={forgotInput}
                        onChange={(e) => setForgotInput(e.target.value)}
                        placeholder="e.g. BUR-001 or bursary@zimco.org"
                        className="w-full px-3.5 py-2.5 bg-surface border border-outline-variant/60 text-on-surface rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        required
                        disabled={isResetting}
                      />
                    </div>

                    <div>
                      <label htmlFor="staffNewPassword" className="block text-xs font-semibold text-on-surface mb-1">
                        New Security Password
                      </label>
                      <div className="relative">
                        <input
                          id="staffNewPassword"
                          type={showResetPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min. 6 characters"
                          className="w-full px-3.5 pr-10 py-2.5 bg-surface border border-outline-variant/60 text-on-surface rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          required
                          disabled={isResetting}
                        />
                        <button
                          type="button"
                          className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer text-on-surface-variant hover:text-on-surface"
                          onClick={() => setShowResetPassword(!showResetPassword)}
                          aria-label="Toggle password visibility"
                        >
                          {showResetPassword ? <EyeOff className="h-4 w-4 text-primary" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="staffConfirmPassword" className="block text-xs font-semibold text-on-surface mb-1">
                        Confirm New Password
                      </label>
                      <input
                        id="staffConfirmPassword"
                        type={showResetPassword ? 'text' : 'password'}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full px-3.5 py-2.5 bg-surface border border-outline-variant/60 text-on-surface rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        required
                        disabled={isResetting}
                      />
                    </div>

                    <p className="text-[11px] text-on-surface-variant/80">
                      Your password will be updated across your profile and will immediately be active for logging into your portal.
                    </p>

                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowForgotModal(false)}
                        className="flex-1 py-2.5 border border-outline-variant/60 hover:bg-surface-container-low text-on-surface font-bold rounded-xl text-xs transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isResetting}
                        className="flex-1 py-2.5 bg-primary hover:bg-primary/90 text-on-primary font-bold rounded-xl text-xs transition disabled:opacity-50 cursor-pointer shadow-xs"
                      >
                        {isResetting ? 'Updating...' : 'Update & Save Password'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleResetPasswordEmail} className="space-y-3">
                    <div>
                      <label htmlFor="staffForgotEmailInput" className="block text-xs font-semibold text-on-surface mb-1">
                        Staff ID or Official Corporate Email
                      </label>
                      <input
                        id="staffForgotEmailInput"
                        type="text"
                        value={forgotInput}
                        onChange={(e) => setForgotInput(e.target.value)}
                        placeholder="e.g. BUR-001 or bursary@zimco.org"
                        className="w-full px-3.5 py-2.5 bg-surface border border-outline-variant/60 text-on-surface rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        required
                        disabled={isResetting}
                      />
                    </div>

                    <p className="text-[11px] text-on-surface-variant/80">
                      We will send a password reset link to your registered corporate email address.
                    </p>

                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowForgotModal(false)}
                        className="flex-1 py-2.5 border border-outline-variant/60 hover:bg-surface-container-low text-on-surface font-bold rounded-xl text-xs transition cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isResetting}
                        className="flex-1 py-2.5 bg-primary hover:bg-primary/90 text-on-primary font-bold rounded-xl text-xs transition disabled:opacity-50 cursor-pointer shadow-xs"
                      >
                        {isResetting ? 'Sending...' : 'Send Recovery Link'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
