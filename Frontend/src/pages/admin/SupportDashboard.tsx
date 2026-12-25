import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from './AdminLayout';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { frontendStore } from '../../lib/frontendStore';
import {
  SUPPORT_PLAYBOOKS,
  SupportPlaybook,
  fillPlaybookReply,
  playbookMatchesCategory,
} from '../../data/supportPlaybooks';
import {
  STATUS_STYLES,
  SUPPORT_STATUSES,
  SupportTicket,
  SupportTicketStatus,
  appendTicketMessage,
  formatTicketDate,
  formatTicketDateTime,
  loadSupportTickets,
  subscribeSupportTickets,
  updateTicketStatus,
} from '../../lib/supportTickets';

type FilterStatus = 'All' | SupportTicketStatus;

export default function SupportDashboard() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('All');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Composer state
  const [composerMode, setComposerMode] = useState<'public' | 'internal'>('public');
  const [composerText, setComposerText] = useState('');
  const [composerError, setComposerError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  // Staff-only Playbooks & Quick Replies state
  const [isPlaybookPanelOpen, setIsPlaybookPanelOpen] = useState(true);
  const [showAllPlaybooks, setShowAllPlaybooks] = useState(false);
  const [expandedPlaybookId, setExpandedPlaybookId] = useState<string | null>(null);
  const [applySuggestedStatus, setApplySuggestedStatus] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const showToast = useCallback((text: string, type: 'success' | 'info' = 'success') => {
    setToast({ text, type });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshTickets = useCallback(() => {
    const loaded = loadSupportTickets();
    setTickets(loaded);
  }, []);

  useEffect(() => {
    refreshTickets();
    return subscribeSupportTickets(refreshTickets);
  }, [refreshTickets]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  // Keep a ticket selected automatically on desktop when loading
  useEffect(() => {
    if (!selectedTicketId && tickets.length > 0) {
      setSelectedTicketId(tickets[0].id);
    }
  }, [tickets, selectedTicketId]);

  const statusCounts = useMemo(() => {
    const counts: Record<FilterStatus, number> = {
      All: tickets.length,
      Open: 0,
      'In Progress': 0,
      'Waiting for Member': 0,
      Resolved: 0,
    };
    for (const t of tickets) {
      counts[t.status] += 1;
    }
    return counts;
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchStatus = statusFilter === 'All' || t.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.memberName.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.memberId.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, searchQuery]);

  const handleStatusChange = (ticket: SupportTicket, nextStatus: SupportTicketStatus) => {
    if (ticket.status === nextStatus) return;
    const { previousStatus, ticket: updated } = updateTicketStatus(ticket.id, nextStatus);
    if (!updated) return;

    const actorName = localStorage.getItem('zimco_name') || 'Support Officer';
    const actorId = localStorage.getItem('zimco_id') || 'STAFF';
    const actorRole = localStorage.getItem('zimco_role') || 'support';

    frontendStore.addAuditLog({
      action: 'SUPPORT_TICKET_STATUS_UPDATED',
      actorName,
      actorId,
      actorRole,
      targetType: 'support_ticket',
      targetId: ticket.id,
      details: `Ticket ${ticket.id} (${ticket.memberName}) status changed from ${previousStatus} to ${nextStatus}.`,
    });

    refreshTickets();
    showToast(`Status updated to ${nextStatus} and logged for audit.`, 'success');
  };

  const handleSendComposer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    const trimmed = composerText.trim();
    if (!trimmed) {
      setComposerError('Please enter a message before submitting.');
      return;
    }

    const staffName = localStorage.getItem('zimco_name') || 'Support Officer';
    const isInternal = composerMode === 'internal';

    appendTicketMessage(selectedTicket.id, {
      author: isInternal ? `${staffName} (Internal)` : staffName,
      authorRole: 'staff',
      message: trimmed,
      isInternal,
    });

    setComposerText('');
    setComposerError('');
    refreshTickets();
    showToast(
      isInternal
        ? 'Internal note saved (visible to staff only).'
        : 'Public reply sent to member.',
      isInternal ? 'info' : 'success'
    );
  };

  const matchingPlaybooks = useMemo(() => {
    if (!selectedTicket) return [];
    return SUPPORT_PLAYBOOKS.filter((pb) =>
      playbookMatchesCategory(pb.category, selectedTicket.category)
    );
  }, [selectedTicket]);

  const displayedPlaybooks = useMemo(() => {
    if (showAllPlaybooks || !selectedTicket) return SUPPORT_PLAYBOOKS;
    return matchingPlaybooks;
  }, [showAllPlaybooks, selectedTicket, matchingPlaybooks]);

  useEffect(() => {
    setExpandedPlaybookId(null);
    setShowAllPlaybooks(false);
  }, [selectedTicketId]);

  const togglePlaybookStep = (ticketId: string, playbookId: string, stepIdx: number) => {
    const key = `${ticketId}:${playbookId}:${stepIdx}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleInsertQuickReply = (ticket: SupportTicket, playbook: SupportPlaybook) => {
    const drafted = fillPlaybookReply(playbook.quickReply, {
      memberName: ticket.memberName,
      ticketId: ticket.id,
    });
    setComposerMode('public');
    setComposerText(drafted);
    setComposerError('');
    if (applySuggestedStatus && ticket.status !== playbook.suggestedStatus) {
      handleStatusChange(ticket, playbook.suggestedStatus);
      showToast(
        `Quick reply inserted and status set to ${playbook.suggestedStatus}. Review before sending.`,
        'info'
      );
    } else {
      showToast('Quick reply inserted into Public Reply. Review before sending.', 'info');
    }
  };

  const renderStatusPill = (status: SupportTicketStatus) => {
    const style = STATUS_STYLES[status];
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
        {style.label}
      </span>
    );
  };

  const filterChips: FilterStatus[] = ['All', ...SUPPORT_STATUSES];

  return (
    <AdminLayout role="Society Audit & Support" icon="support_agent">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Support Helpdesk
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-1">
              Review incoming member inquiries, coordinate internal notes, and update ticket status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              refreshTickets();
              showToast('Support queue refreshed.', 'info');
            }}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E5E9E7] text-xs font-semibold text-[#0F172A] hover:bg-[#F4F6F5] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#059669]" />
            <span>Refresh Queue</span>
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                : 'bg-[#FEF3C7] border-[#FDE68A] text-[#B45309]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        )}

        {/* Filter Bar: Status Chips + Search */}
        <div className="bg-white border border-[#E5E9E7] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {filterChips.map((chip) => {
              const isActive = statusFilter === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setStatusFilter(chip)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[#F4F6F5] text-[#475569] border-[#E5E9E7] hover:bg-[#ECFDF5] hover:text-[#047857]'
                  }`}
                >
                  <span>{chip}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-white text-[#64748B]'
                    }`}
                  >
                    {statusCounts[chip]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket ID, member, or subject..."
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-[#F4F6F5] border border-[#E5E9E7] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669]"
            />
          </div>
        </div>

        {/* Two-Column Support Queue & Ticket Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ticket List */}
          <div className="lg:col-span-5 bg-white border border-[#E5E9E7] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E9E7] flex items-center justify-between bg-[#F4F6F5]/60">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Ticket Queue
              </h2>
              <span className="text-xs font-mono text-[#64748B]">
                {filteredTickets.length} shown
              </span>
            </div>

            {filteredTickets.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-1.5">
                <MessageSquare className="w-6 h-6 text-[#94A3B8] mx-auto" />
                <p className="text-sm font-semibold text-[#0F172A]">No matching tickets</p>
                <p className="text-xs text-[#64748B]">
                  Try adjusting your status chip or search term.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E9E7] max-h-[640px] overflow-y-auto">
                {filteredTickets.map((ticket) => {
                  const isSelected = selectedTicket?.id === ticket.id;
                  return (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => {
                        setSelectedTicketId(ticket.id);
                        setComposerError('');
                      }}
                      className={`w-full text-left p-4 transition-colors cursor-pointer space-y-2 ${
                        isSelected
                          ? 'bg-[#ECFDF5] border-l-2 border-l-[#059669]'
                          : 'bg-white hover:bg-[#F4F6F5]/70 border-l-2 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#059669]">
                          {ticket.id}
                        </span>
                        {renderStatusPill(ticket.status)}
                      </div>

                      <h3 className="text-sm font-bold text-[#0F172A] leading-snug line-clamp-2">
                        {ticket.subject}
                      </h3>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#334155]">
                          <User className="w-3 h-3 shrink-0" />
                          {ticket.memberName}
                        </span>
                        <span>{formatTicketDate(ticket.createdAt)}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span>{ticket.category}</span>
                        <span className="font-mono uppercase text-[10px]">
                          {ticket.source === 'public' ? 'Public Form' : ticket.memberId}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ticket Detail & Composer */}
          <div className="lg:col-span-7 bg-white border border-[#E5E9E7] rounded-2xl overflow-hidden">
            {!selectedTicket ? (
              <div className="py-20 px-6 text-center space-y-2">
                <MessageSquare className="w-7 h-7 text-[#94A3B8] mx-auto" />
                <p className="text-sm font-semibold text-[#0F172A]">Select a ticket to inspect</p>
                <p className="text-xs text-[#64748B]">
                  Choose a ticket from the queue to review its conversation and respond.
                </p>
              </div>
            ) : (
              <div className="flex flex-col">
                {/* Detail Header */}
                <div className="p-5 sm:p-6 border-b border-[#E5E9E7] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#059669]">
                          {selectedTicket.id}
                        </span>
                        <span className="text-xs text-[#64748B]">•</span>
                        <span className="text-xs font-medium text-[#475569]">
                          {selectedTicket.category}
                        </span>
                        {renderStatusPill(selectedTicket.status)}
                      </div>
                      <h2 className="font-headline text-lg sm:text-xl font-bold text-[#0F172A] leading-snug">
                        {selectedTicket.subject}
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        <span className="font-semibold text-[#0F172A]">
                          {selectedTicket.memberName}
                        </span>{' '}
                        <span className="font-mono">({selectedTicket.memberId})</span>
                        {selectedTicket.email ? ` • ${selectedTicket.email}` : ''}
                        {' • '}Opened {formatTicketDate(selectedTicket.createdAt)}
                      </p>
                    </div>

                    {/* Status Dropdown */}
                    <div className="shrink-0 w-full sm:w-48 space-y-1">
                      <label
                        htmlFor="staff-ticket-status"
                        className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B]"
                      >
                        Ticket Status
                      </label>
                      <select
                        id="staff-ticket-status"
                        value={selectedTicket.status}
                        onChange={(e) =>
                          handleStatusChange(selectedTicket, e.target.value as SupportTicketStatus)
                        }
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#E5E9E7] text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] cursor-pointer"
                      >
                        {SUPPORT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Read-only Audit Notice */}
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F4F6F5] border border-[#E5E9E7] text-[11px] text-[#475569]">
                    <ClipboardList className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                    <span>
                      Status changes are recorded automatically in the read-only Audit trail.
                    </span>
                  </div>
                </div>

                {/* Conversation Timeline */}
                <div className="p-5 sm:p-6 space-y-3 max-h-[360px] overflow-y-auto bg-[#F4F6F5]/40">
                  {selectedTicket.replies.map((msg) => {
                    const isInternal = Boolean(msg.isInternal);
                    const isStaff = msg.authorRole === 'staff';
                    return (
                      <div
                        key={msg.id}
                        className={`p-4 rounded-xl border text-xs sm:text-sm space-y-1.5 ${
                          isInternal
                            ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#78350F]'
                            : isStaff
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#064E3B]'
                              : 'bg-white border-[#E5E9E7] text-[#0F172A]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{msg.author}</span>
                            {isInternal ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDE68A]/70 text-[#92400E] text-[10px] font-bold">
                                <Lock className="w-2.5 h-2.5" />
                                Internal Note (Staff Only)
                              </span>
                            ) : isStaff ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#059669]/10 text-[#047857] text-[10px] font-bold">
                                Public Reply
                              </span>
                            ) : null}
                          </div>
                          <span className="font-mono text-[10px] opacity-75">
                            {formatTicketDateTime(msg.timestamp)}
                          </span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Staff-Only Resolution Playbook & Quick Replies Card */}
                <div className="border-t border-[#E5E9E7] bg-white">
                  <button
                    type="button"
                    onClick={() => setIsPlaybookPanelOpen((prev) => !prev)}
                    aria-expanded={isPlaybookPanelOpen}
                    className="w-full px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F4F6F5]/70 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-left">
                      <BookOpen className="w-4 h-4 text-[#059669] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                        Resolution Playbook &amp; Quick Replies
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-[10px] font-bold">
                        <Lock className="w-2.5 h-2.5" />
                        Staff Only
                      </span>
                      {matchingPlaybooks.length > 0 && (
                        <span className="text-[11px] font-mono text-[#64748B]">
                          {matchingPlaybooks.length} matched
                        </span>
                      )}
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-200 ${
                        isPlaybookPanelOpen ? 'rotate-180 text-[#059669]' : ''
                      }`}
                    />
                  </button>

                  {isPlaybookPanelOpen && (
                    <div className="px-5 sm:px-6 pb-4 space-y-3 border-t border-[#E5E9E7]/70 pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F4F6F5] border border-[#E5E9E7]">
                          <button
                            type="button"
                            onClick={() => setShowAllPlaybooks(false)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              !showAllPlaybooks
                                ? 'bg-white text-[#047857] shadow-2xs'
                                : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            Matched ({matchingPlaybooks.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAllPlaybooks(true)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              showAllPlaybooks
                                ? 'bg-white text-[#047857] shadow-2xs'
                                : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            All Playbooks ({SUPPORT_PLAYBOOKS.length})
                          </button>
                        </div>

                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={applySuggestedStatus}
                            onChange={(e) => setApplySuggestedStatus(e.target.checked)}
                            className="w-3.5 h-3.5 rounded accent-[#059669] cursor-pointer"
                          />
                          <span>Apply suggested status on insert</span>
                        </label>
                      </div>

                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {displayedPlaybooks.map((pb) => {
                          const isExpanded = expandedPlaybookId === pb.id;
                          const isCategoryMatch = playbookMatchesCategory(
                            pb.category,
                            selectedTicket.category
                          );
                          const completedSteps = pb.steps.filter(
                            (_, idx) => checkedSteps[`${selectedTicket.id}:${pb.id}:${idx}`]
                          ).length;

                          return (
                            <div
                              key={pb.id}
                              className={`rounded-xl border transition-colors ${
                                isExpanded
                                  ? 'border-[#059669]/50 bg-[#ECFDF5]/40'
                                  : isCategoryMatch
                                    ? 'border-[#A7F3D0] bg-[#ECFDF5]/20'
                                    : 'border-[#E5E9E7] bg-[#F4F6F5]/40'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPlaybookId(isExpanded ? null : pb.id)
                                }
                                aria-expanded={isExpanded}
                                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-xs font-bold text-[#0F172A] leading-snug">
                                    {pb.title}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                                    <span
                                      className={`font-semibold ${
                                        isCategoryMatch
                                          ? 'text-[#047857]'
                                          : 'text-[#64748B]'
                                      }`}
                                    >
                                      {pb.category}
                                    </span>
                                    <span className="text-[#94A3B8]">•</span>
                                    <span className="text-[#64748B] font-mono">
                                      {completedSteps}/{pb.steps.length} steps
                                    </span>
                                    <span className="text-[#94A3B8]">•</span>
                                    <span className="text-[#475569]">
                                      Suggests:{' '}
                                      <strong className="text-[#0F172A]">
                                        {pb.suggestedStatus}
                                      </strong>
                                    </span>
                                  </div>
                                </div>
                                <ChevronDown
                                  className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-150 ${
                                    isExpanded ? 'rotate-180 text-[#059669]' : ''
                                  }`}
                                />
                              </button>

                              {isExpanded && (
                                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E5E9E7]/80 space-y-3">
                                  <div className="space-y-1.5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                                      Diagnostic Checklist
                                    </p>
                                    {pb.steps.map((step, idx) => {
                                      const stepKey = `${selectedTicket.id}:${pb.id}:${idx}`;
                                      const isChecked = Boolean(checkedSteps[stepKey]);
                                      return (
                                        <label
                                          key={stepKey}
                                          className="flex items-start gap-2 text-xs text-[#334155] leading-relaxed cursor-pointer select-none"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() =>
                                              togglePlaybookStep(
                                                selectedTicket.id,
                                                pb.id,
                                                idx
                                              )
                                            }
                                            className="mt-0.5 w-3.5 h-3.5 rounded accent-[#059669] shrink-0 cursor-pointer"
                                          />
                                          <span
                                            className={
                                              isChecked
                                                ? 'line-through text-[#64748B]'
                                                : ''
                                            }
                                          >
                                            {step}
                                          </span>
                                        </label>
                                      );
                                    })}
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E9E7]/80">
                                    <span className="text-[10px] text-[#64748B]">
                                      Draft only — review before sending
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleInsertQuickReply(selectedTicket, pb)
                                      }
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                      <span>Insert Quick Reply</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Reply Composer with Public vs Internal Note Toggle */}
                <form
                  onSubmit={handleSendComposer}
                  className={`p-5 sm:p-6 border-t transition-colors space-y-3 ${
                    composerMode === 'internal'
                      ? 'bg-[#FEF3C7]/45 border-[#FDE68A]'
                      : 'bg-white border-[#E5E9E7]'
                  }`}
                >
                  {/* Crisp Toggle Switch */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="tablist"
                      aria-label="Reply visibility"
                      className="inline-flex items-center p-1 rounded-xl bg-[#F4F6F5] border border-[#E5E9E7]"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={composerMode === 'public'}
                        onClick={() => setComposerMode('public')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          composerMode === 'public'
                            ? 'bg-[#059669] text-white'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        Public Reply
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={composerMode === 'internal'}
                        onClick={() => setComposerMode('internal')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          composerMode === 'internal'
                            ? 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>Internal Note (Staff Only)</span>
                      </button>
                    </div>

                    <span
                      className={`text-[11px] font-medium ${
                        composerMode === 'internal' ? 'text-[#92400E]' : 'text-[#047857]'
                      }`}
                    >
                      {composerMode === 'internal'
                        ? 'Hidden from the member'
                        : 'Visible to the member'}
                    </span>
                  </div>

                  <textarea
                    rows={3}
                    value={composerText}
                    onChange={(e) => {
                      setComposerText(e.target.value);
                      if (composerError) setComposerError('');
                    }}
                    placeholder={
                      composerMode === 'internal'
                        ? 'Write an internal note for cooperative staff only...'
                        : 'Write a clear reply to send to the member...'
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 resize-y ${
                      composerMode === 'internal'
                        ? 'bg-[#FEF3C7] border-[#FDE68A] focus:ring-[#B45309]/20 focus:border-[#D97706]'
                        : 'bg-white border-[#E5E9E7] focus:ring-[#059669]/20 focus:border-[#059669]'
                    }`}
                  />

                  {composerError && (
                    <p className="text-xs text-[#B91C1C] font-medium">{composerError}</p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        composerMode === 'internal'
                          ? 'bg-[#B45309] hover:bg-[#92400E] text-white'
                          : 'bg-[#059669] hover:bg-[#047857] text-white'
                      }`}
                    >
                      {composerMode === 'internal' ? (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>Save Internal Note</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Send Public Reply</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
