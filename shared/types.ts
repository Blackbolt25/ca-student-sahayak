export type UserRole = 'Student' | 'Member';

export type StudentStage =
  | 'Foundation'
  | 'Intermediate'
  | 'Final'
  | 'Articleship';

export type FaqCategory =
  | 'CA Course'
  | 'Examinations'
  | 'Membership'
  | 'Firms'
  | 'Scholarship'
  | 'Digital Learning Hub'
  | 'Campus Placement'
  | 'SPOM'
  | 'Study Material';

export type DepartmentName =
  | 'Board of Studies - Academic'
  | 'Board of Studies - Operations'
  | 'Examination'
  | 'Central'
  | 'Southern'
  | 'Eastern'
  | 'Accounts'
  | 'IT';

export type TicketCategory =
  | 'Course registration status'
  | 'Books not delivered'
  | 'SSP profile update'
  | 'Scholarship'
  | 'Articleship forms'
  | 'Admit cards'
  | 'Payment/refund'
  | 'Exam forms';

export type TicketSource = 'e-Sahayataa';

export type TicketUrgency = 'Urgent' | 'Normal';

export type TicketLevel = 1 | 2 | 3 | 4;

export type TicketStatus =
  | 'New'
  | 'Escalated'
  | 'On Hold'
  | 'Forwarded'
  | 'Reopened'
  | 'Resolved';

export interface UserSession {
  role: UserRole;
  name: string;
  contact: string;
  regNumber?: string;
}

export interface DeadlineConfigItem {
  id: string;
  label: string;
  category: TicketCategory;
  deadlineDate: string; // YYYY-MM-DD
  urgentWindowDays: number;
  notes: string;
}

export interface EscalationConfig {
  helplineNumber: string;
  prospectusUrl: string;
  faqLinks: Record<FaqCategory, string>;
  roleNames: Record<TicketLevel, string>;
  standardSlaWorkingDays: number;
  urgentSlaWorkingDays: number;
  finalLevelOverdueWorkingDays: number;
  reopenCoolingCalendarDays: number;
  inadequateRemarkMinWords: number;
  repeatContactWindowDays: number;
  repeatContactThresholds: [number, number];
  maxReopensBeforePriority: number;
  maxRemarksPerLevel: number;
  maxFollowupsPerLevel: number;
  maxTotalRemarks: number;
  departmentLoadThreshold: number;
  deadlines: DeadlineConfigItem[];
}

export interface EscalationEvent {
  id: string;
  date: string;
  type:
    | 'Created'
    | 'Escalated'
    | 'Merged'
    | 'Reopened'
    | 'Closed'
    | 'OfficerRemark'
    | 'UserFollowup'
    | 'StatusChanged'
    | 'OverdueFlagged'
    | 'CoolingNotified'
    | 'RepeatContactEmail'
    | 'PriorityFlagged'
    | 'PersonalCallbackFlagged';
  fromLevel?: TicketLevel;
  toLevel?: TicketLevel;
  channel?: TicketSource;
  actor: string;
  note: string;
  handoffSummary?: string;
}

export interface ClosingRemarkJudgement {
  adequate: boolean;
  method: 'gemini';
  reason: string;
}

export type AssistanceStep = 1 | 2 | 3;

export interface AssistanceAttempt {
  attemptNumber: number;
  step: AssistanceStep;
  originalQuery: string;
  originalAnswer: string;
  clarifyingQuestion?: string;
  userClarification?: string;
  simpleExplanation?: string;
}

export interface AssistanceState {
  attemptsCompleted: number;
  activeAttempt: AssistanceAttempt | null;
}

export type FeedbackSentiment = 'positive' | 'neutral' | 'negative';

export type ChatFeedbackTag =
  | 'Language'
  | 'Wrong information'
  | 'Speed'
  | 'Missing FAQ';

export type FeedbackAnswerOutcome = 'Yes' | 'Partly' | 'No';

export type FeedbackExperienceOption =
  | 'Clear answer'
  | 'Easy language'
  | 'Too slow'
  | 'Wrong or unclear answer'
  | 'Needed a human';

export interface PrefilledTicketDraft {
  category: TicketCategory;
  sub_query: string;
  department: DepartmentName;
  summary: string;
  urgency: TicketUrgency;
  urgency_reason: string;
}

export interface FeedbackAiTags {
  sentiment: FeedbackSentiment;
  chatTags: ChatFeedbackTag[];
  primaryTag: string;
  secondaryTags: string[];
  topicArea: string;
  language: 'English' | 'Hindi' | 'Hinglish';
  actionableSummary: string;
  thankYouMessage?: string;
}

