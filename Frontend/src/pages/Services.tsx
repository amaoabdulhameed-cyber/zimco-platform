import React from 'react';
import { motion } from 'motion/react';
import { 
  PiggyBank, 
  HandCoins, 
  TrendingUp, 
  ShieldCheck, 
  CheckCircle2, 
  Lock, 
  Landmark,
  Zap
} from 'lucide-react';

export default function Services() {
  return (
    <main className="min-h-screen bg-slate-50 antialiased font-sans">
      {/* Hero Section */}
      <section className="relative pt-28 sm:pt-32 pb-16 sm:pb-20 overflow-hidden border-b border-slate-200/60">
        <div className="absolute inset-0 bg-gradient-to-br from-[#ECFDF5] via-slate-50 to-sky-50/50 -z-10" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="max-w-3xl"
          >
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-bold uppercase tracking-wider">
                Cooperative Financial Services
              </span>
              <span className="inline-block px-3 py-1 rounded-full bg-slate-200/80 text-slate-700 text-xs font-semibold">
                100% Interest-Free Model
              </span>
            </div>

            <h1 className="font-headline text-4xl sm:text-5xl md:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.1] mb-6">
              Ethical Cooperative <br />
              <span className="text-[#059669]">Financial Solutions</span>
            </h1>

            <p className="text-slate-600 text-base sm:text-lg md:text-xl leading-relaxed max-w-2xl">
              Comprehensive interest-free financial tools, disciplined payroll savings, and asset-backed investment pools designed exclusively for cooperative members.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Core Financial Pillars */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="font-headline text-3xl sm:text-4xl font-extrabold text-slate-900 mb-3">
            Core Financial Pillars
          </h2>
          <p className="text-slate-500 max-w-2xl mx-auto text-sm sm:text-base">
            Sustainable, interest-free financial empowerment designed for institutional members and university staff.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {/* Thrift Savings */}
          <motion.div 
            whileHover={{ y: -4 }}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-5">
                <PiggyBank className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Thrift Savings</h3>
              <p className="text-slate-500 text-xs leading-relaxed mb-6">
                Disciplined monthly deductions forming the non-withdrawable equity pool backing borrowing power.
              </p>
            </div>
            <ul className="space-y-2 pt-4 border-t border-slate-100 text-xs font-medium text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" /> Automated Payroll Deductions
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" /> Real-time Passbook Ledger
              </li>
            </ul>
          </motion.div>

          {/* Zero-Interest Loans - Featured */}
          <motion.div 
            whileHover={{ y: -4 }}
            className="bg-[#059669] p-6 rounded-2xl text-white shadow-xl shadow-[#059669]/20 relative overflow-hidden flex flex-col justify-between"
          >
            <div className="absolute top-0 right-0 w-28 h-28 bg-white/10 rounded-full -mr-12 -mt-12 blur-2xl" />
            <div>
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center mb-5">
                <HandCoins className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold mb-2">Zero-Interest Loans</h3>
              <p className="text-emerald-100 text-xs leading-relaxed mb-6">
                Ethical development and emergency capital with multiplier borrowing power and zero usury.
              </p>
            </div>
            <ul className="space-y-2 pt-4 border-t border-[#86EFAC] text-xs font-medium text-white">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-200 shrink-0" /> 100% Zero Interest (Riba-Free)
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-200 shrink-0" /> Structured Amortization
              </li>
            </ul>
          </motion.div>

          {/* Muslim Community Account */}
          <motion.div 
            whileHover={{ y: -4 }}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-5">
                <Landmark className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Ethical Community Pool</h3>
              <p className="text-slate-500 text-xs leading-relaxed mb-6">
                Dedicated non-interest Muslim Community Account (MCA) managed under transparent profit-sharing guidelines.
              </p>
            </div>
            <ul className="space-y-2 pt-4 border-t border-slate-100 text-xs font-medium text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" /> Strict Non-Interest Governance
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" /> Ring-Fenced Ethical Reserves
              </li>
            </ul>
          </motion.div>

          {/* Investment Pools */}
          <motion.div 
            whileHover={{ y: -4 }}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-5">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Investment Capital</h3>
              <p className="text-slate-500 text-xs leading-relaxed mb-6">
                Participation in audited cooperative commercial assets generating surplus distributed at annual AGMs.
              </p>
            </div>
            <ul className="space-y-2 pt-4 border-t border-slate-100 text-xs font-medium text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" /> Asset-Backed Ventures
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" /> Annual AGM Dividend Payouts
              </li>
            </ul>
          </motion.div>
        </div>
      </section>

      {/* Process Workflow Section */}
      <section className="py-16 sm:py-20 bg-slate-900 text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8">
          <div className="mb-12">
            <h2 className="font-headline text-3xl sm:text-4xl font-extrabold mb-3 tracking-tight">How It Works</h2>
            <p className="text-slate-400 text-sm sm:text-base max-w-xl">
              Transparent, structured cooperative operations for active members.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            {[
              {
                step: "01",
                title: "Sign In & Access Passbook",
                desc: "Log into your secure member portal using your assigned Member ID to view savings balances.",
                icon: ShieldCheck
              },
              {
                step: "02",
                title: "Monthly Thrift Contributions",
                desc: "Monthly payroll deductions build your non-withdrawable equity and borrowing quota.",
                icon: Zap
              },
              {
                step: "03",
                title: "Apply & Receive Facilities",
                desc: "Request non-interest cooperative loans with structured monthly payroll payback.",
                icon: HandCoins
              }
            ].map((item, idx) => (
              <div key={idx} className="bg-slate-800/80 p-6 rounded-2xl border border-slate-700">
                <div className="w-12 h-12 rounded-xl bg-slate-700 text-[#6EE7B7] flex items-center justify-center mb-4">
                  <item.icon className="w-6 h-6" />
                </div>
                <span className="text-[#6EE7B7] font-mono font-bold text-xs uppercase tracking-widest block mb-2">
                  STEP {item.step}
                </span>
                <h3 className="text-lg font-bold mb-2 text-white">{item.title}</h3>
                <p className="text-slate-400 text-xs leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Oversight Section */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid lg:grid-cols-2">
          <div className="p-8 sm:p-12 flex flex-col justify-center">
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center mb-6">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="font-headline text-3xl font-extrabold text-slate-900 mb-4 tracking-tight">
              Institutional Security & Governance
            </h2>
            <p className="text-slate-600 text-sm leading-relaxed mb-6">
              Your assets are protected through institutional governance, strict audit logging, and statutory compliance with University cooperative guidelines.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <h4 className="font-bold text-sm text-slate-900 mb-1">Insured Reserves</h4>
                <p className="text-xs text-slate-500">Capital reserves backed by statutory cooperative union guarantees.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <h4 className="font-bold text-sm text-slate-900 mb-1">Ethical Auditing</h4>
                <p className="text-xs text-slate-500">Regular independent audits ensuring 100% non-interest compliance.</p>
              </div>
            </div>
          </div>
          <div className="relative h-[300px] lg:h-auto">
            <img 
              src="https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=2070&auto=format&fit=crop" 
              alt="Security Vault" 
              className="absolute inset-0 w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
