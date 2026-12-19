import type {
  FaqEntry,
  MemberTopicGuide,
  StageChecklistItem,
  StudentStage,
} from '../shared/types.ts';

export const SEEDED_FAQS: FaqEntry[] = [
  // ===================== CA COURSE (Updated 29th July 2026) =====================
  {
    id: 'faq-course-1',
    category: 'CA Course',
    section: 'Section 1: General FAQs',
    questionRef: 'Q 1.1 – Q 1.3',
    question: 'When was the current Scheme of Education and Training launched and how do students register?',
    answer:
      'The current Scheme of Education and Training was launched on 1st July, 2023. It has three levels — Foundation, Intermediate, and Final — including Self-Paced Online Modules (SPOM). Students register for Foundation, Intermediate, or Final through the Self Service Portal (SSP) at https://eservices.icai.org/. For academic queries, students can write to Board of Studies(A) at bos@icai.in or bosnoida@icai.in.',
    lastUpdated: '29th July 2026',
    sourceLabel: 'FAQ – CA Course, Q 1.1–1.4 (updated 29th July 2026)',
  },
  {
    id: 'faq-course-2',
    category: 'CA Course',
    section: 'Section 2: Foundation Course',
    questionRef: 'Q 2.1 – Q 2.6',
    question: 'What is the eligibility, fee, and registration cut-off for the Foundation Course?',
    answer:
      'Candidates may register after passing Class 10th from a recognized Board, though their first Foundation Examination attempt is only after appearing in the Class 12th examination. The registration fee is Rs. 9,000/- (inclusive of Prospectus, Study Material, and Student Journal for 1 year). To satisfy the 4-month study period, register on or before 1st January (for May exam), 1st May (for September exam), or 1st September of the previous year (for January exam).',
    lastUpdated: '29th July 2026',
    sourceLabel: 'FAQ – CA Course, Q 2.1–2.6 (updated 29th July 2026)',
  },
  {
    id: 'faq-course-3',
    category: 'CA Course',
    section: 'Section 2: Foundation Course',
    questionRef: 'Q 2.8 – Q 2.15',
    question: 'What are the Foundation papers, negative marking, passing criteria, and registration validity?',
    answer:
      'There are 4 papers of 100 marks each: Paper 1 Accounting & Paper 2 Business Laws (descriptive); Paper 3 Quantitative Aptitude & Paper 4 Business Economics (objective, with 0.25 negative marking for each wrong answer). Passing requires at least 40% marks in each paper and 50% in aggregate at one sitting. Registration is valid for 4 years from the first eligible attempt, and revalidation is not permitted at the Foundation level.',
    lastUpdated: '29th July 2026',
    sourceLabel: 'FAQ – CA Course, Q 2.8–2.15 (updated 29th July 2026)',
  },
  {
    id: 'faq-course-4',
    category: 'CA Course',
    section: 'Section 3: Intermediate Course',
    questionRef: 'Q 3.1 – Q 3.10',
    question: 'How do I register for Intermediate via Foundation or Direct Entry Route, and what is the fee?',
    answer:
      'Candidates register via Foundation Route (after passing Foundation) or Direct Entry Route (Commerce Graduates/Post-Graduates with minimum 55% marks, Non-Commerce Graduates/Post-Graduates with minimum 60% marks, or Intermediate passed candidates of ICSI/ICMAI). Final-year graduates/post-graduates can register provisionally and submit marksheets within 6 months of final exam appearance. Registration fee is Rs. 18,000/- for both groups (candidates cannot register for a single group). Minimum 8 months study period applies before the 1st day of the exam month.',
    lastUpdated: '29th July 2026',
    sourceLabel: 'FAQ – CA Course, Q 3.1–3.10 (updated 29th July 2026)',
  },
  {
    id: 'faq-course-5',
    category: 'CA Course',
    section: 'Section 3 & 4: Intermediate & Final Exams',
    questionRef: 'Q 3.16 – Q 3.20 & Q 4.1 – Q 4.12',
    question: 'What are the Intermediate & Final exam patterns, fees, and registration validities?',
    answer:
      'Both Intermediate (6 papers) and Final (6 papers) have 30% case-scenario/case-study MCQs and 70% descriptive questions with NO negative marking in MCQs. Passing requires 40% in each paper and 50% aggregate. Final Course registration fee is Rs. 22,000/- (both groups). Intermediate registration is valid for 5 years (revalidated once for 5 years with Rs. 400/- fee). Final registration is valid for 10 years (revalidated every 10 years with Rs. 500/- fee). Final Paper 6 (Integrated Business Solutions) is open book; other 5 papers are closed book.',
    lastUpdated: '29th July 2026',
    sourceLabel: 'FAQ – CA Course, Q 3.16–4.12 (updated 29th July 2026)',
  },
  {
    id: 'faq-course-6',
    category: 'CA Course',
    section: 'Section 5 & 6: Practical Training & ICITSS',
    questionRef: 'Q 5.1 – Q 6.3',
    question: 'When does Practical Training (Articleship) start, what is the stipend, leave limit, and ICITSS timing?',
    answer:
      'After passing both groups of Intermediate and completing 4 weeks of ICITSS (OC + ITT), a student can commence 2 years of Practical Training. Industrial Training (9 to 12 months) is permitted in the last part of the 2-year period, with a minimum stipend of Rs. 15,000/- per month. Permissible leave is 12 leaves per year. Under the Current Scheme (notification dated 25th June 2026), minimum monthly stipend for 2-year Articleship is: Rs. 5,000/- (Yr 1) / Rs. 6,000/- (Yr 2) for cities >=20 lakhs; Rs. 4,000/- / Rs. 5,000/- for 5–20 lakhs; Rs. 3,000/- / Rs. 4,000/- for <5 lakhs. Advanced ICITSS (4 weeks) is completed after Practical Training and before Final Exam.',
    lastUpdated: '29th July 2026',
    sourceLabel: 'FAQ – CA Course, Q 5.1–6.3 (updated 29th July 2026)',
  },
  {
    id: 'faq-course-7',
    category: 'CA Course',
    section: 'Section 7 & 8: SPOM & BAA',
    questionRef: 'Q 7.1 – Q 8.1',
    question: 'What are Self-Paced Online Modules (SPOM) and how do I qualify them?',
    answer:
      'There are 4 SPOM sets: Set A (Corporate & Economic Laws) and Set B (Strategic Cost & Performance Management) are mandatory (expert knowledge); Set C (choose 1 of 10 electives) and Set D (choose 1 of 4 multidisciplinary subjects) require working knowledge. No separate registration fee is payable at Final registration. Qualifying requires at least 50% marks per module with no negative marking and no restriction on attempts. SPOM marks are not aggregated with Final exam marks. Students who pass Intermediate, complete Practical Training, AICITSS, and applicable SPOM can apply for Business Accounting Associate (BAA) certificate.',
    lastUpdated: '29th July 2026',
    sourceLabel: 'FAQ – CA Course, Q 7.1–8.1 (updated 29th July 2026)',
  },

  // ===================== EXAMINATIONS (Updated 6th October 2026) =====================
  {
    id: 'faq-exam-1',
    category: 'Examinations',
    section: 'Verification of Marks',
    questionRef: 'Q1 – Q8',
    question: 'How do I apply for Verification of Marks, what is the fee, and when are fees refunded?',
    answer:
      'Apply online from your SSP dashboard within 1 month from the date of declaration of results under Regulation 39(4). Fees are Rs. 50/- per paper subject to a maximum of Rs. 100/- for Final, Intermediate, or Units (Rs. 500/- for ISA, DIRM, INTT-AT). Revaluation is NOT permitted, only checking unvalued answers, totaling errors, cover-page discrepancy, and handwriting consistency. Outcome usually takes about 4 weeks. If marks increase/change, the verification fee (and next-exam fee if you pass due to verification) is refunded automatically.',
    lastUpdated: '6th October 2026',
    sourceLabel: 'FAQ – Examinations, Q1–Q8 (updated 6th October 2026)',
  },
  {
    id: 'faq-exam-2',
    category: 'Examinations',
    section: 'Verification & Double Fee Deduction',
    questionRef: 'Q14 – Q16 & Q26',
    question: 'What should I do if verification/certified copy fees are deducted twice or transaction shows "Not successful"?',
    answer:
      'If the screen shows "Not successful" or Control Number is blank/zero, the application was not received and will not be processed; failed transaction amounts are credited back within 30 days after the verification window closes. If verification fees were deducted more than once (double deduction), multiple payments are automatically identified and refunded within 21 days of the last date for submission. If not received within 21 days, write within 30 days from the last submission date with bank/credit card statement evidence.',
    lastUpdated: '6th October 2026',
    sourceLabel: 'FAQ – Examinations, Q14–Q16 & Q26 (updated 6th October 2026)',
  },
  {
    id: 'faq-exam-3',
    category: 'Examinations',
    section: 'Certified Copies of Answer Books',
    questionRef: 'Q18 – Q24',
    question: 'How do I apply for Certified Copies of evaluated answer books and do I need a separate verification request?',
    answer:
      'Apply online at https://eservices.icai.org/ within 30 days of result declaration (no late fee option; PQC candidates use isaat.icaiexam.icai.org or pqc.icaiexam.icai.org at Rs. 100/- for ISA-AT and Rs. 500/- per book for INTT/IRM). ICAI strives to provide copies within 30 days. Suo motu verification under Regulation 39(4) is automatically performed before dispatching copies, so you do NOT need a separate verification application. Note: fees paid for certified copies are never refundable even if marks are revised.',
    lastUpdated: '6th October 2026',
    sourceLabel: 'FAQ – Examinations, Q18–Q24 (updated 6th October 2026)',
  },
  {
    id: 'faq-exam-4',
    category: 'Examinations',
    section: 'Exemption in a Paper(s) & Permanent Exemption (PE)',
    questionRef: 'Q30 – Q46',
    question: 'What are the rules for Paper Exemption (60%+) and Permanent Exemption (PE)?',
    answer:
      'You must appear in ALL papers of a Group/Unit, fail the Group/Unit, and secure 60% or more in one or more papers. The exemption ("#") carries forward automatically ("E") for the next 3 immediate following exams (irrespective of whether you appear). Note: only a candidate appearing in all papers without carry-forward exemption can qualify for a Rank (Q38). Upon exhausting the 3 attempts (for exemptions from May 2022 onwards), you get ONE chance on SSP to make it a Permanent Exemption ("50E"), after which you must score at least 50% in each remaining paper of that group to pass (you may surrender PE to re-appear).',
    lastUpdated: '6th October 2026',
    sourceLabel: 'FAQ – Examinations, Q30–Q46 (updated 6th October 2026)',
  },
  {
    id: 'faq-exam-5',
    category: 'Examinations',
    section: 'Unit Scheme of Intermediate Examination',
    questionRef: 'Q63 – Q74',
    question: 'Who is eligible for the Intermediate Unit Scheme and are May 2024+ single-group passers covered?',
    answer:
      'The Unit Scheme is ONLY for candidates who passed one group under erstwhile Intermediate (Nov 1994+), PE II, PCE, IPCE/Intermediate(IPC), or Regulation 28G(4) (May 2018 to Nov 2023) and converted to the New Scheme via SSP. Candidates who passed one group in May 2024 onwards are NOT eligible for the Unit Scheme — they simply appear for the remaining Group. Passing a Unit requires 40% in each paper and 50% aggregate in one sitting (40% if the Unit has a single paper).',
    lastUpdated: '6th October 2026',
    sourceLabel: 'FAQ – Examinations, Q63–Q74 (updated 6th October 2026)',
  },
  {
    id: 'faq-exam-6',
    category: 'Examinations',
    section: 'Statement of Marks, Pass Certificates & BAA',
    questionRef: 'Q47 – Q62 & Q86 – Q100',
    question: 'When are Statement of Marks and Pass Certificates dispatched, and what is the BAA exit route fee?',
    answer:
      'Statement of Marks is sent free of cost within ~4 weeks (speed post if passed/exempted; ordinary post if unsuccessful); report non-receipt within 2 months to dms_examhelpline@icai.in (Final), exam.dmsinter@icai.in (Inter), or exam.dmsfoundation@icai.in (Foundation). Pass Certificates are issued free within ~60 days ONLY after passing BOTH groups of Inter/Final (not for Foundation or single group). Under Reg 40A, students completing Inter (both groups), Practical Training, AICITSS, and 4 SPOMs can apply for Business Accounting Associate (BAA) Certificate for Rs. 500/- (Indian candidates). ATC scheme is discontinued.',
    lastUpdated: '6th October 2026',
    sourceLabel: 'FAQ – Examinations, Q47–Q62 & Q86–Q100 (updated 6th October 2026)',
  },

  // ===================== MEMBERSHIP (Updated 26th May 2026) =====================
  {
    id: 'faq-member-1',
    category: 'Membership',
    section: 'Section 1: Creating Login Credentials in SSP',
    questionRef: 'Sec 1, Q.1 – Q.7',
    question: 'My SSP registration details validated, but OTP is not arriving on my mobile or email. What should I do?',
    answer:
      'Verify your unique Student Regn. No. (e.g., CRO0111111) or 6-digit Membership No. and Date of Birth. If OTP does not arrive on your mobile number, check your registered E-mail ID (international mobile numbers do not receive SMS OTP; OTP is sent only to registered email). If OTP has not arrived in either mobile or email after considerable time, send an email to hossp@icai.in. Once the credential form is complete, login ID credentials arrive on the same working day (or next working day if holiday).',
    lastUpdated: '26th May 2026',
    sourceLabel: 'FAQ – Membership, Sec 1 Q.1–Q.7 (updated 26th May 2026)',
  },
  {
    id: 'faq-member-2',
    category: 'Membership',
    section: 'Section 2: Form 2 (Membership Enrollment)',
    questionRef: 'Sec 2, Q.1 – Q.7',
    question: 'Why is Form 2 not visible in my SSP Student Module and what is the enrollment fee?',
    answer:
      'Form 2 (Associate Membership) requires passing both groups of Final, completing 2/3 years articles training, passing AICITSS, Advance ITT online test, and SPMT test. Form 2 fee is Rs. 4,130/- without COP and Rs. 7,670/- with COP (Rs. 590/- discount if E-Journal is opted). If Form 2 is NOT visible in Fresh Membership Enrollment tab, either: (1) Articles training completion is not completed/updated in SSP, or (2) Final both-group marks are not updated in SSP. Raise a help desk ticket in SSP Portal for updation. Once submitted, Form 2 normally takes 2–3 days to process.',
    lastUpdated: '26th May 2026',
    sourceLabel: 'FAQ – Membership, Sec 2 Q.1–Q.11 (updated 26th May 2026)',
  },
  {
    id: 'faq-member-3',
    category: 'Membership',
    section: 'Section 3 & 5: Grant of COP (Form 6) & Fellowship (Form 3)',
    questionRef: 'Sec 3 & Sec 5',
    question: 'How do I apply for Certificate of Practice (Form 6) or Fellowship (Form 3), and what are the fees?',
    answer:
      'Form 6 (Grant of COP) is available in SSP Member Module > Member Functions > Other Forms; fee is Rs. 3,540/- for Associate and Rs. 4,720/- for Fellow (Part-Time COP if in full-time employment/paid assistant in CA firm; Full-Time COP otherwise). No separate COP number is issued. Form 3 (Fellow Membership) requires 5 continuous years of practice/employment and continuous membership; fee is Rs. 6,490/- (non-COP) or Rs. 11,210/- (with COP), with Rs. 590/- E-Journal discount. Physical certificates normally take 1–2 months.',
    lastUpdated: '26th May 2026',
    sourceLabel: 'FAQ – Membership, Sec 3 & Sec 5 (updated 26th May 2026)',
  },
  {
    id: 'faq-member-4',
    category: 'Membership',
    section: 'Section 4, 6, 7 & 11: Employment, Restoration, Surrender & Annual Fees',
    questionRef: 'Sec 4, Sec 6, Sec 7 & Sec 11',
    question: 'What are the Annual Membership/COP fees and rules for Restoration (Form 9 / Form 101) or Surrender?',
    answer:
      'For members below 60 years (as on 1 April) without COP: Associate Rs. 1,770/- (1500+18% GST), Fellow Rs. 3,540/-. With COP: Associate Rs. 5,310/-, Fellow Rs. 8,260/-. Senior citizens (>=60, non-COP): Associate Rs. 1,298/-, Fellow Rs. 2,714/-. E-Journal discount is Rs. 590/-. Advance payment allowed up to 10 years (1+9). Restore membership via Form 9; restore cancelled COP (for non-payment) before 31st March via Form 101. Surrender COP between 1st–30th April to cancel COP without COP fee (annual membership fee still payable). Update employment (Reg 190A) in Member Functions (not allowed during Full-time COP).',
    lastUpdated: '26th May 2026',
    sourceLabel: 'FAQ – Membership, Sec 4, 6, 7 & 11 (updated 26th May 2026)',
  },

  // ===================== FIRMS (Q1-Q21: 22nd July 2026 | Slides p.7-20: 19th July 2024) =====================
  {
    id: 'faq-firms-1',
    category: 'Firms',
    section: 'Form 117 & Partner OTP Validation',
    questionRef: 'Q1, Q2, Q13, Q18',
    question: 'Why is our Firm Name Approval (Form 117) stuck before moving to Regional Office (RO), and how do partners validate OTP?',
    answer:
      'The H.O. In-charge submits Form 117 under Firm Function > Firm New Application > FIRM NAME APPROVAL (FORM 117). For a partnership firm, LLP, MCS (Form G), or Network (Form A), ALL partners must validate OTP from their individual SSP logins under Firm Function > Submitted application > Form 117 folder > select/click text box > FRN Search > Eye icon > Pending > Validate OTP. Until all partners validate OTP, the application status stays Pending OTP Declaration and does NOT move to RO dashboard. To cancel Form 117 after OTP validation, email sspfirmsro@icai.in & fna@icai.in.',
    lastUpdated: '22nd July 2026',
    sourceLabel: 'FAQ – Firms, Q1–Q2 & Q13–Q18 (updated 22nd July 2026)',
  },
  {
    id: 'faq-firms-2',
    category: 'Firms',
    section: 'LLP, MCS, Processing Time & Validity',
    questionRef: 'Q3 – Q6, Q14, Q19 – Q21',
    question: 'How long does Form 117 approval take, how long is a firm name valid, and can we apply directly on ROC for LLP/MCS?',
    answer:
      'ICAI office normally takes 2 working days to process Form 117 after all partner OTPs are validated. Firm name approval is valid for 30 days for a normal CA firm and 90 days for an LLP firm from issuance of approval letter. No — for both LLP and MCS, you MUST obtain ICAI name approval and M&SS Directorate NOC first before applying on ROC (choose "NEW" at ROC for new LLP via FiLLip Form 2, or "CONVERSION" for converting CA firm via Form 17 + FiLLip Form 2), then submit Form 18 in SSP. Family member name (Father/Mother/Son/Daughter/Spouse) is permissible only after exhausting all own-name combinations.',
    lastUpdated: '22nd July 2026',
    sourceLabel: 'FAQ – Firms, Q3–Q6, Q14, Q19–Q21 (updated 22nd July 2026)',
  },
  {
    id: 'faq-firms-3',
    category: 'Firms',
    section: 'Firm Constitution (Form 18), Merger, Demerger & Condonation (Slides p.7–20)',
    questionRef: 'Slides PDF p.9–18',
    question: 'What are the rules and condonation fees for Firm Constitution (Form 18), Merger/Demerger (MDG 1/2), Closure, and Address Proofs?',
    answer:
      'Form 18 must be submitted by the same member who obtained Form 117 name approval (no changes allowed). Condonation slabs: within 30 days — Nil; 31–60 days — Rs. 500+GST; 61–180 days — Rs. 1,000+GST; 181–365 days — Rs. 2,000+GST; >365 days — Rs. 10,000+GST (requires CA-attested Balance Sheet/P&L, ITR, MEF, and affidavit). Note: NO condonation is allowed for Merger, Demerger, Sole Practice Constitution, or Sole Practice Closure (must be within 30 days). Valid address proofs: Electricity/Water/Gas bill or Bank Statement <=3 months old, Property Tax Receipt, valid Stamp-Paper Rent Agreement, or GST Certificate. This section was last updated in July 2024; please confirm on icai.org.',
    lastUpdated: '19th July 2024',
    isJuly2024Slides: true,
    sourceLabel: 'FAQ – Firms, Slides PDF p.9–18 (updated 19th July 2024)',
  },

  // ===================== SCHOLARSHIP (Updated 15th May 2026) =====================
  {
    id: 'faq-scholar-1',
    category: 'Scholarship',
    section: 'Merit & Economically Needy Scholarship Amounts',
    questionRef: 'Scholarship Scheme Table (p.1)',
    question: 'What are the revised CA Student Scholarship amounts and income eligibility criteria?',
    answer:
      'Effective January 2026 quarter selection: (1) Merit Award (Final): Rs. 5,000/month for Inter Rank 1st–10th who register for Final & commence Articleship (up to 24 months or remaining Articleship). (2) Merit-based Economically Needy (Final): Rs. 4,000/month for Inter Rank 11th–50th with parents’ annual income <= Rs. 5,00,000/-. (3) Economically Needy (Final): Rs. 2,500/month (articleship commenced, parents’ income <= Rs. 5,00,000/-). (4) Economically Needy (Intermediate): Rs. 2,500/month for 8 months (+3m if ICITSS completed in first 8m, +3m if one Group passed within 12m), parents’ income <= Rs. 5,00,000/-. (5) Economically Needy (Foundation): Rs. 1,500/month for 4 months, parents’ income <= Rs. 5,00,000/-. Contact: 0120-3045914 / bosscholarship@icai.in.',
    lastUpdated: '15th May 2026',
    sourceLabel: 'FAQ – Scholarship, Scheme Table p.1 (updated 15th May 2026)',
  },
  {
    id: 'faq-scholar-2',
    category: 'Scholarship',
    section: '30-Day Approval Validity, Quarterly Selection & Disbursement',
    questionRef: 'Question 1 – Question 7',
    question: 'Why did my scholarship application lapse, and how do Principal / Practicing CA approvals & quarterly disbursements work?',
    answer:
      'After you submit the scholarship form on SSP, it MUST be approved within 30 days by your Principal (for Final students undergoing Articleship) or a Practicing CA (for Foundation/Intermediate students), including a mandatory parent interaction meeting to verify income documents. If NOT approved within 30 days, the application automatically lapses and you must submit a fresh application on SSP. Selections run quarterly: Jan–Mar apps granted in April; Apr–Jun in July; Jul–Sep in October; Oct–Dec in January. Subsequent instalments require half-yearly Conduct & Attendance/Recommendation Certificates (March & September) and active bank/IFSC details on SSP.',
    lastUpdated: '15th May 2026',
    sourceLabel: 'FAQ – Scholarship, Q1–Q7 (updated 15th May 2026)',
  },

  // ===================== DIGITAL LEARNING HUB (Updated 3rd June 2026) =====================
  {
    id: 'faq-dlh-1',
    category: 'Digital Learning Hub',
    section: 'Access, Device Requirements & Proctored Assessments',
    questionRef: 'Q1–Q19, Q68, Q94, Q103–Q104',
    question: 'How do I log in to Digital Learning Hub (DLH), and what are the laptop/browser & proctoring rules for assessments?',
    answer:
      'Access DLH at https://learning.icai.org using mandatory SSP login (SRN/MRN@icai.org + SSP password). Mobile/tablet devices can browse and view content, but Laptop/Desktop ONLY is mandatory for Assessments (min 1024 x 720 resolution, Chrome/Firefox [best compatibility]/Edge, pop-ups & cookies enabled, 100% zoom, webcam if face-auth enabled, min 2 Mbps internet or 1 Mbps broadband for Zoom courses). Face-registered courses time out after 30 minutes away from webcam/idle (re-verify face to resume). Minimizing, toggling tabs/windows, pressing special keys, exiting, or refreshing the assessment console locks and auto-submits the exam; contact the course administrator if locked. Assessments open only during scheduled timings.',
    lastUpdated: '3rd June 2026',
    sourceLabel: 'FAQ – Digital Learning Hub, Q1–Q19 & Q94–Q104 (updated 3rd June 2026)',
  },
  {
    id: 'faq-dlh-2',
    category: 'Digital Learning Hub',
    section: 'Face Registration, Authentication & Guest Access',
    questionRef: 'Q35, Q40, Q75, Q83–Q90',
    question: 'How do I complete Face Registration and Face Authentication on DLH, and how do MRA/MOU/Guest users join?',
    answer:
      'First upload your photo on SSP (https://eservices.icai.org/), then launch the course in DLH and capture 5 live webcam images for Face Registration. Approval takes 1–2 working days, and the portal becomes usable 2–3 hours after receiving the approval email. During Face Authentication, keep your eyes clearly in webcam sight and blink for 5–10 seconds (if denied, wait 10–15 minutes before retrying). MRA, MOU, SAFA, Government, and Guest users follow a 3-stage sign-up and can access only International Resource Gateway courses.',
    lastUpdated: '3rd June 2026',
    sourceLabel: 'FAQ – Digital Learning Hub, Q35, Q40 & Q83–Q90 (updated 3rd June 2026)',
  },
  {
    id: 'faq-dlh-3',
    category: 'Digital Learning Hub',
    section: 'CPE Hours, Annual Badges, Validity & Certificates',
    questionRef: 'Q25–Q33, Q64–Q67, Q76–Q82',
    question: 'How do DLH Badges, CPE credit sync, 365-day validity, and course certificates work?',
    answer:
      'DLH awards annual learning badges based on hours completed: Bronze (10 hrs), Silver (25 hrs), Gold (50 hrs), and Platinum (100 hrs); free structured eLearning courses also earn badges. Member CPE credits earned on DLH sync automatically to https://cpeapp.icai.org/member/dashboard. Self-paced course content access is valid for 365 days. Passed candidates can download certificates under My Products > View Product Detail > Download Certificate.',
    lastUpdated: '3rd June 2026',
    sourceLabel: 'FAQ – Digital Learning Hub, Q25–Q33 & Q64–Q82 (updated 3rd June 2026)',
  },
  {
    id: 'faq-dlh-4',
    category: 'Digital Learning Hub',
    section: 'Billing, GST Details, Refunds & Double Payment',
    questionRef: 'Q20–Q24 & Q42–Q54',
    question: 'What are the DLH rules for GST invoices, cancellation refunds, and double payments?',
    answer:
      'Click "Select & Update Address" to enable Proceed to Pay; GST details CANNOT be updated after subscribing. Invoices can be requested from the concerned committee or ICAI Accounts Dept. Refunds are credited only to the same bank account: Debit Card/UPI takes 5–7 working days; Credit Card/NEFT/Net Banking takes 10–14 working days. For Certificate/PQC/Diploma courses, cancelling before commencement incurs a 10% fee deduction; after commencement there is no refund (option to shift to subsequent batches). Double payments subscribe once and can be refunded via dashboard or by writing to elearning@icai.in / dlh@icai.in.',
    lastUpdated: '3rd June 2026',
    sourceLabel: 'FAQ – Digital Learning Hub, Q20–Q24 & Q42–Q54 (updated 3rd June 2026)',
  },

  // ===================== CAMPUS PLACEMENT (Updated 22nd June 2026) =====================
  {
    id: 'faq-cp-1',
    category: 'Campus Placement',
    section: 'Eligibility, Roll Number Suffix ("N") & Registration Fee',
    questionRef: 'p.1–3, Q2–Q4, Q7–Q8 & Payment Q1–Q4',
    question: 'Who is eligible for Campus Placement Programme Aug–Sept 2026, what is the fee, and what if Centre Code is not generated?',
    answer:
      'Register at https://icaiplacements.icai.org/#/ (queries: cajob@icai.in). Eligible: (1) May 2026 CA Final passouts completing articleship on or before 31st Oct 2026; (2) Jan 2026 passouts completing articleship 1st Mar – 30th Jun 2026 who missed the 64th Apr–May 2026 drive (append "N" to Roll No.); (3) Jan 2026 Final reverification/revaluation passouts declared after 31st Mar 2026 (append "N"). Articleship finishing after 31st Oct 2026 shifts to the next Feb–Mar drive. Candidates below 21 years must email cajob@icai.in for special permission. Fee is Rs. 1,500/- (incl. taxes) via Credit/Debit Card ONLY (no cash). Wait 12 hours if Centre Code (e.g., DEL/KOL/MUM) is not generated before repaying; duplicate payments are refunded in August 2026 (extra payment within 1 month). Submitted forms cannot be edited; request Bigger-to-Smaller centre change by emailing cajob@icai.in on 13th July 2026 (up to 5:00 P.M.).',
    lastUpdated: '22nd June 2026',
    sourceLabel: 'FAQ – Campus Placement, p.1–3 & Payment Q1–Q4 (updated 22nd June 2026)',
  },
  {
    id: 'faq-cp-2',
    category: 'Campus Placement',
    section: 'Bigger vs. Smaller Centres & 4 Fresh Chances',
    questionRef: 'Q5 – Q6',
    question: 'How does database merger between Bigger Centres and Smaller Centres work?',
    answer:
      'Bigger Centres are Ahmedabad, Bangalore, Chennai, Hyderabad, Jaipur, Kolkata, Mumbai, New Delhi, and Pune. If a candidate is not selected or declines an offer at their Bigger Centre, their database automatically merges with their 2nd-choice Smaller Centre (Durgapur, Nagpur, Rajkot, Lucknow, Raipur, Bhopal, Ernakulam, Visakhapatnam, Patna, Vadodara, Ranchi, Ratlam, Guwahati, Noida, Thane, Bhubaneswar, Chandigarh, Coimbatore, Kanpur, Indore) with 4 fresh chances to select companies and a new Centre Code/Photo-ID printout. Candidates who accept an offer at a Bigger Centre cannot participate at a smaller centre.',
    lastUpdated: '22nd June 2026',
    sourceLabel: 'FAQ – Campus Placement, Q5–Q6 (updated 22nd June 2026)',
  },
  {
    id: 'faq-cp-3',
    category: 'Campus Placement',
    section: 'Shortlisting Rounds, Interviews & INR 5,000 Commitment Penalty',
    questionRef: 'Shortlisting Q1–Q9 & Payment Q5',
    question: 'How do the 2 shortlisting rounds work, what documents are needed at interviews, and what happens if I fail to join after accepting?',
    answer:
      'Online shortlisting runs in 2 rounds (capped at 10 x declared vacancies). Consent for Round 1 must be given within Round 1 dates and cannot be granted retroactively in Round 2. Physical interviews run 9:30 A.M. to 6:00 P.M.; carry printed Photo Identity Card and online Print Profile. Attending consented interviews is mandatory until selected. Failing to join after signing the acceptance declaration attracts INR 5,000 commitment charges, possible ICAI disciplinary action, disqualification from future placement drives, and disabled Job Portal access.',
    lastUpdated: '22nd June 2026',
    sourceLabel: 'FAQ – Campus Placement, Shortlisting Q1–Q9 & Payment Q5 (updated 22nd June 2026)',
  },

  // ===================== SPOM (Updated 15th May 2026) =====================
  {
    id: 'faq-spom-1',
    category: 'SPOM',
    section: 'SET A–D Subjects, Hours & Passing Criteria',
    questionRef: 'Q1 – Q9',
    question: 'What are the 4 SPOM Sets, required learning hours, registration fee, and passing criteria?',
    answer:
      'Students register for SPOM within the Final Course form with NO separate fee. SET A: Corporate & Economic Laws (40 hrs, 100 marks, Mandatory, Expert knowledge); SET B: Strategic Cost & Performance Management (40 hrs, 100 marks, Mandatory, Expert knowledge); SET C: Elective — pick 1 of 10 (20 hrs each, Working knowledge: Risk Mgmt, Sustainable Dev & Sustainability Reporting, Public Finance & Govt Accounting, IBC 2016, Int’l Tax, Arbitration & Conciliation Act 1996, Forensic Accounting, Valuation, Financial Services & Capital Markets, Forex & Treasury Mgmt); SET D: Multidisciplinary — pick 1 of 4 (20 hrs each, Working knowledge: Constitution of India & Art of Advocacy, Psychology & Philosophy, Entrepreneurship & Start-up Ecosystem, Digital Ecosystem & Controls). Pass requires minimum 50% marks per module, NO negative marking, unlimited attempts, and marks are NOT aggregated with Final exams.',
    lastUpdated: '15th May 2026',
    sourceLabel: 'FAQ – SPOM, Q1–Q9 (updated 15th May 2026)',
  },
  {
    id: 'faq-spom-2',
    category: 'SPOM',
    section: 'LMS Login (lms.icai.org), Hardware & SPMT Booking',
    questionRef: 'Q10 – Q15',
    question: 'How do I log in to ICAI Digital Learning Campus for SPOM, what hardware is required, and how do I book the SPMT test?',
    answer:
      'Hardware/software on https://lms.icai.org/login: Dual-core (Intel Core i3/AMD Ryzen 3)+ processor, 2GB+ RAM, mandatory Webcam, modern browser (Chrome/Firefox/Safari/Edge), and 2–5 Mbps internet. Log in via Sign in with SSP or Login with OTP — when using Login with OTP, enter your Registration No. ONLY without "@icai.org". After finishing prescribed e-learning hours, book your test on the SPMT portal (http://spmt.icai.org). Helplines: technical LMS issues at helpdeskspom@icai.in / 9689908089 / 7030940882; eligible SETs query at final4@icai.in; SPMT slot issues at spmt_examhelpline@icai.in.',
    lastUpdated: '15th May 2026',
    sourceLabel: 'FAQ – SPOM, Q10–Q15 (updated 15th May 2026)',
  },

  // ===================== STUDY MATERIAL (Updated 21st May 2026) =====================
  {
    id: 'faq-sm-1',
    category: 'Study Material',
    section: 'Publication Portal (CDS) Login & First-Time Sign Up',
    questionRef: 'p.1 – p.2',
    question: 'How do I log in to the Publication Portal (CDS) to order free or paid Study Material?',
    answer:
      'Order physical books at http://cds.icai.org/ or download free PDFs from the BoS Knowledge Portal (https://www.icai.org/post/study-material-nset). Upon course registration, SSP transfers your details automatically to CDS. Log in with User ID: MRN/SRN@icai.org and your SSP password. First-time users seeing "If new user, sign up to continue" must click Sign Up and tick the authorization checkbox. Non-registered stakeholders can sign up directly at www.cds.icai.org. For registration approval or SSP login help, contact students@icai.in / ssp.helpdesk@icai.in.',
    lastUpdated: '21st May 2026',
    sourceLabel: 'FAQ – Study Material, p.1–p.2 (updated 21st May 2026)',
  },
  {
    id: 'faq-sm-2',
    category: 'Study Material',
    section: 'Coupons, Validity Periods & Revised Editions',
    questionRef: 'p.2 – p.4',
    question: 'How many Study Material coupons are allotted, how long are they valid, and why is payment showing at checkout?',
    answer:
      'Coupon allotment: Foundation gets 1 coupon (valid 1 year from reg date); Intermediate gets 2 coupons (valid 2 years); Final gets 2 coupons (valid 3 years from reg or conversion date) — 1 coupon covers both/single group and 1 covers remaining books. You MUST log in with your Registration Number (coupons will NOT auto-apply with mobile number login). If payment still appears, remove optional/unnecessary cart items not covered by coupons. Cancelled same-day orders regenerate coupons within 24 hours. Always verify edition applicability under BoS Announcements (https://www.icai.org/category/announcements) before ordering; revised books ordered later require paid loose purchase + courier charges (or free BoS Knowledge Portal PDF).',
    lastUpdated: '21st May 2026',
    sourceLabel: 'FAQ – Study Material, p.2–p.4 (updated 21st May 2026)',
  },
  {
    id: 'faq-sm-3',
    category: 'Study Material',
    section: 'Order Cancellation, Address Lock & Student/Member Delivery Times',
    questionRef: 'p.3 – p.5',
    question: 'Can I change my shipping address or cancel an order on CDS, and how long does delivery take?',
    answer:
      'Shipping address CANNOT be changed once an order is placed. Orders can ONLY be cancelled on the SAME DAY via the Publication Portal (refund within 7 working days; zero cancellation/refund thereafter). If your account was debited without SMS confirmation, wait 48–72 hours before raising a Support Ticket inside your Publication Portal login. Delivery timelines: Student orders (surface transport) take ~12 working days; Member publications (air courier, paid by member) take ~7 working days from dispatch. RTPs and Suggested Answers appear ~2 months before exams. Customer support runs 10:00 AM – 5:30 PM (Mon–Fri, excluding Saturdays, Sundays, and Gazetted Holidays).',
    lastUpdated: '21st May 2026',
    sourceLabel: 'FAQ – Study Material, p.3–p.5 (updated 21st May 2026)',
  },
];

