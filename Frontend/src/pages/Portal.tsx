import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ZimcoWordmark } from '../components/shared/ZimcoWordmark';

export default function Portal() {
  return (
    <div className="min-h-screen bg-[#F4F6F5] flex flex-col items-center justify-center px-4 py-12 font-body text-[#0F172A]">
      <div className="w-full max-w-md bg-white border border-[#E5E9E7] rounded-2xl p-8 sm:p-10 shadow-xs">
        {/* Wordmark & Subtitle */}
        <div className="text-center space-y-2 mb-8">
          <Link
            to="/"
            className="inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30 rounded-md"
          >
            <ZimcoWordmark variant="light" size="lg" />
          </Link>
          <p className="text-sm text-[#64748B]">Choose your portal to continue</p>
        </div>

        {/* Minimal Portal Switcher Rows */}
        <div className="space-y-3">
          <Link
            to="/login"
            className="group flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E5E9E7] bg-white hover:bg-[#F8FAF9] hover:border-[#059669]/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
          >
            <div>
              <p className="text-sm font-semibold text-[#0F172A] group-hover:text-[#059669] transition-colors">
                Member Portal
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Member ID or email sign-in
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#059669] group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>

          <Link
            to="/login/staff"
            className="group flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E5E9E7] bg-white hover:bg-[#F8FAF9] hover:border-[#059669]/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
          >
            <div>
              <p className="text-sm font-semibold text-[#0F172A] group-hover:text-[#059669] transition-colors">
                Staff &amp; Admin Portal
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Officer sign-in
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#059669] group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>
        </div>

        {/* Back to Home */}
        <div className="mt-8 pt-6 border-t border-[#E5E9E7] text-center">
          <Link
            to="/"
            className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors"
          >
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
