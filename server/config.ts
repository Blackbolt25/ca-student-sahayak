import type {
  DepartmentName,
  EscalationConfig,
  FaqCategory,
  TicketCategory,
  TicketLevel,
  TicketSource,
} from '../shared/types.ts';

export const DEPARTMENTS: DepartmentName[] = [
  'Board of Studies - Academic',
  'Board of Studies - Operations',
  'Examination',
  'Central',
  'Southern',
  'Eastern',
  'Accounts',
  'IT',
];

export const TICKET_CATEGORIES: TicketCategory[] = [
  'Course registration status',
  'Books not delivered',
  'SSP profile update',
  'Scholarship',
  'Articleship forms',
  'Admit cards',
  'Payment/refund',
  'Exam forms',
];

export const TICKET_SOURCES: TicketSource[] = ['e-Sahayataa'];

export const FAQ_CATEGORIES: FaqCategory[] = [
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

export const PROSPECTUS_LIVE_URL =
  'https://resource.cdn.icai.org/75086bos60514-icai-prospectus-new.pdf';

export const PROSPECTUS_LOCAL_PATH =
  '/assets/aistudio/75086bos60514-icai-prospectus-new_9b839cf0.pdf';

export const DEFAULT_FAQ_LINKS: Record<FaqCategory, string> = {
  'CA Course': '/assets/aistudio/FAQs_on_CA_Course_c6ce144e.pdf',
  Examinations: '/assets/aistudio/FAQs-on-Examinations-07-10-2026_1b9648b0.pdf',
  Membership: '/assets/aistudio/Members-Related-Faqs_9b656b1a.pdf',
  Firms: '/assets/aistudio/firms-FAQs_9056c61c.pdf',
  Scholarship: '/assets/aistudio/Scholarship-FAQ_64eb60a2.pdf',
  'Digital Learning Hub': '/assets/aistudio/DIGITAL_LEARNING_HUB_112dabcc.pdf',
  'Campus Placement':
    '/assets/aistudio/FAQ-Campus-Placement-Prg_August-September-2026_8dfd7503.pdf',
  SPOM: '/assets/aistudio/SPOM-FAQ_98aab369.pdf',
  'Study Material': '/assets/aistudio/STUDY_MATERIAL-FAQ_6271e0b8.pdf',
};

export const CATEGORY_TO_DEPARTMENT: Record<TicketCategory, DepartmentName> = {
  'Course registration status': 'Board of Studies - Operations',
  'Books not delivered': 'Central',
  'SSP profile update': 'IT',
  Scholarship: 'Board of Studies - Academic',
  'Articleship forms': 'Board of Studies - Operations',
  'Admit cards': 'Examination',
  'Payment/refund': 'Accounts',
  'Exam forms': 'Examination',
};

export const DEPARTMENT_AGENTS: Record<DepartmentName, Record<TicketLevel, string>> = {
  'Board of Studies - Academic': {
    1: 'Agent Kavita Deshpande',
    2: 'Dr. Ramesh Bansal (Coordinator)',
    3: 'Joint Director BoS (Academic)',
    4: 'Chairperson BoS',
  },
  'Board of Studies - Operations': {
    1: 'Agent Rohan Nair',
    2: 'Sunita Menon (Coordinator)',
    3: 'Joint Director BoS (Operations)',
    4: 'Secretary BoS',
  },
  Examination: {
    1: 'Agent Manish Tiwari',
    2: 'Anjali Verma (Exam Coordinator)',
    3: 'Head of Examination Dept',
    4: 'Controller / Secretary BoS',
  },
  Central: {
    1: 'Agent Deepak Gupta',
    2: 'Prakash Jain (Central Coordinator)',
    3: 'Regional Head - Central',
    4: 'Secretary BoS',
  },
  Southern: {
    1: 'Agent Lakshmi Narayanan',
    2: 'Karthik Subramanian (Coordinator)',
    3: 'Regional Head - Southern',
    4: 'Secretary BoS',
  },
  Eastern: {
    1: 'Agent Sourav Chatterjee',
    2: 'Debashis Sen (Coordinator)',
    3: 'Regional Head - Eastern',
    4: 'Secretary BoS',
  },
  Accounts: {
    1: 'Agent Neha Kulkarni',
    2: 'Vikram Sethi (Finance Coordinator)',
    3: 'Head of Accounts & Reconciliation',
    4: 'Secretary BoS',
  },
  IT: {
    1: 'Agent Arjun Mehta',
    2: 'Shreya Kapoor (SSP Coordinator)',
    3: 'Head of IT & SSP Systems',
    4: 'Secretary BoS',
  },
};

export const INITIAL_ESCALATION_CONFIG: EscalationConfig = {
  helplineNumber: '99975 99975',
  prospectusUrl: PROSPECTUS_LIVE_URL,
  faqLinks: { ...DEFAULT_FAQ_LINKS },
  roleNames: {
    1: 'Call Sahayata agent',
    2: 'Department coordinator',
    3: 'Head of department / Joint Director BoS',
    4: 'Secretary / Chairperson BoS',
  },
  standardSlaWorkingDays: 4,
  urgentSlaWorkingDays: 1,
  finalLevelOverdueWorkingDays: 4,
  reopenCoolingCalendarDays: 5,
  inadequateRemarkMinWords: 15,
  repeatContactWindowDays: 7,
  repeatContactThresholds: [3, 6],
  maxReopensBeforePriority: 5,
  maxRemarksPerLevel: 3,
  maxFollowupsPerLevel: 2,
  maxTotalRemarks: 8,
  departmentLoadThreshold: 300,
  deadlines: [
    {
      id: 'dl-exam-form-jan27',
      label: 'CA Foundation / Intermediate Exam Form Late-Fee Window',
      category: 'Exam forms',
      deadlineDate: '2026-12-20',
      urgentWindowDays: 5,
      notes: 'Synthetic prototype window: exam form submission errors within 5 days of closure are marked Urgent.',
    },
    {
      id: 'dl-payment-jan27',
      label: 'Exam Fee Payment Gateway Reconciliation Cut-off',
      category: 'Payment/refund',
      deadlineDate: '2026-12-20',
      urgentWindowDays: 5,
      notes: 'Synthetic prototype window: failed payment near exam form deadline is marked Urgent.',
    },
    {
      id: 'dl-admit-card-jan27',
      label: 'CA Foundation & Final Admit Card Verification Window',
      category: 'Admit cards',
      deadlineDate: '2026-12-22',
      urgentWindowDays: 7,
      notes: 'Synthetic prototype window: missing or erroneous admit cards within 7 days of exam date are marked Urgent.',
    },
    {
      id: 'dl-ssp-correction',
      label: 'SSP Profile Photo / Signature Correction Window',
      category: 'SSP profile update',
      deadlineDate: '2026-12-21',
      urgentWindowDays: 4,
      notes: 'Synthetic prototype window: profile lock issues during correction window are marked Urgent.',
    },
    {
      id: 'dl-articleship-form102',
      label: 'Articleship Form 102/103 Condonation Cut-off',
      category: 'Articleship forms',
      deadlineDate: '2026-12-31',
      urgentWindowDays: 3,
      notes: 'Synthetic prototype window: Form 102/103 submission within 3 days of monthly cut-off.',
    },
  ],
};

export const INITIAL_SIM_DATE = '2026-12-18';
