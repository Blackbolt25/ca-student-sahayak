import type {
  CallbackTask,
  DepartmentName,
  OutboxEmail,
  Ticket,
  TicketCategory,
  TicketLevel,
  TicketStatus,
  UnansweredQuestion,
  UserRole,
} from '../shared/types.ts';
import { DEPARTMENT_AGENTS } from './config.ts';

export const DEMO_PERSONAS = [
  {
    role: 'Student' as const,
    name: 'Aarav Sharma',
    contact: 'aarav.sharma@synthetic.edu',
    regNumber: 'SRO0914820',
    description:
      'Includes verification-of-marks double fee deduction, inadequate close ("done"), L1->L2 SLA proximity, and 6-reopen Priority case.',
  },
  {
    role: 'Student' as const,
    name: 'Meera Iyer',
    contact: '9876501122',
    regNumber: 'WRO0742319',
    description:
      'Includes SSP login OTP never arrived, Scholarship lapsed after 30-day Practicing CA approval timeout, and cooling-period cases.',
  },
  {
    role: 'Member' as const,
    name: 'CA Rajesh Kulkarni',
    contact: 'rajesh.kulkarni@synthetic.org',
    regNumber: 'M518420',
    description:
      'Includes Form 2 missing (Final marks/articleship sync), Form 117 partner OTP stuck before RO, and remark-limit case.',
  },
];

interface SeedTicketSpec {
  id: string;
  userRole: UserRole;
  userName: string;
  userContact: string;
  regNumber?: string;
  department: DepartmentName;
  category: TicketCategory;
  subQuery: string;
  summary: string;
  urgency?: 'Urgent' | 'Normal';
  urgencyReason?: string;
  level: TicketLevel;
  status: TicketStatus;
  createdAtDate: string;
  levelEnteredAtDate?: string;
  workingDaysAtLevel: number;
  totalAgeDays: number;
  overdueAtFinalLevel?: boolean;
  reopenCount?: number;
  priorityCase?: boolean;
  needsPersonalCallback?: boolean;
  remarksAtCurrentLevel?: number;
  followupsAtCurrentLevel?: number;
  totalRemarksUsed?: number;
  closedAtDate?: string;
  closingRemark?: string;
  closingRemarkJudgement?: Ticket['closingRemarkJudgement'];
  mergedCount?: number;
  contactDates?: string[];
  sentEmailThresholds?: number[];
  note?: string;
}

function buildTicket(spec: SeedTicketSpec): Ticket {
  const reopenCount = spec.reopenCount ?? 0;
  const priorityCase = spec.priorityCase ?? reopenCount > 5;
  const totalRemarksUsed =
    spec.totalRemarksUsed ??
    (spec.remarksAtCurrentLevel ?? 0) + (spec.followupsAtCurrentLevel ?? 0);
  const needsPersonalCallback =
    spec.needsPersonalCallback ?? (priorityCase || totalRemarksUsed >= 8);

  return {
    id: spec.id,
    userRole: spec.userRole,
    userName: spec.userName,
    userContact: spec.userContact,
    regNumber: spec.regNumber,
    department: spec.department,
    category: spec.category,
    subQuery: spec.subQuery,
    summary: spec.summary,
    source: 'e-Sahayataa',
    assignedAgent: DEPARTMENT_AGENTS[spec.department][spec.level],
    urgency: spec.urgency ?? 'Normal',
    urgencyReason: spec.urgencyReason ?? 'Standard support queue.',
    level: spec.level,
    status: spec.status,
    createdAtDate: spec.createdAtDate,
    levelEnteredAtDate: spec.levelEnteredAtDate ?? spec.createdAtDate,
    workingDaysAtLevel: spec.workingDaysAtLevel,
    totalAgeDays: spec.totalAgeDays,
    overdueAtFinalLevel: spec.overdueAtFinalLevel ?? false,
    reopenCount,
    priorityCase,
    needsPersonalCallback,
    remarksAtCurrentLevel: spec.remarksAtCurrentLevel ?? 0,
    followupsAtCurrentLevel: spec.followupsAtCurrentLevel ?? 0,
    totalRemarksUsed,
    closedAtDate: spec.closedAtDate,
    closingRemark: spec.closingRemark,
    closingRemarkJudgement: spec.closingRemarkJudgement,
    mergedCount: spec.mergedCount ?? 0,
    contactDates: spec.contactDates ?? [spec.createdAtDate],
    sentEmailThresholds: spec.sentEmailThresholds ?? [],
    escalationHistory: [
      {
        id: `ev-${spec.id}-init`,
        date: spec.createdAtDate,
        type: 'Created',
        toLevel: spec.level,
        channel: 'e-Sahayataa',
        actor: 'Gemini Triage',
        note:
          spec.note ??
          `Assigned to L${spec.level} (${DEPARTMENT_AGENTS[spec.department][spec.level]}) via e-Sahayataa.`,
      },
    ],
  };
}

