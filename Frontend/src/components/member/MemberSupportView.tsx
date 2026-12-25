import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  LifeBuoy,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SearchableSelect } from '../shared/SearchableSelect';
import {
  STATUS_STYLES,
  SUPPORT_CATEGORY_OPTIONS,
  SUPPORT_FAQS,
  SupportTicket,
  SupportTicketCategory,
  appendTicketMessage,
  createSupportTicket,
  formatTicketDate,
  formatTicketDateTime,
  getLoggedInMemberContext,
  getMemberTickets,
  getPublicMessages,
  subscribeSupportTickets,
} from '../../lib/supportTickets';

interface MemberSupportViewProps {
  memberData?: Record<string, any> | null;
}

const MIN_MESSAGE_LENGTH = 15;
const MAX_MESSAGE_LENGTH = 1500;

export const MemberSupportView: React.FC<MemberSupportViewProps> = ({ memberData }) => {
  const memberContext = useMemo(() => {
    const fallback = getLoggedInMemberContext();
    const memberId = String(
      memberData?.id || memberData?.memberId || fallback.memberId || localStorage.getItem('zimco_id') || ''
    ).trim();
    const memberName = String(
      memberData?.fullName ||
        memberData?.name ||
        [memberData?.surname, memberData?.firstName].filter(Boolean).join(', ') ||
        fallback.memberName ||
        localStorage.getItem('zimco_name') ||
        'Cooperative Member'
    ).trim();
    const email = String(memberData?.email || fallback.email || '').trim() || undefined;

    return {
      memberId: memberId || 'MEMBER',
      memberName: memberName || 'Cooperative Member',
      email,
    };
  }, [memberData]);

  // FAQ state
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Tickets & selection state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);

  // Submit form state
  const [category, setCategory] = useState<SupportTicketCategory>('Savings & Balances');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [confirmationTicket, setConfirmationTicket] = useState<SupportTicket | null>(null);

  // Reply state
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');

  const refreshTickets = useCallback(() => {
    if (!memberContext.memberId || memberContext.memberId === 'MEMBER') {
      setTickets([]);
      return;
    }
    setTickets(getMemberTickets(memberContext.memberId));
  }, [memberContext.memberId]);

  useEffect(() => {
    refreshTickets();
    return subscribeSupportTickets(refreshTickets);
  }, [refreshTickets]);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === activeTicketId) || null,
    [tickets, activeTicketId]
  );

  // Strictly public messages only — never expose internal staff notes
  const visibleMessages = useMemo(
    () => (activeTicket ? getPublicMessages(activeTicket) : []),
    [activeTicket]
  );

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (subject.trim().length < 4) {
      nextErrors.subject = 'Please enter a brief subject (at least 4 characters).';
    }
    const len = message.trim().length;
    if (len < MIN_MESSAGE_LENGTH) {
      nextErrors.message = `Please write at least ${MIN_MESSAGE_LENGTH} characters (${len}/${MIN_MESSAGE_LENGTH}).`;
    } else if (len > MAX_MESSAGE_LENGTH) {
      nextErrors.message = `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
    }
    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    const created = createSupportTicket({
      memberId: memberContext.memberId,
      memberName: memberContext.memberName,
      email: memberContext.email,
      source: 'member',
      category,
      subject: subject.trim(),
      message: message.trim(),
    });

    setConfirmationTicket(created);
    setSubject('');
    setMessage('');
    setFormErrors({});
    setActiveTicketId(created.id);
    refreshTickets();
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || activeTicket.status === 'Resolved') return;
    const trimmed = replyText.trim();
    if (!trimmed) {
      setReplyError('Please enter a reply before sending.');
      return;
    }

    appendTicketMessage(activeTicket.id, {
      author: memberContext.memberName,
      authorRole: 'member',
      message: trimmed,
      isInternal: false,
    });
    setReplyText('');
    setReplyError('');
    refreshTickets();
  };

  const renderStatusPill = (status: SupportTicket['status']) => {
    const style = STATUS_STYLES[status];
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
        <span>{style.label}</span>
      </span>
    );
  };

  const openCount = tickets.filter((t) => t.status !== 'Resolved').length;
  const trimmedMessageLen = message.trim().length;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <div className="bg-white border border-[#E5E9E7] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] flex items-center justify-center shrink-0">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-headline text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">
              Help &amp; Support
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Browse quick answers, submit a support request, and track replies from ZIMCO officers.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F6F5] border border-[#E5E9E7] text-xs font-semibold text-[#0F172A] self-start sm:self-auto">
          <span className="font-mono text-[#059669]">{openCount}</span>
          <span className="text-[#475569]">Open {openCount === 1 ? 'Ticket' : 'Tickets'}</span>
        </div>
      </div>

      {/* Section 1: Quick FAQs (Expandable Accordion) */}
      <section
        aria-labelledby="member-faq-heading"
        className="bg-white border border-[#E5E9E7] rounded-2xl p-5 sm:p-6"
      >
        <div className="mb-3.5">
          <h2
            id="member-faq-heading"
            className="font-headline text-base font-bold text-[#0F172A]"
          >
            Quick FAQs
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Fast answers to common questions before opening a ticket.
          </p>
        </div>

        <div className="divide-y divide-[#E5E9E7]">
          {SUPPORT_FAQS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={faq.q} className="py-3 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left text-sm font-semibold text-[#0F172A] hover:text-[#059669] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#64748B] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#059669]' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.16 }}
                      className="overflow-hidden"
                    >
                      <p className="pt-2 text-xs sm:text-sm text-[#475569] leading-relaxed">
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Section 2: Submit a Ticket Form */}
        <section
          aria-labelledby="submit-ticket-heading"
          className="lg:col-span-5 bg-white border border-[#E5E9E7] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-[#E5E9E7] pb-3.5">
            <h2
              id="submit-ticket-heading"
              className="font-headline text-base font-bold text-[#0F172A]"
            >
              Submit a Ticket
            </h2>
            <p className="text-xs text-[#64748B] mt-1">
              Sending as{' '}
              <span className="font-semibold text-[#0F172A]">{memberContext.memberName}</span>{' '}
              <span className="font-mono text-[#059669]">({memberContext.memberId})</span>
            </p>
          </div>

          {confirmationTicket && (
            <div
              role="status"
              className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Ticket Submitted
                </span>
                {renderStatusPill(confirmationTicket.status)}
              </div>
              <p className="text-xs text-[#064E3B]">
                Reference:{' '}
                <span className="font-mono font-bold">{confirmationTicket.id}</span>
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <SearchableSelect
              label="Category"
              options={SUPPORT_CATEGORY_OPTIONS}
              value={category}
              onChange={(val) => setCategory((val as SupportTicketCategory) || 'Other')}
              placeholder="Select a category..."
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="member-support-subject"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Subject <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="member-support-subject"
                type="text"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  if (formErrors.subject) setFormErrors((prev) => ({ ...prev, subject: '' }));
                }}
                maxLength={120}
                placeholder="Brief summary of your question or issue"
                className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-xl bg-white border text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-colors ${
                  formErrors.subject ? 'border-[#DC2626]' : 'border-[#E5E9E7]'
                }`}
              />
              {formErrors.subject && (
                <p className="text-xs text-[#B91C1C] font-medium">{formErrors.subject}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="member-support-message"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Message <span className="text-[#B91C1C]">*</span>
                </label>
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    trimmedMessageLen > 0 && trimmedMessageLen < MIN_MESSAGE_LENGTH
                      ? 'text-[#B45309]'
                      : 'text-[#64748B]'
                  }`}
                >
                  {message.length}/{MAX_MESSAGE_LENGTH}
                </span>
              </div>
              <textarea
                id="member-support-message"
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (formErrors.message) setFormErrors((prev) => ({ ...prev, message: '' }));
                }}
                maxLength={MAX_MESSAGE_LENGTH}
                placeholder="Share details such as the deduction month, account, or question..."
                className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] transition-colors resize-y ${
                  formErrors.message ? 'border-[#DC2626]' : 'border-[#E5E9E7]'
                }`}
              />
              {formErrors.message ? (
                <p className="text-xs text-[#B91C1C] font-medium">{formErrors.message}</p>
              ) : (
                <p className="text-[11px] text-[#64748B]">
                  Minimum {MIN_MESSAGE_LENGTH} characters.
                </p>
              )}
            </div>

            <p className="flex items-center gap-2 text-xs text-[#475569]">
              <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
              <span>Your message goes directly to a ZIMCO support officer.</span>
            </p>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Submit Ticket</span>
            </button>
          </form>
        </section>

        {/* Section 3: My Tickets List & Conversation View */}
        <div className="lg:col-span-7 space-y-6">
          <section
            aria-labelledby="my-tickets-heading"
            className="bg-white border border-[#E5E9E7] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E5E9E7] pb-3.5">
              <h2
                id="my-tickets-heading"
                className="font-headline text-base font-bold text-[#0F172A]"
              >
                My Tickets
              </h2>
              <span className="text-xs font-mono text-[#64748B]">
                {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}
              </span>
            </div>

            {tickets.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[#E5E9E7] bg-[#F4F6F5]/60 space-y-1.5">
                <MessageSquare className="w-6 h-6 text-[#94A3B8] mx-auto" />
                <p className="text-sm font-semibold text-[#0F172A]">No tickets yet</p>
                <p className="text-xs text-[#64748B]">
                  When you submit a support request, you can track officer replies here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {tickets.map((ticket) => {
                  const isSelected = activeTicketId === ticket.id;
                  const publicCount = getPublicMessages(ticket).length;
                  return (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => {
                        setActiveTicketId(ticket.id);
                        setReplyError('');
                      }}
                      className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                        isSelected
                          ? 'border-[#059669] bg-[#ECFDF5]/60'
                          : 'border-[#E5E9E7] bg-white hover:bg-[#F4F6F5]/70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs font-bold text-[#059669]">
                            {ticket.id}
                          </span>
                          <span className="text-[11px] font-medium text-[#64748B] truncate">
                            {ticket.category}
                          </span>
                        </div>
                        {renderStatusPill(ticket.status)}
                      </div>
                      <h3 className="text-sm font-bold text-[#0F172A] leading-snug">
                        {ticket.subject}
                      </h3>
                      <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                        <span>Opened {formatTicketDate(ticket.createdAt)}</span>
                        <span>
                          {publicCount} {publicCount === 1 ? 'message' : 'messages'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <AnimatePresence mode="wait">
            {activeTicket && (
              <motion.section
                key={activeTicket.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                aria-label={`Conversation for ticket ${activeTicket.id}`}
                className="bg-white border border-[#E5E9E7] rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#E5E9E7] pb-3.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#059669]">
                        {activeTicket.id}
                      </span>
                      {renderStatusPill(activeTicket.status)}
                    </div>
                    <h3 className="font-headline text-base font-bold text-[#0F172A]">
                      {activeTicket.subject}
                    </h3>
                    <p className="text-xs text-[#64748B]">{activeTicket.category}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTicketId(null)}
                    className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F6F5] transition-colors cursor-pointer"
                    aria-label="Close ticket conversation"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Plain-text Public Conversation Timeline */}
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {visibleMessages.map((msg) => {
                    const isStaff = msg.authorRole === 'staff';
                    return (
                      <div
                        key={msg.id}
                        className={`p-3.5 rounded-xl border text-xs sm:text-sm space-y-1 ${
                          isStaff
                            ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#064E3B]'
                            : 'bg-[#F4F6F5] border-[#E5E9E7] text-[#0F172A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold">
                            {isStaff ? msg.author : 'You'}
                          </span>
                          <span className="font-mono text-[#64748B]">
                            {formatTicketDateTime(msg.timestamp)}
                          </span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap break-words">
                          {msg.message}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {activeTicket.status === 'Resolved' ? (
                  <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#DCFCE7] border border-[#BBF7D0] text-xs font-medium text-[#15803D]">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>
                      This ticket is resolved. Replies are disabled — open a new ticket if you need further assistance.
                    </span>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendReply}
                    className="space-y-2 border-t border-[#E5E9E7] pt-4"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => {
                          setReplyText(e.target.value);
                          if (replyError) setReplyError('');
                        }}
                        placeholder="Write a reply to the support officer..."
                        className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E5E9E7] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <Send className="w-4 h-4" />
                        <span>Reply</span>
                      </button>
                    </div>
                    {replyError && (
                      <p className="text-xs text-[#B91C1C] font-medium">{replyError}</p>
                    )}
                  </form>
                )}
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default MemberSupportView;
