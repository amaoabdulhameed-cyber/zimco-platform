import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';

const SAVINGS_BREAKDOWN = [
  {
    name: 'Ordinary Savings',
    amount: '₦1,120,000.00',
    share: 45,
    barClass: 'bg-[#059669]',
  },
  {
    name: 'Investment Account',
    amount: '₦625,000.00',
    share: 25,
    barClass: 'bg-[#0D9488]',
  },
  {
    name: 'Special Savings',
    amount: '₦540,000.00',
    share: 22,
    barClass: 'bg-[#059669]',
  },
  {
    name: 'Muslim Community',
    amount: '₦200,000.00',
    share: 8,
    barClass: 'bg-[#0D9488]',
  },
];

const DEDUCTION_ROWS = [
  { month: 'May 2026', amount: '₦40,500.00', status: 'Verified' },
  { month: 'Apr 2026', amount: '₦40,500.00', status: 'Verified' },
  { month: 'Mar 2026', amount: '₦38,000.00', status: 'Verified' },
  { month: 'Feb 2026', amount: '₦38,000.00', status: 'Verified' },
];

export default function Home() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#services') {
      const el = document.getElementById('services');
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
      }
    }
  }, [location.hash]);

  const scrollToServices = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const el = document.getElementById('services');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <main className="pt-20 bg-[#F4F6F5] text-[#0F172A]">
      {/* Hero Section */}
      <section className="py-16 sm:py-24 lg:py-28 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-12 items-center">
          {/* Left Column: Clean Fintech Headline + Single CTA + Text Link */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 space-y-6"
          >
            <h1 className="font-headline text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#0F172A] leading-[1.08] tracking-tight">
              Transparent Savings &amp; Cooperative Records
            </h1>

            <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-lg">
              Manage your interest-free savings, track cooperative loans, and view verifiable monthly passbook records in one secure platform.
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <Link
                to="/login/member"
                className="bg-[#059669] hover:bg-[#047857] text-white px-7 py-3.5 rounded-xl font-headline font-semibold text-sm sm:text-base transition-colors inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/30"
              >
                <span>Access Member Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={scrollToServices}
                className="text-sm sm:text-base font-semibold text-[#0F172A] hover:text-[#059669] transition-colors cursor-pointer"
              >
                Explore Services →
              </button>
            </div>
          </motion.div>

          {/* Right Column: Deep Forest Obsidian Dashboard Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="bg-gradient-to-br from-[#062C22] to-[#064E3B] rounded-3xl p-6 sm:p-8 border border-[#064E3B] shadow-xl shadow-[#062C22]/15 text-white">
              <div className="flex items-start justify-between gap-4 pb-6 border-b border-white/10">
                <div>
                  <p className="text-xs font-medium text-emerald-200/80 uppercase tracking-wider">
                    Total Active Balance
                  </p>
                  <p className="font-headline text-3xl sm:text-4xl font-bold tracking-tight tabular-nums mt-1.5">
                    ₦2,485,000.00
                  </p>
                </div>
                <span className="text-[11px] font-mono font-medium text-emerald-100/90 bg-white/10 border border-white/10 px-2.5 py-1 rounded-lg shrink-0">
                  ZIM-2026-001
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 py-6">
                {SAVINGS_BREAKDOWN.map((account) => (
                  <div
                    key={account.name}
                    className="rounded-2xl bg-white/[0.06] border border-white/10 p-4"
                  >
                    <p className="text-xs text-emerald-100/75 font-medium">
                      {account.name}
                    </p>
                    <p className="font-headline text-lg font-semibold text-white tabular-nums mt-1.5">
                      {account.amount}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100/75">
                <span>Updated via payroll · May 2026</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Zero-Interest Ledger
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Alternating Visual Feature Showcases */}
      <section
        id="services"
        className="scroll-mt-24 py-16 sm:py-24 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto border-t border-[#E5E9E7] space-y-20 sm:space-y-28"
      >
        {/* Showcase 1: Structured Interest-Free Savings (Copy Left, Visual Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#059669]">
              Interest-Free Savings
            </p>
            <h2 className="font-headline text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight leading-tight">
              Structured Interest-Free Savings
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Every active cooperative account is organized in one clean view, so members can monitor Ordinary Savings, Special Savings, Investment Accounts, and Muslim Community contributions transparently—with zero interest and zero hidden charges.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-[#E5E9E7] p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between pb-5 border-b border-[#E5E9E7]">
                <div>
                  <p className="font-headline font-bold text-base text-[#0F172A]">
                    Active Savings Allocation
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Canonical cooperative accounts
                  </p>
                </div>
                <span className="font-headline font-bold text-base text-[#0F172A] tabular-nums">
                  ₦2,485,000.00
                </span>
              </div>

              <div className="pt-6 space-y-5">
                {SAVINGS_BREAKDOWN.map((account) => (
                  <div key={account.name} className="space-y-2">
                    <div className="flex items-center justify-between gap-4 text-sm">
                      <span className="font-semibold text-[#0F172A]">
                        {account.name}
                      </span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-xs text-[#64748B] font-medium">
                          {account.share}%
                        </span>
                        <span className="font-semibold text-[#0F172A]">
                          {account.amount}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#F4F6F5] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${account.barClass}`}
                        style={{ width: `${Math.max(account.share * 1.9, 14)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Showcase 2: Automated Monthly Deductions & Passbook (Visual Left, Copy Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="bg-white rounded-3xl border border-[#E5E9E7] shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-[#E5E9E7]">
                <div>
                  <p className="font-headline font-bold text-base text-[#0F172A]">
                    Monthly Deduction Slip
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Synced payroll ledger · 2026
                  </p>
                </div>
                <span className="text-xs font-medium text-[#64748B] bg-[#F4F6F5] border border-[#E5E9E7] px-2.5 py-1 rounded-lg">
                  Passbook
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F6F5] border-b border-[#E5E9E7] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      <th className="px-6 sm:px-8 py-3">Month</th>
                      <th className="px-4 py-3 text-right">Deduction</th>
                      <th className="px-6 sm:px-8 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E9E7] text-sm">
                    {DEDUCTION_ROWS.map((row) => (
                      <tr key={row.month} className="hover:bg-[#F8FAF9] transition-colors">
                        <td className="px-6 sm:px-8 py-4 font-semibold text-[#0F172A]">
                          {row.month}
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-[#0F172A] tabular-nums">
                          {row.amount}
                        </td>
                        <td className="px-6 sm:px-8 py-4 text-right">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5]">
                            <CheckCircle2 className="w-3 h-3" />
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4 order-1 lg:order-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#059669]">
              Monthly Passbook
            </p>
            <h2 className="font-headline text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight leading-tight">
              Automated Monthly Deductions &amp; Passbook
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Skip manual paper booklets. Every salary deduction is recorded month by month, audited by the bursary team, and available anytime as a clean deduction slip or downloadable yearly statement.
            </p>
          </div>
        </div>

        {/* Showcase 3: Transparent Cooperative Loans (Copy Left, Visual Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#059669]">
              Loans &amp; Support
            </p>
            <h2 className="font-headline text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight leading-tight">
              Transparent Cooperative Loans
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Understand your eligibility upfront and follow every repayment in real time. ZIMCO offers strictly zero-interest staff loans backed by clear repayment schedules and dedicated member helpdesk support.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-[#E5E9E7] p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-[#E5E9E7]">
                <div>
                  <p className="text-xs font-medium text-[#64748B] uppercase tracking-wider">
                    Approved Loan Amount
                  </p>
                  <p className="font-headline text-3xl font-bold text-[#0F172A] tabular-nums mt-1">
                    ₦600,000.00
                  </p>
                </div>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#D1FAE5]">
                  5 months remaining
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#0F172A]">
                    Repayment Progress
                  </span>
                  <span className="font-semibold text-[#059669] tabular-nums">
                    58% repaid
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#F4F6F5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#059669]"
                    style={{ width: '58%' }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums pt-0.5">
                  <span>Paid: ₦350,000.00</span>
                  <span>Remaining: ₦250,000.00</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-5 border-t border-[#E5E9E7]">
                <div>
                  <p className="text-[11px] font-medium text-[#64748B] uppercase tracking-wider">
                    Interest Rate
                  </p>
                  <p className="font-headline font-bold text-sm sm:text-base text-[#059669] mt-0.5">
                    0% Fixed
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64748B] uppercase tracking-wider">
                    Monthly Deduction
                  </p>
                  <p className="font-headline font-bold text-sm sm:text-base text-[#0F172A] tabular-nums mt-0.5">
                    ₦50,000.00
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[11px] font-medium text-[#64748B] uppercase tracking-wider">
                    Next Payroll
                  </p>
                  <p className="font-headline font-bold text-sm sm:text-base text-[#0F172A] mt-0.5">
                    Jun 2026
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Closing Strip */}
      <section className="pt-4 pb-20 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto">
        <div className="bg-[#062C22] rounded-3xl px-6 py-10 sm:px-12 sm:py-12 flex flex-col md:flex-row md:items-center justify-between gap-6 border border-[#064E3B]">
          <h3 className="font-headline text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Ready to view your cooperative records?
          </h3>
          <Link
            to="/login/member"
            className="bg-[#059669] hover:bg-[#047857] text-white px-7 py-3.5 rounded-xl font-headline font-semibold text-sm sm:text-base transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span>Open Member Portal</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
