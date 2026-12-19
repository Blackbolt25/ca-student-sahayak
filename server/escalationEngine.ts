import type {
  CallbackTask,
  ClosingRemarkJudgement,
  DepartmentAlertState,
  DepartmentName,
  EscalationConfig,
  FaqCategory,
  FaqEntry,
  FeedbackEntry,
  OutboxEmail,
  SystemStateSnapshot,
  Ticket,
  TicketCategory,
  TicketLevel,
  TicketSource,
  TicketStatus,
  TicketUrgency,
  UnansweredQuestion,
  UserRole,
  UserSession,
} from '../shared/types.ts';
import {
  CATEGORY_TO_DEPARTMENT,
  DEPARTMENTS,
  DEPARTMENT_AGENTS,
  FAQ_CATEGORIES,
  INITIAL_ESCALATION_CONFIG,
  INITIAL_SIM_DATE,
  TICKET_CATEGORIES,
} from './config.ts';
import { SEEDED_FAQS } from './faqCatalog.ts';
import {
  createSeededCallbacks,
  createSeededOutbox,
  createSeededTickets,
  createSeededUnansweredQuestions,
} from './seedData.ts';
import {
  generateDepartmentLoadAlertEmail,
  generateEscalationHandoffSummary,
  generateL2CoolingEmail,
  generatePriorityCallbackUserEmail,
  generateRepeatContactCaseSummary,
  judgeClosingRemarkAdequacy,
} from './geminiService.ts';