export function createSeededTickets(): Ticket[] {
  const core40: Ticket[] = [
    // 1. L1 -> L2 SLA trigger proximity (3/4 working days) — Aarav Sharma
    buildTicket({
      id: 'SAH-2026-1001',
      userRole: 'Student',
      userName: 'Aarav Sharma',
      userContact: 'aarav.sharma@synthetic.edu',
      regNumber: 'SRO0914820',
      department: 'Board of Studies - Operations',
      category: 'Course registration status',
      subQuery: 'Direct Entry provisional marksheet verification pending',
      summary:
        'Direct Entry Intermediate provisional registration submitted via SSP; final year B.Com marksheet verification still pending approval.',
      level: 1,
      status: 'New',
      createdAtDate: '2026-12-15',
      workingDaysAtLevel: 3,
      totalAgeDays: 3,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 1,
    }),

    // 2. L2 -> L3 SLA proximity (3/4 working days)
    buildTicket({
      id: 'SAH-2026-1002',
      userRole: 'Student',
      userName: 'Neha Verma',
      userContact: '9820112233',
      regNumber: 'NRO0639104',
      department: 'Central',
      category: 'Books not delivered',
      subQuery: 'CDS parcel stuck at regional hub',
      summary:
        'Ordered Intermediate Group II study material on CDS Portal; courier tracking stalled at regional dispatch hub for 9 days.',
      level: 2,
      status: 'Escalated',
      createdAtDate: '2026-12-10',
      levelEnteredAtDate: '2026-12-15',
      workingDaysAtLevel: 3,
      totalAgeDays: 8,
      mergedCount: 1,
      contactDates: ['2026-12-10', '2026-12-15'],
      remarksAtCurrentLevel: 2,
      totalRemarksUsed: 4,
    }),

    // 3. STORY TICKET #4: Partner has not validated OTP on Form 117 firm name application, stuck before RO — CA Rajesh Kulkarni
    buildTicket({
      id: 'SAH-2026-1003',
      userRole: 'Member',
      userName: 'CA Rajesh Kulkarni',
      userContact: 'rajesh.kulkarni@synthetic.org',
      regNumber: 'M518420',
      department: 'Board of Studies - Operations',
      category: 'SSP profile update',
      subQuery: 'Form 117 firm name OTP unvalidated by partner, stuck before RO',
      summary:
        'Filed Form 117 for partnership firm name approval on SSP, but second partner has not validated OTP in their login so application has not moved to Regional Office (RO) dashboard.',
      level: 3,
      status: 'Escalated',
      createdAtDate: '2026-12-05',
      levelEnteredAtDate: '2026-12-15',
      workingDaysAtLevel: 3,
      totalAgeDays: 13,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 5,
    }),

    // 4. L4 close to "Overdue at final level" (3/4 working days)
    buildTicket({
      id: 'SAH-2026-1004',
      userRole: 'Student',
      userName: 'Rohan Deshmukh',
      userContact: 'rohan.d@synthetic.edu',
      regNumber: 'WRO0588120',
      department: 'Board of Studies - Academic',
      category: 'Scholarship',
      subQuery: 'Merit Award quarterly disbursement stalled',
      summary:
        'Intermediate Rank 7 holder registered for Final Course and commenced articleship; quarterly Merit Award (Rs 5,000/month) disbursement stalled.',
      level: 4,
      status: 'Escalated',
      createdAtDate: '2026-11-30',
      levelEnteredAtDate: '2026-12-15',
      workingDaysAtLevel: 3,
      totalAgeDays: 18,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 6,
    }),

    // 5. Already Overdue at final level (L4, 5 working days)
    buildTicket({
      id: 'SAH-2026-1005',
      userRole: 'Student',
      userName: 'Ananya Sen',
      userContact: 'ananya.sen@synthetic.edu',
      regNumber: 'ERO0421908',
      department: 'Eastern',
      category: 'Course registration status',
      subQuery: 'North-East fee concession verification pending',
      summary:
        'Fee concession verification for regional domicile student stuck under scrutiny for 22 days.',
      level: 4,
      status: 'Escalated',
      createdAtDate: '2026-11-26',
      levelEnteredAtDate: '2026-12-12',
      workingDaysAtLevel: 5,
      totalAgeDays: 22,
      overdueAtFinalLevel: true,
      reopenCount: 1,
      remarksAtCurrentLevel: 2,
      totalRemarksUsed: 5,
    }),

    // 6. STORY TICKET #5: Verification-of-marks application with a double fee deduction (Urgent L2)
    buildTicket({
      id: 'SAH-2026-1006',
      userRole: 'Student',
      userName: 'Aarav Sharma',
      userContact: 'aarav.sharma@synthetic.edu',
      regNumber: 'SRO0914820',
      department: 'Accounts',
      category: 'Payment/refund',
      subQuery: 'Verification of marks double fee deduction refund pending',
      summary:
        'Applied online for Verification of Marks (Rs 100 max for 2 papers) on SSP; payment gateway deducted fee twice and 21-day automatic refund window elapsed without credit.',
      urgency: 'Urgent',
      urgencyReason:
        'Double verification fee deduction near Exam Fee Payment Reconciliation Cut-off (2026-12-20).',
      level: 2,
      status: 'New',
      createdAtDate: '2026-12-18',
      workingDaysAtLevel: 0,
      totalAgeDays: 0,
    }),

    // 7. Urgent L2 — Admit card blank photo (Examination #1 open)
    buildTicket({
      id: 'SAH-2026-1007',
      userRole: 'Student',
      userName: 'Divya Krishnan',
      userContact: 'divya.k@synthetic.edu',
      regNumber: 'SRO0855109',
      department: 'Examination',
      category: 'Admit cards',
      subQuery: 'Blank candidate photo on Final admit card',
      summary:
        'Final Exam admit card download shows blank candidate photograph and wrong centre zone before 2026-12-22 verification cutoff.',
      urgency: 'Urgent',
      urgencyReason:
        'Admit card discrepancy within 4 days of 2026-12-22 verification deadline.',
      level: 2,
      status: 'Escalated',
      createdAtDate: '2026-12-17',
      workingDaysAtLevel: 0,
      totalAgeDays: 1,
    }),

    // 8. Repeat-contact proximity: 2 contacts in 7d (1 away from 3-contact email) — Aarav Sharma
    buildTicket({
      id: 'SAH-2026-1008',
      userRole: 'Student',
      userName: 'Aarav Sharma',
      userContact: 'aarav.sharma@synthetic.edu',
      regNumber: 'SRO0914820',
      department: 'Southern',
      category: 'Books not delivered',
      subQuery: 'Foundation books marked dispatched but undelivered',
      summary:
        'Foundation Course study material ordered on CDS Portal 14 days ago; order shows Dispatched but parcel not delivered in Bengaluru.',
      level: 1,
      status: 'Forwarded',
      createdAtDate: '2026-12-13',
      workingDaysAtLevel: 2,
      totalAgeDays: 5,
      mergedCount: 1,
      contactDates: ['2026-12-13', '2026-12-16'],
      followupsAtCurrentLevel: 1,
      totalRemarksUsed: 2,
    }),

    // 9. Repeat-contact proximity: 5 contacts in 7d (1 away from 6-contact follow-up)
    buildTicket({
      id: 'SAH-2026-1009',
      userRole: 'Student',
      userName: 'Siddharth Joshi',
      userContact: '9898110022',
      regNumber: 'WRO0901122',
      department: 'IT',
      category: 'SSP profile update',
      subQuery: 'SSP mobile & email OTP locked during update',
      summary:
        'Unable to update registered mobile number and email on SSP profile; OTP fails with "Profile update in progress" error.',
      urgency: 'Urgent',
      urgencyReason: 'SSP profile lock within 3 days of 2026-12-21 correction window.',
      level: 2,
      status: 'Escalated',
      createdAtDate: '2026-12-12',
      levelEnteredAtDate: '2026-12-16',
      workingDaysAtLevel: 0,
      totalAgeDays: 6,
      mergedCount: 4,
      contactDates: ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-17'],
      sentEmailThresholds: [3],
      remarksAtCurrentLevel: 1,
      followupsAtCurrentLevel: 1,
      totalRemarksUsed: 4,
    }),

    // 10. Resolved with inadequate closing remark ("done") — Aarav Sharma
    buildTicket({
      id: 'SAH-2026-1010',
      userRole: 'Student',
      userName: 'Aarav Sharma',
      userContact: 'aarav.sharma@synthetic.edu',
      regNumber: 'SRO0914820',
      department: 'Accounts',
      category: 'Payment/refund',
      subQuery: 'Duplicate Student Journal fee refund',
      summary:
        'Paid Student Journal fee twice during Foundation registration; refund not credited back to bank account.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-12-12',
      workingDaysAtLevel: 2,
      totalAgeDays: 6,
      closedAtDate: '2026-12-16',
      closingRemark: 'done',
    }),

    // 11. STORY TICKET #1: Student whose OTP never arrived during SSP login creation — Meera Iyer
    buildTicket({
      id: 'SAH-2026-1011',
      userRole: 'Student',
      userName: 'Meera Iyer',
      userContact: '9876501122',
      regNumber: 'WRO0742319',
      department: 'IT',
      category: 'SSP profile update',
      subQuery: 'OTP never arrived during SSP login creation',
      summary:
        'Validated Student Registration Number and Date of Birth while creating SSP login credentials, but OTP never arrived on either mobile number or registered email ID.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-12-11',
      workingDaysAtLevel: 2,
      totalAgeDays: 7,
      closedAtDate: '2026-12-16',
      closingRemark:
        'Verified your SRN and Date of Birth against SSP master records; cleared SMS gateway block and resent login creation OTP to your registered email ID, with escalation reference to hossp@icai.in.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Detailed closing remark explains exact OTP delivery check and resolution.',
      },
    }),

    // 12. STORY TICKET #2: Scholarship application lapsed because Practicing CA did not approve within 30 days — Meera Iyer
    buildTicket({
      id: 'SAH-2026-1012',
      userRole: 'Student',
      userName: 'Meera Iyer',
      userContact: '9876501122',
      regNumber: 'WRO0742319',
      department: 'Board of Studies - Academic',
      category: 'Scholarship',
      subQuery: 'Scholarship lapsed after 30-day Practicing CA approval timeout',
      summary:
        'Submitted Economically Needy Students Scholarship (Rs 2,500/month) for Intermediate Course; Practicing CA did not approve the income and recommendation certificate within 30 days so application lapsed.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-12-13',
      workingDaysAtLevel: 1,
      totalAgeDays: 5,
      closedAtDate: '2026-12-17',
      closingRemark:
        'Thank you for contacting ICAI support desk during our working hours from Monday to Saturday and please visit boslive.icai.org for free live learning classes and study capsules.',
    }),

    // 13. Resolved 4 days ago (cooling period expires after +1 day)
    buildTicket({
      id: 'SAH-2026-1013',
      userRole: 'Student',
      userName: 'Vikramaditya Rao',
      userContact: 'vikram.rao@synthetic.edu',
      regNumber: 'SRO0788412',
      department: 'Examination',
      category: 'Admit cards',
      subQuery: 'Advanced ICITSS IT Test admit card missing',
      summary:
        'Unable to locate Advanced ICITSS IT Test admit card on advit.icaiexam.icai.org.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-12-10',
      workingDaysAtLevel: 2,
      totalAgeDays: 8,
      closedAtDate: '2026-12-14',
      closingRemark:
        'Advanced ICITSS test admit cards are hosted separately at advit.icaiexam.icai.org rather than SSP; your hall ticket link has been regenerated and synced to your login.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Directly answers portal location and confirms link regeneration.',
      },
    }),

    // 14. Form 112 Articleship
    buildTicket({
      id: 'SAH-2026-1014',
      userRole: 'Student',
      userName: 'Pooja Chawla',
      userContact: '9833009911',
      regNumber: 'WRO0821904',
      department: 'Board of Studies - Operations',
      category: 'Articleship forms',
      subQuery: 'Form 112 regular course timing permission',
      summary:
        'Submitted Form 112 for regular college course timings alongside Practical Training; awaiting approval.',
      level: 1,
      status: 'New',
      createdAtDate: '2026-12-16',
      workingDaysAtLevel: 2,
      totalAgeDays: 2,
    }),

    // 15. Member COP Form 6 payment receipt
    buildTicket({
      id: 'SAH-2026-1015',
      userRole: 'Member',
      userName: 'CA Priya Nair',
      userContact: 'priya.nair@synthetic.org',
      regNumber: 'M540912',
      department: 'Accounts',
      category: 'Payment/refund',
      subQuery: 'Form 6 COP fee receipt unavailable',
      summary:
        'Paid Form 6 Certificate of Practice fee (Rs 3,540/-) on SSP; bank debited amount but acknowledgement receipt PDF is unavailable.',
      level: 2,
      status: 'Escalated',
      createdAtDate: '2026-12-11',
      levelEnteredAtDate: '2026-12-16',
      workingDaysAtLevel: 2,
      totalAgeDays: 7,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 3,
    }),

    // 16. HEAVILY REOPENED TICKET: 6 reopens (> 5 -> Scarlet Priority Case + Personal Callback) — Aarav Sharma
    buildTicket({
      id: 'SAH-2026-1016',
      userRole: 'Student',
      userName: 'Aarav Sharma',
      userContact: 'aarav.sharma@synthetic.edu',
      regNumber: 'SRO0914820',
      department: 'Examination',
      category: 'Exam forms',
      subQuery: 'Intermediate Exam Form centre change stuck after 6 reopens',
      summary:
        'Examination centre preference change from Bengaluru East to Mysuru reverted 6 times across reopens; urgent manual lock correction required.',
      urgency: 'Urgent',
      urgencyReason: 'Exam form correction within 2 days of 2026-12-20 deadline.',
      level: 4,
      status: 'Reopened',
      createdAtDate: '2026-11-28',
      levelEnteredAtDate: '2026-12-16',
      workingDaysAtLevel: 2,
      totalAgeDays: 20,
      reopenCount: 6,
      priorityCase: true,
      needsPersonalCallback: true,
      remarksAtCurrentLevel: 1,
      followupsAtCurrentLevel: 1,
      totalRemarksUsed: 7,
      mergedCount: 2,
      contactDates: ['2026-12-12', '2026-12-14', '2026-12-16'],
      sentEmailThresholds: [3],
      note: 'Reopened 6 times (> 5 threshold); flagged Priority Case and queued for Personal Callback.',
    }),

    // 17. STORY TICKET #3 & AT REMARKS LIMIT: Member whose Form 2 is not visible because Final marks or article completion is not updated in SSP — CA Rajesh Kulkarni
    buildTicket({
      id: 'SAH-2026-1017',
      userRole: 'Member',
      userName: 'CA Rajesh Kulkarni',
      userContact: 'rajesh.kulkarni@synthetic.org',
      regNumber: 'M518420',
      department: 'IT',
      category: 'SSP profile update',
      subQuery: 'Form 2 not visible — Final marks / articleship not updated in SSP',
      summary:
        'Logged into SSP Student Module for Fresh Membership Enrollment, but Form 2 is not visible because Final both-group marks and articleship completion status are not synced in SSP (also at 2/3 L2 remarks & 7/8 total remarks).',
      level: 2,
      status: 'Forwarded',
      createdAtDate: '2026-12-08',
      levelEnteredAtDate: '2026-12-16',
      workingDaysAtLevel: 2,
      totalAgeDays: 10,
      remarksAtCurrentLevel: 2,
      followupsAtCurrentLevel: 1,
      totalRemarksUsed: 7,
    }),

    // 18. 5 Reopens (1 reopen away from Priority Case trigger)
    buildTicket({
      id: 'SAH-2026-1018',
      userRole: 'Student',
      userName: 'Ishaan Chatterjee',
      userContact: 'ishaan.c@synthetic.edu',
      regNumber: 'ERO0812031',
      department: 'Eastern',
      category: 'Books not delivered',
      subQuery: 'CDS coupon invalid for Final Paper 6 IBS book',
      summary:
        'Final Paper 6 Integrated Business Solutions book coupon showing already redeemed; reopened 5 times.',
      level: 3,
      status: 'Resolved',
      createdAtDate: '2026-12-01',
      workingDaysAtLevel: 1,
      totalAgeDays: 17,
      reopenCount: 5,
      closedAtDate: '2026-12-17',
      closingRemark: 'done',
      remarksAtCurrentLevel: 2,
      totalRemarksUsed: 6,
    }),

    // 19. Examination #3 Open (On Hold)
    buildTicket({
      id: 'SAH-2026-1019',
      userRole: 'Student',
      userName: 'Tanvi Deshpande',
      userContact: 'tanvi.d@synthetic.edu',
      regNumber: 'WRO0944120',
      department: 'Examination',
      category: 'Exam forms',
      subQuery: 'Permanent Exemption (50E) option missing on SSP',
      summary:
        'Exhausted 3 attempts after securing 64 marks in Paper 2 Intermediate; Permanent Exemption option not appearing on SSP before upcoming exam window.',
      level: 2,
      status: 'On Hold',
      createdAtDate: '2026-12-14',
      workingDaysAtLevel: 1,
      totalAgeDays: 4,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 1,
    }),

    // 20. Examination #4 Open (New, Urgent)
    buildTicket({
      id: 'SAH-2026-1020',
      userRole: 'Student',
      userName: 'Harshvardhan Patel',
      userContact: 'harsh.p@synthetic.edu',
      regNumber: 'WRO0887711',
      department: 'Examination',
      category: 'Exam forms',
      subQuery: 'Exam form submit button frozen before deadline',
      summary:
        'Unable to submit Intermediate exam form on SSP before 2026-12-20 closure.',
      urgency: 'Urgent',
      urgencyReason: 'Exam form submission blocked within 2 days of 2026-12-20 deadline.',
      level: 2,
      status: 'New',
      createdAtDate: '2026-12-18',
      workingDaysAtLevel: 0,
      totalAgeDays: 0,
    }),

    // 21. Examination #5 Open (Forwarded)
    buildTicket({
      id: 'SAH-2026-1021',
      userRole: 'Member',
      userName: 'CA Arvind Gopal',
      userContact: 'arvind.gopal@synthetic.org',
      regNumber: 'M498210',
      department: 'Examination',
      category: 'Admit cards',
      subQuery: 'Certified copies of answer books delayed past 30 days',
      summary:
        'Applied for certified copies of evaluated Final answer books via SSP over 32 days ago; copies not yet dispatched.',
      level: 1,
      status: 'Forwarded',
      createdAtDate: '2026-12-16',
      workingDaysAtLevel: 2,
      totalAgeDays: 2,
    }),

    // 22..40 across remaining departments, months (2026-10, 2026-11, 2026-12), statuses
    buildTicket({
      id: 'SAH-2026-1022',
      userRole: 'Student',
      userName: 'Sneha Nair',
      userContact: 'sneha.nair@synthetic.edu',
      regNumber: 'SRO0912345',
      department: 'Southern',
      category: 'Course registration status',
      subQuery: 'Foundation to Intermediate conversion pending',
      summary:
        'Passed Foundation; applied for Intermediate conversion via SSP 6 days ago, photo verification pending.',
      level: 1,
      status: 'New',
      createdAtDate: '2026-12-17',
      workingDaysAtLevel: 1,
      totalAgeDays: 1,
    }),
    buildTicket({
      id: 'SAH-2026-1023',
      userRole: 'Student',
      userName: 'Kunal Bansal',
      userContact: '9810445566',
      regNumber: 'NRO0711902',
      department: 'Central',
      category: 'Articleship forms',
      subQuery: 'Form 109 termination upload signature mismatch',
      summary:
        'Principal digital signature validation failing on Form 109 articleship termination.',
      level: 2,
      status: 'On Hold',
      createdAtDate: '2026-12-09',
      workingDaysAtLevel: 2,
      totalAgeDays: 9,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 3,
    }),
    buildTicket({
      id: 'SAH-2026-1024',
      userRole: 'Student',
      userName: 'Ritu Agarwal',
      userContact: 'ritu.a@synthetic.edu',
      regNumber: 'ERO0654321',
      department: 'Board of Studies - Academic',
      category: 'Scholarship',
      subQuery: 'Scholarship quarterly bank IFSC update',
      summary:
        'Quarterly scholarship instalment bounced due to merged bank IFSC code; updated bank details on SSP.',
      level: 2,
      status: 'Forwarded',
      createdAtDate: '2026-12-11',
      workingDaysAtLevel: 1,
      totalAgeDays: 7,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 2,
    }),
    buildTicket({
      id: 'SAH-2026-1025',
      userRole: 'Member',
      userName: 'CA Manoj Tiwari',
      userContact: 'manoj.tiwari@synthetic.org',
      regNumber: 'M430119',
      department: 'Central',
      category: 'Payment/refund',
      subQuery: 'Annual Membership & COP GST invoice download error',
      summary:
        'Unable to download GST invoice for Associate Membership with COP fee (Rs 5,310/-).',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-11-18',
      workingDaysAtLevel: 2,
      totalAgeDays: 4,
      closedAtDate: '2026-11-22',
      closingRemark:
        'Tax invoice regenerated under Member Billing Ledger on SSP; download enabled via Invoice History tab.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Explains exact resolution and portal path.',
      },
    }),
    buildTicket({
      id: 'SAH-2026-1026',
      userRole: 'Student',
      userName: 'Pranav Kulkarni',
      userContact: 'pranav.k@synthetic.edu',
      regNumber: 'WRO0918822',
      department: 'IT',
      category: 'SSP profile update',
      subQuery: 'International mobile OTP missing on SSP login',
      summary:
        'Student residing outside India not receiving OTP on international mobile number during SSP credential reset.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-11-12',
      workingDaysAtLevel: 1,
      totalAgeDays: 2,
      closedAtDate: '2026-11-14',
      closingRemark:
        'Clarified that OTP is not sent to international mobile numbers and directed OTP to registered email ID as per Member/Student SSP guidelines.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Specific fix documented clearly.',
      },
    }),
    buildTicket({
      id: 'SAH-2026-1027',
      userRole: 'Student',
      userName: 'Aishwarya Menon',
      userContact: 'aish.menon@synthetic.edu',
      regNumber: 'SRO0899101',
      department: 'Southern',
      category: 'Articleship forms',
      subQuery: 'Industrial Training Form 104 stipend certificate',
      summary:
        'Uploaded Industrial Training Form 104 with Rs 15,000/- minimum stipend confirmation; status pending regional verification.',
      level: 1,
      status: 'New',
      createdAtDate: '2026-12-16',
      workingDaysAtLevel: 2,
      totalAgeDays: 2,
    }),
    buildTicket({
      id: 'SAH-2026-1028',
      userRole: 'Student',
      userName: 'Devansh Shah',
      userContact: 'devansh.s@synthetic.edu',
      regNumber: 'WRO0771234',
      department: 'Board of Studies - Operations',
      category: 'Course registration status',
      subQuery: 'ICITSS OC batch seat swap request',
      summary:
        'Requested transfer from morning ICITSS Orientation batch to afternoon batch due to college exam clash.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-10-14',
      workingDaysAtLevel: 3,
      totalAgeDays: 5,
      closedAtDate: '2026-10-19',
      closingRemark:
        'Seat swap approved for Afternoon Batch #OC-412; revised batch acknowledgement generated on the portal.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Provides batch number and portal confirmation.',
      },
    }),
    buildTicket({
      id: 'SAH-2026-1029',
      userRole: 'Student',
      userName: 'Niharika Singh',
      userContact: 'niharika.s@synthetic.edu',
      regNumber: 'NRO0922114',
      department: 'Central',
      category: 'Books not delivered',
      subQuery: 'Wrong syllabus edition books shipped by CDS',
      summary:
        'Received Old Scheme study material instead of Current Scheme Intermediate Module 1 & 2.',
      level: 2,
      status: 'Reopened',
      createdAtDate: '2026-12-06',
      levelEnteredAtDate: '2026-12-15',
      workingDaysAtLevel: 2,
      totalAgeDays: 12,
      reopenCount: 1,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 3,
    }),
    buildTicket({
      id: 'SAH-2026-1030',
      userRole: 'Member',
      userName: 'CA Deepika Verma',
      userContact: 'deepika.v@synthetic.org',
      regNumber: 'M510288',
      department: 'Accounts',
      category: 'Payment/refund',
      subQuery: 'Form 3 Fellowship fee double charge refund',
      summary:
        'Form 3 FCA fellowship fee (Rs 11,210/-) deducted twice on Nov 25; refund UTR number awaited.',
      level: 3,
      status: 'Escalated',
      createdAtDate: '2026-11-28',
      levelEnteredAtDate: '2026-12-14',
      workingDaysAtLevel: 3,
      totalAgeDays: 20,
      remarksAtCurrentLevel: 2,
      totalRemarksUsed: 6,
    }),
    buildTicket({
      id: 'SAH-2026-1031',
      userRole: 'Student',
      userName: 'Yashwant Kumar',
      userContact: 'yashwant.k@synthetic.edu',
      regNumber: 'ERO0711509',
      department: 'Eastern',
      category: 'Course registration status',
      subQuery: 'Final Course registration validity extension',
      summary:
        'Applied for Final Course revalidation fee Rs 500 on SSP; validity date still displays expired.',
      level: 2,
      status: 'Forwarded',
      createdAtDate: '2026-12-11',
      levelEnteredAtDate: '2026-12-16',
      workingDaysAtLevel: 2,
      totalAgeDays: 7,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 2,
    }),
    buildTicket({
      id: 'SAH-2026-1032',
      userRole: 'Student',
      userName: 'Shruti Saxena',
      userContact: 'shruti.s@synthetic.edu',
      regNumber: 'NRO0866001',
      department: 'Board of Studies - Academic',
      category: 'Scholarship',
      subQuery: 'Economically Needy parent interaction verification',
      summary:
        'Submitted Foundation Economically Needy Scholarship (Rs 1,500/month) after parent interaction with Practicing CA.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-10-22',
      workingDaysAtLevel: 1,
      totalAgeDays: 2,
      closedAtDate: '2026-10-24',
      closingRemark:
        'Scholarship application approved following Practicing CA income certificate verification within the 30-day window.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Directly confirms approval and criteria.',
      },
    }),
    buildTicket({
      id: 'SAH-2026-1033',
      userRole: 'Student',
      userName: 'Gaurav Sharma',
      userContact: 'gaurav.sh@synthetic.edu',
      regNumber: 'WRO0905512',
      department: 'IT',
      category: 'SSP profile update',
      subQuery: 'Name correction blocking exam enrolment',
      summary:
        'SSP profile shows middle initial missing compared to Class 12 marksheet, preventing exam enrolment.',
      urgency: 'Urgent',
      urgencyReason: 'SSP correction lock within 3 days of 2026-12-21 cut-off.',
      level: 2,
      status: 'New',
      createdAtDate: '2026-12-18',
      workingDaysAtLevel: 0,
      totalAgeDays: 0,
    }),
    buildTicket({
      id: 'SAH-2026-1034',
      userRole: 'Student',
      userName: 'Bhavna Reddy',
      userContact: 'bhavna.r@synthetic.edu',
      regNumber: 'SRO0833910',
      department: 'Southern',
      category: 'Books not delivered',
      subQuery: 'SPOM Set A & B physical study material query',
      summary:
        'Enquired whether Set A & Set B Self-Paced Online Module books can be ordered on CDS Portal.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-11-05',
      workingDaysAtLevel: 1,
      totalAgeDays: 2,
      closedAtDate: '2026-11-07',
      closingRemark:
        'SPOM Set A and Set B physical books are available on CDS Portal, while Set C and Set D study material is hosted on the ICAI portal.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Clear answer explaining CDS vs online access.',
      },
    }),
    buildTicket({
      id: 'SAH-2026-1035',
      userRole: 'Member',
      userName: 'CA Suresh Menon',
      userContact: 'suresh.m@synthetic.org',
      regNumber: 'M412008',
      department: 'Board of Studies - Operations',
      category: 'Articleship forms',
      subQuery: 'Transfer of articleship Form 109 exceptional reason',
      summary:
        'Second-year articled assistant requesting transfer due to medical relocation of parents; seeking BoS confirmation.',
      level: 2,
      status: 'On Hold',
      createdAtDate: '2026-12-10',
      workingDaysAtLevel: 2,
      totalAgeDays: 8,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 2,
    }),
    buildTicket({
      id: 'SAH-2026-1036',
      userRole: 'Student',
      userName: 'Aditi Joshi',
      userContact: 'aditi.j@synthetic.edu',
      regNumber: 'WRO0966102',
      department: 'Accounts',
      category: 'Payment/refund',
      subQuery: 'BAA Certificate Rs 500 fee double payment',
      summary:
        'Business Accounting Associate (BAA) application fee of Rs 500 debited twice during online submission.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-10-08',
      workingDaysAtLevel: 2,
      totalAgeDays: 3,
      closedAtDate: '2026-10-11',
      closingRemark:
        'Excess BAA certificate fee Rs 500 refunded to original UPI ID under reconciliation batch #REF-881.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Refund amount and batch reference specified.',
      },
    }),
    buildTicket({
      id: 'SAH-2026-1037',
      userRole: 'Student',
      userName: 'Mohit Choudhary',
      userContact: 'mohit.c@synthetic.edu',
      regNumber: 'NRO0911450',
      department: 'Board of Studies - Academic',
      category: 'Course registration status',
      subQuery: 'SPOM Set C & D video lectures access issue',
      summary:
        'Unable to access SPOM Set C International Taxation video lectures using registered SRN.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-11-20',
      workingDaysAtLevel: 1,
      totalAgeDays: 1,
      closedAtDate: '2026-11-21',
      closingRemark:
        'Refreshed SRN entitlement sync on the Self-Paced Online Module portal; video lectures are now unlocked under Student Login.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Clear fix verified.',
      },
    }),
    buildTicket({
      id: 'SAH-2026-1038',
      userRole: 'Student',
      userName: 'Pallavi Deshmukh',
      userContact: 'pallavi.d@synthetic.edu',
      regNumber: 'WRO0840091',
      department: 'Eastern',
      category: 'Scholarship',
      subQuery: 'Half-yearly Conduct & Attendance certificate upload',
      summary:
        'Enquiring about March/September half-yearly Conduct Certificate requirement from Principal for Final Scholarship renewal.',
      level: 1,
      status: 'New',
      createdAtDate: '2026-12-17',
      workingDaysAtLevel: 1,
      totalAgeDays: 1,
    }),
    buildTicket({
      id: 'SAH-2026-1039',
      userRole: 'Member',
      userName: 'CA Vivek Subramanian',
      userContact: 'vivek.s@synthetic.org',
      regNumber: 'M532901',
      department: 'IT',
      category: 'SSP profile update',
      subQuery: 'Form 18 LLP constitution upload after ROC FiLLip',
      summary:
        'Obtained Form 117 LLP name approval (90-day validity) and ROC Form 2 FiLLip; Form 18 submission throwing document upload error.',
      level: 2,
      status: 'Forwarded',
      createdAtDate: '2026-12-13',
      workingDaysAtLevel: 2,
      totalAgeDays: 5,
      remarksAtCurrentLevel: 1,
      totalRemarksUsed: 2,
    }),
    buildTicket({
      id: 'SAH-2026-1040',
      userRole: 'Student',
      userName: 'Rakesh Mahajan',
      userContact: 'rakesh.m@synthetic.edu',
      regNumber: 'NRO0950011',
      department: 'Examination',
      category: 'Exam forms',
      subQuery: 'Duplicate Statement of Marks request status',
      summary:
        'Applied within 2 months of result declaration for free duplicate Statement of Marks lost in speed post transit.',
      level: 1,
      status: 'Resolved',
      createdAtDate: '2026-11-10',
      workingDaysAtLevel: 2,
      totalAgeDays: 3,
      closedAtDate: '2026-11-13',
      closingRemark:
        'Verified result date within 2-month free window; duplicate Statement of Marks dispatched by Speed Post.',
      closingRemarkJudgement: {
        adequate: true,
        method: 'gemini',
        reason: 'Waiver and Speed Post dispatch confirmed.',
      },
    }),
  ];

  // Add 296 bulk synthetic Examination open tickets (status: On Hold) so Examination starts at 301 open tickets (> 300 threshold)
  // Core 40 contains 5 open Examination tickets: SAH-2026-1007, 1016, 1019, 1020, 1021 (1013 & 1040 are Resolved).
  // 5 + 296 = 301 open Examination tickets!
  const examBacklog: Ticket[] = Array.from({ length: 296 }, (_, i) => {
    const seq = String(i + 1).padStart(4, '0');
    const isAdmit = i % 2 === 0;
    const day = String((i % 17) + 1).padStart(2, '0');
    return {
      id: `EXM-2026-${seq}`,
      userRole: 'Student',
      userName: `Candidate ${seq} (Synthetic)`,
      userContact: `cand.${seq}@synthetic.edu`,
      regNumber: `SRO099${seq}`,
      department: 'Examination',
      category: isAdmit ? 'Admit cards' : 'Exam forms',
      subQuery: isAdmit
        ? 'Examination centre verification queue'
        : 'Exam form batch scrutiny hold',
      summary: isAdmit
        ? `Synthetic Examination backlog ticket #${seq}: centre allocation verification queued.`
        : `Synthetic Examination backlog ticket #${seq}: exam form document batch under hold.`,
      source: 'e-Sahayataa',
      assignedAgent: DEPARTMENT_AGENTS.Examination[1],
      urgency: 'Normal',
      urgencyReason: 'Queued under Examination seasonal peak hold.',
      level: 1,
      status: 'On Hold',
      createdAtDate: `2026-12-${day}`,
      levelEnteredAtDate: `2026-12-${day}`,
      workingDaysAtLevel: 0,
      totalAgeDays: 18 - ((i % 17) + 1),
      overdueAtFinalLevel: false,
      reopenCount: 0,
      priorityCase: false,
      needsPersonalCallback: false,
      remarksAtCurrentLevel: 0,
      followupsAtCurrentLevel: 0,
      totalRemarksUsed: 0,
      mergedCount: 0,
      contactDates: [`2026-12-${day}`],
      sentEmailThresholds: [],
      isBulkBacklog: true,
      escalationHistory: [
        {
          id: `ev-exm-${seq}`,
          date: `2026-12-${day}`,
          type: 'Created',
          toLevel: 1,
          channel: 'e-Sahayataa',
          actor: 'Batch Intake',
          note: 'Queued in Examination backlog via e-Sahayataa (On Hold).',
        },
      ],
    };
  });

  return [...core40, ...examBacklog];
}

