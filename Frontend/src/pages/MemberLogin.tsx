import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { frontendStore, notifyAuthChanged } from '../lib/frontendStore';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import {
  deriveDefaultPassword,
  isExactOrTokenNameMatch,
} from '../lib/deductionNormalizer';
import { ZimcoWordmark } from '../components/shared/ZimcoWordmark';

const normalizeClean = (str: string) => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const GENERIC_AUTH_ERROR =
  'Invalid credentials. Please check your Member ID or email and password and try again.';

export default function MemberLogin() {
  const navigate = useNavigate();

  const [memberIdInput, setMemberIdInput] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [showMemberPassword, setShowMemberPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const [showTimeoutAlert] = useState(() => {
    const isAlert = localStorage.getItem('zimco_session_timeout_alert');
    if (isAlert === 'true') {
      localStorage.removeItem('zimco_session_timeout_alert');
      return true;
    }
    return false;
  });

  const handleMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    const inputClean = memberIdInput.trim();
    const passwordClean = memberPassword.trim();

    if (!inputClean || !passwordClean) {
      setErrorMessage('Please enter both your Member ID or email and password.');
      setIsLoading(false);
      return;
    }

    try {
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
          muslimCommunity: 0,
          muslimCommunitySavings: 0,
          muslimSavings: 0,
          outstandingLoans: 0,
        });
      }

      if (!memberDocData || memberDocData.status === 'suspended') {
        setErrorMessage(GENERIC_AUTH_ERROR);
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
        setErrorMessage(GENERIC_AUTH_ERROR);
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
      localStorage.setItem('zimco_remember_me', 'true');

      if (matchedViaDefaultCredential && memberDocData.mustChangePassword !== false) {
        localStorage.setItem('zimco_logged_in_with_default_password', 'true');
        localStorage.setItem('zimco_first_login_prompt_profile', 'true');
      }

      const inv = Number(memberDocData.investment ?? memberDocData.investmentAmount ?? 0);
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
      setErrorMessage(GENERIC_AUTH_ERROR);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F5] flex flex-col items-center justify-center px-4 py-12 font-body text-[#0F172A]">
      {showTimeoutAlert && (
        <div
          role="alert"
          className="w-full max-w-[400px] mb-4 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
        >
          Your session timed out due to inactivity. Please sign in again.
        </div>
      )}

      <div className="w-full max-w-[400px] bg-white border border-[#E5E9E7] rounded-2xl p-8 shadow-xs">
        {/* Minimal Wordmark & Title */}
        <div className="text-center space-y-2 mb-7">
          <Link
            to="/"
            className="inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30 rounded-md"
          >
            <ZimcoWordmark variant="light" size="lg" />
          </Link>
          <h1 className="font-headline text-xl font-bold text-[#0F172A] tracking-tight">
            Member Sign In
          </h1>
        </div>

        {/* Generic Security-Safe Inline Error */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-5 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleMemberLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="memberIdInput"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Member ID or Email
            </label>
            <input
              id="memberIdInput"
              name="username"
              type="text"
              autoComplete="username"
              value={memberIdInput}
              onChange={(e) => setMemberIdInput(e.target.value)}
              placeholder="ZIM-2026-001 or name@example.com"
              className="w-full px-3.5 py-2.5 bg-white border border-[#E5E9E7] rounded-lg text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-colors"
              required
              disabled={isLoading}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="memberPassword"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="memberPassword"
                name="password"
                type={showMemberPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={memberPassword}
                onChange={(e) => setMemberPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 pr-10 py-2.5 bg-white border border-[#E5E9E7] rounded-lg text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-colors"
                required
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowMemberPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-[#64748B] hover:text-[#0F172A] cursor-pointer focus-visible:outline-none"
                aria-label={showMemberPassword ? 'Hide password' : 'Show password'}
              >
                {showMemberPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 h-11 bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>

        {/* Subtle Portal Switch Link */}
        <div className="mt-7 pt-5 border-t border-[#E5E9E7] text-center">
          <p className="text-xs text-[#64748B]">
            ZIMCO officer?{' '}
            <Link
              to="/login/staff"
              className="font-semibold text-[#059669] hover:text-[#047857] hover:underline transition-colors"
            >
              Staff Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