export function parseIsoDateUtc(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addCalendarDays(dateStr: string, days: number): string {
  const dt = parseIsoDateUtc(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDateUtc(dt);
}

export function diffCalendarDays(startDateStr: string, endDateStr: string): number {
  const start = parseIsoDateUtc(startDateStr).getTime();
  const end = parseIsoDateUtc(endDateStr).getTime();
  return Math.floor((end - start) / (24 * 60 * 60 * 1000));
}

export function isSunday(dateStr: string): boolean {
  return parseIsoDateUtc(dateStr).getUTCDay() === 0;
}

export function getSlaWorkingDays(
  urgency: TicketUrgency,
  level: TicketLevel,
  config: EscalationConfig
): number {
  if (level === 4) {
    return config.finalLevelOverdueWorkingDays;
  }
  return urgency === 'Urgent'
    ? config.urgentSlaWorkingDays
    : config.standardSlaWorkingDays;
}

export function countContactsInWindow(
  contactDates: string[],
  currentSimDate: string,
  windowDays: number
): number {
  return contactDates.filter((d) => {
    const diff = diffCalendarDays(d, currentSimDate);
    return diff >= 0 && diff <= windowDays;
  }).length;
}

function normalizeCategory(raw: string): TicketCategory {
  const lower = raw.trim().toLowerCase();
  const exact = TICKET_CATEGORIES.find((c) => c.toLowerCase() === lower);
  if (exact) return exact;
  throw new Error(
    `Invalid ticket category "${raw}" from AI classification. Expected one of: ${TICKET_CATEGORIES.join(', ')}`
  );
}

function normalizeDepartment(
  raw: string | undefined,
  category: TicketCategory
): DepartmentName {
  if (raw && raw.trim()) {
    const found = DEPARTMENTS.find(
      (d) => d.toLowerCase() === raw.trim().toLowerCase()
    );
    if (found) return found;
    throw new Error(
      `Invalid department "${raw}" from AI classification. Expected one of: ${DEPARTMENTS.join(', ')}`
    );
  }
  return CATEGORY_TO_DEPARTMENT[category];
}

function normalizeSource(_raw?: string): TicketSource {
  return 'e-Sahayataa';
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'am',
  'was',
  'were',
  'can',
  'could',
  'do',
  'does',
  'how',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'will',
  'i',
  'my',
  'me',
  'we',
  'you',
  'for',
  'to',
  'of',
  'in',
  'on',
  'with',
  'from',
  'by',
  'about',
  'please',
  'tell',
  'icai',
  'ca',
  'kya',
  'hai',
  'kaise',
  'mein',
  'ka',
  'ki',
  'ke',
]);

function normalizeQuestionTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export class EscalationEngineStore {
  private currentSimDate: string = INITIAL_SIM_DATE;
  private config: EscalationConfig = structuredClone(INITIAL_ESCALATION_CONFIG);
  private tickets: Ticket[] = createSeededTickets();
  private outbox: OutboxEmail[] = createSeededOutbox();
  private callbackQueue: CallbackTask[] = createSeededCallbacks();
  private unansweredQuestions: UnansweredQuestion[] =
    createSeededUnansweredQuestions();
  private customFaqs: FaqEntry[] = [];
  private feedbackEntries: FeedbackEntry[] = [];
  private departmentAlertActive: Record<DepartmentName, boolean> =
    this.initAlertMap();
  private departmentLastAlertDate: Partial<Record<DepartmentName, string>> = {
    Examination: INITIAL_SIM_DATE,
  };
  private nextTicketSeq = 1041;
  private nextUnansweredSeq = 1004;
  private nextCustomFaqSeq = 1;
  private nextFeedbackSeq = 1;

  private initAlertMap(): Record<DepartmentName, boolean> {
    const map = {} as Record<DepartmentName, boolean>;
    for (const dept of DEPARTMENTS) {
      map[dept] = dept === 'Examination';
    }
    return map;
  }

  reset(): SystemStateSnapshot {
    this.currentSimDate = INITIAL_SIM_DATE;
    this.config = structuredClone(INITIAL_ESCALATION_CONFIG);
    this.tickets = createSeededTickets();
    this.outbox = createSeededOutbox();
    this.callbackQueue = createSeededCallbacks();
    this.unansweredQuestions = createSeededUnansweredQuestions();
    this.customFaqs = [];
    this.feedbackEntries = [];
    this.departmentAlertActive = this.initAlertMap();
    this.departmentLastAlertDate = { Examination: INITIAL_SIM_DATE };
    this.nextTicketSeq = 1041;
    this.nextUnansweredSeq = 1004;
    this.nextCustomFaqSeq = 1;
    this.nextFeedbackSeq = 1;
    return this.getSnapshot();
  }

  getDepartmentAlerts(): DepartmentAlertState[] {
    return DEPARTMENTS.map((dept) => {
      const openCount = this.tickets.filter(
        (t) => t.department === dept && t.status !== 'Resolved'
      ).length;
      return {
        department: dept,
        openCount,
        alertActive: Boolean(this.departmentAlertActive[dept]),
        lastAlertDate: this.departmentLastAlertDate[dept],
      };
    });
  }

  private async evaluateDepartmentLoadAlerts(): Promise<OutboxEmail[]> {
    const triggered: OutboxEmail[] = [];
    const threshold = this.config.departmentLoadThreshold;

    for (const dept of DEPARTMENTS) {
      const openCount = this.tickets.filter(
        (t) => t.department === dept && t.status !== 'Resolved'
      ).length;
      const isActive = Boolean(this.departmentAlertActive[dept]);

      if (openCount > threshold && !isActive) {
        this.departmentAlertActive[dept] = true;
        this.departmentLastAlertDate[dept] = this.currentSimDate;

        const l3Officer = DEPARTMENT_AGENTS[dept][3];
        const l4Officer = DEPARTMENT_AGENTS[dept][4];
        const drafted = await generateDepartmentLoadAlertEmail({
          department: dept,
          openCount,
          threshold,
          l3Officer,
          l4Officer,
          roleNames: this.config.roleNames,
          currentSimDate: this.currentSimDate,
        });
        const email: OutboxEmail = {
          id: `mail-dept-${dept.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}`,
          sentAtDate: this.currentSimDate,
          ticketId: `DEPT-${dept.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`,
          kind: 'DepartmentLoadAlert',
          toDepartment: dept,
          toRecipient: `${l3Officer} (L3) & ${l4Officer} (L4)`,
          level: 3,
          recipientRole: `${this.config.roleNames[3]} & ${this.config.roleNames[4]}`,
          subject: drafted.subject,
          body: drafted.body,
        };
        this.outbox.unshift(email);
        triggered.push(email);
      } else if (openCount <= threshold && isActive) {
        // Re-arm once count falls to threshold or below
        this.departmentAlertActive[dept] = false;
      }
    }

    return triggered;
  }

  getSnapshot(): SystemStateSnapshot {
    return {
      currentSimDate: this.currentSimDate,
      config: structuredClone(this.config),
      tickets: structuredClone(this.tickets),
      outbox: structuredClone(this.outbox),
      callbackQueue: structuredClone(this.callbackQueue),
      departmentAlerts: this.getDepartmentAlerts(),
      unansweredQuestions: structuredClone(this.unansweredQuestions),
      customFaqs: structuredClone(this.customFaqs),
      feedbackEntries: structuredClone(this.feedbackEntries),
    };
  }

  addFeedbackEntry(
    entry: Omit<FeedbackEntry, 'id' | 'createdAtDate'>
  ): FeedbackEntry {
    const saved: FeedbackEntry = {
      ...entry,
      id: `FB-${this.nextFeedbackSeq++}`,
      createdAtDate: this.currentSimDate,
    };
    this.feedbackEntries.unshift(saved);
    return structuredClone(saved);
  }

  linkFeedbackTicket(feedbackId: string, ticketId: string): FeedbackEntry | null {
    const found = this.feedbackEntries.find((f) => f.id === feedbackId);
    if (!found) return null;
    found.raisedTicketId = ticketId;
    return structuredClone(found);
  }

  getAllFaqs(): FaqEntry[] {
    return [
      ...structuredClone(this.customFaqs),
      ...structuredClone(SEEDED_FAQS),
    ];
  }

  getCustomFaqs(): FaqEntry[] {
    return structuredClone(this.customFaqs);
  }

  logUnansweredQuestion(params: {
    question: string;
    language: string;
    askedByRole: UserRole;
  }): UnansweredQuestion {
    const cleanQ = params.question.trim().slice(0, 320);
    const tokens = normalizeQuestionTokens(cleanQ);
    const tokenSet = new Set(tokens);
    const normalizedKey = tokens.slice().sort().join(' ') || cleanQ.toLowerCase();

    let match: UnansweredQuestion | undefined;
    for (const uq of this.unansweredQuestions) {
      if (uq.status !== 'Open') continue;
      if (uq.normalizedKey === normalizedKey) {
        match = uq;
        break;
      }
      const existingTokens = new Set(uq.normalizedKey.split(' ').filter(Boolean));
      if (tokenSet.size > 0 && existingTokens.size > 0) {
        let intersection = 0;
        for (const t of tokenSet) {
          if (existingTokens.has(t)) intersection++;
        }
        const union = tokenSet.size + existingTokens.size - intersection;
        if (union > 0 && intersection / union >= 0.65) {
          match = uq;
          break;
        }
      }
    }

    if (match) {
      match.count += 1;
      match.lastAskedDate = this.currentSimDate;
      return structuredClone(match);
    }

    const created: UnansweredQuestion = {
      id: `UQ-${this.nextUnansweredSeq++}`,
      question: cleanQ,
      normalizedKey,
      language: params.language || 'English',
      askedByRole: params.askedByRole,
      count: 1,
      firstAskedDate: this.currentSimDate,
      lastAskedDate: this.currentSimDate,
      status: 'Open',
    };
    this.unansweredQuestions.unshift(created);
    return structuredClone(created);
  }

  promoteUnansweredToFaq(params: {
    unansweredId: string;
    category: FaqCategory;
    section: string;
    question: string;
    answer: string;
    lastUpdated?: string;
  }): { faq: FaqEntry; unanswered: UnansweredQuestion } {
    const uq = this.unansweredQuestions.find(
      (u) => u.id === params.unansweredId
    );
    if (!uq) {
      throw new Error(`Unanswered question ${params.unansweredId} not found.`);
    }

    const seq = this.nextCustomFaqSeq++;
    const updatedDate = params.lastUpdated?.trim() || this.currentSimDate;
    const questionRef = `Staff FAQ #${seq}`;
    const faq: FaqEntry = {
      id: `faq-custom-${seq}`,
      category: params.category,
      section: params.section.trim() || 'Staff-Added Guidance',
      questionRef,
      question: params.question.trim(),
      answer: params.answer.trim(),
      lastUpdated: updatedDate,
      isCustomAdded: true,
      sourceLabel: `FAQ – ${params.category}, ${questionRef} (updated ${updatedDate})`,
    };

    this.customFaqs.unshift(faq);
    uq.status = 'AddedToFaq';
    uq.addedFaqId = faq.id;

    return {
      faq: structuredClone(faq),
      unanswered: structuredClone(uq),
    };
  }

  getConfig(): EscalationConfig {
    return structuredClone(this.config);
  }

  getCurrentSimDate(): string {
    return this.currentSimDate;
  }

  async updateConfig(partial: Partial<EscalationConfig>): Promise<EscalationConfig> {
    if (typeof partial.helplineNumber === 'string' && partial.helplineNumber.trim()) {
      this.config.helplineNumber = partial.helplineNumber.trim().slice(0, 32);
    }
    if (typeof partial.prospectusUrl === 'string' && partial.prospectusUrl.trim()) {
      this.config.prospectusUrl = partial.prospectusUrl.trim().slice(0, 400);
    }
    if (partial.faqLinks && typeof partial.faqLinks === 'object') {
      const cleanedLinks = { ...this.config.faqLinks };
      for (const cat of FAQ_CATEGORIES) {
        const val = partial.faqLinks[cat];
        if (typeof val === 'string' && val.trim()) {
          cleanedLinks[cat] = val.trim().slice(0, 400);
        }
      }
      this.config.faqLinks = cleanedLinks;
    }
    if (partial.roleNames) {
      this.config.roleNames = {
        ...this.config.roleNames,
        ...partial.roleNames,
      };
    }
    const numericFields: Array<
      keyof Pick<
        EscalationConfig,
        | 'standardSlaWorkingDays'
        | 'urgentSlaWorkingDays'
        | 'finalLevelOverdueWorkingDays'
        | 'reopenCoolingCalendarDays'
        | 'inadequateRemarkMinWords'
        | 'repeatContactWindowDays'
        | 'maxReopensBeforePriority'
        | 'maxRemarksPerLevel'
        | 'maxFollowupsPerLevel'
        | 'maxTotalRemarks'
        | 'departmentLoadThreshold'
      >
    > = [
      'standardSlaWorkingDays',
      'urgentSlaWorkingDays',
      'finalLevelOverdueWorkingDays',
      'reopenCoolingCalendarDays',
      'inadequateRemarkMinWords',
      'repeatContactWindowDays',
      'maxReopensBeforePriority',
      'maxRemarksPerLevel',
      'maxFollowupsPerLevel',
      'maxTotalRemarks',
      'departmentLoadThreshold',
    ];

    for (const key of numericFields) {
      const val = partial[key];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        this.config[key] = Math.floor(val);
      }
    }

    if (
      Array.isArray(partial.repeatContactThresholds) &&
      partial.repeatContactThresholds.length === 2
    ) {
      const first = Math.max(1, Math.floor(Number(partial.repeatContactThresholds[0]) || 3));
      const second = Math.max(
        first + 1,
        Math.floor(Number(partial.repeatContactThresholds[1]) || 6)
      );
      this.config.repeatContactThresholds = [first, second];
    }

    if (Array.isArray(partial.deadlines)) {
      this.config.deadlines = structuredClone(partial.deadlines);
    }

    await this.evaluateDepartmentLoadAlerts();
    return this.getConfig();
  }

  private userMatchesTicket(user: UserSession, ticket: Ticket): boolean {
    if (
      user.regNumber &&
      ticket.regNumber &&
      user.regNumber.trim().toLowerCase() === ticket.regNumber.trim().toLowerCase()
    ) {
      return true;
    }
    return (
      user.contact.trim().toLowerCase() === ticket.userContact.trim().toLowerCase()
    );
  }

  listTicketsForUser(user: UserSession): Ticket[] {
    return structuredClone(
      this.tickets.filter((t) => this.userMatchesTicket(user, t))
    );
  }

  getTicketById(ticketId: string): Ticket | undefined {
    const found = this.tickets.find(
      (t) => t.id.toLowerCase() === ticketId.trim().toLowerCase()
    );
    return found ? structuredClone(found) : undefined;
  }

  private ensurePersonalCallbackTask(
    ticket: Ticket,
    reason: string
  ): CallbackTask {
    const existing = this.callbackQueue.find(
      (c) => c.ticketId === ticket.id && c.status === 'Pending'
    );
    if (existing) {
      existing.reason = reason;
      existing.level = ticket.level;
      existing.assignedOfficer = ticket.assignedAgent;
      return existing;
    }
    const task: CallbackTask = {
      id: `CB-${Date.now()}-${ticket.id.slice(-4)}`,
      ticketId: ticket.id,
      userName: ticket.userName,
      userRole: ticket.userRole,
      userContact: ticket.userContact,
      regNumber: ticket.regNumber,
      department: ticket.department,
      category: ticket.category,
      assignedOfficer: ticket.assignedAgent,
      level: ticket.level,
      reason,
      createdAtDate: this.currentSimDate,
      status: 'Pending',
    };
    this.callbackQueue.unshift(task);
    return task;
  }

  completeCallbackTask(taskId: string): CallbackTask {
    const task = this.callbackQueue.find((c) => c.id === taskId);
    if (!task) {
      throw new Error(`Callback task ${taskId} not found.`);
    }
    task.status = 'Completed';
    return structuredClone(task);
  }

  private async escalateTicket(
    ticket: Ticket,
    reasonContext: string,
    actor = 'Escalation Engine'
  ): Promise<boolean> {
    if (ticket.level >= 4) {
      return false;
    }
    const fromLevel = ticket.level;
    const toLevel = (ticket.level + 1) as TicketLevel;
    const handoff = await generateEscalationHandoffSummary(
      ticket,
      fromLevel,
      toLevel,
      this.config.roleNames,
      reasonContext
    );

    ticket.level = toLevel;
    ticket.status = 'Escalated';
    ticket.assignedAgent = DEPARTMENT_AGENTS[ticket.department][toLevel];
    ticket.workingDaysAtLevel = 0;
    ticket.remarksAtCurrentLevel = 0;
    ticket.followupsAtCurrentLevel = 0;
    ticket.levelEnteredAtDate = this.currentSimDate;
    ticket.escalationHistory.push({
      id: `ev-${Date.now()}-${ticket.id}-esc`,
      date: this.currentSimDate,
      type: 'Escalated',
      fromLevel,
      toLevel,
      actor,
      note: `Escalated from L${fromLevel} (${this.config.roleNames[fromLevel]}) to L${toLevel} (${this.config.roleNames[toLevel]}). ${reasonContext}`,
      handoffSummary: handoff,
    });
    return true;
  }

  private checkTotalRemarkCap(ticket: Ticket): void {
    if (
      ticket.totalRemarksUsed >= this.config.maxTotalRemarks &&
      !ticket.needsPersonalCallback
    ) {
      ticket.needsPersonalCallback = true;
      const reason = `Total cap of ${this.config.maxTotalRemarks} remarks reached across levels (${ticket.totalRemarksUsed} remarks/follow-ups used); flagged "Needs personal callback".`;
      this.ensurePersonalCallbackTask(ticket, reason);
      ticket.escalationHistory.push({
        id: `ev-${Date.now()}-cap`,
        date: this.currentSimDate,
        type: 'PersonalCallbackFlagged',
        actor: 'Remark-Limit Engine',
        note: reason,
      });
    }
  }

  async createOrMergeTicket(params: {
    user: UserSession;
    category: string;
    sub_query?: string;
    department?: string;
    summary: string;
    urgency: string;
    urgencyReason?: string;
    source?: string;
  }): Promise<{
    action: 'created' | 'merged';
    ticket: Ticket;
    repeatEmailsSent: OutboxEmail[];
  }> {
    const category = normalizeCategory(params.category);
    const department = normalizeDepartment(params.department, category);
    const source = normalizeSource(params.source);
    const subQuery =
      params.sub_query?.trim() || `${category} inquiry`;
    const urgency: TicketUrgency =
      params.urgency.trim().toLowerCase() === 'urgent' ? 'Urgent' : 'Normal';
    const urgencyReason =
      params.urgencyReason?.trim() ||
      (urgency === 'Urgent'
        ? 'Flagged Urgent near active deadline window.'
        : 'Standard support timeline.');

    // Merge into existing open e-Sahayataa ticket for the same user and concern category
    const openMatch = this.tickets.find(
      (t) =>
        !t.isBulkBacklog &&
        this.userMatchesTicket(params.user, t) &&
        t.status !== 'Resolved' &&
        t.category === category
    );

    if (openMatch) {
      openMatch.mergedCount += 1;
      openMatch.contactDates.push(this.currentSimDate);
      openMatch.summary = `${openMatch.summary}\n[Merged e-ticket inquiry on ${this.currentSimDate}]: ${params.summary}`;
      openMatch.followupsAtCurrentLevel += 1;
      openMatch.totalRemarksUsed += 1;

      openMatch.escalationHistory.push({
        id: `ev-${Date.now()}-merge`,
        date: this.currentSimDate,
        type: 'Merged',
        channel: source,
        actor: params.user.name,
        note: `Same-concern inquiry merged into open e-Sahayataa ticket ${openMatch.id} (remark counter: ${openMatch.totalRemarksUsed}/${this.config.maxTotalRemarks}): "${params.summary}"`,
      });

      if (urgency === 'Urgent' && openMatch.urgency !== 'Urgent') {
        openMatch.urgency = 'Urgent';
        openMatch.urgencyReason = urgencyReason;
        if (openMatch.level === 1) {
          await this.escalateTicket(
            openMatch,
            `Upgraded to Urgent on merge (${urgencyReason}); skipped to L2.`,
            'Escalation Engine'
          );
        }
      } else if (
        openMatch.followupsAtCurrentLevel >= this.config.maxFollowupsPerLevel &&
        openMatch.level < 4
      ) {
        await this.escalateTicket(
          openMatch,
          `User follow-up limit (${this.config.maxFollowupsPerLevel}) reached at L${openMatch.level}; auto-escalated instead of looping.`,
          'Remark-Limit Engine'
        );
      }

      this.checkTotalRemarkCap(openMatch);
      const repeatEmailsSent = await this.evaluateRepeatContactRule(openMatch);
      await this.evaluateDepartmentLoadAlerts();

      return {
        action: 'merged',
        ticket: structuredClone(openMatch),
        repeatEmailsSent,
      };
    }

    const startLevel: TicketLevel = urgency === 'Urgent' ? 2 : 1;
    const slaDays = getSlaWorkingDays(urgency, startLevel, this.config);
    const id = `SAH-2026-${this.nextTicketSeq++}`;
    const assignedAgent = DEPARTMENT_AGENTS[department][startLevel];

    const newTicket: Ticket = {
      id,
      userRole: params.user.role,
      userName: params.user.name,
      userContact: params.user.contact,
      regNumber: params.user.regNumber,
      department,
      category,
      subQuery,
      summary: params.summary,
      source,
      assignedAgent,
      urgency,
      urgencyReason,
      level: startLevel,
      status: urgency === 'Urgent' ? 'Escalated' : 'New',
      createdAtDate: this.currentSimDate,
      levelEnteredAtDate: this.currentSimDate,
      workingDaysAtLevel: 0,
      totalAgeDays: 0,
      overdueAtFinalLevel: false,
      reopenCount: 0,
      priorityCase: false,
      needsPersonalCallback: false,
      remarksAtCurrentLevel: 0,
      followupsAtCurrentLevel: 0,
      totalRemarksUsed: 0,
      mergedCount: 0,
      contactDates: [this.currentSimDate],
      sentEmailThresholds: [],
      escalationHistory: [
        {
          id: `ev-${Date.now()}-create`,
          date: this.currentSimDate,
          type: 'Created',
          toLevel: startLevel,
          channel: source,
          actor: 'Gemini Triage',
          note:
            urgency === 'Urgent'
              ? `Urgent e-Sahayataa ticket skipped L1 and started at L2 ${this.config.roleNames[2]} (${slaDays}-working-day SLA). Reason: ${urgencyReason}`
              : `Assigned via ${source} to L1 ${this.config.roleNames[1]} (${slaDays}-working-day SLA).`,
        },
      ],
    };

    this.tickets.unshift(newTicket);
    await this.evaluateDepartmentLoadAlerts();

    return {
      action: 'created',
      ticket: structuredClone(newTicket),
      repeatEmailsSent: [],
    };
  }

  async addOfficerRemark(
    ticketId: string,
    actorName: string,
    remark: string
  ): Promise<{ ticket: Ticket; escalated: boolean }> {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new Error(`Ticket ${ticketId} not found.`);
    }
    if (ticket.status === 'Resolved') {
      throw new Error(`Ticket ${ticketId} is Resolved. Reopen it before adding remarks.`);
    }

    ticket.remarksAtCurrentLevel += 1;
    ticket.totalRemarksUsed += 1;
    ticket.escalationHistory.push({
      id: `ev-${Date.now()}-off-rem`,
      date: this.currentSimDate,
      type: 'OfficerRemark',
      actor: actorName || ticket.assignedAgent,
      note: `L${ticket.level} officer remark (${ticket.remarksAtCurrentLevel}/${this.config.maxRemarksPerLevel} at level, ${ticket.totalRemarksUsed}/${this.config.maxTotalRemarks} total): "${remark}"`,
    });

    this.checkTotalRemarkCap(ticket);

    let escalated = false;
    if (ticket.remarksAtCurrentLevel >= this.config.maxRemarksPerLevel) {
      if (ticket.level < 4) {
        escalated = await this.escalateTicket(
          ticket,
          `Level ${ticket.level} officer remark limit (${this.config.maxRemarksPerLevel}) reached; auto-escalated to prevent loop.`,
          'Remark-Limit Engine'
        );
      } else if (!ticket.needsPersonalCallback) {
        ticket.needsPersonalCallback = true;
        this.ensurePersonalCallbackTask(
          ticket,
          `L4 remark limit (${this.config.maxRemarksPerLevel}) reached at final level; flagged Needs personal callback.`
        );
      }
    }

    return {
      ticket: structuredClone(ticket),
      escalated,
    };
  }

  async recordFollowUpContact(
    ticketId: string,
    actorName: string,
    note?: string,
    channel?: string
  ): Promise<{ ticket: Ticket; repeatEmailsSent: OutboxEmail[]; escalated: boolean }> {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new Error(`Ticket ${ticketId} not found.`);
    }
    const usedChannel = normalizeSource(channel ?? ticket.source);

    ticket.contactDates.push(this.currentSimDate);
    ticket.followupsAtCurrentLevel += 1;
    ticket.totalRemarksUsed += 1;

    const count7d = countContactsInWindow(
      ticket.contactDates,
      this.currentSimDate,
      this.config.repeatContactWindowDays
    );
    ticket.escalationHistory.push({
      id: `ev-${Date.now()}-contact`,
      date: this.currentSimDate,
      type: 'UserFollowup',
      channel: usedChannel,
      actor: actorName,
      note: note
        ? `User follow-up #${ticket.followupsAtCurrentLevel}/${this.config.maxFollowupsPerLevel} at L${ticket.level} via ${usedChannel} (${count7d} contacts in 7d): ${note}`
        : `User follow-up #${ticket.followupsAtCurrentLevel}/${this.config.maxFollowupsPerLevel} at L${ticket.level} via ${usedChannel} (${count7d} contacts in 7d).`,
    });

    this.checkTotalRemarkCap(ticket);

    let escalated = false;
    if (
      ticket.status !== 'Resolved' &&
      ticket.followupsAtCurrentLevel >= this.config.maxFollowupsPerLevel &&
      ticket.level < 4
    ) {
      escalated = await this.escalateTicket(
        ticket,
        `User follow-up limit (${this.config.maxFollowupsPerLevel}) reached at L${ticket.level}; auto-escalated to prevent loop.`,
        'Remark-Limit Engine'
      );
    }

    const repeatEmailsSent = await this.evaluateRepeatContactRule(ticket);
    return {
      ticket: structuredClone(ticket),
      repeatEmailsSent,
      escalated,
    };
  }

  private async evaluateRepeatContactRule(
    ticket: Ticket
  ): Promise<OutboxEmail[]> {
    const count7d = countContactsInWindow(
      ticket.contactDates,
      this.currentSimDate,
      this.config.repeatContactWindowDays
    );
    const sent: OutboxEmail[] = [];

    for (const threshold of this.config.repeatContactThresholds) {
      if (count7d >= threshold && !ticket.sentEmailThresholds.includes(threshold)) {
        ticket.sentEmailThresholds.push(threshold);
        const recipientRole = this.config.roleNames[ticket.level];
        const drafted = await generateRepeatContactCaseSummary(
          ticket,
          count7d,
          threshold as 3 | 6,
          recipientRole
        );

        const email: OutboxEmail = {
          id: `mail-${ticket.id}-${threshold}-${Date.now()}`,
          sentAtDate: this.currentSimDate,
          ticketId: ticket.id,
          threshold: threshold as 3 | 6,
          kind: 'RepeatContactAlert',
          toDepartment: ticket.department,
          toRecipient: DEPARTMENT_AGENTS[ticket.department][ticket.level],
          level: ticket.level,
          recipientRole,
          subject: drafted.subject,
          body: drafted.body,
          contactCount7d: count7d,
        };
        this.outbox.unshift(email);
        sent.push(structuredClone(email));

        ticket.escalationHistory.push({
          id: `ev-${Date.now()}-mail-${threshold}`,
          date: this.currentSimDate,
          type: 'RepeatContactEmail',
          actor: 'Repeat-Contact Engine',
          note: `Reached ${count7d} contacts in ${this.config.repeatContactWindowDays} days (threshold ${threshold}). Sent simulated email to L${ticket.level} ${ticket.department}; ticket level unchanged.`,
        });
      }
    }

    return sent;
  }

  async updateTicketStatus(
    ticketId: string,
    status: TicketStatus,
    actor = 'Admin Officer',
    note?: string
  ): Promise<Ticket> {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new Error(`Ticket ${ticketId} not found.`);
    }
    const prev = ticket.status;
    ticket.status = status;
    if (status === 'Resolved') {
      ticket.closedAtDate = this.currentSimDate;
      ticket.overdueAtFinalLevel = false;
    } else {
      ticket.closedAtDate = undefined;
    }
    ticket.escalationHistory.push({
      id: `ev-${Date.now()}-status`,
      date: this.currentSimDate,
      type: 'StatusChanged',
      actor,
      note: note
        ? `Status updated ${prev} -> ${status}: ${note}`
        : `Status updated ${prev} -> ${status}.`,
    });

    await this.evaluateDepartmentLoadAlerts();
    return structuredClone(ticket);
  }

  async closeTicket(
    ticketId: string,
    closingRemark: string,
    actor = 'Support Officer'
  ): Promise<Ticket> {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new Error(`Ticket ${ticketId} not found.`);
    }
    ticket.status = 'Resolved';
    ticket.closedAtDate = this.currentSimDate;
    ticket.closingRemark = closingRemark.trim();
    ticket.closingRemarkJudgement = undefined;
    ticket.overdueAtFinalLevel = false;
    ticket.escalationHistory.push({
      id: `ev-${Date.now()}-close`,
      date: this.currentSimDate,
      type: 'Closed',
      actor,
      note: `Ticket resolved & closed with remark: "${ticket.closingRemark || '(empty)'}"`,
    });
    await this.evaluateDepartmentLoadAlerts();
    return structuredClone(ticket);
  }

  async checkRemarkAdequacy(ticket: Ticket): Promise<ClosingRemarkJudgement> {
    if (ticket.closingRemarkJudgement) {
      return ticket.closingRemarkJudgement;
    }

    const remark = (ticket.closingRemark ?? '').trim();
    const verdict = await judgeClosingRemarkAdequacy(
      ticket.summary,
      ticket.category,
      remark,
      this.config.inadequateRemarkMinWords
    );
    return {
      adequate: verdict.adequate,
      method: 'gemini',
      reason: verdict.reason,
    };
  }

  async attemptReopen(
    ticketId: string,
    userReason: string,
    actorName: string
  ): Promise<{
    reopened: boolean;
    ticket: Ticket;
    coolingDaysRemaining: number;
    judgement?: ClosingRemarkJudgement;
    message: string;
  }> {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new Error(`Ticket ${ticketId} not found.`);
    }
    if (ticket.status !== 'Resolved' || !ticket.closedAtDate) {
      throw new Error(`Ticket ${ticketId} is not closed/resolved.`);
    }

    const daysSinceClosed = diffCalendarDays(
      ticket.closedAtDate,
      this.currentSimDate
    );
    const coolingRemaining = Math.max(
      0,
      this.config.reopenCoolingCalendarDays - daysSinceClosed
    );

    let judgement: ClosingRemarkJudgement | undefined;
    if (coolingRemaining > 0) {
      judgement = await this.checkRemarkAdequacy(ticket);
      ticket.closingRemarkJudgement = judgement;

      if (judgement.adequate) {
        return {
          reopened: false,
          ticket: structuredClone(ticket),
          coolingDaysRemaining: coolingRemaining,
          judgement,
          message: `Reopen blocked during ${this.config.reopenCoolingCalendarDays}-day cooling period (${coolingRemaining} day(s) remaining) because closing remark was adequate. Use "Still Not Resolved" to notify L2 ${this.config.roleNames[2]}.`,
        };
      }
    }

    const fromLevel = ticket.level;
    const toLevel = Math.min(4, ticket.level + 1) as TicketLevel;
    const triggerReason =
      coolingRemaining > 0 && judgement
        ? `Reopened immediately during cooling period (inadequate remark: ${judgement.reason}). User note: ${userReason}`
        : `Reopened after ${this.config.reopenCoolingCalendarDays}-day cooling period elapsed. User note: ${userReason}`;

    const handoff = await generateEscalationHandoffSummary(
      ticket,
      fromLevel,
      toLevel,
      this.config.roleNames,
      triggerReason
    );

    ticket.status = 'Reopened';
    ticket.reopenCount += 1;
    ticket.level = toLevel;
    ticket.assignedAgent = DEPARTMENT_AGENTS[ticket.department][toLevel];
    ticket.workingDaysAtLevel = 0;
    ticket.remarksAtCurrentLevel = 0;
    ticket.followupsAtCurrentLevel = 0;
    ticket.levelEnteredAtDate = this.currentSimDate;
    ticket.overdueAtFinalLevel = false;
    ticket.contactDates.push(this.currentSimDate);
    ticket.escalationHistory.push({
      id: `ev-${Date.now()}-reopen`,
      date: this.currentSimDate,
      type: 'Reopened',
      fromLevel,
      toLevel,
      actor: actorName,
      note:
        fromLevel === toLevel
          ? `Reopen #${ticket.reopenCount} at final level L4 (${this.config.roleNames[4]}). ${triggerReason}`
          : `Reopen #${ticket.reopenCount}: escalated L${fromLevel} -> L${toLevel} (${this.config.roleNames[toLevel]}). ${triggerReason}`,
      handoffSummary: handoff,
    });

    // Check heavily reopened threshold (> 5 reopens)
    if (
      ticket.reopenCount > this.config.maxReopensBeforePriority &&
      !ticket.priorityCase
    ) {
      ticket.priorityCase = true;
      ticket.needsPersonalCallback = true;
      const officerName = ticket.assignedAgent;
      const cbReason = `Priority case: reopened ${ticket.reopenCount} times (> ${this.config.maxReopensBeforePriority} threshold)`;
      this.ensurePersonalCallbackTask(ticket, cbReason);

      const draftedUserEmail = await generatePriorityCallbackUserEmail(
        ticket,
        officerName,
        this.config.roleNames
      );
      this.outbox.unshift({
        id: `mail-priority-${ticket.id}-${Date.now()}`,
        sentAtDate: this.currentSimDate,
        ticketId: ticket.id,
        kind: 'PriorityCallbackUserEmail',
        toDepartment: ticket.department,
        toRecipient: ticket.userContact,
        level: ticket.level,
        recipientRole: ticket.userRole,
        subject: draftedUserEmail.subject,
        body: draftedUserEmail.body,
      });

      ticket.escalationHistory.push({
        id: `ev-${Date.now()}-priority`,
        date: this.currentSimDate,
        type: 'PriorityFlagged',
        actor: 'Priority Callback Engine',
        note: `Flagged Priority Case (${ticket.reopenCount} reopens). Created Personal Callback task for ${officerName} and sent Gemini personalised assurance email to user Outbox.`,
      });
    }

    await this.evaluateRepeatContactRule(ticket);
    await this.evaluateDepartmentLoadAlerts();

    return {
      reopened: true,
      ticket: structuredClone(ticket),
      coolingDaysRemaining: coolingRemaining,
      judgement,
      message: `Ticket ${ticket.id} reopened (#${ticket.reopenCount}) and escalated to Level ${toLevel} (${this.config.roleNames[toLevel]}).`,
    };
  }

  async notifyL2Cooling(
    ticketId: string,
    actorName: string,
    note?: string
  ): Promise<{ ticket: Ticket; email: OutboxEmail }> {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) {
      throw new Error(`Ticket ${ticketId} not found.`);
    }

    ticket.l2CoolingNotifiedAtDate = this.currentSimDate;
    const l2Role = this.config.roleNames[2];
    const l2Agent = DEPARTMENT_AGENTS[ticket.department][2];
    const drafted = await generateL2CoolingEmail({
      ticket,
      actorName,
      l2Agent,
      l2Role,
      coolingDays: this.config.reopenCoolingCalendarDays,
      note,
    });
    const email: OutboxEmail = {
      id: `mail-cooling-${ticket.id}-${Date.now()}`,
      sentAtDate: this.currentSimDate,
      ticketId: ticket.id,
      kind: 'L2CoolingNotification',
      toDepartment: ticket.department,
      toRecipient: l2Agent,
      level: 2,
      recipientRole: l2Role,
      subject: drafted.subject,
      body: drafted.body,
      contactCount7d: countContactsInWindow(
        ticket.contactDates,
        this.currentSimDate,
        this.config.repeatContactWindowDays
      ),
    };

    this.outbox.unshift(email);
    ticket.escalationHistory.push({
      id: `ev-${Date.now()}-cooling-notify`,
      date: this.currentSimDate,
      type: 'CoolingNotified',
      actor: actorName,
      note: `User clicked "Still Not Resolved" during cooling period; notified L2 ${l2Role} without reopening.`,
    });

    return {
      ticket: structuredClone(ticket),
      email: structuredClone(email),
    };
  }

  async fastForwardDays(days: number): Promise<{
    snapshot: SystemStateSnapshot;
    dayLog: Array<{
      date: string;
      isSunday: boolean;
      escalations: string[];
      overdueFlags: string[];
    }>;
  }> {
    const dayLog: Array<{
      date: string;
      isSunday: boolean;
      escalations: string[];
      overdueFlags: string[];
    }> = [];

    for (let step = 0; step < days; step++) {
      this.currentSimDate = addCalendarDays(this.currentSimDate, 1);
      const sunday = isSunday(this.currentSimDate);
      const escalations: string[] = [];
      const overdueFlags: string[] = [];

      for (const ticket of this.tickets) {
        ticket.totalAgeDays += 1;

        if (ticket.status === 'Resolved' || ticket.status === 'On Hold') {
          continue;
        }

        if (!sunday) {
          ticket.workingDaysAtLevel += 1;
        } else {
          continue;
        }

        const sla = getSlaWorkingDays(ticket.urgency, ticket.level, this.config);

        if (ticket.level < 4 && ticket.workingDaysAtLevel >= sla) {
          const fromLevel = ticket.level;
          const didEscalate = await this.escalateTicket(
            ticket,
            `Unresolved after ${sla} working day(s) at Level ${fromLevel} (Sundays excluded).`,
            'Escalation Engine'
          );
          if (didEscalate) {
            escalations.push(`${ticket.id}: L${fromLevel} -> L${ticket.level}`);
          }
        } else if (
          ticket.level === 4 &&
          !ticket.overdueAtFinalLevel &&
          ticket.workingDaysAtLevel >= this.config.finalLevelOverdueWorkingDays
        ) {
          ticket.overdueAtFinalLevel = true;
          ticket.escalationHistory.push({
            id: `ev-${Date.now()}-${ticket.id}-overdue`,
            date: this.currentSimDate,
            type: 'OverdueFlagged',
            actor: 'Escalation Engine',
            note: `Flagged "Overdue at final level" after ${this.config.finalLevelOverdueWorkingDays} working days unresolved at L4.`,
          });
          overdueFlags.push(ticket.id);
        }
      }

      dayLog.push({
        date: this.currentSimDate,
        isSunday: sunday,
        escalations,
        overdueFlags,
      });
    }

    return {
      snapshot: this.getSnapshot(),
      dayLog,
    };
  }
}

export const store = new EscalationEngineStore();