export function createSeededCallbacks(): CallbackTask[] {
  return [
    {
      id: 'CB-1016',
      ticketId: 'SAH-2026-1016',
      userName: 'Aarav Sharma',
      userRole: 'Student',
      userContact: 'aarav.sharma@synthetic.edu',
      regNumber: 'SRO0914820',
      department: 'Examination',
      category: 'Exam forms',
      assignedOfficer: DEPARTMENT_AGENTS.Examination[4],
      level: 4,
      reason: 'Priority case: reopened 6 times (> 5 threshold)',
      createdAtDate: '2026-12-16',
      status: 'Pending',
    },
  ];
}

export function createSeededOutbox(): OutboxEmail[] {
  return [
    {
      id: 'mail-seed-1009-3',
      sentAtDate: '2026-12-14',
      ticketId: 'SAH-2026-1009',
      threshold: 3,
      kind: 'RepeatContactAlert',
      toDepartment: 'IT',
      toRecipient: 'Shreya Kapoor (SSP Coordinator)',
      level: 2,
      recipientRole: 'Department coordinator',
      subject: '[Repeat Contact Alert - 3 Contacts] SAH-2026-1009: SSP Profile Update Lock',
      body: 'Student Siddharth Joshi (WRO0901122) has contacted the support centre 3 times within 7 days regarding an SSP profile update lock preventing mobile/email OTP verification before the 2026-12-21 correction window. Prior troubleshooting at L2 included clearing OTP cache; backend lock clearance is pending.',
      contactCount7d: 3,
    },
    {
      id: 'mail-seed-1016-priority',
      sentAtDate: '2026-12-16',
      ticketId: 'SAH-2026-1016',
      kind: 'PriorityCallbackUserEmail',
      toDepartment: 'Examination',
      toRecipient: 'aarav.sharma@synthetic.edu',
      level: 4,
      recipientRole: 'Student',
      subject: 'Priority Support & Personal Callback Scheduled — SAH-2026-1016',
      body: 'Dear Aarav Sharma, we sincerely acknowledge that your Intermediate Exam Form centre change grievance (SAH-2026-1016) has been reopened 6 times without permanent resolution. Your case has been marked Priority Case and Controller / Secretary BoS (Level 4) will personally call you on your registered contact to complete the centre correction before the exam window closes.',
    },
    {
      id: 'mail-seed-dept-exam-301',
      sentAtDate: '2026-12-18',
      ticketId: 'DEPT-EXAMINATION',
      kind: 'DepartmentLoadAlert',
      toDepartment: 'Examination',
      toRecipient: 'Head of Examination Dept (L3) & Controller / Secretary BoS (L4)',
      level: 3,
      recipientRole: 'L3 Head of Department & L4 Office',
      subject: '[Department Load Alert] Examination exceeded 300 open tickets (301 open)',
      body: 'Automated Load Alert: Examination currently has 301 open tickets, exceeding the configured threshold of 300 open tickets. Immediate L3 Head of Department and L4 Secretary / Chairperson BoS capacity intervention is requested. This alert will re-arm once open Examination tickets fall to 300 or below.',
    },
  ];
}

