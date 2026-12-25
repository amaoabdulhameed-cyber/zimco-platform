import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ZimcoWordmark } from './shared/ZimcoWordmark';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  return (
    <nav className="fixed top-0 w-full z-50 bg-white/95 backdrop-blur-md border-b border-[#E5E9E7]">
      <div className="flex justify-between items-center gap-8 px-4 sm:px-8 py-3.5 max-w-7xl mx-auto w-full">
        <Link
          to="/"
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30 rounded-md"
        >
          <ZimcoWordmark variant="light" size="lg" />
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-7">
          <Link
            to="/"
            className={cn(
              "text-sm font-medium transition-colors pb-1 border-b-2 whitespace-nowrap shrink-0",
              location.pathname === '/'
                ? "text-[#059669] border-[#059669] font-semibold"
                : "text-[#64748B] border-transparent hover:text-[#0F172A]"
            )}
          >
            Home
          </Link>

          <Link
            to="/services"
            className={cn(
              "text-sm font-medium transition-colors pb-1 border-b-2 whitespace-nowrap shrink-0",
              location.pathname === '/services'
                ? "text-[#059669] border-[#059669] font-semibold"
                : "text-[#64748B] border-transparent hover:text-[#0F172A]"
            )}
          >
            Services
          </Link>

          <Link
            to="/contact"
            className={cn(
              "text-sm font-medium transition-colors pb-1 border-b-2 whitespace-nowrap shrink-0",
              location.pathname === '/contact'
                ? "text-[#059669] border-[#059669] font-semibold"
                : "text-[#64748B] border-transparent hover:text-[#0F172A]"
            )}
          >
            Contact
          </Link>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Single clean Sign In button */}
          <Link
            to="/portal"
            className="hidden sm:inline-flex items-center justify-center h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
          >
            Sign In
          </Link>

          {/* Mobile Toggle */}
          <button
            type="button"
            className="md:hidden p-2 text-[#64748B] rounded-lg hover:bg-[#F4F6F5] hover:text-[#0F172A] transition-colors cursor-pointer"
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Toggle navigation menu"
          >
            {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="md:hidden bg-white border-t border-[#E5E9E7] px-6 py-5 space-y-5 shadow-lg max-h-[85vh] overflow-y-auto"
          >
            <div className="space-y-2">
              <Link
                to="/"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "block text-sm font-semibold py-1.5",
                  location.pathname === '/' ? "text-[#059669]" : "text-[#475569]"
                )}
              >
                Home
              </Link>
              <Link
                to="/services"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "block text-sm font-semibold py-1.5",
                  location.pathname === '/services' ? "text-[#059669]" : "text-[#475569]"
                )}
              >
                Services
              </Link>
              <Link
                to="/contact"
                onClick={() => setIsOpen(false)}
                className={cn(
                  "block text-sm font-semibold py-1.5",
                  location.pathname === '/contact' ? "text-[#059669]" : "text-[#475569]"
                )}
              >
                Contact
              </Link>
            </div>

            <div className="pt-4 border-t border-[#E5E9E7]">
              <Link
                to="/portal"
                onClick={() => setIsOpen(false)}
                className="w-full h-10 flex items-center justify-center rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold transition-colors"
              >
                Sign In
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
