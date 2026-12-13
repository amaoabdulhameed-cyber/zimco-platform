import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LifeBuoy, 
  MessageSquare, 
  Send, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  User, 
  HelpCircle,
  ChevronDown,
  X
} from 'lucide-react';

export interface SupportTicket {
  id: string;
  memberId: string;
  memberName: string;
  category: 'loan_adjustment' | 'withdrawal_bottleneck' | 'savings_discrepancy' | 'general';
  subject: string;
  description: string;
  amountAffected?: number;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  status: 'pending' | 'assigned' | 'investigating' | 'resolved';
  assignee?: string;
  createdAt: string;
  notation?: string;
  replies: { author: string; message: string; timestamp: string }[];
}

const DEFAULT_TICKETS: SupportTicket[] = [];

export default function MemberHelpdesk() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [showFaq, setShowFaq] = useState<number | null>(null);
  
  // Form State
  const [category, setCategory] = useState<'loan_adjustment' | 'withdrawal_bottleneck' | 'savings_discrepancy' | 'general'>('loan_adjustment');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [urgency, setUrgency] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [successMsg, setSuccessMsg] = useState('');
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [userReply, setUserReply] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem(`zimco_support_tickets_${localStorage.getItem('zimco_id') || 'member'}`);
    if (saved) {
      try {
        setTickets(JSON.parse(saved));
      } catch (e) {
        setTickets(DEFAULT_TICKETS);
      }
    } else {
      localStorage.setItem(`zimco_support_tickets_${localStorage.getItem('zimco_id') || 'member'}`, JSON.stringify(DEFAULT_TICKETS));
      setTickets(DEFAULT_TICKETS);
    }
  }, []);

  const saveUpdatedTickets = (updated: SupportTicket[]) => {
    setTickets(updated);
    localStorage.setItem(`zimco_support_tickets_${localStorage.getItem('zimco_id') || 'member'}`, JSON.stringify(updated));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !description) return;

    const savedName = localStorage.getItem('zimco_name') || 'Cooperative Member';
    const savedId = localStorage.getItem('zimco_id') || 'ZIM-2024-001';

    const newTicket: SupportTicket = {
      id: `TKT-2026-${Math.floor(100 + Math.random() * 900)}`,
      memberId: savedId,
      memberName: savedName,
      category,
      subject,
      description,
      amountAffected: amount ? parseFloat(amount) : undefined,
      urgency,
      status: 'pending',
      createdAt: new Date().toISOString(),
      replies: [
        { author: 'System', message: 'Support ticket submitted successfully. Our team will review it shortly.', timestamp: new Date().toISOString() }
      ]
    };

    const newArr = [newTicket, ...tickets];
    saveUpdatedTickets(newArr);

    // Reset Form
    setSubject('');
    setDescription('');
    setAmount('');
    setUrgency('medium');
    setSuccessMsg('Support Ticket Submitted! Our team will review your request shortly.');
    setTimeout(() => setSuccessMsg(''), 5000);
  };

  const handleSendReply = (ticketId: string) => {
    if (!userReply.trim()) return;
    const savedName = localStorage.getItem('zimco_name') || 'Member';
    const updated = tickets.map(t => {
      if (t.id === ticketId) {
        return {
          ...t,
          replies: [...t.replies, {
            author: `${savedName} (Member)`,
            message: userReply.trim(),
            timestamp: new Date().toISOString()
          }]
        };
      }
      return t;
    });

    saveUpdatedTickets(updated);
    setUserReply('');
    
    // Find active ticket and update local detailed view
    const match = updated.find(t => t.id === ticketId);
    if (match) setActiveTicket(match);
  };

  const getCategoryBadge = (cat: SupportTicket['category']) => {
    switch(cat) {
      case 'loan_adjustment':
        return <span className="px-2.5 py-0.5 bg-amber-50 text-amber-900 text-[10px] font-bold uppercase tracking-wider rounded-md border border-amber-200/60">Loan Adjustment</span>;
      case 'withdrawal_bottleneck':
        return <span className="px-2.5 py-0.5 bg-rose-50 text-rose-900 text-[10px] font-bold uppercase tracking-wider rounded-md border border-rose-200/60">Withdrawal Delay</span>;
      case 'savings_discrepancy':
        return <span className="px-2.5 py-0.5 bg-blue-50 text-blue-900 text-[10px] font-bold uppercase tracking-wider rounded-md border border-blue-200/60">Savings Discrepancy</span>;
      default:
        return <span className="px-2.5 py-0.5 bg-surface-container text-on-surface-variant text-[10px] font-bold uppercase tracking-wider rounded-md border border-outline-variant/40">General Support</span>;
    }
  };

  const getUrgencyColor = (urg: SupportTicket['urgency']) => {
    switch (urg) {
      case 'critical': return 'text-rose-800 bg-rose-50 border-rose-200';
      case 'high': return 'text-amber-800 bg-amber-50 border-amber-200';
      case 'medium': return 'text-sky-800 bg-sky-50 border-sky-200';
      default: return 'text-on-surface-variant bg-surface-container-low border-outline-variant/50';
    }
  };

  const getStatusBadge = (stat: SupportTicket['status']) => {
    switch (stat) {
      case 'resolved':
        return <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-emerald-200"><CheckCircle2 size={11} className="text-emerald-700" /> Resolved</span>;
      case 'investigating':
        return <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-800 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-blue-200"><Clock size={11} className="text-blue-700" /> In Progress</span>;
      case 'assigned':
        return <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-50 text-purple-800 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-purple-200"><User size={11} className="text-purple-700" /> Assigned</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-50 text-amber-800 text-[10px] font-extrabold uppercase tracking-wider rounded-full border border-amber-200"><AlertCircle size={11} className="text-amber-700" /> Pending</span>;
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Overview Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
              <LifeBuoy size={20} />
            </div>
            <h1 className="font-headline text-xl sm:text-2xl font-extrabold text-on-surface tracking-tight">
              Helpdesk & Member Support
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Submit inquiries, track loan/savings updates, and get resolution from assigned cooperative staff
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-bold text-on-surface">
            <span>{tickets.length} Total Requests</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* List Queue & Detail Column */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 border border-outline-variant/60 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
              <h2 className="font-headline font-bold text-base text-on-surface flex items-center gap-2">
                <span>Support Tickets Queue</span>
              </h2>
              <span className="text-xs text-on-surface-variant font-mono">
                {tickets.filter(t => t.status !== 'resolved').length} Active
              </span>
            </div>

            <div className="space-y-3">
              {tickets.length === 0 ? (
                <div className="text-center py-10 border border-dashed border-outline-variant/50 rounded-xl p-6 bg-surface-container-low/40">
                  <p className="text-xs text-on-surface-variant font-medium">No open tickets found. Submit a new support ticket using the intake form.</p>
                </div>
              ) : (
                tickets.map(ticket => (
                  <div 
                    key={ticket.id} 
                    onClick={() => setActiveTicket(ticket)}
                    className={`p-4 sm:p-5 rounded-xl border transition-all cursor-pointer space-y-3 ${
                      activeTicket?.id === ticket.id 
                        ? 'border-primary bg-primary/5 shadow-xs' 
                        : 'border-outline-variant/40 bg-surface-container-lowest hover:bg-surface-container-low/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary">{ticket.id}</span>
                        {getCategoryBadge(ticket.category)}
                        <span className={`px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-md border ${getUrgencyColor(ticket.urgency)}`}>
                          {ticket.urgency}
                        </span>
                      </div>
                      {getStatusBadge(ticket.status)}
                    </div>

                    <div>
                      <h4 className="font-bold text-on-surface text-sm sm:text-base leading-snug">{ticket.subject}</h4>
                      <p className="text-xs text-on-surface-variant mt-1 line-clamp-2 leading-relaxed">{ticket.description}</p>
                    </div>
                    
                    {ticket.amountAffected && (
                      <div className="flex items-center justify-between text-xs font-mono p-2.5 bg-surface-container-low rounded-lg border border-outline-variant/40">
                        <span className="text-on-surface-variant font-medium">Amount in Question</span>
                        <span className="text-rose-700 font-bold">₦{Number(ticket.amountAffected).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant font-medium">
                      <span>Submitted: {new Date(ticket.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      {ticket.assignee ? (
                        <span className="text-primary font-bold flex items-center gap-1">
                          <User size={12} /> Staff: {ticket.assignee}
                        </span>
                      ) : (
                        <span className="text-on-surface-variant/70 italic">Awaiting staff assignment...</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Detailed Ticket Chat View Panel */}
          {activeTicket && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 border border-outline-variant/60 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
                <div>
                  <span className="text-[11px] font-mono text-primary font-bold uppercase tracking-wider">{activeTicket.id} • TICKET THREAD</span>
                  <h3 className="font-headline font-bold text-on-surface text-base sm:text-lg mt-0.5">{activeTicket.subject}</h3>
                </div>
                <button 
                  type="button"
                  onClick={() => setActiveTicket(null)}
                  className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low transition cursor-pointer"
                  title="Close Thread"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Original Intake Description Card */}
              <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 space-y-1.5">
                <span className="text-[10px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md uppercase tracking-wider">Original Request</span>
                <p className="text-xs text-on-surface leading-relaxed font-medium pt-1">{activeTicket.description}</p>
              </div>

              {/* Staff Notation Notice */}
              {activeTicket.notation && (
                <div className="p-3.5 bg-emerald-50/80 border border-emerald-200/60 rounded-xl text-xs text-emerald-950 flex items-start gap-2.5">
                  <span className="px-2 py-0.5 bg-emerald-700 text-white rounded text-[9px] font-bold uppercase tracking-wider shrink-0 mt-0.5">Staff Update</span>
                  <div>
                    <span className="font-bold text-emerald-900 block">Note from Support Staff:</span>
                    <span className="text-emerald-800 font-medium pt-0.5 block">{activeTicket.notation}</span>
                  </div>
                </div>
              )}

              {/* Chronological Chat Stream */}
              <div className="space-y-3">
                <span className="text-[11px] font-mono font-bold text-on-surface-variant uppercase tracking-wider block">Conversation History</span>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
                  {activeTicket.replies?.map((rep, idx) => (
                    <div 
                      key={idx} 
                      className={`p-3.5 rounded-xl border text-xs leading-relaxed space-y-1 ${
                        rep.author.includes('Member') || rep.author.includes('John') || rep.author.includes('Amao')
                          ? 'bg-surface-container-low border-outline-variant/40'
                          : 'bg-primary/5 border-primary/20 text-on-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-on-surface">{rep.author}</span>
                        <span className="text-on-surface-variant font-mono text-[10px] font-normal">{new Date(rep.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="font-medium text-on-surface pt-0.5">{rep.message}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reply Input Form */}
              {activeTicket.status !== 'resolved' && (
                <div className="flex gap-2 border-t border-outline-variant/30 pt-4">
                  <input 
                    type="text" 
                    value={userReply}
                    onChange={(e) => setUserReply(e.target.value)}
                    placeholder="Type a follow-up message..."
                    className="flex-1 bg-surface-container-low border border-outline-variant/50 text-on-surface text-xs rounded-xl px-4 py-2.5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none placeholder:text-on-surface-variant/60"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendReply(activeTicket.id);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleSendReply(activeTicket.id)}
                    className="bg-primary hover:bg-primary/90 text-on-primary rounded-xl px-4 py-2.5 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send size={14} />
                    <span>Reply</span>
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </div>

        {/* Escalation Intake Form Column */}
        <div className="space-y-6">
          <div className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 border border-outline-variant/60 shadow-xs space-y-4">
            <h2 className="font-headline font-bold text-base text-on-surface flex items-center gap-2 border-b border-outline-variant/40 pb-3">
              <MessageSquare size={18} className="text-primary" />
              <span>Submit Support Request</span>
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Category</label>
                <select 
                  value={category}
                  onChange={(e: any) => setCategory(e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant/50 text-on-surface text-xs rounded-xl px-3 py-2.5 font-semibold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
                >
                  <option value="loan_adjustment">Loan Balance Question</option>
                  <option value="withdrawal_bottleneck">Withdrawal Delay</option>
                  <option value="savings_discrepancy">Savings Balance Question</option>
                  <option value="general">General Question / Help</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Subject</label>
                <input 
                  type="text" 
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of your request..."
                  className="w-full bg-surface-container-low border border-outline-variant/50 text-on-surface text-xs rounded-xl px-3 py-2.5 font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none placeholder:text-on-surface-variant/60"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Description</label>
                <textarea 
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your issue or question in detail, including dates or transaction references..."
                  className="w-full bg-surface-container-low border border-outline-variant/50 text-on-surface text-xs rounded-xl px-3 py-2.5 font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none placeholder:text-on-surface-variant/60 h-28 resize-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Amount in Question (₦) - Optional</label>
                <input 
                  type="number" 
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 35000"
                  className="w-full bg-surface-container-low border border-outline-variant/50 text-on-surface text-xs rounded-xl px-3 py-2.5 font-mono focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none placeholder:text-on-surface-variant/60"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Priority Level</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(['low', 'medium', 'high', 'critical'] as const).map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setUrgency(p)}
                      className={`py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg border transition cursor-pointer ${
                        urgency === p
                          ? 'bg-primary text-on-primary border-primary shadow-xs'
                          : 'bg-surface-container-low text-on-surface border-outline-variant/50 hover:bg-surface-container'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                type="submit"
                className="w-full py-3 bg-primary hover:bg-primary/90 text-on-primary rounded-xl text-xs font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs mt-2"
              >
                <Send size={14} />
                <span>Submit Ticket</span>
              </button>

              {successMsg && (
                <div className="p-3 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-semibold flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-emerald-700 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}
            </form>
          </div>

          {/* FAQ Helper Card */}
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-2xl p-5 sm:p-6 shadow-xs space-y-3">
            <h3 className="font-headline font-bold text-on-surface text-sm flex items-center gap-2 border-b border-outline-variant/40 pb-2.5">
              <HelpCircle size={16} className="text-primary" />
              <span>Frequently Asked Questions</span>
            </h3>
            
            <div className="space-y-2.5">
              {[
                { q: "How long do balance corrections take?", a: "Once reviewed by our finance team, account balance corrections are updated within 24 business hours." },
                { q: "Why is my withdrawal taking time?", a: "Inter-bank network transfers may take a short time to reflect in your commercial bank account after approval." },
                { q: "Is my support information secure?", a: "Yes. All messages, account details, and attachments are kept strictly confidential." }
              ].map((faq, i) => (
                <div key={i} className="border-b border-outline-variant/30 pb-2.5 last:border-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setShowFaq(showFaq === i ? null : i)}
                    className="w-full flex items-center justify-between text-left text-xs font-bold text-on-surface hover:text-primary transition cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown size={14} className={`transform transition-transform text-on-surface-variant ${showFaq === i ? 'rotate-180' : ''}`} />
                  </button>
                  {showFaq === i && (
                    <p className="text-xs text-on-surface-variant mt-1.5 font-normal leading-relaxed">{faq.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