export interface FeedbackEntry {
  id: string;
  createdAtDate: string;
  targetType: 'chat' | 'ticket' | 'chat_session';
  targetId: string;
  targetLabel: string;
  rating:
    | 'Helpful'
    | 'Unclear'
    | '1-star'
    | '2-star'
    | '3-star'
    | '4-star'
    | '5-star';
  starRating?: 1 | 2 | 3 | 4 | 5;
  answeredNeeded?: FeedbackAnswerOutcome;
  whatWentOptions?: FeedbackExperienceOption[];
  contactMe?: boolean;
  userContact?: string;
  triggerReason?: 'user_ended' | 'inactivity_2min';
  raisedTicketId?: string;
  comment?: string;
  userRole: UserRole;
  userName: string;
  aiTags: FeedbackAiTags;
}

export interface Ticket {
  id: string;
  userRole: UserRole;
  userName: string;
  userContact: string;
  regNumber?: string;
  department: DepartmentName;
  category: TicketCategory;
  subQuery: string;
  summary: string;
  source: TicketSource;
  assignedAgent: string;
  urgency: TicketUrgency;
  urgencyReason: string;
  level: TicketLevel;
  status: TicketStatus;
  createdAtDate: string;
  levelEnteredAtDate: string;
  workingDaysAtLevel: number;
  totalAgeDays: number;
  overdueAtFinalLevel: boolean;
  reopenCount: number;
  priorityCase: boolean;
  needsPersonalCallback: boolean;
  remarksAtCurrentLevel: number;
  followupsAtCurrentLevel: number;
  totalRemarksUsed: number;
  closedAtDate?: string;
  closingRemark?: string;
  closingRemarkJudgement?: ClosingRemarkJudgement;
  mergedCount: number;
  contactDates: string[];
  sentEmailThresholds: number[];
  l2CoolingNotifiedAtDate?: string;
  isBulkBacklog?: boolean;
  escalationHistory: EscalationEvent[];
}

export interface CallbackTask {
  id: string;
  ticketId: string;
  userName: string;
  userRole: UserRole;
  userContact: string;
  regNumber?: string;
  department: DepartmentName;
  category: TicketCategory;
  assignedOfficer: string;
  level: TicketLevel;
  reason: string;
  createdAtDate: string;
  status: 'Pending' | 'Completed';
}

export interface DepartmentAlertState {
  department: DepartmentName;
  openCount: number;
  alertActive: boolean;
  lastAlertDate?: string;
}

export interface OutboxEmail {
  id: string;
  sentAtDate: string;
  ticketId: string;
  threshold?: 3 | 6;
  kind:
    | 'RepeatContactAlert'
    | 'L2CoolingNotification'
    | 'PriorityCallbackUserEmail'
    | 'DepartmentLoadAlert';
  toDepartment: string;
  toRecipient: string;
  level?: TicketLevel;
  recipientRole: string;
  subject: string;
  body: string;
  contactCount7d?: number;
}

export interface FaqEntry {
  id: string;
  category: FaqCategory;
  section: string;
  questionRef: string;
  question: string;
  answer: string;
  lastUpdated: string;
  isJuly2024Slides?: boolean;
  isCustomAdded?: boolean;
  sourceLabel: string;
}

export interface StageChecklistItem {
  id: string;
  title: string;
  detail: string;
  sourceLabel: string;
  faqCategory?: FaqCategory;
  prospectusPage?: number;
}

export interface MemberTopicGuide {
  id: string;
  category: FaqCategory;
  title: string;
  summary: string;
  keyPoints: string[];
  sourceLabel: string;
  isJuly2024Slides?: boolean;
}

export interface UnansweredQuestion {
  id: string;
  question: string;
  normalizedKey: string;
  language: string;
  askedByRole: UserRole;
  count: number;
  firstAskedDate: string;
  lastAskedDate: string;
  status: 'Open' | 'AddedToFaq';
  addedFaqId?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export interface QuizEvaluationItem {
  questionId: string;
  isCorrect: boolean;
  explanation: string;
}

export interface SystemStateSnapshot {
  currentSimDate: string;
  config: EscalationConfig;
  tickets: Ticket[];
  outbox: OutboxEmail[];
  callbackQueue: CallbackTask[];
  departmentAlerts: DepartmentAlertState[];
  unansweredQuestions: UnansweredQuestion[];
  customFaqs: FaqEntry[];
  feedbackEntries: FeedbackEntry[];
}
