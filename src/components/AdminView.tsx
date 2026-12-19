import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FastForward,
  FileSpreadsheet,
  FolderOpen,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  Mail,
  MessageSquarePlus,
  PhoneCall,
  PlusCircle,
  RotateCcw,
  Search,
  Settings,
  Tags,
  X,
} from 'lucide-react';
import type {
  CallbackTask,
  DepartmentAlertState,
  DepartmentName,
  EscalationConfig,
  FaqCategory,
  FeedbackEntry,
  FeedbackSentiment,
  OutboxEmail,
  Ticket,
  TicketCategory,
  TicketLevel,
  TicketStatus,
  UnansweredQuestion,
} from '../../shared/types';
import { downloadMonthWiseExcel } from '../utils/excelExport';

export interface FastForwardDayLogItem {
  date: string;
  isSunday: boolean;
  escalations: string[];
  overdueFlags: string[];
}

type AdminSection =
  | 'dashboard'
  | 'new'
  | 'resolved'
  | 'reports'
  | 'search'
  | 'callbacks'
  | 'outbox'
  | 'unanswered'
  | 'feedback'
  | 'settings';

interface AdminViewProps {
  currentSimDate: string;
  config: EscalationConfig;
  tickets: Ticket[];
  outbox: OutboxEmail[];
  callbackQueue: CallbackTask[];
  departmentAlerts: DepartmentAlertState[];
  unansweredQuestions: UnansweredQuestion[];
  feedbackEntries: FeedbackEntry[];
  departments: DepartmentName[];
  categories: TicketCategory[];
  onFastForward: (days: 1 | 4) => Promise<FastForwardDayLogItem[]>;
  onResetDemo: () => Promise<void>;
  onCloseTicket: (ticketId: string, closingRemark: string) => Promise<void>;
  onAddOfficerRemark: (ticketId: string, remark: string) => Promise<{
    ticket: Ticket;
    escalated: boolean;
  }>;
  onUpdateStatus: (ticketId: string, status: TicketStatus) => Promise<void>;
  onCompleteCallback: (taskId: string) => Promise<void>;
  onPromoteFaq: (params: {
    unansweredId: string;
    category: FaqCategory;
    section: string;
    question: string;
    answer: string;
  }) => Promise<void>;
  onSaveConfig: (partial: Partial<EscalationConfig>) => Promise<void>;
}

const ALL_STATUSES: TicketStatus[] = [
  'New',
  'Escalated',
  'On Hold',
  'Forwarded',
  'Reopened',
  'Resolved',
];

const FAQ_CATEGORY_LIST: FaqCategory[] = [
  'CA Course',
  'Examinations',
  'Membership',
  'Firms',
  'Scholarship',
  'Digital Learning Hub',
  'Campus Placement',
  'SPOM',
  'Study Material',
];