export function createSeededUnansweredQuestions(): UnansweredQuestion[] {
  return [
    {
      id: 'UQ-1001',
      question:
        'Can a student appearing in CA Final apply for an international exam centre outside India in Dubai or Kathmandu and what is the exact fee?',
      normalizedKey: 'international exam centre outside india dubai kathmandu exact fee',
      language: 'English',
      askedByRole: 'Student',
      count: 4,
      firstAskedDate: '2026-12-14',
      lastAskedDate: '2026-12-17',
      status: 'Open',
    },
    {
      id: 'UQ-1002',
      question:
        'Mera Intermediate SPOM Set C exam slot booking portal par error dikha raha hai, slot reschedule rules kya hain?',
      normalizedKey: 'intermediate spom set c exam slot booking reschedule rules',
      language: 'Hinglish',
      askedByRole: 'Student',
      count: 2,
      firstAskedDate: '2026-12-16',
      lastAskedDate: '2026-12-18',
      status: 'Open',
    },
    {
      id: 'UQ-1003',
      question:
        'What is the exact penalty/fee for delayed filing of Form 18 after 90 days of LLP name approval?',
      normalizedKey: 'exact penalty fee delayed filing form 18 after 90 days llp name approval',
      language: 'English',
      askedByRole: 'Member',
      count: 3,
      firstAskedDate: '2026-12-15',
      lastAskedDate: '2026-12-18',
      status: 'Open',
    },
  ];
}
