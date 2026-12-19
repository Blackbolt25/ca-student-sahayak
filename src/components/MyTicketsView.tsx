import { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  MessageSquarePlus,
  PhoneCall,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type {
  EscalationConfig,
  FeedbackEntry,
  OutboxEmail,
  Ticket,
  TicketLevel,
  UserSession,
} from '../../shared/types';

interface MyTicketsViewProps {
  user: UserSession;
  tickets: Ticket[];
  config: EscalationConfig;
  currentSimDate: string;
  feedbackEntries: FeedbackEntry[];
  onLogFollowUp: (
    ticketId: string,
    note: string
  ) => Promise<{
    ticket: Ticket;
    repeatEmailsSent: OutboxEmail[];
    escalated?: boolean;
  }>;
  onAttemptReopen: (
    ticketId: string,
    reason: string
  ) => Promise<{
    reopened: boolean;
    ticket: Ticket;
    coolingDaysRemaining: number;
    message: string;
  }>;
  onNotifyL2Cooling: (
    ticketId: string,
    note: string
  ) => Promise<{
    ticket: Ticket;
    email: OutboxEmail;
  }>;
  onSubmitFeedback: (payload: {
    targetType: 'chat' | 'ticket';
    targetId: string;
    targetLabel: string;
    contextSnippet: string;
    rating: 'Helpful' | 'Unclear';
    comment?: string;
  }) => Promise<FeedbackEntry>;
}

function diffDays(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const s = Date.UTC(sy, sm - 1, sd);
  const e = Date.UTC(ey, em - 1, ed);
  return Math.floor((e - s) / (24 * 60 * 60 * 1000));
}

function addCalendarDays(startIso: string, days: number): string {
  const [y, m, d] = startIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function addWorkingDays(startIso: string, workingDays: number): string {
  if (workingDays <= 0) return startIso;
  const [y, m, d] = startIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  let remaining = workingDays;
  while (remaining > 0) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    if (dt.getUTCDay() !== 0) {
      remaining -= 1;
    }
  }
  return dt.toISOString().slice(0, 10);
}

function countContactsWindow(
  contactDates: string[],
  currentSimDate: string,
  windowDays: number
): number {
  return contactDates.filter((d) => {
    const diff = diffDays(d, currentSimDate);
    return diff >= 0 && diff <= windowDays;
  }).length;
}

function getSlaDays(ticket: Ticket, config: EscalationConfig): number {
  if (ticket.level === 4) return config.finalLevelOverdueWorkingDays;
  return ticket.urgency === 'Urgent'
    ? config.urgentSlaWorkingDays
    : config.standardSlaWorkingDays;
}

export default function MyTicketsView({
  user,
  tickets,
  config,
  currentSimDate,
  feedbackEntries,
  onLogFollowUp,
  onAttemptReopen,
  onNotifyL2Cooling,
  onSubmitFeedback,
}: MyTicketsViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    tickets[0]?.id ?? null
  );
  const [activeAction, setActiveAction] = useState<{
    ticketId: string;
    kind: 'followup' | 'reopen' | 'cooling';
  } | null>(null);
  const [actionInput, setActionInput] = useState('');
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [feedbackByTicket, setFeedbackByTicket] = useState<
    Record<
      string,
      {
        tone: 'info' | 'warning' | 'error';
        text: string;
        showCoolingNotify?: boolean;
      }
    >
  >({});
  const [experienceDraft, setExperienceDraft] = useState<{
    ticketId: string;
    rating: 'Helpful' | 'Unclear';
    comment: string;
  } | null>(null);
  const [experienceBusyId, setExperienceBusyId] = useState<string | null>(null);
  const [experienceError, setExperienceError] = useState<string | null>(null);

  const handleExperienceSave = async (ticket: Ticket) => {
    if (!experienceDraft || experienceDraft.ticketId !== ticket.id) return;
    setExperienceBusyId(ticket.id);
    setExperienceError(null);
    try {
      await onSubmitFeedback({
        targetType: 'ticket',
        targetId: ticket.id,
        targetLabel: `${ticket.id} (${ticket.category})`,
        contextSnippet: `Status: ${ticket.status}, Level: L${ticket.level}, Summary: ${ticket.summary}${ticket.closingRemark ? `, Closing Remark: ${ticket.closingRemark}` : ''}`,
        rating: experienceDraft.rating,
        comment: experienceDraft.comment.trim() || undefined,
      });
      setExperienceDraft(null);
    } catch (err) {
      setExperienceError(
        err instanceof Error ? err.message : 'Failed to save AI feedback tag.'
      );
    } finally {
      setExperienceBusyId(null);
    }
  };

  const submitAction = async (ticketId: string) => {
    if (!activeAction) return;
    setBusyTicketId(ticketId);
    try {
      if (activeAction.kind === 'followup') {
        const res = await onLogFollowUp(ticketId, actionInput.trim());
        const mailCount = res.repeatEmailsSent.length;
        const notes: string[] = [];
        notes.push(
          `Logged follow-up via e-Sahayataa (${countContactsWindow(
            res.ticket.contactDates,
            currentSimDate,
            config.repeatContactWindowDays
          )} contacts in ${config.repeatContactWindowDays}d).`
        );
        if (res.escalated) {
          notes.push(
            `User follow-up limit reached at level — auto-escalated to L${res.ticket.level} (${config.roleNames[res.ticket.level]}).`
          );
        }
        if (mailCount > 0) {
          notes.push(
            `Repeat-contact threshold (${res.repeatEmailsSent[0].threshold}x) fired — simulated email added to Outbox.`
          );
        }
        setFeedbackByTicket((prev) => ({
          ...prev,
          [ticketId]: {
            tone: mailCount > 0 || res.escalated ? 'warning' : 'info',
            text: notes.join(' '),
          },
        }));
      } else if (activeAction.kind === 'reopen') {
        const res = await onAttemptReopen(
          ticketId,
          actionInput.trim() || 'Issue is still unresolved.'
        );
        setFeedbackByTicket((prev) => ({
          ...prev,
          [ticketId]: {
            tone: res.reopened ? 'info' : 'warning',
            text: res.message,
            showCoolingNotify: !res.reopened && res.coolingDaysRemaining > 0,
          },
        }));
      } else if (activeAction.kind === 'cooling') {
        await onNotifyL2Cooling(ticketId, actionInput.trim());
        setFeedbackByTicket((prev) => ({
          ...prev,
          [ticketId]: {
            tone: 'info',
            text: `Notified L2 ${config.roleNames[2]} via Outbox without reopening the closed ticket.`,
            showCoolingNotify: false,
          },
        }));
      }
      setActiveAction(null);
      setActionInput('');
    } catch (err) {
      setFeedbackByTicket((prev) => ({
        ...prev,
        [ticketId]: {
          tone: 'error',
          text: err instanceof Error ? err.message : 'Action failed.',
        },
      }));
    } finally {
      setBusyTicketId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F2A44]">
            My Support Cases
          </h2>
          <p className="text-xs text-[#0F2A44]/75 mt-0.5">
            {user.name} ({user.role}
            {user.regNumber ? ` · ${user.regNumber}` : ''}) · Simulated Date:{' '}
            <span className="font-mono font-semibold">{currentSimDate}</span>
          </p>
          <p className="text-[11px] font-mono text-[#0F2A44]/70 mt-1">
            Plain-code governance: L1→L4 escalation ({config.standardSlaWorkingDays} wd /{' '}
            {config.urgentSlaWorkingDays} wd Urgent, Sundays excl.), {config.reopenCoolingCalendarDays}d cooling, max{' '}
            {config.maxRemarksPerLevel} remarks & {config.maxFollowupsPerLevel} follow-ups/level, cap{' '}
            {config.maxTotalRemarks} total.
          </p>
        </div>
        <div className="text-xs font-mono font-semibold text-[#1664B0]">
          {tickets.length} case{tickets.length === 1 ? '' : 's'}
        </div>
      </div>

      {tickets.length === 0 ? (
        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-8 text-center">
          <p className="text-sm text-[#0F2A44]">
            No cases belong to this synthetic user yet. Use Support Chat to raise
            a ticket.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => {
            const isExpanded = expandedId === t.id;
            const slaDays = getSlaDays(t, config);
            const contactsWindow = countContactsWindow(
              t.contactDates,
              currentSimDate,
              config.repeatContactWindowDays
            );
            const daysSinceClosed =
              t.status === 'Resolved' && t.closedAtDate
                ? diffDays(t.closedAtDate, currentSimDate)
                : 0;
            const coolingRemaining =
              t.status === 'Resolved' && t.closedAtDate
                ? Math.max(0, config.reopenCoolingCalendarDays - daysSinceClosed)
                : 0;
            const feedback = feedbackByTicket[t.id];
            const showCoolingButton =
              t.status === 'Resolved' &&
              coolingRemaining > 0 &&
              (feedback?.showCoolingNotify ||
                t.closingRemarkJudgement?.adequate === true);

            const officerRemarksLeft = Math.max(
              0,
              config.maxRemarksPerLevel - t.remarksAtCurrentLevel
            );
            const userFollowupsLeft = Math.max(
              0,
              config.maxFollowupsPerLevel - t.followupsAtCurrentLevel
            );
            const isHighPriority =
              t.priorityCase ||
              t.reopenCount > config.maxReopensBeforePriority;

            const remainingWd = Math.max(0, slaDays - t.workingDaysAtLevel);
            const nextDeadlineDate = addWorkingDays(currentSimDate, remainingWd);
            const coolingEndsDate =
              t.status === 'Resolved' && t.closedAtDate
                ? addCalendarDays(
                    t.closedAtDate,
                    config.reopenCoolingCalendarDays
                  )
                : null;

            return (
              <div
                key={t.id}
                className={`rounded-xl overflow-hidden border transition-colors ${
                  isHighPriority || t.overdueAtFinalLevel
                    ? 'bg-[#F9DCE0] border-[#D21624] border-2'
                    : 'bg-[#F6F1EA] border-[#D2C5B3]'
                }`}
              >
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-[260px]">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#0F2A44]">
                          {t.id}
                        </span>
                        <span className="text-[#0F2A44]/40">·</span>
                        <span className="font-semibold text-[#1664B0]">
                          {t.department}
                        </span>
                        <span className="text-[#0F2A44]/40">·</span>
                        <span className="font-medium text-[#0F2A44]">
                          {t.category} ({t.subQuery})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                            t.status === 'Escalated' ||
                            t.status === 'Reopened' ||
                            t.urgency === 'Urgent'
                              ? 'bg-[#D21624] text-white'
                              : t.status === 'Resolved'
                              ? 'bg-[#1664B0] text-white'
                              : 'bg-[#E4DACB] text-[#0F2A44]'
                          }`}
                        >
                          {t.status}
                        </span>
                        {t.urgency === 'Urgent' && (
                          <span className="bg-[#D21624] text-white px-2 py-0.5 rounded-md font-semibold text-[11px]">
                            Urgent
                          </span>
                        )}
                        {isHighPriority && (
                          <span className="bg-[#D21624] text-white px-2 py-0.5 rounded-md font-semibold text-[11px]">
                            Priority Case ({t.reopenCount} reopens)
                          </span>
                        )}
                        {t.needsPersonalCallback && (
                          <span className="bg-[#D21624] text-white px-2 py-0.5 rounded-md font-semibold text-[11px] inline-flex items-center gap-1">
                            <PhoneCall className="w-3 h-3" />
                            Needs personal callback
                          </span>
                        )}
                        {t.overdueAtFinalLevel && (
                          <span className="bg-[#D21624] text-white px-2 py-0.5 rounded-md font-semibold text-[11px] inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Overdue at final level
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[#0F2A44] leading-relaxed">
                        {t.summary}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#0F2A44]/80 pt-0.5">
                        <span>
                          Level{' '}
                          <span className="font-mono font-bold text-[#0F2A44]">
                            L{t.level}
                          </span>{' '}
                          ({config.roleNames[t.level]}) · Officer:{' '}
                          <span className="font-semibold">{t.assignedAgent}</span>
                        </span>
                        <span className="font-mono tabular-nums">
                          {t.status === 'Resolved'
                            ? `Closed ${t.closedAtDate} (${coolingRemaining}d cooling left)`
                            : t.status === 'On Hold'
                            ? `SLA Paused (${remainingWd} wd left)`
                            : `SLA: ${t.workingDaysAtLevel}/${slaDays} working days`}
                        </span>
                        <span className="font-mono tabular-nums">
                          Remarks left at L{t.level}: {officerRemarksLeft}/
                          {config.maxRemarksPerLevel} · Follow-ups left:{' '}
                          {userFollowupsLeft}/{config.maxFollowupsPerLevel} ·
                          Total Cap: {t.totalRemarksUsed}/{config.maxTotalRemarks}
                        </span>
                        <span className="font-mono tabular-nums">
                          Channel: {t.source} · {contactsWindow} contacts/
                          {config.repeatContactWindowDays}d
                        </span>
                      </div>

                      {/* Ticket Tracker Timeline (L1 -> L4) */}
                      <div className="mt-3 bg-[#EFE8DE] border border-[#D2C5B3] rounded-xl p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#0F2A44] inline-flex items-center gap-1.5">
                            <CalendarClock className="w-3.5 h-3.5 text-[#1664B0]" />
                            <span>
                              Escalation Timeline · Current: L{t.level} (
                              {config.roleNames[t.level]})
                            </span>
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              t.overdueAtFinalLevel
                                ? 'text-[#D21624]'
                                : 'text-[#1664B0]'
                            }`}
                          >
                            {t.status === 'Resolved'
                              ? coolingRemaining > 0 && coolingEndsDate
                                ? `Cooling period ends ${coolingEndsDate}`
                                : `Resolved on ${t.closedAtDate}`
                              : t.status === 'On Hold'
                              ? `SLA paused (On Hold) · ${remainingWd} wd remaining`
                              : t.overdueAtFinalLevel
                              ? 'Overdue at final level (L4)'
                              : t.level < 4
                              ? `Next deadline (L${t.level + 1}): ${nextDeadlineDate} (${remainingWd} wd, Sundays excl.)`
                              : `L4 final deadline: ${nextDeadlineDate} (${remainingWd} wd, Sundays excl.)`}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {([1, 2, 3, 4] as TicketLevel[]).map((lvl) => {
                            const isCurrent = t.level === lvl;
                            const isPast = t.level > lvl || t.status === 'Resolved';
                            const isAlertLevel =
                              isCurrent &&
                              (t.status === 'Escalated' ||
                                t.status === 'Reopened' ||
                                t.overdueAtFinalLevel);
                            return (
                              <div
                                key={lvl}
                                className={`rounded-lg px-2.5 py-2 border text-[11px] transition-colors ${
                                  isAlertLevel
                                    ? 'bg-[#D21624] border-[#D21624] text-white'
                                    : isCurrent
                                    ? 'bg-[#1664B0] border-[#1664B0] text-white'
                                    : isPast
                                    ? 'bg-[#E4DACB] border-[#C6B7A1] text-[#0F2A44]'
                                    : 'bg-[#F6F1EA] border-[#D2C5B3] text-[#0F2A44]/65'
                                }`}
                              >
                                <div className="flex items-center justify-between font-mono font-bold">
                                  <span>L{lvl}</span>
                                  {isPast && !isCurrent && (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1664B0]" />
                                  )}
                                  {isCurrent && (
                                    <span className="text-[10px] uppercase tracking-wide">
                                      {t.status === 'Resolved' ? 'Closed' : 'Active'}
                                    </span>
                                  )}
                                </div>
                                <div className="truncate mt-0.5 font-medium">
                                  {config.roleNames[lvl]}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {t.status !== 'Resolved' && (
                        <button
                          type="button"
                          disabled={busyTicketId === t.id}
                          onClick={() => {
                            setActiveAction({ ticketId: t.id, kind: 'followup' });
                            setActionInput('');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1664B0] hover:bg-[#104D88] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" />
                          <span>Log Follow-up</span>
                        </button>
                      )}

                      {t.status === 'Resolved' && (
                        <button
                          type="button"
                          disabled={busyTicketId === t.id}
                          onClick={() => {
                            setActiveAction({ ticketId: t.id, kind: 'reopen' });
                            setActionInput('');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1664B0] hover:bg-[#104D88] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reopen Ticket</span>
                        </button>
                      )}

                      {showCoolingButton && (
                        <button
                          type="button"
                          disabled={busyTicketId === t.id}
                          onClick={() => {
                            setActiveAction({ ticketId: t.id, kind: 'cooling' });
                            setActionInput('');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#D21624] hover:bg-[#A8111D] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          <span>Still Not Resolved (Notify L2)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : t.id)
                        }
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F2A44] bg-[#E4DACB] hover:bg-[#D6C9B5] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>History ({t.escalationHistory.length})</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {t.status === 'Resolved' && t.closingRemark !== undefined && (
                    <div className="mt-3 pt-3 border-t border-[#D2C5B3] text-xs space-y-1">
                      <div>
                        <span className="font-semibold text-[#0F2A44]">
                          Closing Remark:{' '}
                        </span>
                        <span>
                          {t.closingRemark ? `"${t.closingRemark}"` : '(empty)'}
                        </span>
                      </div>
                      {t.closingRemarkJudgement && (
                        <div>
                          Adequacy Check ({t.closingRemarkJudgement.method}):{' '}
                          <span
                            className={
                              t.closingRemarkJudgement.adequate
                                ? 'font-bold text-[#1664B0]'
                                : 'font-bold text-[#D21624]'
                            }
                          >
                            {t.closingRemarkJudgement.adequate
                              ? 'Adequate'
                              : 'Inadequate (Immediate reopen permitted)'}
                          </span>{' '}
                          — {t.closingRemarkJudgement.reason}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Ticket Experience Feedback (Live Gemini AI Tagging) */}
                  {(() => {
                    const ticketFeedback = feedbackEntries.find(
                      (f) => f.targetType === 'ticket' && f.targetId === t.id
                    );
                    return (
                      <div className="mt-3 pt-3 border-t border-[#D2C5B3] text-xs space-y-2">
                        {ticketFeedback ? (
                          <div className="bg-[#EFE8DE] border border-[#D2C5B3] rounded-lg p-2.5 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#0F2A44]">
                                Your Feedback ({ticketFeedback.rating}):
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                                  ticketFeedback.aiTags.sentiment === 'negative'
                                    ? 'bg-[#D21624] text-white'
                                    : 'bg-[#1664B0] text-white'
                                }`}
                              >
                                {ticketFeedback.aiTags.sentiment}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#E4DACB] font-semibold text-[#0F2A44] text-[10px]">
                                {ticketFeedback.aiTags.primaryTag}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#F6F1EA] font-mono text-[#0F2A44] text-[10px]">
                                {ticketFeedback.aiTags.topicArea} ·{' '}
                                {ticketFeedback.aiTags.language}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#0F2A44]/85">
                              AI Tag Summary: {ticketFeedback.aiTags.actionableSummary}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[#0F2A44]/75">
                              Rate support experience (live Gemini AI tagging):
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={experienceBusyId === t.id}
                                onClick={() =>
                                  setExperienceDraft({
                                    ticketId: t.id,
                                    rating: 'Helpful',
                                    comment: '',
                                  })
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold bg-[#EFE8DE] hover:bg-[#DFEAF5] border border-[#C6B7A1] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ThumbsUp className="w-3 h-3 text-[#1664B0]" />
                                <span>Helpful</span>
                              </button>
                              <button
                                type="button"
                                disabled={experienceBusyId === t.id}
                                onClick={() =>
                                  setExperienceDraft({
                                    ticketId: t.id,
                                    rating: 'Unclear',
                                    comment: '',
                                  })
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold bg-[#EFE8DE] hover:bg-[#F9DCE0] border border-[#C6B7A1] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ThumbsDown className="w-3 h-3 text-[#D21624]" />
                                <span>Unclear</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {experienceDraft?.ticketId === t.id && !ticketFeedback && (
                          <div className="p-2.5 bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={experienceDraft.comment}
                                onChange={(e) =>
                                  setExperienceDraft((prev) =>
                                    prev ? { ...prev, comment: e.target.value } : null
                                  )
                                }
                                placeholder={`Why was ${t.id} ${experienceDraft.rating.toLowerCase()}? (English/Hindi/Hinglish)`}
                                className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg text-[#0F2A44] focus:outline-none focus:border-[#1664B0]"
                              />
                              <button
                                type="button"
                                disabled={experienceBusyId === t.id}
                                onClick={() => handleExperienceSave(t)}
                                className="px-3 py-1.5 bg-[#1664B0] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                {experienceBusyId === t.id && (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                )}
                                <span>Save AI Tag</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setExperienceDraft(null)}
                                className="px-2.5 py-1.5 text-xs bg-[#E4DACB] text-[#0F2A44] rounded-lg cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                            {experienceError && (
                              <div className="text-[11px] font-semibold text-[#D21624]">
                                {experienceError}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {feedback && (
                    <div
                      className={`mt-3 text-xs px-3.5 py-2.5 rounded-lg font-medium ${
                        feedback.tone === 'error'
                          ? 'bg-[#D21624] text-white'
                          : feedback.tone === 'warning'
                          ? 'bg-[#F9DCE0] border border-[#D21624] text-[#0F2A44]'
                          : 'bg-[#DFEAF5] border border-[#1664B0] text-[#0F2A44]'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}

                  {activeAction && activeAction.ticketId === t.id && (
                    <div className="mt-3 p-3.5 bg-[#EFE8DE] border border-[#D2C5B3] rounded-lg space-y-2.5">
                      <label className="block text-xs font-semibold text-[#0F2A44]">
                        {activeAction.kind === 'followup' &&
                          `Follow-up via e-Sahayataa (${userFollowupsLeft}/${config.maxFollowupsPerLevel} user follow-ups left at L${t.level} before auto-escalation):`}
                        {activeAction.kind === 'reopen' &&
                          `Reason for reopening (${config.reopenCoolingCalendarDays}-day cooling check & Gemini remark adequacy audit):`}
                        {activeAction.kind === 'cooling' &&
                          'Note for L2 Department Coordinator (case stays Resolved during cooling period):'}
                      </label>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={actionInput}
                          onChange={(e) => setActionInput(e.target.value)}
                          placeholder="Enter brief details..."
                          className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg text-[#0F2A44] focus:outline-none focus:border-[#1664B0]"
                        />
                        <button
                          type="button"
                          disabled={busyTicketId === t.id}
                          onClick={() => submitAction(t.id)}
                          className="px-4 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {busyTicketId === t.id && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          <span>Submit</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyTicketId === t.id}
                          onClick={() => setActiveAction(null)}
                          className="px-3 py-2 text-xs font-semibold text-[#0F2A44] bg-[#E4DACB] rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="bg-[#EFE8DE] border-t border-[#D2C5B3] px-5 py-4 space-y-3">
                    <div className="text-xs font-bold text-[#0F2A44] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#1664B0]" />
                      <span>Deterministic Escalation & Audit Trail</span>
                    </div>
                    <div className="divide-y divide-[#D2C5B3]">
                      {t.escalationHistory.map((ev) => (
                        <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#0F2A44]">
                              {ev.type} · {ev.actor}
                              {ev.channel ? ` · ${ev.channel}` : ''}
                            </span>
                            <span className="font-mono text-[#0F2A44]/75">
                              {ev.date}
                            </span>
                          </div>
                          <p className="text-xs text-[#0F2A44]/85 mt-0.5 leading-relaxed">
                            {ev.note}
                          </p>
                          {ev.handoffSummary && (
                            <div className="mt-2 bg-[#F6F1EA] border border-[#D2C5B3] rounded-lg p-2.5 text-xs text-[#0F2A44] leading-relaxed">
                              <span className="font-bold text-[#1664B0]">
                                Officer Hand-off Summary (Gemini):{' '}
                              </span>
                              {ev.handoffSummary}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