function isSundayIso(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

function getSlaDays(ticket: Ticket, config: EscalationConfig): number {
  if (ticket.level === 4) return config.finalLevelOverdueWorkingDays;
  return ticket.urgency === 'Urgent'
    ? config.urgentSlaWorkingDays
    : config.standardSlaWorkingDays;
}

export default function AdminView({
  currentSimDate,
  config,
  tickets,
  outbox,
  callbackQueue,
  departmentAlerts,
  unansweredQuestions,
  feedbackEntries,
  departments,
  categories,
  onFastForward,
  onResetDemo,
  onCloseTicket,
  onAddOfficerRemark,
  onUpdateStatus,
  onCompleteCallback,
  onPromoteFaq,
  onSaveConfig,
}: AdminViewProps) {
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [tileDrillFilter, setTileDrillFilter] = useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    tickets[0]?.id ?? null
  );
  const [page, setPage] = useState(1);
  const pageSize = 50;

  // Search Grievance state
  const [searchQuery, setSearchQuery] = useState('SAH-2026-1017');

  // Report Management filters
  const [reportMonth, setReportMonth] = useState('all');
  const [reportYear, setReportYear] = useState('2026');
  const [reportDept, setReportDept] = useState('all');
  const [reportAgent, setReportAgent] = useState('all');
  const [reportOpenClosed, setReportOpenClosed] = useState('all');
  const [exporting, setExporting] = useState<'excel' | 'raw' | null>(null);

  // Modals / Actions
  const [closeModalTicketId, setCloseModalTicketId] = useState<string | null>(
    null
  );
  const [closingRemarkInput, setClosingRemarkInput] = useState('');
  const [remarkModalTicketId, setRemarkModalTicketId] = useState<string | null>(
    null
  );
  const [officerRemarkInput, setOfficerRemarkInput] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Feedback sentiment filter
  const [feedbackSentimentFilter, setFeedbackSentimentFilter] = useState<
    'All' | FeedbackSentiment
  >('All');

  // Promote unanswered question -> FAQ inline form state
  const [promoteId, setPromoteId] = useState<string | null>(null);
  const [promoteCategory, setPromoteCategory] =
    useState<FaqCategory>('CA Course');
  const [promoteSection, setPromoteSection] = useState('General FAQs');
  const [promoteQuestion, setPromoteQuestion] = useState('');
  const [promoteAnswer, setPromoteAnswer] = useState('');
  const [promoteBusy, setPromoteBusy] = useState(false);

  const [ffBusy, setFfBusy] = useState<1 | 4 | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [modalBusy, setModalBusy] = useState(false);
  const [dayLog, setDayLog] = useState<FastForwardDayLogItem[] | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Settings draft state
  const [draftConfig, setDraftConfig] = useState<EscalationConfig>(() =>
    structuredClone(config)
  );
  const [configSavedNotice, setConfigSavedNotice] = useState<string | null>(
    null
  );
  const [configSaving, setConfigSaving] = useState(false);

  const activeDeptAlerts = useMemo(
    () =>
      departmentAlerts.filter(
        (d) => d.openCount > config.departmentLoadThreshold
      ),
    [departmentAlerts, config.departmentLoadThreshold]
  );

  const statusCounts = useMemo(() => {
    const map: Record<TicketStatus, number> = {
      New: 0,
      Escalated: 0,
      'On Hold': 0,
      Forwarded: 0,
      Reopened: 0,
      Resolved: 0,
    };
    for (const t of tickets) {
      map[t.status] += 1;
    }
    return map;
  }, [tickets]);

  const priorityCasesCount = useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.priorityCase || t.reopenCount > config.maxReopensBeforePriority
      ).length,
    [tickets, config.maxReopensBeforePriority]
  );

  const distinctAgents = useMemo(() => {
    const set = new Set<string>();
    for (const t of tickets) {
      set.add(t.assignedAgent);
    }
    return Array.from(set).sort();
  }, [tickets]);

  // Dashboard drill / New / Resolved list
  const activeListTickets = useMemo(() => {
    if (section === 'new') {
      return tickets.filter((t) => t.status === 'New');
    }
    if (section === 'resolved') {
      return tickets.filter((t) => t.status === 'Resolved');
    }
    if (section === 'dashboard' && tileDrillFilter) {
      if (tileDrillFilter === 'Priority') {
        return tickets.filter(
          (t) =>
            t.priorityCase || t.reopenCount > config.maxReopensBeforePriority
        );
      }
      if (tileDrillFilter === 'DeptAlert') {
        const alertDepts = new Set(activeDeptAlerts.map((a) => a.department));
        return tickets.filter(
          (t) => alertDepts.has(t.department) && t.status !== 'Resolved'
        );
      }
      return tickets.filter((t) => t.status === tileDrillFilter);
    }
    return [];
  }, [
    section,
    tileDrillFilter,
    tickets,
    config.maxReopensBeforePriority,
    activeDeptAlerts,
  ]);

  const pagedActiveTickets = useMemo(() => {
    const start = (page - 1) * pageSize;
    return activeListTickets.slice(start, start + pageSize);
  }, [activeListTickets, page]);

  // Report filtered tickets
  const reportFilteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const [y, m] = t.createdAtDate.split('-');
      if (reportYear !== 'all' && y !== reportYear) return false;
      if (reportMonth !== 'all' && m !== reportMonth) return false;
      if (reportDept !== 'all' && t.department !== reportDept) return false;
      if (reportAgent !== 'all' && t.assignedAgent !== reportAgent) return false;
      if (reportOpenClosed === 'Open' && t.status === 'Resolved') return false;
      if (reportOpenClosed === 'Closed' && t.status !== 'Resolved') return false;
      return true;
    });
  }, [
    tickets,
    reportYear,
    reportMonth,
    reportDept,
    reportAgent,
    reportOpenClosed,
  ]);

  const pagedReportTickets = useMemo(() => {
    const start = (page - 1) * pageSize;
    return reportFilteredTickets.slice(start, start + pageSize);
  }, [reportFilteredTickets, page]);

  // Search Grievance match
  const searchedTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tickets.slice(0, 15);
    return tickets
      .filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          (t.regNumber && t.regNumber.toLowerCase().includes(q)) ||
          t.userName.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [tickets, searchQuery]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const handleNavClick = (next: AdminSection) => {
    setSection(next);
    setTileDrillFilter(null);
    setPage(1);
    setActionNotice(null);
    setAdminError(null);
    if (next === 'settings') {
      setDraftConfig(structuredClone(config));
      setConfigSavedNotice(null);
    }
  };

  const handleViewTileDetails = (filterKey: string) => {
    setTileDrillFilter(filterKey);
    setPage(1);
  };

  const handleFastForwardClick = async (days: 1 | 4) => {
    setFfBusy(days);
    setAdminError(null);
    try {
      const log = await onFastForward(days);
      setDayLog(log);
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : 'Failed to advance simulation clock.'
      );
    } finally {
      setFfBusy(null);
    }
  };

  const handleResetClick = async () => {
    setResetBusy(true);
    setAdminError(null);
    try {
      await onResetDemo();
      setDayLog(null);
      setTileDrillFilter(null);
      setActionNotice('Reset synthetic dataset to initial state.');
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : 'Failed to reset synthetic data.'
      );
    } finally {
      setResetBusy(false);
    }
  };

  const handleCloseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!closeModalTicketId) return;
    setModalBusy(true);
    setAdminError(null);
    try {
      await onCloseTicket(closeModalTicketId, closingRemarkInput);
      setActionNotice(`Resolved & closed ${closeModalTicketId}.`);
      setCloseModalTicketId(null);
      setClosingRemarkInput('');
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : 'Failed to close ticket.'
      );
    } finally {
      setModalBusy(false);
    }
  };

  const handleRemarkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!remarkModalTicketId || !officerRemarkInput.trim()) return;
    setModalBusy(true);
    setAdminError(null);
    try {
      const res = await onAddOfficerRemark(
        remarkModalTicketId,
        officerRemarkInput.trim()
      );
      setActionNotice(
        res.escalated
          ? `Added officer remark to ${remarkModalTicketId} — level remark limit (${config.maxRemarksPerLevel}) reached, auto-escalated to L${res.ticket.level}!`
          : `Added officer remark to ${remarkModalTicketId} (${
              config.maxRemarksPerLevel - res.ticket.remarksAtCurrentLevel
            } left at L${res.ticket.level}, total ${res.ticket.totalRemarksUsed}/${
              config.maxTotalRemarks
            }).`
      );
      setRemarkModalTicketId(null);
      setOfficerRemarkInput('');
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : 'Failed to add officer remark.'
      );
    } finally {
      setModalBusy(false);
    }
  };

  const handleExport = async (mode: 'excel' | 'raw') => {
    setExporting(mode);
    try {
      await downloadMonthWiseExcel({
        tickets: reportFilteredTickets,
        statuses: ALL_STATUSES,
        departments,
        includePivotSheet: mode === 'excel',
        filename:
          mode === 'excel'
            ? `ca-sahayak-month-wise-report-${currentSimDate}.xlsx`
            : `ca-sahayak-raw-grievances-${currentSimDate}.xlsx`,
      });
    } finally {
      setExporting(null);
    }
  };

  const handlePromoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!promoteId || !promoteQuestion.trim() || !promoteAnswer.trim()) return;
    setPromoteBusy(true);
    setAdminError(null);
    try {
      await onPromoteFaq({
        unansweredId: promoteId,
        category: promoteCategory,
        section: promoteSection.trim() || 'General FAQs',
        question: promoteQuestion.trim(),
        answer: promoteAnswer.trim(),
      });
      setActionNotice(
        `Added FAQ under ${promoteCategory}. It is now live in Learning Hub & Support Chat.`
      );
      setPromoteId(null);
      setPromoteQuestion('');
      setPromoteAnswer('');
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : 'Failed to publish FAQ.'
      );
    } finally {
      setPromoteBusy(false);
    }
  };

  const handleConfigSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setConfigSaving(true);
    setConfigSavedNotice(null);
    setAdminError(null);
    try {
      await onSaveConfig(draftConfig);
      setConfigSavedNotice(
        'Settings saved. Helpline, knowledge links, role names, escalation caps, and deadlines updated.'
      );
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : 'Failed to save configuration.'
      );
    } finally {
      setConfigSaving(false);
    }
  };

  const sidebarItems: Array<{
    key: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { key: 'dashboard', label: 'My Dashboard', icon: LayoutDashboard },
    { key: 'new', label: 'New', icon: FolderOpen, count: statusCounts.New },
    {
      key: 'resolved',
      label: 'Resolved',
      icon: CheckCircle2,
      count: statusCounts.Resolved,
    },
    {
      key: 'reports',
      label: 'Report Management',
      icon: FileSpreadsheet,
    },
    { key: 'search', label: 'Search Grievance', icon: Search },
    {
      key: 'callbacks',
      label: 'Callback Queue',
      icon: PhoneCall,
      count: callbackQueue.filter((c) => c.status === 'Pending').length,
    },
    { key: 'outbox', label: 'Outbox', icon: Mail, count: outbox.length },
    {
      key: 'unanswered',
      label: 'Unanswered Questions',
      icon: HelpCircle,
      count: unansweredQuestions.filter((u) => u.status === 'Open').length,
    },
    {
      key: 'feedback',
      label: 'AI Feedback Tags',
      icon: Tags,
      count: feedbackEntries.length,
    },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderTicketTable = (rows: Ticket[]) => (
    <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#D2C5B3] bg-[#EAE1D3] text-[11px] font-bold uppercase tracking-wider text-[#0F2A44]">
              <th className="py-3 px-4">Complaint ID</th>
              <th className="py-3 px-3">Dept · Category</th>
              <th className="py-3 px-3">Level · Agent</th>
              <th className="py-3 px-3">Remarks Left</th>
              <th className="py-3 px-3">SLA / Age</th>
              <th className="py-3 px-3">Status · Flags</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D2C5B3] text-xs">
            {rows.map((t) => {
              const sla = getSlaDays(t, config);
              const isPriority =
                t.priorityCase ||
                t.reopenCount > config.maxReopensBeforePriority;
              const remarksLeft = Math.max(
                0,
                config.maxRemarksPerLevel - t.remarksAtCurrentLevel
              );
              const isSelected = selectedTicket?.id === t.id;
              return (
                <tr
                  key={t.id}
                  onClick={() => setSelectedTicketId(t.id)}
                  className={`cursor-pointer transition-colors ${
                    isPriority
                      ? 'bg-[#F9DCE0] hover:bg-[#F5C6CD]'
                      : isSelected
                      ? 'bg-[#DFEAF5]'
                      : 'hover:bg-[#EFE8DE]'
                  } ${
                    t.overdueAtFinalLevel
                      ? 'outline outline-2 -outline-offset-2 outline-[#D21624]'
                      : ''
                  }`}
                >
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono font-bold text-[#0F2A44]">
                      {t.id}
                    </div>
                    <div className="text-[#0F2A44]/75 mt-0.5">
                      {t.userName} ({t.userRole})
                    </div>
                    <div className="font-mono text-[11px] text-[#1664B0]">
                      {t.source}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top">
                    <div className="font-semibold text-[#0F2A44]">
                      {t.department}
                    </div>
                    <div className="text-[#0F2A44]/80 mt-0.5">
                      {t.category} · {t.subQuery}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top">
                    <div className="font-mono font-bold text-[#1664B0]">
                      L{t.level}
                    </div>
                    <div className="text-[11px] text-[#0F2A44]/80 mt-0.5">
                      {t.assignedAgent}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top font-mono tabular-nums">
                    <div className="font-semibold text-[#0F2A44]">
                      L{t.level}: {remarksLeft}/{config.maxRemarksPerLevel} left
                    </div>
                    <div className="text-[11px] text-[#0F2A44]/75 mt-0.5">
                      Total: {t.totalRemarksUsed}/{config.maxTotalRemarks} · Reopens:{' '}
                      {t.reopenCount}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top font-mono tabular-nums">
                    <div>{t.totalAgeDays}d old</div>
                    <div className="text-[11px] text-[#0F2A44]/75 mt-0.5">
                      {t.status === 'Resolved'
                        ? `Closed ${t.closedAtDate}`
                        : t.status === 'On Hold'
                        ? 'SLA Paused (Hold)'
                        : `${t.workingDaysAtLevel}/${sla} wd`}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top space-y-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          t.status === 'Escalated' || t.status === 'Reopened'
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
                    </div>
                    {isPriority && (
                      <div className="bg-[#D21624] text-white px-2 py-0.5 rounded-md font-semibold text-[10px] inline-block">
                        Priority Case ({t.reopenCount} reopens)
                      </div>
                    )}
                    {t.needsPersonalCallback && (
                      <div className="text-[11px] font-bold text-[#D21624]">
                        Needs personal callback
                      </div>
                    )}
                    {t.overdueAtFinalLevel && (
                      <div className="text-[11px] font-bold text-[#D21624]">
                        Overdue at final level
                      </div>
                    )}
                  </td>
                  <td
                    className="py-3 px-4 align-top text-right space-x-2 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {t.status !== 'Resolved' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRemarkModalTicketId(t.id);
                            setOfficerRemarkInput('');
                          }}
                          className="text-[#1664B0] hover:underline font-semibold cursor-pointer"
                        >
                          +Remark
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCloseModalTicketId(t.id);
                            setClosingRemarkInput('');
                          }}
                          className="text-[#0F2A44] hover:underline font-semibold cursor-pointer"
                        >
                          Close
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderInspectorPanel = (ticket: Ticket | null) => {
    if (!ticket) {
      return (
        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 text-xs text-[#0F2A44]/75">
          Click any grievance row to inspect its remark counters, escalation
          status, and Gemini hand-off history.
        </div>
      );
    }

    const remarksLeft = Math.max(
      0,
      config.maxRemarksPerLevel - ticket.remarksAtCurrentLevel
    );
    const followupsLeft = Math.max(
      0,
      config.maxFollowupsPerLevel - ticket.followupsAtCurrentLevel
    );

    return (
      <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 space-y-4 shadow-xs">
        <div className="border-b border-[#D2C5B3] pb-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-sm font-bold text-[#0F2A44]">
              {ticket.id}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                ticket.status === 'Escalated' || ticket.status === 'Reopened'
                  ? 'bg-[#D21624] text-white'
                  : 'bg-[#1664B0] text-white'
              }`}
            >
              L{ticket.level} · {ticket.status}
            </span>
          </div>
          <div className="text-xs font-semibold text-[#0F2A44]">
            {ticket.userName} ({ticket.userRole}
            {ticket.regNumber ? ` · ${ticket.regNumber}` : ''})
          </div>
          <div className="text-xs text-[#0F2A44]/80">
            {ticket.department} · {ticket.category} · {ticket.subQuery}
          </div>
          <div className="text-[11px] font-mono text-[#1664B0]">
            Channel: {ticket.source}
          </div>
        </div>

        <div className="bg-[#EFE8DE] border border-[#D2C5B3] rounded-lg p-3 text-xs space-y-1 font-mono">
          <div>
            Officer Remarks Left (L{ticket.level}):{' '}
            <span className="font-bold">
              {remarksLeft}/{config.maxRemarksPerLevel}
            </span>
          </div>
          <div>
            User Follow-ups Left (L{ticket.level}):{' '}
            <span className="font-bold">
              {followupsLeft}/{config.maxFollowupsPerLevel}
            </span>
          </div>
          <div>
            Total Remarks Across Levels:{' '}
            <span className="font-bold">
              {ticket.totalRemarksUsed}/{config.maxTotalRemarks}
            </span>
            {ticket.needsPersonalCallback && (
              <span className="ml-2 text-[#D21624] font-bold">
                [Needs personal callback]
              </span>
            )}
          </div>
          <div>
            Reopen Count: <span className="font-bold">{ticket.reopenCount}</span>
            {ticket.priorityCase && (
              <span className="ml-2 bg-[#D21624] text-white px-1.5 py-0.5 rounded font-sans text-[10px]">
                Priority case
              </span>
            )}
          </div>
        </div>

        <div className="text-xs text-[#0F2A44] leading-relaxed">
          <div className="font-bold mb-1">Summary</div>
          <p>{ticket.summary}</p>
        </div>

        {ticket.status !== 'Resolved' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setRemarkModalTicketId(ticket.id);
                setOfficerRemarkInput('');
              }}
              className="px-3 py-1.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Add Officer Remark</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateStatus(ticket.id, 'On Hold')}
              className="px-2.5 py-1.5 bg-[#E4DACB] hover:bg-[#D5C7B3] text-[#0F2A44] text-xs font-semibold rounded-lg cursor-pointer"
            >
              Put On Hold
            </button>
            <button
              type="button"
              onClick={() => onUpdateStatus(ticket.id, 'Forwarded')}
              className="px-2.5 py-1.5 bg-[#E4DACB] hover:bg-[#D5C7B3] text-[#0F2A44] text-xs font-semibold rounded-lg cursor-pointer"
            >
              Forward
            </button>
            <button
              type="button"
              onClick={() => {
                setCloseModalTicketId(ticket.id);
                setClosingRemarkInput('');
              }}
              className="px-3 py-1.5 bg-[#D21624] hover:bg-[#A8111D] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Resolve & Close
            </button>
          </div>
        )}

        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F2A44]/75 mb-2">
            Escalation History ({ticket.escalationHistory.length})
          </div>
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {ticket.escalationHistory.map((ev) => (
              <div
                key={ev.id}
                className="border-t border-[#D2C5B3] pt-2 first:border-t-0 first:pt-0 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F2A44]">{ev.type}</span>
                  <span className="font-mono text-[11px] text-[#0F2A44]/70">
                    {ev.date}
                  </span>
                </div>
                <div className="text-[#0F2A44]/85 mt-0.5 leading-relaxed">
                  {ev.note}
                </div>
                {ev.handoffSummary && (
                  <div className="mt-1.5 bg-[#EFE8DE] border border-[#D2C5B3] rounded-lg p-2 text-[11px] text-[#0F2A44] leading-relaxed">
                    <span className="font-bold text-[#1664B0]">
                      Hand-off Summary:{' '}
                    </span>
                    {ev.handoffSummary}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6 items-start">
      {/* Classic Grievance Left Sidebar — Aegean Sky #1664B0 */}
      <aside className="w-full lg:w-64 shrink-0 bg-[#1664B0] text-white rounded-xl p-3 shadow-xs">
        <div className="px-3 py-2.5 border-b border-white/20 mb-2">
          <div className="font-display text-sm font-bold">Grievance Admin</div>
          <div className="text-[11px] text-white/80 font-mono">
            Sim Date: {currentSimDate}
          </div>
        </div>

        <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0F2A44] text-white'
                    : 'text-white/90 hover:bg-[#104D88]'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] bg-white/15 px-1.5 py-0.5 rounded">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 w-full space-y-5">
        {/* Simulation Clock & Fast-Forward Toolbar */}
        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#1664B0]" />
              <span className="font-display text-sm font-bold text-[#0F2A44]">
                Simulation Clock:{' '}
                <span className="font-mono">{currentSimDate}</span>
              </span>
            </div>
            <p className="text-xs text-[#0F2A44]/75 mt-0.5">
              {isSundayIso(currentSimDate)
                ? 'Sunday — SLA working-day counters paused'
                : 'Working Day — SLA counters advance automatically'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={ffBusy !== null || resetBusy}
              onClick={() => handleFastForwardClick(1)}
              className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {ffBusy === 1 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FastForward className="w-3.5 h-3.5" />
              )}
              <span>Fast-Forward +1 Day</span>
            </button>
            <button
              type="button"
              disabled={ffBusy !== null || resetBusy}
              onClick={() => handleFastForwardClick(4)}
              className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {ffBusy === 4 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FastForward className="w-3.5 h-3.5" />
              )}
              <span>Fast-Forward +4 Days</span>
            </button>
            <button
              type="button"
              disabled={ffBusy !== null || resetBusy}
              onClick={handleResetClick}
              className="px-3 py-2 bg-[#E4DACB] hover:bg-[#D5C7B3] text-[#0F2A44] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {resetBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>Reset Seed Data</span>
            </button>
          </div>
        </div>

        {/* Scarlet Department Load Alert Banner (> 300 open tickets) */}
        {activeDeptAlerts.map((alert) => (
          <div
            key={alert.department}
            className="bg-[#D21624] text-white rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-bold text-sm">
                  Department Load Alert: {alert.department} ({alert.openCount}{' '}
                  open tickets)
                </div>
                <div className="text-white/90 mt-0.5">
                  Exceeded configured threshold of{' '}
                  {config.departmentLoadThreshold} open tickets. L3 Head & L4
                  office notified in Outbox (re-arms when count drops to{' '}
                  {config.departmentLoadThreshold} or below).
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSection('dashboard');
                handleViewTileDetails('DeptAlert');
              }}
              className="px-3 py-1.5 bg-[#0F2A44] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              View Dept Queue
            </button>
          </div>
        ))}

        {adminError && (
          <div className="bg-[#D21624] text-white rounded-xl px-4 py-3 text-xs font-semibold">
            {adminError}
          </div>
        )}

        {actionNotice && (
          <div className="bg-[#DFEAF5] border border-[#1664B0] text-[#0F2A44] rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-[#1664B0] hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {dayLog && (
          <div className="bg-[#DFEAF5] border border-[#1664B0] rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F2A44]">
                Time Progression Log (+{dayLog.length} day
                {dayLog.length > 1 ? 's' : ''})
              </span>
              <button
                type="button"
                onClick={() => setDayLog(null)}
                className="text-xs font-semibold text-[#1664B0] hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {dayLog.map((d) => (
                <div
                  key={d.date}
                  className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-lg px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between font-mono font-bold text-[#0F2A44]">
                    <span>{d.date}</span>
                    <span className="text-[#1664B0]">
                      {d.isSunday ? 'Sunday (Paused)' : 'Working Day'}
                    </span>
                  </div>
                  {d.escalations.length > 0 && (
                    <div className="text-[#D21624] font-semibold mt-1">
                      Escalated: {d.escalations.join(', ')}
                    </div>
                  )}
                  {d.overdueFlags.length > 0 && (
                    <div className="text-[#D21624] font-bold mt-1">
                      Overdue at final level: {d.overdueFlags.join(', ')}
                    </div>
                  )}
                  {d.escalations.length === 0 && d.overdueFlags.length === 0 && (
                    <div className="text-[#0F2A44]/70 mt-1">
                      No level thresholds crossed.
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION: MY DASHBOARD */}
        {section === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                {
                  key: 'New',
                  label: 'New',
                  count: statusCounts.New,
                  scarlet: false,
                },
                {
                  key: 'Escalated',
                  label: 'Escalated',
                  count: statusCounts.Escalated,
                  scarlet: true,
                },
                {
                  key: 'On Hold',
                  label: 'On Hold',
                  count: statusCounts['On Hold'],
                  scarlet: false,
                },
                {
                  key: 'Forwarded',
                  label: 'Forwarded',
                  count: statusCounts.Forwarded,
                  scarlet: false,
                },
                {
                  key: 'Reopened',
                  label: 'Reopened',
                  count: statusCounts.Reopened,
                  scarlet: true,
                },
                {
                  key: 'Resolved',
                  label: 'Resolved',
                  count: statusCounts.Resolved,
                  scarlet: false,
                },
                {
                  key: 'Priority',
                  label: `Priority Cases (>${config.maxReopensBeforePriority} reopens)`,
                  count: priorityCasesCount,
                  scarlet: true,
                },
                {
                  key: 'DeptAlert',
                  label: `Dept Alerts (>${config.departmentLoadThreshold} open)`,
                  count: activeDeptAlerts.length,
                  scarlet: activeDeptAlerts.length > 0,
                },
              ].map((tile) => (
                <div
                  key={tile.key}
                  className={`rounded-xl p-4 border flex flex-col justify-between gap-3 shadow-xs ${
                    tile.scarlet
                      ? 'bg-[#F9DCE0] border-[#D21624]'
                      : 'bg-[#F6F1EA] border-[#D2C5B3]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-[#0F2A44]">
                      {tile.label}
                    </div>
                    <div
                      className={`font-display text-3xl font-bold mt-1 tabular-nums ${
                        tile.scarlet ? 'text-[#D21624]' : 'text-[#1664B0]'
                      }`}
                    >
                      {tile.count}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleViewTileDetails(tile.key)}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      tile.scarlet
                        ? 'bg-[#D21624] hover:bg-[#A8111D] text-white'
                        : 'bg-[#1664B0] hover:bg-[#104D88] text-white'
                    }`}
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>

            {tileDrillFilter && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#0F2A44]">
                    Tile Details: {tileDrillFilter} ({activeListTickets.length}{' '}
                    cases)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTileDrillFilter(null)}
                    className="text-xs font-semibold text-[#1664B0] hover:underline cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-8 space-y-3">
                    {renderTicketTable(pagedActiveTickets)}
                    {activeListTickets.length > pageSize && (
                      <div className="flex items-center justify-between text-xs">
                        <span>
                          Showing {(page - 1) * pageSize + 1}–
                          {Math.min(page * pageSize, activeListTickets.length)} of{' '}
                          {activeListTickets.length}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => p - 1)}
                            className="px-3 py-1 bg-[#E4DACB] rounded-lg disabled:opacity-50 cursor-pointer"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={page * pageSize >= activeListTickets.length}
                            onClick={() => setPage((p) => p + 1)}
                            className="px-3 py-1 bg-[#E4DACB] rounded-lg disabled:opacity-50 cursor-pointer"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="xl:col-span-4">
                    {renderInspectorPanel(selectedTicket)}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION: NEW or RESOLVED */}
        {(section === 'new' || section === 'resolved') && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold text-[#0F2A44]">
              {section === 'new' ? 'New Grievances' : 'Resolved Grievances'} (
              {activeListTickets.length})
            </h3>
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-8 space-y-3">
                {renderTicketTable(pagedActiveTickets)}
              </div>
              <div className="xl:col-span-4">
                {renderInspectorPanel(selectedTicket)}
              </div>
            </div>
          </div>
        )}

        {/* SECTION: SEARCH GRIEVANCE */}
        {section === 'search' && (
          <div className="space-y-5">
            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 space-y-3 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0F2A44]">
                Search Grievance by Complaint ID, Registration Number, or Name
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Enter Complaint ID (e.g. SAH-2026-1017, SAH-2026-1016)..."
                  className="flex-1 min-w-[240px] px-3.5 py-2.5 text-sm font-mono bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] focus:outline-none focus:border-[#1664B0]"
                />
                {['SAH-2026-1016', 'SAH-2026-1017', 'SAH-2026-1005'].map(
                  (sampleId) => (
                    <button
                      key={sampleId}
                      type="button"
                      onClick={() => {
                        setSearchQuery(sampleId);
                        setSelectedTicketId(sampleId);
                      }}
                      className="px-3 py-2 text-xs font-mono font-semibold bg-[#E4DACB] hover:bg-[#D5C7B3] text-[#0F2A44] rounded-lg cursor-pointer"
                    >
                      {sampleId}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-7">
                {renderTicketTable(searchedTickets)}
              </div>
              <div className="xl:col-span-5">
                {renderInspectorPanel(
                  searchedTickets.find((t) => t.id === selectedTicketId) ??
                    searchedTickets[0] ??
                    null
                )}
              </div>
            </div>
          </div>
        )}

        {/* SECTION: REPORT MANAGEMENT ("Month-wise Report") */}
        {section === 'reports' && (
          <div className="space-y-5">
            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F2A44]">
                    Month-wise Report
                  </h3>
                  <p className="text-xs text-[#0F2A44]/75">
                    Filtered count:{' '}
                    <span className="font-mono font-bold">
                      {reportFilteredTickets.length}
                    </span>{' '}
                    grievances
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExport('excel')}
                    className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {exporting === 'excel' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                    )}
                    <span>Export to Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={() => handleExport('raw')}
                    className="px-3.5 py-2 bg-[#0F2A44] hover:bg-[#1664B0] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {exporting === 'raw' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Download raw file</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                    Month
                  </label>
                  <select
                    value={reportMonth}
                    onChange={(e) => {
                      setReportMonth(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                  >
                    <option value="all">All Months</option>
                    <option value="12">December (12)</option>
                    <option value="11">November (11)</option>
                    <option value="10">October (10)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                    Year
                  </label>
                  <select
                    value={reportYear}
                    onChange={(e) => {
                      setReportYear(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                  >
                    <option value="all">All Years</option>
                    <option value="2026">2026</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                    Department
                  </label>
                  <select
                    value={reportDept}
                    onChange={(e) => {
                      setReportDept(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                  >
                    <option value="all">All Departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                    Agent
                  </label>
                  <select
                    value={reportAgent}
                    onChange={(e) => {
                      setReportAgent(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                  >
                    <option value="all">All Agents</option>
                    {distinctAgents.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                    Open / Closed
                  </label>
                  <select
                    value={reportOpenClosed}
                    onChange={(e) => {
                      setReportOpenClosed(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                  >
                    <option value="all">All</option>
                    <option value="Open">Open</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Pivot Table: Status by Department */}
            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl overflow-hidden shadow-xs">
              <div className="px-5 py-3 bg-[#EAE1D3] border-b border-[#D2C5B3] font-display text-sm font-bold text-[#0F2A44]">
                Pivot Summary: Status by Department
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D2C5B3] bg-[#EFE8DE] text-[#0F2A44] font-bold">
                      <th className="py-2.5 px-3">Status</th>
                      {departments.map((dept) => (
                        <th key={dept} className="py-2.5 px-3 text-right whitespace-nowrap">
                          {dept}
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D2C5B3] font-mono tabular-nums">
                    {ALL_STATUSES.map((st) => {
                      const rowCounts = departments.map(
                        (dept) =>
                          reportFilteredTickets.filter(
                            (t) => t.status === st && t.department === dept
                          ).length
                      );
                      const rowSum = rowCounts.reduce((a, b) => a + b, 0);
                      return (
                        <tr key={st} className="hover:bg-[#EFE8DE]">
                          <td className="py-2.5 px-3 font-sans font-semibold text-[#0F2A44] whitespace-nowrap">
                            {st}
                          </td>
                          {rowCounts.map((cnt, idx) => (
                            <td key={departments[idx]} className="py-2.5 px-3 text-right">
                              {cnt}
                            </td>
                          ))}
                          <td className="py-2.5 px-3 text-right font-bold text-[#1664B0]">
                            {rowSum}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-[#EAE1D3] font-bold text-[#0F2A44]">
                      <td className="py-2.5 px-3 font-sans">Grand Total</td>
                      {departments.map((dept) => (
                        <td key={dept} className="py-2.5 px-3 text-right">
                          {
                            reportFilteredTickets.filter((t) => t.department === dept)
                              .length
                          }
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right text-[#1664B0]">
                        {reportFilteredTickets.length}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Raw Log Table (13 exact columns) */}
            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl overflow-hidden shadow-xs">
              <div className="px-5 py-3 bg-[#EAE1D3] border-b border-[#D2C5B3] flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#0F2A44]">
                  Raw Grievance Log
                </span>
                <span className="text-xs font-mono">
                  Page {page} of{' '}
                  {Math.max(1, Math.ceil(reportFilteredTickets.length / pageSize))}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#D2C5B3] bg-[#EFE8DE] text-[11px] font-bold text-[#0F2A44] whitespace-nowrap">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Complaint ID</th>
                      <th className="py-2.5 px-3">User type</th>
                      <th className="py-2.5 px-3">Reg. number</th>
                      <th className="py-2.5 px-3">Department</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Sub-query</th>
                      <th className="py-2.5 px-3">Date raised</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Date closed</th>
                      <th className="py-2.5 px-3">Level</th>
                      <th className="py-2.5 px-3">Reopen count</th>
                      <th className="py-2.5 px-3">Remarks used</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D2C5B3]">
                    {pagedReportTickets.map((t, idx) => {
                      const rowNum = (page - 1) * pageSize + idx + 1;
                      const isPriority =
                        t.priorityCase ||
                        t.reopenCount > config.maxReopensBeforePriority;
                      const openClosed =
                        t.status === 'Resolved' ? 'Closed' : 'Open';
                      return (
                        <tr
                          key={t.id}
                          className={`${
                            isPriority ? 'bg-[#F9DCE0]' : 'hover:bg-[#EFE8DE]'
                          } ${
                            t.overdueAtFinalLevel
                              ? 'outline outline-2 -outline-offset-2 outline-[#D21624]'
                              : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono">{rowNum}</td>
                          <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                            {t.id}
                          </td>
                          <td className="py-2.5 px-3">{t.userRole}</td>
                          <td className="py-2.5 px-3 font-mono">
                            {t.regNumber || '—'}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {t.department}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {t.category}
                          </td>
                          <td className="py-2.5 px-3 min-w-[180px]">
                            {t.subQuery}
                          </td>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                            {t.createdAtDate}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                                t.status === 'Escalated' || isPriority
                                  ? 'bg-[#D21624] text-white'
                                  : openClosed === 'Closed'
                                  ? 'bg-[#1664B0] text-white'
                                  : 'bg-[#E4DACB] text-[#0F2A44]'
                              }`}
                            >
                              {openClosed} · {t.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                            {t.closedAtDate || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono">L{t.level}</td>
                          <td className="py-2.5 px-3 font-mono">
                            {t.reopenCount}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {t.totalRemarksUsed}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {reportFilteredTickets.length > pageSize && (
                <div className="px-5 py-3 bg-[#EAE1D3] border-t border-[#D2C5B3] flex items-center justify-between text-xs">
                  <span>
                    Showing {(page - 1) * pageSize + 1}–
                    {Math.min(page * pageSize, reportFilteredTickets.length)} of{' '}
                    {reportFilteredTickets.length}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="px-3 py-1 bg-[#F6F1EA] border border-[#D2C5B3] rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page * pageSize >= reportFilteredTickets.length}
                      onClick={() => setPage((p) => p + 1)}
                      className="px-3 py-1 bg-[#F6F1EA] border border-[#D2C5B3] rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION: CALLBACK QUEUE */}
        {section === 'callbacks' && (
          <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-[#EAE1D3] border-b border-[#D2C5B3] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F2A44]">
                  Personal Callback Queue
                </h3>
                <p className="text-xs text-[#0F2A44]/75">
                  Automatically populated when a ticket exceeds{' '}
                  {config.maxReopensBeforePriority} reopens (Priority Case) or
                  reaches {config.maxTotalRemarks} total remarks.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#D21624]">
                {callbackQueue.length} task(s)
              </span>
            </div>

            {callbackQueue.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#0F2A44]/75">
                No Personal Callback tasks queued.
              </div>
            ) : (
              <div className="divide-y divide-[#D2C5B3]">
                {callbackQueue.map((cb) => (
                  <div
                    key={cb.id}
                    className={`p-5 flex flex-wrap items-center justify-between gap-4 ${
                      cb.status === 'Pending' ? 'bg-[#F9DCE0]' : ''
                    }`}
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#0F2A44]">
                          {cb.ticketId}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                            cb.status === 'Pending'
                              ? 'bg-[#D21624] text-white'
                              : 'bg-[#1664B0] text-white'
                          }`}
                        >
                          Personal callback · {cb.status}
                        </span>
                        <span className="font-semibold text-[#1664B0]">
                          {cb.department} · L{cb.level}
                        </span>
                      </div>
                      <div className="font-semibold text-[#0F2A44]">
                        {cb.userName} ({cb.userRole}
                        {cb.regNumber ? ` · ${cb.regNumber}` : ''}) ·{' '}
                        {cb.userContact}
                      </div>
                      <div className="text-[#0F2A44]/85">
                        Assigned Officer:{' '}
                        <span className="font-semibold">
                          {cb.assignedOfficer}
                        </span>{' '}
                        · Reason: {cb.reason}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery(cb.ticketId);
                          setSelectedTicketId(cb.ticketId);
                          setSection('search');
                        }}
                        className="px-3 py-1.5 bg-[#E4DACB] hover:bg-[#D5C7B3] text-[#0F2A44] text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Inspect Case
                      </button>
                      {cb.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => onCompleteCallback(cb.id)}
                          className="px-3 py-1.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION: OUTBOX */}
        {section === 'outbox' && (
          <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-[#EAE1D3] border-b border-[#D2C5B3] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F2A44]">
                  Simulated Outbox Log
                </h3>
                <p className="text-xs text-[#0F2A44]/75">
                  Includes Repeat-Contact alerts (3x/6x in{' '}
                  {config.repeatContactWindowDays}d), L2 Cooling alerts, Priority
                  Callback user emails, and Department Load alerts (&gt;
                  {config.departmentLoadThreshold}). No real emails are sent.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#1664B0]">
                {outbox.length} logged
              </span>
            </div>

            <div className="divide-y divide-[#D2C5B3]">
              {outbox.map((mail) => (
                <div key={mail.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#0F2A44]">
                        {mail.ticketId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                          mail.kind === 'DepartmentLoadAlert' ||
                          mail.kind === 'PriorityCallbackUserEmail'
                            ? 'bg-[#D21624] text-white'
                            : 'bg-[#1664B0] text-white'
                        }`}
                      >
                        {mail.kind}
                      </span>
                      <span className="text-[#0F2A44]/85 font-medium">
                        To: {mail.toRecipient} ({mail.toDepartment})
                      </span>
                    </div>
                    <span className="font-mono text-[#0F2A44]/75">
                      {mail.sentAtDate}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#0F2A44]">
                    {mail.subject}
                  </div>
                  <p className="text-xs text-[#0F2A44] leading-relaxed bg-[#EFE8DE] border border-[#D2C5B3] rounded-lg p-3">
                    {mail.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION: UNANSWERED QUESTIONS */}
        {section === 'unanswered' && (
          <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-[#EAE1D3] border-b border-[#D2C5B3] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F2A44]">
                  Unanswered Questions Log
                </h3>
                <p className="text-xs text-[#0F2A44]/75">
                  Questions not covered by the 9 FAQ documents or Prospectus,
                  sorted by how often students or members ask them. Promote high-frequency items to live FAQs.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#1664B0]">
                {unansweredQuestions.filter((u) => u.status === 'Open').length}{' '}
                open · {unansweredQuestions.length} total
              </span>
            </div>

            {unansweredQuestions.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#0F2A44]/75">
                No unanswered questions logged yet.
              </div>
            ) : (
              <div className="divide-y divide-[#D2C5B3]">
                {[...unansweredQuestions]
                  .sort((a, b) => {
                    if (a.status !== b.status) {
                      return a.status === 'Open' ? -1 : 1;
                    }
                    return b.count - a.count;
                  })
                  .map((uq) => {
                    const isEditing = promoteId === uq.id;
                    return (
                      <div key={uq.id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1 min-w-[240px]">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#0F2A44]">
                                {uq.id}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                                  uq.status === 'Open'
                                    ? 'bg-[#D21624] text-white'
                                    : 'bg-[#1664B0] text-white'
                                }`}
                              >
                                {uq.status === 'Open' ? 'Open Gap' : 'Added to FAQ'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-[#E4DACB] text-[#0F2A44] font-mono font-bold text-[11px]">
                                Asked {uq.count}x
                              </span>
                              <span className="text-[#0F2A44]/75">
                                {uq.askedByRole} · {uq.language}
                              </span>
                              <span className="font-mono text-[#0F2A44]/70">
                                Last: {uq.lastAskedDate}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-[#0F2A44]">
                              {uq.question}
                            </div>
                          </div>

                          {uq.status === 'Open' ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setPromoteId(null);
                                } else {
                                  setPromoteId(uq.id);
                                  setPromoteCategory('CA Course');
                                  setPromoteSection('Staff Added FAQs');
                                  setPromoteQuestion(uq.question);
                                  setPromoteAnswer('');
                                }
                              }}
                              className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <PlusCircle className="w-3.5 h-3.5" />
                              <span>{isEditing ? 'Cancel' : 'Add as FAQ'}</span>
                            </button>
                          ) : (
                            <span className="text-xs font-mono font-semibold text-[#1664B0]">
                              Published ({uq.addedFaqId})
                            </span>
                          )}
                        </div>

                        {isEditing && (
                          <form
                            onSubmit={handlePromoteSubmit}
                            className="bg-[#EFE8DE] border border-[#D2C5B3] rounded-xl p-4 space-y-3"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                                  FAQ Category
                                </label>
                                <select
                                  value={promoteCategory}
                                  onChange={(e) =>
                                    setPromoteCategory(
                                      e.target.value as FaqCategory
                                    )
                                  }
                                  className="w-full px-3 py-2 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                                >
                                  {FAQ_CATEGORY_LIST.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                                  Section Label
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={promoteSection}
                                  onChange={(e) =>
                                    setPromoteSection(e.target.value)
                                  }
                                  className="w-full px-3 py-2 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                                Question
                              </label>
                              <input
                                type="text"
                                required
                                value={promoteQuestion}
                                onChange={(e) =>
                                  setPromoteQuestion(e.target.value)
                                }
                                className="w-full px-3 py-2 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                                Official Answer (immediately live in Learning Hub & Chat)
                              </label>
                              <textarea
                                rows={3}
                                required
                                value={promoteAnswer}
                                onChange={(e) =>
                                  setPromoteAnswer(e.target.value)
                                }
                                placeholder="Enter verified answer to publish to Learning Hub and Support Chat..."
                                className="w-full px-3 py-2 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                              />
                            </div>

                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setPromoteId(null)}
                                className="px-3.5 py-2 text-xs font-semibold bg-[#E4DACB] rounded-lg cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={promoteBusy}
                                className="px-4 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                {promoteBusy && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                <span>Publish FAQ</span>
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* SECTION: AI FEEDBACK TAGS */}
        {section === 'feedback' && (
          <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-[#EAE1D3] border-b border-[#D2C5B3] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F2A44]">
                  AI-Tagged User Feedback (Live Gemini Classification)
                </h3>
                <p className="text-xs text-[#0F2A44]/75">
                  Every chat or ticket rating is analyzed live by Gemini for sentiment, primary tag, topic area, language, and actionable summary.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', 'positive', 'neutral', 'negative'] as const).map(
                  (sent) => (
                    <button
                      key={sent}
                      type="button"
                      onClick={() => setFeedbackSentimentFilter(sent)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors capitalize ${
                        feedbackSentimentFilter === sent
                          ? sent === 'negative'
                            ? 'bg-[#D21624] text-white'
                            : 'bg-[#1664B0] text-white'
                          : 'bg-[#EFE8DE] text-[#0F2A44] hover:bg-[#E4DACB]'
                      }`}
                    >
                      {sent}
                    </button>
                  )
                )}
              </div>
            </div>

            {(() => {
              const visibleFeedback =
                feedbackSentimentFilter === 'All'
                  ? feedbackEntries
                  : feedbackEntries.filter(
                      (f) => f.aiTags.sentiment === feedbackSentimentFilter
                    );

              if (visibleFeedback.length === 0) {
                return (
                  <div className="p-8 text-center text-xs text-[#0F2A44]/75">
                    No AI-tagged feedback entries match this filter yet. End a Support Chat (or rate a reply / ticket) to populate live Gemini tags.
                  </div>
                );
              }

              return (
                <div className="divide-y divide-[#D2C5B3]">
                  {visibleFeedback.map((fb) => (
                    <div key={fb.id} className="p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#0F2A44]">
                            {fb.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold text-[11px] uppercase ${
                              fb.aiTags.sentiment === 'negative'
                                ? 'bg-[#D21624] text-white'
                                : 'bg-[#1664B0] text-white'
                            }`}
                          >
                            {fb.aiTags.sentiment}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#E4DACB] font-semibold text-[#0F2A44] text-[11px]">
                            {fb.starRating
                              ? `${fb.starRating}/5 ★`
                              : fb.rating}{' '}
                            ·{' '}
                            {fb.targetType === 'chat_session'
                              ? 'End-of-Chat'
                              : fb.targetType === 'chat'
                                ? 'Support Chat'
                                : 'Ticket'}
                          </span>
                          {fb.answeredNeeded && (
                            <span
                              className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                                fb.answeredNeeded === 'No' ||
                                fb.answeredNeeded === 'Partly'
                                  ? 'bg-[#F9DCE0] border border-[#D21624] text-[#0F2A44]'
                                  : 'bg-[#DFEAF5] text-[#0F2A44]'
                              }`}
                            >
                              Answered: {fb.answeredNeeded}
                            </span>
                          )}
                          {fb.triggerReason && (
                            <span className="px-2 py-0.5 rounded-md bg-[#EFE8DE] border border-[#D2C5B3] font-mono text-[10px] text-[#0F2A44]">
                              {fb.triggerReason === 'inactivity_2min'
                                ? '2-min inactivity'
                                : 'Ended by user'}
                            </span>
                          )}
                          <span className="font-semibold text-[#0F2A44]">
                            {fb.userName} ({fb.userRole})
                          </span>
                        </div>
                        <span className="font-mono text-[#0F2A44]/70">
                          {fb.createdAtDate}
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-[#1664B0]">
                        {fb.targetLabel}
                      </div>

                      {fb.whatWentOptions && fb.whatWentOptions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-semibold text-[#0F2A44]/80">
                            Selected:
                          </span>
                          {fb.whatWentOptions.map((opt) => (
                            <span
                              key={opt}
                              className="px-2 py-0.5 rounded bg-[#EFE8DE] border border-[#D2C5B3] text-[#0F2A44]"
                            >
                              {opt}
                            </span>
                          ))}
                        </div>
                      )}

                      {fb.comment && (
                        <p className="text-xs text-[#0F2A44] bg-[#EFE8DE] border border-[#D2C5B3] rounded-lg px-3 py-2">
                          &ldquo;{fb.comment}&rdquo;
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-[#1664B0] text-white font-semibold">
                          Primary: {fb.aiTags.primaryTag}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#E4DACB] text-[#0F2A44] font-mono">
                          Topic: {fb.aiTags.topicArea} · {fb.aiTags.language}
                        </span>
                        {fb.aiTags.chatTags &&
                          fb.aiTags.chatTags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded bg-[#F9DCE0] border border-[#D21624] font-semibold text-[#0F2A44]"
                            >
                              {tag}
                            </span>
                          ))}
                        {fb.aiTags.secondaryTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded bg-[#EFE8DE] border border-[#D2C5B3] text-[#0F2A44]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div className="text-xs text-[#0F2A44]/85">
                        <span className="font-semibold text-[#0F2A44]">
                          Actionable Summary (Gemini):{' '}
                        </span>
                        {fb.aiTags.actionableSummary}
                      </div>

                      {(fb.contactMe || fb.raisedTicketId) && (
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                          {fb.contactMe && fb.userContact && (
                            <span className="font-semibold text-[#D21624]">
                              Contact requested: {fb.userContact}
                            </span>
                          )}
                          {fb.raisedTicketId && (
                            <span className="font-mono font-bold text-[#1664B0]">
                              1-Tap e-Ticket Raised: {fb.raisedTicketId}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* SECTION: SETTINGS */}
        {section === 'settings' && (
          <form onSubmit={handleConfigSubmit} className="space-y-5">
            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 space-y-4 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0F2A44]">
                Helpline & Escalation Level Role Names
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0F2A44] mb-1">
                    Helpline Number (Header & Footer)
                  </label>
                  <input
                    type="text"
                    value={draftConfig.helplineNumber}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        helplineNumber: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                  />
                </div>
                {([1, 2, 3, 4] as TicketLevel[]).map((lvl) => (
                  <div key={lvl}>
                    <label className="block text-xs font-bold text-[#0F2A44] mb-1">
                      Level {lvl} Designation
                    </label>
                    <input
                      type="text"
                      value={draftConfig.roleNames[lvl]}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          roleNames: {
                            ...prev.roleNames,
                            [lvl]: e.target.value,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 space-y-4 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0F2A44]">
                Knowledge Sources: Prospectus URL & 9 FAQ Links
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#0F2A44] mb-1">
                    Prospectus URL (Live URL Context + Header Button)
                  </label>
                  <input
                    type="text"
                    value={draftConfig.prospectusUrl}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        prospectusUrl: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {FAQ_CATEGORY_LIST.map((cat) => (
                    <div key={cat}>
                      <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                        {cat} FAQ Document Link
                      </label>
                      <input
                        type="text"
                        value={draftConfig.faqLinks?.[cat] ?? ''}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            faqLinks: {
                              ...prev.faqLinks,
                              [cat]: e.target.value,
                            },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs font-mono bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 space-y-4 shadow-xs">
              <h3 className="font-display text-base font-bold text-[#0F2A44]">
                Deterministic Escalation Numbers & Limits
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {(
                  [
                    ['standardSlaWorkingDays', 'Standard SLA (working days)'],
                    ['urgentSlaWorkingDays', 'Urgent L2 SLA (working days)'],
                    ['finalLevelOverdueWorkingDays', 'L4 Overdue Flag (working days)'],
                    ['reopenCoolingCalendarDays', 'Cooling Period (calendar days)'],
                    ['inadequateRemarkMinWords', 'Inadequate Remark Min Words'],
                    ['repeatContactWindowDays', 'Repeat Contact Window (days)'],
                    ['maxReopensBeforePriority', 'Priority Reopen Threshold (>)'],
                    ['maxRemarksPerLevel', 'Max Officer Remarks / Level'],
                    ['maxFollowupsPerLevel', 'Max User Follow-ups / Level'],
                    ['maxTotalRemarks', 'Total Remarks Callback Cap'],
                    ['departmentLoadThreshold', 'Department Open Load Alert (>)'],
                  ] as const
                ).map(([fieldKey, label]) => (
                  <div key={fieldKey}>
                    <label className="block text-[11px] font-bold text-[#0F2A44] mb-1">
                      {label}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={draftConfig[fieldKey]}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          [fieldKey]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#0F2A44]">
                  Editable Exam & Form Deadlines Table
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      deadlines: [
                        ...prev.deadlines,
                        {
                          id: `dl-custom-${Date.now()}`,
                          label: 'New Exam / Portal Cut-off',
                          category: categories[0],
                          deadlineDate: currentSimDate,
                          urgentWindowDays: 3,
                          notes: 'Synthetic deadline rule.',
                        },
                      ],
                    }))
                  }
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1664B0] hover:bg-[#104D88] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Add Deadline</span>
                </button>
              </div>

              <div className="space-y-3">
                {draftConfig.deadlines.map((dl, idx) => (
                  <div
                    key={dl.id}
                    className="p-3 bg-[#EFE8DE] border border-[#D2C5B3] rounded-lg grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-4">
                      <label className="block text-[11px] font-bold mb-1">
                        Window Label
                      </label>
                      <input
                        type="text"
                        value={dl.label}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            deadlines: prev.deadlines.map((item, i) =>
                              i === idx
                                ? { ...item, label: e.target.value }
                                : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-bold mb-1">
                        Category
                      </label>
                      <select
                        value={dl.category}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            deadlines: prev.deadlines.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    category: e.target.value as TicketCategory,
                                  }
                                : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold mb-1">
                        Deadline
                      </label>
                      <input
                        type="text"
                        value={dl.deadlineDate}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            deadlines: prev.deadlines.map((item, i) =>
                              i === idx
                                ? { ...item, deadlineDate: e.target.value }
                                : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold mb-1">
                        Urgent Window (d)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={dl.urgentWindowDays}
                        onChange={(e) =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            deadlines: prev.deadlines.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    urgentWindowDays: Number(e.target.value) || 0,
                                  }
                                : item
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg"
                      />
                    </div>
                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            deadlines: prev.deadlines.filter(
                              (_, i) => i !== idx
                            ),
                          }))
                        }
                        className="p-1.5 text-[#D21624] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {configSavedNotice && (
                <div className="bg-[#DFEAF5] border border-[#1664B0] rounded-lg px-3.5 py-2.5 text-xs font-semibold text-[#0F2A44]">
                  {configSavedNotice}
                </div>
              )}

              {/* Plain-Code Governance Rules Trace */}
              <div className="bg-[#EFE8DE] border border-[#D2C5B3] rounded-xl p-4 space-y-2 text-xs">
                <h4 className="font-display text-sm font-bold text-[#0F2A44]">
                  Plain-Code Governance Trace (Zero AI Override)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[11px] text-[#0F2A44]">
                  <div>
                    · Normal SLA: {draftConfig.standardSlaWorkingDays} working days (Sundays excluded)
                  </div>
                  <div>
                    · Urgent SLA: {draftConfig.urgentSlaWorkingDays} working days (skips L1 → starts L2)
                  </div>
                  <div>
                    · L4 Final Overdue Flag: ≥ {draftConfig.finalLevelOverdueWorkingDays} working days at L4
                  </div>
                  <div>
                    · Cooling Period: {draftConfig.reopenCoolingCalendarDays} calendar days (Gemini judges remarks &lt; {draftConfig.inadequateRemarkMinWords} words or boilerplate)
                  </div>
                  <div>
                    · Level Loop Caps: {draftConfig.maxRemarksPerLevel} officer remarks / {draftConfig.maxFollowupsPerLevel} user follow-ups per level
                  </div>
                  <div>
                    · Global Caps: ≥ {draftConfig.maxTotalRemarks} total → Callback · &gt; {draftConfig.maxReopensBeforePriority} reopens → Priority Case · &gt; {draftConfig.departmentLoadThreshold} open → Dept Load Alert
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={configSaving}
                  className="px-5 py-2.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {configSaving && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>Save Configuration</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Add Officer Remark Modal */}
      {remarkModalTicketId && (
        <div className="fixed inset-0 z-50 bg-[#0F2A44]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRemarkSubmit}
            className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl max-w-lg w-full p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#0F2A44] inline-flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#1664B0]" />
                <span>Add Officer Remark — {remarkModalTicketId}</span>
              </h3>
              <button
                type="button"
                onClick={() => setRemarkModalTicketId(null)}
                className="text-[#0F2A44] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#0F2A44]/80 leading-relaxed">
              Each level allows at most {config.maxRemarksPerLevel} officer
              remarks. Reaching the limit auto-escalates the ticket instead of
              looping; reaching {config.maxTotalRemarks} total remarks flags{' '}
              <span className="font-semibold text-[#D21624]">
                Needs personal callback
              </span>
              .
            </p>
            <textarea
              rows={3}
              required
              value={officerRemarkInput}
              onChange={(e) => setOfficerRemarkInput(e.target.value)}
              placeholder="Enter officer action or verification remark..."
              className="w-full px-3 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] focus:outline-none focus:border-[#1664B0]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemarkModalTicketId(null)}
                className="px-3.5 py-2 text-xs font-semibold bg-[#E4DACB] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={modalBusy}
                className="px-4 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                {modalBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Remark</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Close Ticket Modal */}
      {closeModalTicketId && (
        <div className="fixed inset-0 z-50 bg-[#0F2A44]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCloseSubmit}
            className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl max-w-lg w-full p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#0F2A44]">
                Resolve & Close Ticket {closeModalTicketId}
              </h3>
              <button
                type="button"
                onClick={() => setCloseModalTicketId(null)}
                className="text-[#0F2A44] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#0F2A44]/80 leading-relaxed">
              Every closing remark is evaluated live by Gemini against the{' '}
              {config.inadequateRemarkMinWords}-word substantive resolution rule.
              Remarks flagged inadequate permit immediate reopen during the{' '}
              {config.reopenCoolingCalendarDays}-day cooling period.
            </p>
            <textarea
              rows={3}
              value={closingRemarkInput}
              onChange={(e) => setClosingRemarkInput(e.target.value)}
              placeholder="Enter detailed resolution note (or test 'done')..."
              className="w-full px-3 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] focus:outline-none focus:border-[#1664B0]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseModalTicketId(null)}
                className="px-3.5 py-2 text-xs font-semibold bg-[#E4DACB] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={modalBusy}
                className="px-4 py-2 bg-[#D21624] hover:bg-[#A8111D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                {modalBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Resolve & Close</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