export const STAGE_CHECKLISTS: Record<StudentStage, StageChecklistItem[]> = {
  Foundation: [
    {
      id: 'chk-fnd-1',
      title: 'Register on SSP after Class 10th (Fee: Rs. 9,000/-)',
      detail:
        'Apply via Self Service Portal (https://eservices.icai.org/) on or before 1st Jan (May exam), 1st May (Sep exam), or 1st Sep of prior year (Jan exam) to complete the 4-month study period. Eligibility to appear starts after Class 12th.',
      sourceLabel: 'FAQ – CA Course, Q 2.1–2.6 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
    {
      id: 'chk-fnd-2',
      title: 'Order Study Material & Prospectus on Publication Portal (CDS)',
      detail:
        'Log into http://cds.icai.org/ using SRN@icai.org (not mobile number) to redeem your 1 Foundation coupon (valid 1 year). Surface delivery takes ~12 working days; soft copies are on the BoS Knowledge Portal.',
      sourceLabel: 'FAQ – Study Material, p.1–3 (updated 21st May 2026)',
      faqCategory: 'Study Material',
    },
    {
      id: 'chk-fnd-3',
      title: 'Check Economically Needy Scholarship (Rs. 1,500/month)',
      detail:
        'If parents’ annual income does not exceed Rs. 5,00,000/-, apply on SSP and ensure a Practicing CA approves your income & recommendation certificate within 30 days (after parent interaction).',
      sourceLabel: 'FAQ – Scholarship, p.1 & Q2–Q3 (updated 15th May 2026)',
      faqCategory: 'Scholarship',
    },
    {
      id: 'chk-fnd-4',
      title: 'Submit Online Exam Form & Prepare for 4 Papers',
      detail:
        'Exam forms open ~2 months before Jan/May/Sep exams. Paper 1 & 2 are descriptive; Paper 3 & 4 are objective with 0.25 negative marking. Minimum 40% per paper and 50% aggregate required (4-year registration validity, no revalidation).',
      sourceLabel: 'FAQ – CA Course, Q 2.7–2.15 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
  ],
  Intermediate: [
    {
      id: 'chk-int-1',
      title: 'Register via Foundation or Direct Entry Route (Rs. 18,000/-)',
      detail:
        'Register for both groups on SSP (Rs. 18,000/-) at least 8 months before the 1st day of the exam month. Direct Entry requires 55% in Commerce or 60% in non-Commerce Graduation/PG (or ICSI/ICMAI Inter); final-year students register provisionally.',
      sourceLabel: 'FAQ – CA Course, Q 3.1–3.10 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
    {
      id: 'chk-int-2',
      title: 'Verify Conversion & Unit Scheme Rules (if Old-Course)',
      detail:
        'Only candidates who passed one group from Nov 1994 to Nov 2023 convert into the Intermediate Unit Scheme; May 2024+ single-group passers simply appear for the remaining group.',
      sourceLabel: 'FAQ – Examinations, Q63 & Q74 (updated 6th October 2026)',
      faqCategory: 'Examinations',
    },
    {
      id: 'chk-int-3',
      title: 'Apply for Intermediate Scholarship (Rs. 2,500/month)',
      detail:
        'Students with parents’ income <= Rs. 5,00,000/- receive Rs. 2,500/month for 8 months (+3m on completing ICITSS within 8m, +3m on passing one group within 12m). Ensure Practicing CA approval within 30 days & March/Sept certificates.',
      sourceLabel: 'FAQ – Scholarship, p.1 & Q2–Q5 (updated 15th May 2026)',
      faqCategory: 'Scholarship',
    },
    {
      id: 'chk-int-4',
      title: 'Clear Both Groups & Complete 4-Week ICITSS',
      detail:
        'All 6 papers have 30% MCQs (no negative marking) and 70% descriptive. Exemptions (60%+) auto-carry for 3 attempts, with one chance to opt for Permanent Exemption ("50E"). Complete ICITSS (OC + ITT) before starting Articleship.',
      sourceLabel: 'FAQ – CA Course, Q 3.16–3.19 & Q 6.1–6.2 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
  ],
  Articleship: [
    {
      id: 'chk-art-1',
      title: 'Confirm Pre-requisites: Both Inter Groups + ICITSS',
      detail:
        'Practical Training of 2 years can commence only after passing both groups of Intermediate and completing the 4-week ICITSS (Orientation Course + ITT).',
      sourceLabel: 'FAQ – CA Course, Q 5.1–5.2 & Q 6.2 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
    {
      id: 'chk-art-2',
      title: 'Verify Minimum Monthly Stipend & 12-Day Leave Limit',
      detail:
        'Permissible leave is 12 leaves per year. Under the 25th June 2026 notification for 2-year Articleship, minimum monthly stipend is Rs. 5,000–6,000 (cities >=20L), Rs. 4,000–5,000 (5–20L), or Rs. 3,000–4,000 (<5L).',
      sourceLabel: 'FAQ – CA Course, Q 5.4–5.5 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
    {
      id: 'chk-art-3',
      title: 'Explore Industrial Training (9–12 Months) in Last Part',
      detail:
        'Industrial Training for 9 to 12 months is permitted during the final phase of your 2-year Practical Training, carrying a minimum monthly stipend of Rs. 15,000/-.',
      sourceLabel: 'FAQ – CA Course, Q 5.3 & Q 5.6 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
    {
      id: 'chk-art-4',
      title: 'Submit Form 112 (if pursuing outside courses) & Track SSP Completion',
      detail:
        'Council permits 2 correspondence courses + 1 regular course without timing clash; otherwise file Form 112 (zero condonation fee). Ensure articleship completion is updated in SSP later so Form 2 becomes visible.',
      sourceLabel: 'FAQ – Membership, Sec 2 Q.6–Q.9 (updated 26th May 2026)',
      faqCategory: 'Membership',
    },
  ],
  Final: [
    {
      id: 'chk-fin-1',
      title: 'Register for Final Course & Select SPOM Subjects (Rs. 22,000/-)',
      detail:
        'Register after passing both Intermediate groups (Rs. 22,000/-; valid 10 years, Rs. 500/- revalidation). Select your Set C (1 of 10) and Set D (1 of 4) electives on the same form with no extra fee.',
      sourceLabel: 'FAQ – CA Course, Q 4.1–4.2 & Q 7.2–7.3 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
    {
      id: 'chk-fin-2',
      title: 'Complete Mandatory SPOM Hours & Book SPMT Test',
      detail:
        'Log into https://lms.icai.org/login (use Registration No. without @icai.org for OTP login; webcam & 2–5 Mbps net required) to finish Set A/B (40h each) and Set C/D (20h each), then book SPMT (50% pass, no negative marking) at http://spmt.icai.org.',
      sourceLabel: 'FAQ – SPOM, Q1–Q15 (updated 15th May 2026)',
      faqCategory: 'SPOM',
    },
    {
      id: 'chk-fin-3',
      title: 'Finish 2-Year Practical Training (6m before exam) & Advanced ICITSS',
      detail:
        'Complete Practical Training 6 months prior to the 1st day of the Final exam month, and complete 4-week Advanced ICITSS (MCS + Advanced ITT) after training and before Final Examination.',
      sourceLabel: 'FAQ – CA Course, Q 4.5 & Q 6.3 (updated 29th July 2026)',
      faqCategory: 'CA Course',
    },
    {
      id: 'chk-fin-4',
      title: 'Apply for Final Merit / Need Scholarship & Verification/BAA Options',
      detail:
        'Merit Award pays Rs. 5,000/month (Inter Rank 1–10); Economically Needy pays Rs. 4,000/month (Rank 11–50) or Rs. 2,500/month (income <= Rs. 5L) with Principal approval in 30 days. Paper 6 (IBS) is open-book. BAA exit certificate is available for Rs. 500/-.',
      sourceLabel: 'FAQ – Scholarship, p.1 & FAQ – Examinations, Q98–99',
      faqCategory: 'Scholarship',
    },
    {
      id: 'chk-fin-5',
      title: 'Order Final & SPOM Set A/B Books via Publication Portal (CDS)',
      detail:
        'Final students receive 2 CDS coupons valid 3 years (log in with SRN@icai.org, not mobile). Verify edition applicability under BoS Announcements before ordering; same-day cancellations regenerate coupons in 24 hrs.',
      sourceLabel: 'FAQ – Study Material, p.1–4 (updated 21st May 2026)',
      faqCategory: 'Study Material',
    },
    {
      id: 'chk-fin-6',
      title: 'Plan Campus Placement Drive After Passing Final',
      detail:
        'Newly qualified Final passouts (articleship on/before 31st Oct 2026 for Aug–Sept 2026 drive) register at https://icaiplacements.icai.org/#/ (Rs. 1,500/- card only). Note INR 5,000 commitment penalty if failing to join after acceptance.',
      sourceLabel: 'FAQ – Campus Placement, p.1–6 (updated 22nd June 2026)',
      faqCategory: 'Campus Placement',
    },
  ],
};

export const MEMBER_TOPIC_GUIDES: MemberTopicGuide[] = [
  {
    id: 'mem-guide-1',
    category: 'Membership',
    title: 'SSP Login, Form 2 (Associate Enrollment) & Form 3 (Fellowship)',
    summary:
      'Step-by-step guidance on SSP credential OTP issues, why Form 2 may be hidden, and Associate/Fellow fees.',
    keyPoints: [
      'SSP OTP not on mobile: check email ID (mandatory for international mobile numbers); escalate non-receipt to hossp@icai.in.',
      'Form 2 missing in Student Module: verify both Final exam marks and 2/3-year articleship completion are updated in SSP (raise SSP help desk ticket if missing).',
      'Form 2 fee: Rs. 4,130/- (without COP) / Rs. 7,670/- (with COP), Rs. 590/- E-Journal discount; processed in 2–3 days.',
      'Form 3 Fellowship (after 5 yrs continuous practice/employment & membership): Rs. 6,490/- (non-COP) / Rs. 11,210/- (with COP).',
    ],
    sourceLabel: 'FAQ – Membership, Sec 1, 2 & 5 (updated 26th May 2026)',
  },
  {
    id: 'mem-guide-2',
    category: 'Membership',
    title: 'Certificate of Practice (Form 6), Restoration, Surrender & Annual Fees',
    summary:
      'Annual fee slabs (below/above 60 years, COP vs non-COP), advance payment, Form 9/101 restoration, and April COP surrender.',
    keyPoints: [
      'Form 6 Grant of COP: Rs. 3,540/- (Associate) / Rs. 4,720/- (Fellow); Part-time COP if employed full-time/paid assistant.',
      'Annual Fees (<60 yrs): Non-COP Associate Rs. 1,770/-, Fellow Rs. 3,540/-; With COP Associate Rs. 5,310/-, Fellow Rs. 8,260/- (all incl. 18% GST). Rs. 590/- E-Journal discount.',
      'Restore Membership via Form 9; restore cancelled COP before 31st March via Form 101; surrender COP between 1st–30th April to avoid COP fee.',
    ],
    sourceLabel: 'FAQ – Membership, Sec 3, 6, 7 & 11 (updated 26th May 2026)',
  },
  {
    id: 'mem-guide-3',
    category: 'Firms',
    title: 'Firm Name Approval (Form 117), Partner OTP & Constitution (Form 18)',
    summary:
      'Partner OTP validation workflow on SSP, 2-working-day office SLA, 30/90-day validity, and LLP/MCS sequencing.',
    keyPoints: [
      'All partners MUST validate OTP via their own SSP logins (Firm Function > Submitted application > Form 117 > Eye icon > Validate OTP) before the form reaches Regional Office (RO).',
      'ICAI takes 2 working days to process after partner OTPs; approval is valid 30 days (CA firm) / 90 days (LLP).',
      'Always get ICAI name approval & M&SS NOC BEFORE ROC filing for LLP ("NEW"/FiLLip or "CONVERSION"/Form 17) or MCS (Form G/H).',
      'To cancel Form 117 after OTP validation, write to sspfirmsro@icai.in & fna@icai.in.',
    ],
    sourceLabel: 'FAQ – Firms, Q1–Q21 (updated 22nd July 2026)',
  },
  {
    id: 'mem-guide-4',
    category: 'Firms',
    title: 'Reconstitution, Merger/Demerger (MDG 1/2), Closure & Condonation',
    summary:
      'Condonation fee slabs, 30-day strict rules for Merger/Demerger/Sole Practice, and acceptable firm address proofs.',
    keyPoints: [
      'Condonation slabs: <=30d Nil; 31–60d Rs. 500+GST; 61–180d Rs. 1,000+GST; 181–365d Rs. 2,000+GST; >365d Rs. 10,000+GST.',
      'NO condonation permitted for Merger (MDG 1), Demerger (MDG 2, >=75% partners, 1–10 yrs post-merger), Sole Practice Constitution, or Sole Practice Closure — apply within 30 days.',
      'Closure requires zero UDINs in firm name and removal from MEF/Bank Branch Auditor panel.',
    ],
    sourceLabel: 'FAQ – Firms, Slides PDF p.9–18 (updated 19th July 2024)',
    isJuly2024Slides: true,
  },
  {
    id: 'mem-guide-5',
    category: 'Scholarship',
    title: 'Principal & Practicing CA Role in Student Scholarship Approvals',
    summary:
      'How Principals and Practicing CAs approve student income certificates within the strict 30-day window on SSP.',
    keyPoints: [
      'Principals approve Income Certificate + recommendation for Final students undergoing Articleship under them; Practicing CAs approve for Foundation/Intermediate students.',
      'Mandatory parent interaction meeting required with Principal / Practicing CA to verify parents’ income documents (<= Rs. 5,00,000/year).',
      'STRICT 30-DAY WINDOW: If Principal / Practicing CA fails to approve within 30 days on SSP, the student’s scholarship application lapses.',
      'Half-yearly Conduct & Attendance / Recommendation certificates are due every March and September for subsequent quarterly instalments.',
    ],
    sourceLabel: 'FAQ – Scholarship, Q2–Q5 (updated 15th May 2026)',
  },
  {
    id: 'mem-guide-6',
    category: 'Digital Learning Hub',
    title: 'Digital Learning Hub (DLH): CPE Credits, Badges & Assessments',
    summary:
      'Mandatory SSP login, annual DLH badges, CPE tracker sync, face authentication, and GST/refund rules for members.',
    keyPoints: [
      'Annual Badges: Bronze (10h), Silver (25h), Gold (50h), Platinum (100h); member CPE hours sync automatically to cpeapp.icai.org/member/dashboard.',
      'Self-paced content access lasts 365 days; Laptop/Desktop (1024x720, min 2 Mbps) is mandatory for proctored assessments (tab-switching auto-submits & locks exam).',
      'Face Registration captures 5 live webcam images (1–2 working days approval); Certificate/PQC/Diploma cancellation before start deducts 10% fee (no refund after start).',
    ],
    sourceLabel: 'FAQ – Digital Learning Hub, Q1–Q104 (updated 3rd June 2026)',
  },
  {
    id: 'mem-guide-7',
    category: 'Study Material',
    title: 'Publication Portal (CDS): Member Publications & Air Courier',
    summary:
      'Ordering ICAI books and publications as a member via CDS, delivery timelines, and cancellation/support hours.',
    keyPoints: [
      'Log in to http://cds.icai.org/ using MRN@icai.org and SSP password (first-time users click Sign Up and authorize SSP link).',
      'Member publications ship via air courier (delivery cost borne by member) and typically arrive within ~7 working days from dispatch.',
      'Shipping address cannot be edited after placing an order; same-day cancellation only (7 working day refund). Support runs Mon–Fri 10:00 AM–5:30 PM.',
    ],
    sourceLabel: 'FAQ – Study Material, p.1–5 (updated 21st May 2026)',
  },
];
