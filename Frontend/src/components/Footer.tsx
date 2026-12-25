import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ZimcoWordmark } from './shared/ZimcoWordmark';

export default function Footer() {
  const location = useLocation();

  const handleServicesClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (location.pathname === '/') {
      const el = document.getElementById('services');
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <footer className="w-full py-12 px-4 sm:px-8 mt-auto bg-[#062C22] text-emerald-100/80 border-t border-[#064E3B]">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 max-w-7xl mx-auto items-start">
        {/* Brand Column */}
        <div className="space-y-3.5">
          <Link
            to="/"
            className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-md"
          >
            <ZimcoWordmark variant="dark" size="lg" />
          </Link>
          <p className="text-emerald-100/70 font-body text-sm leading-relaxed">
            Interest-free cooperative savings, loans, and verifiable passbook records.
          </p>
        </div>

        {/* Navigation */}
        <div className="space-y-3">
          <h5 className="font-body text-xs font-semibold uppercase tracking-wider text-white">
            Navigation
          </h5>
          <ul className="space-y-2.5">
            <li>
              <Link
                to="/"
                className="font-body text-sm text-emerald-100/75 hover:text-white transition-colors"
              >
                Home
              </Link>
            </li>
            <li>
              <Link
                to="/#services"
                onClick={handleServicesClick}
                className="font-body text-sm text-emerald-100/75 hover:text-white transition-colors"
              >
                Services
              </Link>
            </li>
            <li>
              <Link
                to="/portal"
                className="font-body text-sm text-emerald-100/75 hover:text-white transition-colors"
              >
                Portal Sign In
              </Link>
            </li>
            <li>
              <Link
                to="/login/staff"
                className="font-body text-xs text-emerald-200/60 hover:text-white transition-colors"
              >
                Staff Sign In
              </Link>
            </li>
          </ul>
        </div>

        {/* Member Support */}
        <div className="space-y-3">
          <h5 className="font-body text-xs font-semibold uppercase tracking-wider text-white">
            Member Support
          </h5>
          <ul className="space-y-2.5">
            <li>
              <Link
                to="/contact"
                className="font-body text-sm text-emerald-100/75 hover:text-white transition-colors"
              >
                Contact Support / Lodge a Complaint
              </Link>
            </li>
          </ul>
        </div>

        {/* Legal */}
        <div className="space-y-3">
          <h5 className="font-body text-xs font-semibold uppercase tracking-wider text-white">
            Legal
          </h5>
          <ul className="space-y-2.5">
            <li>
              <Link
                to="/privacy"
                className="font-body text-sm text-emerald-100/75 hover:text-white transition-colors"
              >
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link
                to="/terms"
                className="font-body text-sm text-emerald-100/75 hover:text-white transition-colors"
              >
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Single Clean Bottom Bar */}
      <div className="max-w-7xl mx-auto pt-8 mt-10 border-t border-[#064E3B]">
        <p className="font-body text-xs text-emerald-100/60 text-center">
          © 2026 ZIMCO Co-operative Society. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
