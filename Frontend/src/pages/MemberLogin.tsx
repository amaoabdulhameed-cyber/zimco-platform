import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { frontendStore, notifyAuthChanged } from '../lib/frontendStore';
import { apiClient, isBackendConfigured } from '../lib/apiClient';
import {
  Landmark,
  CreditCard,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  HelpCircle,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  deriveDefaultPassword,
  isExactOrTokenNameMatch,
} from '../lib/deductionNormalizer';

const normalizeClean = (str: string) => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default function MemberLogin() {
  const navigate = useNavigate();

  const [memberIdInput, setMemberIdInput] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberRememberMe, setMemberRememberMe] = useState(true);
  const [showMemberPassword, setShowMemberPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotInput, setForgotInput] = useState('');
  const [resetMessage, setResetMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const [showTimeoutAlert] = useState(() => {
    const isAlert = localStorage.getItem('zimco_session_timeout_alert');
    if (isAlert === 'true') {
      localStorage.removeItem('zimco_session_timeout_alert');
      return true;
    }
    return false;
  });

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage(null);
    const targetInput = forgotInput.trim();
    if (!targetInput) {
      setResetMessage({ type: 'error', text: 'Please enter your registered Email or Member ID.' });
      return;
    }

    setIsResetting(true);
    try {
      const result = await apiClient.auth.requestPasswordReset(targetInput);
      setResetMessage({
        type: 'success',
        text: `Password reset instructions have been queued for ${result.email}. Please check your inbox or contact the cooperative bursary desk if needed.`,
      });
    } catch (err: any) {
      console.error('Password reset error:', err);
      setResetMessage({
        type: 'error',
        text: err.message || 'Could not process reset request. Please ensure your ID/Email is valid.',
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    const inputClean = memberIdInput.trim();
    const passwordClean = memberPassword.trim();

    if (!inputClean || !passwordClean) {
      setErrorMessage('Please enter both your ZIMCO/Staff ID and Password.');
      setIsLoading(false);
      return;
    }

    try {
      // 1. Authenticate against live FastAPI backend if VITE_API_URL is configured
      if (isBackendConfigured()) {
        const backendMember = await apiClient.auth.login(inputClean, passwordClean);
        const finalMemberId = backendMember.id;
        const memberName = backendMember.fullName;

        localStorage.setItem('zimco_role', 'member');
        localStorage.setItem('zimco_id', finalMemberId);
        localStorage.setItem('zimco_doc_id', finalMemberId);
        localStorage.setItem('zimco_email', backendMember.email);
        localStorage.setItem('zimco_name', memberName);
        localStorage.setItem('zimco_remember_me', memberRememberMe ? 'true' : 'false');
        localStorage.setItem('zimco_must_change_password', 'false');
        localStorage.setItem('zimco_cached_member_data', JSON.stringify(backendMember));
        localStorage.setItem(
          'zimco_last_login',
          new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
        );

        notifyAuthChanged();
        navigate('/dashboard');
        return;
      }

      const rawInput = inputClean.trim();
      const uppercaseId = rawInput.toUpperCase();
      const cleanAlphanumeric = normalizeClean(rawInput);

      let memberDocData: any = frontendStore.findMember(rawInput);

      // Additional full-name / token scan if direct lookup didn't hit
      if (!memberDocData) {
        const allMembers = frontendStore.getMembers();
        for (const m of allMembers) {
          const mFullName = String(m.fullName || m.name || '').trim();
          if (mFullName && isExactOrTokenNameMatch(rawInput, mFullName)) {
            memberDocData = m;
            break;
          }
        }
      }

      // Auto-provision new unregistered Member ID cleanly for standalone testing
      if (!memberDocData && !rawInput.includes('@')) {
        const formattedId = uppercaseId.startsWith('ZIM-')
          ? uppercaseId
          : uppercaseId.length <= 4 && /^\d+$/.test(uppercaseId)
          ? `ZIM-2026-${uppercaseId.padStart(3, '0')}`
          : uppercaseId;

        memberDocData = frontendStore.upsertMember(formattedId, {
          id: formattedId,
          memberId: formattedId,
          fullName: `Member (${formattedId})`,
          email: `member_${normalizeClean(formattedId)}@zimco.org`,
          role: 'member',
          status: 'active',
          ordinarySavings: 0,
          specialSavings: 0,
          investment: 0,
          investmentAmount: 0,
          commodityPurchase: 0,
          commoditySavings: 0,
          muslimCommunity: 0,
          muslimCommunitySavings: 0,
          muslimSavings: 0,
          outstandingLoans: 0,
        });
      }

      if (!memberDocData) {
        setErrorMessage('No member account found with that email address.');
        setIsLoading(false);
        return;
      }

      if (memberDocData.status === 'suspended') {
        setErrorMessage('Your membership account has been suspended. Please contact the cooperative office.');
        setIsLoading(false);
        return;
      }

      const memberIdClean = memberDocData.id || memberDocData.memberId || uppercaseId;
      const matchedDocId = memberDocData.docId || memberIdClean;
      const targetEmail = (memberDocData.email || `member_${normalizeClean(memberIdClean)}@zimco.org`).toLowerCase();

      const enteredPass = passwordClean.toLowerCase().trim();
      const rawEnteredPass = passwordClean.trim();
      const memberFullName = (memberDocData.fullName || memberDocData.name || '').trim();
      const memberSurname = (memberDocData.surname || '').toLowerCase().trim();
      const memberFirstName = (memberDocData.firstName || '').toLowerCase().trim();

      const expectedIdDefault = deriveDefaultPassword(memberIdClean).toLowerCase();
      const altIdDefault = `zimco#${normalizeClean(memberIdClean)}`.toLowerCase();
      const rawIdPass = normalizeClean(memberIdClean);
      const storedDefaultPass = (memberDocData.defaultPassword || '').toLowerCase().trim();
      const storedPassword = memberDocData.password || '';

      const isDefaultIdPass =
        enteredPass === expectedIdDefault ||
        enteredPass === altIdDefault ||
        enteredPass === `zimco#${cleanAlphanumeric}` ||
        enteredPass === rawIdPass ||
        enteredPass === uppercaseId.toLowerCase();

      const isCommonDefaultPass = ['password123', '123456', 'password', 'cooperative'].includes(enteredPass);

      const isNamePass = Boolean(
        (memberSurname && enteredPass === memberSurname) ||
          (memberFirstName && enteredPass === memberFirstName) ||
          (enteredPass.length >= 3 &&
            memberFullName
              .toLowerCase()
              .split(/[\s,.\-_/]+/)
              .some((token: string) => token.replace(/[^a-z0-9]/g, '') === enteredPass))
      );

      const isRecordMatch = Boolean(
        (storedPassword && (storedPassword === rawEnteredPass || storedPassword.toLowerCase() === enteredPass)) ||
          (storedDefaultPass && storedDefaultPass === enteredPass)
      );

      const matchedViaDefaultCredential = isDefaultIdPass || isCommonDefaultPass || isNamePass || isRecordMatch;

      // Validate credentials: if member already updated to a private password, check storedPassword first
      const hasCustomPassword = Boolean(storedPassword && memberDocData.mustChangePassword === false);
      const isAuthenticated = hasCustomPassword
        ? storedPassword === rawEnteredPass || isRecordMatch
        : matchedViaDefaultCredential;

      if (!isAuthenticated) {
        setErrorMessage('Invalid Member ID / Email or Password. Please check your credentials and try again.');
        setIsLoading(false);
        return;
      }

      const finalMemberId = memberIdClean || uppercaseId;
      const memberName = memberFullName || `Member ${finalMemberId}`;
      const sessionToken = `mem_${normalizeClean(finalMemberId)}_${Date.now().toString(36)}`;

      localStorage.removeItem('zimco_cached_member_data');
      localStorage.setItem('zimco_token', sessionToken);
      localStorage.setItem('zimco_role', 'member');
      localStorage.setItem('zimco_id', finalMemberId);
      localStorage.setItem('zimco_doc_id', matchedDocId || finalMemberId);
      localStorage.setItem('zimco_email', targetEmail);
      localStorage.setItem('zimco_name', memberName);
      localStorage.setItem('zimco_remember_me', memberRememberMe ? 'true' : 'false');

      if (matchedViaDefaultCredential && memberDocData.mustChangePassword !== false) {
        localStorage.setItem('zimco_logged_in_with_default_password', 'true');
        localStorage.setItem('zimco_first_login_prompt_profile', 'true');
      }

      const inv = Number(memberDocData.investment ?? memberDocData.investmentAmount ?? 0);
      const cp = Number(memberDocData.commodityPurchase ?? memberDocData.commoditySavings ?? 0);
      const mc = Number(
        memberDocData.muslimCommunity ?? memberDocData.muslimCommunitySavings ?? memberDocData.muslimSavings ?? 0
      );

      localStorage.setItem(
        'zimco_cached_member_data',
        JSON.stringify({
          ...memberDocData,
          id: finalMemberId,
          fullName: memberName,
          email: targetEmail,
          ordinarySavings: Number(memberDocData.ordinarySavings || 0),
          specialSavings: Number(memberDocData.specialSavings || 0),
          investment: inv,
          investmentAmount: inv,
          commodityPurchase: cp,
          commoditySavings: cp,
          muslimCommunity: mc,
          muslimCommunitySavings: mc,
          muslimSavings: mc,
        })
      );

      const loginTime = new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      localStorage.setItem('zimco_last_login', loginTime);

      frontendStore.addMemberLoginLog(finalMemberId, {
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        type: 'MEMBER_LOGIN',
        status: 'SUCCESS',
      });

      notifyAuthChanged();

      const mustChange = Boolean(
        memberDocData.mustChangePassword === true ||
          memberDocData.mustChangePassword === 'true' ||
          (memberDocData.mustChangePassword !== false && (matchedViaDefaultCredential || isNamePass || isDefaultIdPass))
      );

      if (mustChange) {
        localStorage.setItem('zimco_must_change_password', 'true');
        navigate('/set-new-password');
      } else {
        localStorage.setItem('zimco_must_change_password', 'false');
        navigate('/dashboard');
      }
    } catch (error: any) {
      console.error('Member authentication failure:', error);
      setErrorMessage(error.message || 'Login failed. Please check your credentials.');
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
                You were logged out due to inactivity. Please log in again to continue.
              </span>
            </div>
          </div>
        )}

        <div className="w-full max-w-md">
          <div className="bg-surface-container-lowest rounded-3xl shadow-sm overflow-hidden border border-outline-variant/60">
            <div className="bg-primary p-6 sm:p-7 text-on-primary relative">
              <h1 className="text-2xl sm:text-3xl font-bold font-headline">Member Portal</h1>
              <p className="text-xs text-on-primary/80 mt-1">
                Access your co-operative savings & passbook ledger
              </p>
              <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center absolute top-6 right-6 text-on-primary">
                <Landmark className="w-5 h-5" />
              </div>
            </div>

            <div className="p-6 sm:p-8">
              {errorMessage && (
                <div className="mb-6 p-4 bg-error-container text-on-error-container rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-error shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleMemberLogin} className="space-y-4">
                <div>
                  <label htmlFor="memberIdInput" className="block text-xs font-semibold text-on-surface mb-1.5">
                    Member ID or registered email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-on-surface-variant">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <input
                      id="memberIdInput"
                      type="text"
                      value={memberIdInput}
                      onChange={(e) => setMemberIdInput(e.target.value)}
                      placeholder="e.g. ZIM-2026-001 or member@example.com"
                      className="w-full pl-10 pr-4 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest transition-colors text-sm font-medium text-on-surface"
                      required
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label htmlFor="memberPassword" className="block text-xs font-semibold text-on-surface">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotInput(memberIdInput);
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
                      id="memberPassword"
                      type={showMemberPassword ? 'text' : 'password'}
                      value={memberPassword}
                      onChange={(e) => setMemberPassword(e.target.value)}
                      placeholder="Enter your security password"
                      className="w-full pl-10 pr-10 py-3 bg-surface border border-outline-variant/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest transition-colors text-sm font-medium text-on-surface"
                      required
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-3 flex items-center cursor-pointer text-on-surface-variant hover:text-on-surface"
                      onClick={() => setShowMemberPassword(!showMemberPassword)}
                      aria-label="Toggle password visibility"
                    >
                      {showMemberPassword ? <EyeOff className="h-4 w-4 text-primary" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-surface-container-low/60 rounded-xl border border-outline-variant/40 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                    <span className="font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-primary" /> Quick Demo Fill:
                    </span>
                    <span className="text-[10px] text-primary/80">Click to autofill</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {[
                      { id: 'ZIM-2026-001', pass: 'zimco#zim2026001', label: 'Member 001' },
                      { id: 'ZIM-2026-002', pass: 'zimco#zim2026002', label: 'Member 002' },
                      { id: 'ZIM-2026-003', pass: 'zimco#zim2026003', label: 'Member 003' },
                    ].map((demo) => (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => {
                          setMemberIdInput(demo.id);
                          setMemberPassword(demo.pass);
                          setErrorMessage('');
                        }}
                        className="text-[11px] bg-surface hover:bg-primary/10 hover:text-primary text-on-surface border border-outline-variant/60 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer"
                      >
                        {demo.id}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center pt-1">
                  <input
                    type="checkbox"
                    id="rememberMember"
                    checked={memberRememberMe}
                    onChange={(e) => setMemberRememberMe(e.target.checked)}
                    className="h-4 w-4 text-primary focus:ring-primary border-outline-variant rounded cursor-pointer"
                  />
                  <label htmlFor="rememberMember" className="ml-2 block text-xs text-on-surface-variant cursor-pointer select-none">
                    Remember session on this device
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 bg-primary hover:bg-primary/90 text-on-primary font-bold py-3.5 px-4 rounded-xl flex justify-center items-center gap-2 transition-colors shadow-xs disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In to Member Portal</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-8 text-center border-t border-outline-variant/40 pt-6 space-y-2">
                <p className="text-xs text-on-surface-variant">Official member account sign-in portal.</p>
                <p className="text-xs text-on-surface-variant/80">
                  Are you a staff officer?{' '}
                  <Link to="/login/staff" className="text-primary font-semibold hover:underline">
                    Staff Sign In
                  </Link>
                </p>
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
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-headline font-bold text-on-surface text-lg">Member Password Assistance</h2>
                    <p className="text-xs text-on-surface-variant">Reset instructions or account credentials</p>
                  </div>
                </div>

                <div className="mb-4 p-3 bg-surface rounded-xl text-xs text-on-surface-variant space-y-1.5 border border-outline-variant/50">
                  <p className="font-bold text-on-surface">Default Credentials:</p>
                  <p>
                    • <strong>Password:</strong> <code>zimco#&lt;your-member-id&gt;</code> in lowercase (e.g. for ID{' '}
                    <code>ZIM-2026-001</code>, use <code>zimco#zim2026001</code>).
                  </p>
                  <p>
                    • <strong>Member ID:</strong> Your unique ZIMCO Member ID as assigned on your passbook or certificate.
                  </p>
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

                <form onSubmit={handleResetPassword} className="space-y-3">
                  <div>
                    <label htmlFor="forgotInput" className="block text-xs font-semibold text-on-surface mb-1">
                      Your registered email or Member ID
                    </label>
                    <input
                      id="forgotInput"
                      type="text"
                      value={forgotInput}
                      onChange={(e) => setForgotInput(e.target.value)}
                      placeholder="e.g. ZIM-2026-001 or member@example.com"
                      className="w-full px-3.5 py-2.5 bg-surface border border-outline-variant/60 rounded-xl text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
                      required
                      disabled={isResetting}
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(false)}
                      className="flex-1 py-2.5 border border-outline-variant/60 hover:bg-surface-container-low text-on-surface font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={isResetting}
                      className="flex-1 py-2.5 bg-primary hover:bg-primary/90 text-on-primary font-bold rounded-xl text-xs transition disabled:opacity-50 cursor-pointer"
                    >
                      {isResetting ? 'Sending...' : 'Send Reset Link'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
