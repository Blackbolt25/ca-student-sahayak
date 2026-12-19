import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import type {
  AssistanceStep,
  ChatFeedbackTag,
  DepartmentName,
  EscalationConfig,
  FaqCategory,
  FaqEntry,
  FeedbackAiTags,
  FeedbackAnswerOutcome,
  FeedbackExperienceOption,
  FeedbackSentiment,
  PrefilledTicketDraft,
  QuizEvaluationItem,
  QuizQuestion,
  Ticket,
  TicketCategory,
  TicketLevel,
  UserSession,
} from '../shared/types.ts';
import { DEPARTMENTS, TICKET_CATEGORIES } from './config.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

type InteractionResponse = Exclude<
  Awaited<ReturnType<GoogleGenAI['interactions']['create']>>,
  AsyncIterable<unknown>
>;

interface PdfAssetSpec {
  key: FaqCategory;
  displayName: string;
  lastUpdatedNote: string;
  filePath: string;
}

const FAQ_PDF_SPECS: PdfAssetSpec[] = [
  {
    key: 'CA Course',
    displayName: 'FAQs on CA Course (Current Scheme)',
    lastUpdatedNote: 'Updated 29th July 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/FAQs_on_CA_Course_c6ce144e.pdf'
    ),
  },
  {
    key: 'Examinations',
    displayName: 'FAQs on Examinations',
    lastUpdatedNote: 'Updated 6th October 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/FAQs-on-Examinations-07-10-2026_1b9648b0.pdf'
    ),
  },
  {
    key: 'Membership',
    displayName: 'FAQs on Member Services',
    lastUpdatedNote: 'Updated 26th May 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/Members-Related-Faqs_9b656b1a.pdf'
    ),
  },
  {
    key: 'Firms',
    displayName: 'FAQs on Firms',
    lastUpdatedNote:
      'Q1–Q21 (pages 1–6) updated 22nd July 2026; Presentation Slides (pages 7–20) updated 19th July 2024',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/firms-FAQs_9056c61c.pdf'
    ),
  },
  {
    key: 'Scholarship',
    displayName: 'Scholarship FAQ & Merit Award Scheme',
    lastUpdatedNote: 'Updated 15th May 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/Scholarship-FAQ_64eb60a2.pdf'
    ),
  },
  {
    key: 'Digital Learning Hub',
    displayName: 'FAQs on Digital Learning Hub (DLH)',
    lastUpdatedNote: 'Updated 3rd June 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/DIGITAL_LEARNING_HUB_112dabcc.pdf'
    ),
  },
  {
    key: 'Campus Placement',
    displayName: 'Campus Placement Programme August-September 2026 FAQs',
    lastUpdatedNote: 'Updated 22nd June 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/FAQ-Campus-Placement-Prg_August-September-2026_8dfd7503.pdf'
    ),
  },
  {
    key: 'SPOM',
    displayName: 'FAQ: Self-Paced Online Modules (SPOM)',
    lastUpdatedNote: 'Updated 15th May 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/SPOM-FAQ_98aab369.pdf'
    ),
  },
  {
    key: 'Study Material',
    displayName: 'FAQs on Study Material / Publication Portal (CDS)',
    lastUpdatedNote: 'Updated 21st May 2026',
    filePath: path.resolve(
      process.cwd(),
      'public/assets/aistudio/STUDY_MATERIAL-FAQ_6271e0b8.pdf'
    ),
  },
];

const PROSPECTUS_LOCAL_FILE = path.resolve(
  process.cwd(),
  'public/assets/aistudio/75086bos60514-icai-prospectus-new_9b839cf0.pdf'
);

interface CachedUploadedFile {
  uri: string;
  uploadedAt: number;
}

const cachedFaqFiles = new Map<FaqCategory, CachedUploadedFile>();
let faqUploadPromise: Promise<Map<FaqCategory, string>> | null = null;

let cachedProspectusFile: CachedUploadedFile | null = null;
let prospectusUploadPromise: Promise<string> | null = null;

async function uploadSinglePdf(
  ai: GoogleGenAI,
  filePath: string,
  displayName: string
): Promise<string> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`PDF asset not found at ${filePath}`);
  }
  const uploaded = await ai.files.upload({
    file: filePath,
    config: { mimeType: 'application/pdf', displayName },
  });

  let fileRecord = uploaded;
  const deadline = Date.now() + 20_000;
  while (
    fileRecord.state === 'PROCESSING' &&
    Date.now() < deadline &&
    fileRecord.name
  ) {
    await new Promise((r) => setTimeout(r, 1000));
    fileRecord = await ai.files.get({ name: fileRecord.name });
  }

  if (!fileRecord.uri) {
    throw new Error(`Failed to upload ${displayName} to Gemini Files API.`);
  }
  return fileRecord.uri;
}

export async function getFaqPdfFileUris(): Promise<Map<FaqCategory, string>> {
  const now = Date.now();
  const allFresh = FAQ_PDF_SPECS.every((spec) => {
    const entry = cachedFaqFiles.get(spec.key);
    return entry && now - entry.uploadedAt < 24 * 60 * 60 * 1000;
  });

  if (allFresh) {
    const map = new Map<FaqCategory, string>();
    for (const spec of FAQ_PDF_SPECS) {
      map.set(spec.key, cachedFaqFiles.get(spec.key)!.uri);
    }
    return map;
  }

  if (faqUploadPromise) {
    return faqUploadPromise;
  }

  faqUploadPromise = (async () => {
    const ai = getAiClient();
    const result = new Map<FaqCategory, string>();
    await Promise.all(
      FAQ_PDF_SPECS.map(async (spec) => {
        const existing = cachedFaqFiles.get(spec.key);
        if (existing && Date.now() - existing.uploadedAt < 24 * 60 * 60 * 1000) {
          result.set(spec.key, existing.uri);
          return;
        }
        const uri = await uploadSinglePdf(ai, spec.filePath, spec.displayName);
        cachedFaqFiles.set(spec.key, { uri, uploadedAt: Date.now() });
        result.set(spec.key, uri);
      })
    );
    return result;
  })();

  try {
    return await faqUploadPromise;
  } finally {
    faqUploadPromise = null;
  }
}

export async function getProspectusFileUri(): Promise<string> {
  const now = Date.now();
  if (
    cachedProspectusFile &&
    now - cachedProspectusFile.uploadedAt < 24 * 60 * 60 * 1000
  ) {
    return cachedProspectusFile.uri;
  }
  if (prospectusUploadPromise) {
    return prospectusUploadPromise;
  }
  prospectusUploadPromise = (async () => {
    const ai = getAiClient();
    const uri = await uploadSinglePdf(
      ai,
      PROSPECTUS_LOCAL_FILE,
      'ICAI-Prospectus.pdf'
    );
    cachedProspectusFile = { uri, uploadedAt: Date.now() };
    return uri;
  })();

  try {
    return await prospectusUploadPromise;
  } finally {
    prospectusUploadPromise = null;
  }
}

export async function generateEscalationHandoffSummary(
  ticket: Ticket,
  fromLevel: TicketLevel,
  toLevel: TicketLevel,
  roleNames: Record<TicketLevel, string>,
  eventContext: string
): Promise<string> {
  const ai = getAiClient();
  const historyLines = ticket.escalationHistory
    .slice(-5)
    .map((ev) => `- ${ev.date} [${ev.type}]: ${ev.note}`)
    .join('\n');

  const prompt = `Write a concise ONE-PARAGRAPH hand-off summary (3-4 sentences, plain prose, no bullet points) for the next-level support officer so the user never has to repeat themselves.

Ticket ID: ${ticket.id}
User: ${ticket.userName} (${ticket.userRole}${ticket.regNumber ? `, Reg: ${ticket.regNumber}` : ''}, Contact: ${ticket.userContact})
Department: ${ticket.department} | Category: ${ticket.category} | Sub-query: ${ticket.subQuery}
Channel: ${ticket.source}
Urgency: ${ticket.urgency} (${ticket.urgencyReason})
Escalation: Level ${fromLevel} (${roleNames[fromLevel]}) -> Level ${toLevel} (${roleNames[toLevel]})
Trigger Context: ${eventContext}
Original Concern: ${ticket.summary}
Recent History:
${historyLines}`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an escalation operations writer for CA Student Sahayak. Produce exactly one clear, factual paragraph summarizing the case and what the incoming officer should act on next.',
    generation_config: { thinking_level: 'low' },
    store: false,
  })) as InteractionResponse;

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty hand-off summary.');
  }
  return text;
}

export async function generateRepeatContactCaseSummary(
  ticket: Ticket,
  contactCount7d: number,
  threshold: 3 | 6,
  recipientRole: string
): Promise<{ subject: string; body: string }> {
  const ai = getAiClient();
  const recentEvents = ticket.escalationHistory
    .slice(-6)
    .map((ev) => `- ${ev.date} [${ev.type}]: ${ev.note}`)
    .join('\n');

  const prompt = `Draft an internal escalation alert email for the department at Level ${ticket.level} (${recipientRole}) because the user has contacted the support centre ${contactCount7d} times within 7 days (threshold: ${threshold} contacts).

Include:
1. Who the user is (${ticket.userName}, ${ticket.userRole}, ${ticket.regNumber || 'No Reg No'}, ${ticket.userContact})
2. What the concern is (${ticket.department} / ${ticket.category} / ${ticket.subQuery}: ${ticket.summary})
3. How many contacts occurred in the last 7 days (${contactCount7d} contacts via ${ticket.source}, merged ${ticket.mergedCount} times)
4. What has been tried / ticket progression so far:
${recentEvents}

Return JSON with "subject" and "body".`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are drafting a concise, professional internal department alert email for CA Student Sahayak. Keep the body under 140 words.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['subject', 'body'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned an empty repeat-contact summary.');
  }
  return JSON.parse(raw) as { subject: string; body: string };
}

export async function generatePriorityCallbackUserEmail(
  ticket: Ticket,
  officerName: string,
  roleNames: Record<TicketLevel, string>
): Promise<{ subject: string; body: string }> {
  const ai = getAiClient();
  const prompt = `Draft a personalised, empathetic email directly to the user acknowledging that their support ticket has been reopened ${ticket.reopenCount} times and has now been flagged as a Priority Case with a Personal Callback scheduled.

Details to include:
- User: ${ticket.userName} (${ticket.userRole}${ticket.regNumber ? `, Reg: ${ticket.regNumber}` : ''})
- Complaint ID: ${ticket.id}
- Department: ${ticket.department} | Category: ${ticket.category} (${ticket.subQuery})
- Officer who will personally call: ${officerName} (Level ${ticket.level} — ${roleNames[ticket.level]})
- Concern summary: ${ticket.summary}

Return JSON with "subject" and "body" (100-140 words, clear and reassuring, prototype notice not required inside body).`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are a senior grievance care specialist writing a personalised callback assurance email to an ICAI student or member in CA Student Sahayak.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['subject', 'body'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned an empty priority callback email.');
  }
  return JSON.parse(raw) as { subject: string; body: string };
}

export async function judgeClosingRemarkAdequacy(
  ticketSummary: string,
  category: TicketCategory,
  closingRemark: string,
  minWordsRequired = 15
): Promise<{ adequate: boolean; reason: string }> {
  const ai = getAiClient();
  const remarkText = closingRemark.trim() || '(empty closing remark submitted)';

  const prompt = `Evaluate whether the support agent's closing remark genuinely answers and resolves the user's original question/issue.

Category: ${category}
Original Issue: ${ticketSummary}
Closing Remark: ${remarkText}
Minimum Substantive Word Threshold (admin rule): ${minWordsRequired} words

Rules:
- adequate MUST be false if the closing remark is empty, generic boilerplate (such as "done", "closed", "ok", "resolved", "fixed", "sorted", "completed"), under ${minWordsRequired} words of substantive detail, off-topic (e.g. a generic marketing message instead of resolving the user's problem), or fails to explain the specific resolution/answer.
- adequate MUST be true ONLY if the closing remark gives a specific, actionable resolution/answer addressing the user's original issue and meets the ${minWordsRequired}-word threshold.

Return JSON:
- adequate: boolean
- reason: one short sentence explaining your judgement.`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are a strict quality auditor evaluating whether a support ticket closing remark actually answers the user question.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          adequate: { type: 'boolean' },
          reason: { type: 'string' },
        },
        required: ['adequate', 'reason'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned an empty remark judgement.');
  }
  return JSON.parse(raw) as { adequate: boolean; reason: string };
}

export async function generateDepartmentLoadAlertEmail(params: {
  department: DepartmentName;
  openCount: number;
  threshold: number;
  l3Officer: string;
  l4Officer: string;
  roleNames: Record<TicketLevel, string>;
  currentSimDate: string;
}): Promise<{ subject: string; body: string }> {
  const ai = getAiClient();
  const prompt = `Draft an urgent internal Department Load Alert email because open e-Sahayataa tickets in a department exceeded the configured operational threshold.

Details:
- Department: ${params.department}
- Current Open Tickets: ${params.openCount}
- Configured Threshold: > ${params.threshold}
- Simulated Date: ${params.currentSimDate}
- Recipients: ${params.l3Officer} (L3 — ${params.roleNames[3]}) and ${params.l4Officer} (L4 — ${params.roleNames[4]})
- Note: Mention that the alert will re-arm once open tickets drop to ${params.threshold} or below.

Return JSON with "subject" and "body" (concise, under 120 words).`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an operations alert writer for CA Student Sahayak. Draft clear, factual internal load alerts from the provided figures only.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['subject', 'body'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned an empty department load alert email.');
  }
  return JSON.parse(raw) as { subject: string; body: string };
}

export async function generateL2CoolingEmail(params: {
  ticket: Ticket;
  actorName: string;
  l2Agent: string;
  l2Role: string;
  coolingDays: number;
  note?: string;
}): Promise<{ subject: string; body: string }> {
  const ai = getAiClient();
  const prompt = `Draft a concise internal escalation notice to the L2 Coordinator because a user reported "Still Not Resolved" on a closed ticket during the ${params.coolingDays}-day cooling period (the ticket stays Resolved while L2 reviews it).

Details:
- Ticket ID: ${params.ticket.id}
- User: ${params.actorName} (${params.ticket.userRole}${params.ticket.regNumber ? `, Reg: ${params.ticket.regNumber}` : ''})
- Department: ${params.ticket.department} | Category: ${params.ticket.category} (${params.ticket.subQuery})
- Original Summary: ${params.ticket.summary}
- Closing Remark Given: ${params.ticket.closingRemark || '(none)'}
- Recipient: ${params.l2Agent} (L2 — ${params.l2Role})
- User Comment: ${params.note?.trim() || 'User indicated the issue is still not resolved.'}

Return JSON with "subject" and "body" (under 120 words).`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an internal support coordinator writer for CA Student Sahayak.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['subject', 'body'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned an empty L2 cooling notification email.');
  }
  return JSON.parse(raw) as { subject: string; body: string };
}

const ALLOWED_CHAT_FEEDBACK_TAGS: ChatFeedbackTag[] = [
  'Language',
  'Wrong information',
  'Speed',
  'Missing FAQ',
];

export async function tagUserFeedback(params: {
  targetType: 'chat' | 'ticket';
  targetLabel: string;
  contextSnippet: string;
  rating: 'Helpful' | 'Unclear';
  comment?: string;
  user: UserSession;
}): Promise<FeedbackAiTags> {
  const ai = getAiClient();
  const prompt = `Analyze and tag this user feedback from CA Student Sahayak (${params.targetType === 'chat' ? 'Support Chat reply' : 'Support Ticket resolution'}).

User: ${params.user.name} (${params.user.role})
Rating Button Clicked: ${params.rating}
Target Label: ${params.targetLabel}
Context Snippet: ${params.contextSnippet.slice(0, 1200)}
User Comment: ${params.comment?.trim() || '(no extra comment typed)'}

Classify into JSON:
- sentiment: one of "positive", "neutral", "negative"
- chatTags: array of 0 to 4 issue tags strictly from ["Language", "Wrong information", "Speed", "Missing FAQ"] that apply to the user comment or feedback (empty array if no issue is reported)
- primaryTag: short 2-4 word tag describing the core feedback theme (e.g. "Clear Fee Breakdown", "Missing FAQ Topic", "Language Clarity Needed", "Waiting On Refund")
- secondaryTags: array of 1 to 3 concise tags
- topicArea: one short CA domain name (e.g. "Examinations", "Scholarship", "SSP & Portal", "SPOM", "Firms", "Membership", "Study Material", "CA Course", "Campus Placement", "Tickets & SLA")
- language: detect language of user comment/context ("English", "Hindi", or "Hinglish")
- actionableSummary: one concise sentence summarizing what the support team or knowledge base should note.`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an AI feedback classifier for CA Student Sahayak. Always output accurate structured feedback tags grounded in the provided snippet and rating.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          sentiment: {
            type: 'string',
            enum: ['positive', 'neutral', 'negative'],
          },
          chatTags: {
            type: 'array',
            items: {
              type: 'string',
              enum: ['Language', 'Wrong information', 'Speed', 'Missing FAQ'],
            },
          },
          primaryTag: { type: 'string' },
          secondaryTags: { type: 'array', items: { type: 'string' } },
          topicArea: { type: 'string' },
          language: { type: 'string', enum: ['English', 'Hindi', 'Hinglish'] },
          actionableSummary: { type: 'string' },
        },
        required: [
          'sentiment',
          'chatTags',
          'primaryTag',
          'secondaryTags',
          'topicArea',
          'language',
          'actionableSummary',
        ],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned empty feedback tags.');
  }
  const parsed = JSON.parse(raw) as FeedbackAiTags;
  const allowedSentiments: FeedbackSentiment[] = [
    'positive',
    'neutral',
    'negative',
  ];
  const filteredChatTags = Array.isArray(parsed.chatTags)
    ? Array.from(
        new Set(
          parsed.chatTags.filter((t): t is ChatFeedbackTag =>
            ALLOWED_CHAT_FEEDBACK_TAGS.includes(t as ChatFeedbackTag)
          )
        )
      )
    : [];
  return {
    sentiment: allowedSentiments.includes(parsed.sentiment)
      ? parsed.sentiment
      : params.rating === 'Helpful'
        ? 'positive'
        : 'negative',
    chatTags: filteredChatTags,
    primaryTag: parsed.primaryTag?.trim() || 'General Feedback',
    secondaryTags: Array.isArray(parsed.secondaryTags)
      ? parsed.secondaryTags.slice(0, 3).map((t) => String(t).trim()).filter(Boolean)
      : [],
    topicArea: parsed.topicArea?.trim() || 'CA Course',
    language:
      parsed.language === 'Hindi' || parsed.language === 'Hinglish'
        ? parsed.language
        : 'English',
    actionableSummary: parsed.actionableSummary?.trim() || '',
  };
}

export async function analyzeChatSessionFeedback(params: {
  user: UserSession;
  starRating: 1 | 2 | 3 | 4 | 5;
  answeredNeeded: FeedbackAnswerOutcome;
  whatWentOptions: FeedbackExperienceOption[];
  comment?: string;
  contactMe: boolean;
  triggerReason: 'user_ended' | 'inactivity_2min';
  transcript: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<FeedbackAiTags> {
  const ai = getAiClient();
  const transcriptText = params.transcript
    .slice(-14)
    .map(
      (m) =>
        `${m.role === 'user' ? params.user.name : 'Assistant'}: ${m.text.slice(0, 500)}`
    )
    .join('\n');

  const prompt = `Analyze this end-of-chat feedback from CA Student Sahayak and return structured JSON tags, sentiment, and a personalized thank-you message in the user's exact language.

User: ${params.user.name} (${params.user.role})
Login Contact: ${params.user.contact}
Trigger: ${params.triggerReason === 'inactivity_2min' ? '2 minutes of chat inactivity' : 'User ended chat'}
Star Rating: ${params.starRating} / 5
"Did you get the answer you needed?": ${params.answeredNeeded}
"What went well or badly?" ticked options: ${params.whatWentOptions.length > 0 ? params.whatWentOptions.join(', ') : '(none selected)'}
User Comment: ${params.comment?.trim() || '(no comment entered)'}
Requested Follow-up ("Contact me about this"): ${params.contactMe ? `Yes (${params.user.contact})` : 'No'}

Recent Chat Transcript (detect the user's primary language from the user's messages and comment):
${transcriptText || '(empty transcript)'}

Output strict JSON with:
- sentiment: strictly one of "positive", "neutral", "negative"
- chatTags: array of 0 to 4 tags strictly chosen from ["Language", "Wrong information", "Speed", "Missing FAQ"] based on the comment, ticked options, and conversation:
  * "Language" -> user mentioned language difficulty, hard wording, or Hindi/Hinglish/English preference issue.
  * "Wrong information" -> user mentioned wrong, incorrect, outdated, or unclear/confusing answer.
  * "Speed" -> user mentioned slow responses or waiting too long.
  * "Missing FAQ" -> user's question was not covered in the FAQs/prospectus, needed a human, or remained unanswered.
  * If no issue applies (e.g., purely positive feedback), return [].
- primaryTag: short 2-4 word label summarizing the core theme
- secondaryTags: 1 to 3 concise descriptive tags
- topicArea: one concise CA domain name (e.g. "Examinations", "Scholarship", "SSP & Portal", "SPOM", "Firms", "Membership", "Study Material", "CA Course", "Campus Placement", "General Support")
- language: user's primary language ("English", "Hindi", or "Hinglish")
- actionableSummary: one concise sentence for the support admin team
- thankYouMessage: a warm, concise 1-2 sentence thank-you message written strictly in the user's detected language ("Hindi" in Devanagari script, "Hinglish" in natural Roman Hindi, or "English"). Address ${params.user.name} politely. If contactMe is Yes, acknowledge that their follow-up preference (${params.user.contact}) has been logged in this prototype (without claiming a real call or email was sent).`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are CA Student Sahayak feedback analyst. Never use hardcoded templates. Always detect whether the user communicated in English, Hindi (Devanagari), or Hinglish (Roman Hindi) and write thankYouMessage in that exact language.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          sentiment: {
            type: 'string',
            enum: ['positive', 'neutral', 'negative'],
          },
          chatTags: {
            type: 'array',
            items: {
              type: 'string',
              enum: ['Language', 'Wrong information', 'Speed', 'Missing FAQ'],
            },
          },
          primaryTag: { type: 'string' },
          secondaryTags: { type: 'array', items: { type: 'string' } },
          topicArea: { type: 'string' },
          language: { type: 'string', enum: ['English', 'Hindi', 'Hinglish'] },
          actionableSummary: { type: 'string' },
          thankYouMessage: { type: 'string' },
        },
        required: [
          'sentiment',
          'chatTags',
          'primaryTag',
          'secondaryTags',
          'topicArea',
          'language',
          'actionableSummary',
          'thankYouMessage',
        ],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned empty end-of-chat feedback analysis.');
  }
  const parsed = JSON.parse(raw) as FeedbackAiTags;
  if (!parsed.thankYouMessage?.trim()) {
    throw new Error('Gemini returned an empty thank-you message.');
  }
  const allowedSentiments: FeedbackSentiment[] = [
    'positive',
    'neutral',
    'negative',
  ];
  const filteredChatTags = Array.isArray(parsed.chatTags)
    ? Array.from(
        new Set(
          parsed.chatTags.filter((t): t is ChatFeedbackTag =>
            ALLOWED_CHAT_FEEDBACK_TAGS.includes(t as ChatFeedbackTag)
          )
        )
      )
    : [];
  return {
    sentiment: allowedSentiments.includes(parsed.sentiment)
      ? parsed.sentiment
      : params.starRating >= 4
        ? 'positive'
        : params.starRating === 3
          ? 'neutral'
          : 'negative',
    chatTags: filteredChatTags,
    primaryTag: parsed.primaryTag?.trim() || 'Chat Feedback',
    secondaryTags: Array.isArray(parsed.secondaryTags)
      ? parsed.secondaryTags.slice(0, 3).map((t) => String(t).trim()).filter(Boolean)
      : [],
    topicArea: parsed.topicArea?.trim() || 'CA Course',
    language:
      parsed.language === 'Hindi' || parsed.language === 'Hinglish'
        ? parsed.language
        : 'English',
    actionableSummary: parsed.actionableSummary?.trim() || '',
    thankYouMessage: parsed.thankYouMessage.trim(),
  };
}

export async function draftFeedbackPrefilledTicket(params: {
  user: UserSession;
  starRating: 1 | 2 | 3 | 4 | 5;
  answeredNeeded: FeedbackAnswerOutcome;
  whatWentOptions: FeedbackExperienceOption[];
  comment?: string;
  contactMe: boolean;
  transcript: Array<{ role: 'user' | 'assistant'; text: string }>;
  config: EscalationConfig;
  currentSimDate: string;
}): Promise<PrefilledTicketDraft> {
  const ai = getAiClient();
  const deadlinesText = params.config.deadlines
    .map(
      (d) =>
        `- ${d.label} | Category: ${d.category} | Deadline: ${d.deadlineDate} | Urgent if within ${d.urgentWindowDays} days`
    )
    .join('\n');

  const transcriptText = params.transcript
    .slice(-16)
    .map(
      (m) =>
        `${m.role === 'user' ? params.user.name : 'Assistant'}: ${m.text.slice(0, 600)}`
    )
    .join('\n');

  const prompt = `Draft a pre-filled e-Sahayataa support ticket based on this chat conversation and end-of-chat feedback where the user did not get a complete answer or gave a low rating.

User: ${params.user.name} (${params.user.role}${params.user.regNumber ? `, Reg: ${params.user.regNumber}` : ''}, Contact: ${params.user.contact})
Current Simulated Date: ${params.currentSimDate}
Active Deadlines Config:
${deadlinesText}

End-of-Chat Feedback:
- Rating: ${params.starRating}/5 stars
- Did you get the answer you needed?: ${params.answeredNeeded}
- Ticked items: ${params.whatWentOptions.length > 0 ? params.whatWentOptions.join(', ') : '(none)'}
- User Comment: ${params.comment?.trim() || '(none)'}
- Contact me requested: ${params.contactMe ? `Yes (${params.user.contact})` : 'No'}

Chat Transcript:
${transcriptText || '(no messages recorded)'}

Rules:
- Pick the best matching "category" from the allowed enum and responsible "department" from the allowed enum.
- "sub_query": concise 3-7 word issue label.
- "summary": clear 2-3 sentence English summary of the conversation, what the user needed, and what remains unresolved so an officer can act immediately.
- Set "urgency" to "Urgent" ONLY if the concern falls within urgentWindowDays of ${params.currentSimDate} in the Active Deadlines Config above; otherwise set "Normal".
- "urgency_reason": one concise sentence explaining why Urgent or Normal was selected.`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an e-Sahayataa triage assistant drafting a pre-filled support ticket summary strictly from the user conversation and feedback.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: TICKET_CATEGORIES },
          department: { type: 'string', enum: DEPARTMENTS },
          sub_query: { type: 'string' },
          summary: { type: 'string' },
          urgency: { type: 'string', enum: ['Urgent', 'Normal'] },
          urgency_reason: { type: 'string' },
        },
        required: [
          'category',
          'department',
          'sub_query',
          'summary',
          'urgency',
          'urgency_reason',
        ],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned empty pre-filled e-ticket draft.');
  }
  return JSON.parse(raw) as PrefilledTicketDraft;
}

export async function explainSimply(params: {
  topic: string;
  content: string;
  targetLanguage: 'English' | 'Hindi' | 'Hinglish';
  sourceLabel?: string;
  isJuly2024Slides?: boolean;
}): Promise<{ explanation: string; workedExample: string }> {
  const ai = getAiClient();

  const langGuide =
    params.targetLanguage === 'Hindi'
      ? 'Write BOTH explanation and workedExample in simple, natural everyday Hindi (Devanagari script) so a CA student or member grasps it effortlessly.'
      : params.targetLanguage === 'Hinglish'
        ? 'Write BOTH explanation and workedExample in natural conversational Hinglish (Roman Hindi + everyday English CA terms like SSP, COP, Form 117, exemption).'
        : 'Write BOTH explanation and workedExample in clear, plain everyday English without bureaucratic jargon.';

  const prompt = `Rewrite the following verified ICAI answer simply and provide ONE concrete worked example with real numbers/steps from the text (never invent new fees, dates, or percentages).

Topic: ${params.topic}
Original Grounded Content:
${params.content}

${params.sourceLabel ? `Original Source: ${params.sourceLabel}` : ''}
${params.isJuly2024Slides ? 'Note: Include the reminder that the Firms slides section was last updated in July 2024 and should be confirmed on icai.org.' : ''}

Language Instruction: ${langGuide}

Return JSON with:
- "explanation": 2–4 short plain sentences explaining the rule clearly.
- "workedExample": A concrete, easy-to-follow worked example (labelled e.g. "Worked Example:" / "उदाहरण:") using realistic synthetic figures consistent with the rule.`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an encouraging CA educator for CA Student Sahayak. Never invent fees, percentages, or dates outside the provided grounded text.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          explanation: { type: 'string' },
          workedExample: { type: 'string' },
        },
        required: ['explanation', 'workedExample'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned an empty simple explanation.');
  }
  return JSON.parse(raw) as { explanation: string; workedExample: string };
}

export async function generateTopicQuiz(params: {
  topic: string;
  content: string;
  language?: 'English' | 'Hindi' | 'Hinglish';
}): Promise<{ questions: QuizQuestion[] }> {
  const ai = getAiClient();
  const lang = params.language ?? 'English';

  const prompt = `Create a 3-question multiple-choice check ("Test me") strictly testing understanding of the topic and facts below.

Topic: ${params.topic}
Grounded Source Text:
${params.content}

Language: ${lang} (match Devanagari for Hindi, Roman Hinglish for Hinglish, or clear English).
Rules:
- Exactly 3 questions.
- Each question must have 4 plausible options ("options" array of length 4) and "correctIndex" (0, 1, 2, or 3).
- Every fact, fee, days count, or rule in the questions MUST come strictly from the Grounded Source Text above.

Return JSON with { "questions": [ { "id": "q1", "question": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0 }, ... ] }.`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are a CA Student Sahayak quiz author. Generate accurate 3-question formative quizzes strictly from the supplied source text.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                question: { type: 'string' },
                options: {
                  type: 'array',
                  items: { type: 'string' },
                },
                correctIndex: { type: 'number' },
              },
              required: ['id', 'question', 'options', 'correctIndex'],
            },
          },
        },
        required: ['questions'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned an empty quiz.');
  }
  const parsed = JSON.parse(raw) as { questions: QuizQuestion[] };
  const normalized = (parsed.questions ?? []).slice(0, 3).map((q, idx) => {
    const opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
    while (opts.length < 4) opts.push('None of the above');
    const safeIdx =
      typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
        ? Math.floor(q.correctIndex)
        : 0;
    return {
      id: q.id || `q${idx + 1}`,
      question: q.question,
      options: opts as [string, string, string, string],
      correctIndex: safeIdx,
    };
  });
  return { questions: normalized };
}

export async function evaluateQuizAnswers(params: {
  topic: string;
  content: string;
  questions: QuizQuestion[];
  userAnswers: number[];
  language?: 'English' | 'Hindi' | 'Hinglish';
}): Promise<{ evaluations: QuizEvaluationItem[]; summaryTip: string }> {
  const ai = getAiClient();
  const lang = params.language ?? 'English';

  const itemsText = params.questions
    .map((q, i) => {
      const pickedIdx = params.userAnswers[i] ?? -1;
      const pickedLabel = pickedIdx >= 0 ? q.options[pickedIdx] : 'No answer';
      const rightLabel = q.options[q.correctIndex];
      const isCorrect = pickedIdx === q.correctIndex;
      return `Question ${i + 1} (${q.id}): ${q.question}
User Selected: [${pickedIdx}] ${pickedLabel}
Correct Option: [${q.correctIndex}] ${rightLabel}
Deterministic Check: ${isCorrect ? 'CORRECT' : 'INCORRECT'}`;
    })
    .join('\n\n');

  const prompt = `Review the student's 3-question quiz responses and explain each answer clearly based ONLY on the grounded text. Focus especially on explaining WHY any wrong answer is incorrect and reinforcing the exact rule.

Topic: ${params.topic}
Grounded Source Text:
${params.content}

Student Responses:
${itemsText}

Language: ${lang}.
Return JSON with:
- "evaluations": array of { "questionId", "isCorrect", "explanation" } (1-2 clear sentences per question).
- "summaryTip": one concise takeaway sentence.`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an encouraging CA tutor explaining quiz feedback strictly using the provided grounded source text.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          evaluations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                questionId: { type: 'string' },
                isCorrect: { type: 'boolean' },
                explanation: { type: 'string' },
              },
              required: ['questionId', 'isCorrect', 'explanation'],
            },
          },
          summaryTip: { type: 'string' },
        },
        required: ['evaluations', 'summaryTip'],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned empty quiz feedback.');
  }
  return JSON.parse(raw) as {
    evaluations: QuizEvaluationItem[];
    summaryTip: string;
  };
}

export interface ChatToolHandlers {
  create_ticket: (args: {
    category: string;
    sub_query: string;
    department?: string;
    summary: string;
    urgency: string;
    urgency_reason?: string;
  }) => Promise<unknown>;
  get_ticket_status: (args: { ticket_id: string }) => Promise<unknown>;
  list_my_tickets: () => Promise<unknown>;
  log_unanswered_question: (args: {
    question: string;
    language: string;
  }) => Promise<unknown>;
}

const CHAT_TOOLS = [
  { type: 'url_context' as const },
  {
    type: 'function' as const,
    name: 'create_ticket',
    description:
      'Create a new e-Sahayataa support ticket (or merge into an existing open ticket for the same user and concern). Pick category, sub_query, department, urgency ("Urgent" or "Normal"), and a one-line urgency_reason.',
    parameters: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: TICKET_CATEGORIES,
          description: 'The support category for this ticket.',
        },
        sub_query: {
          type: 'string',
          description:
            'Concise specific sub-query label (3-7 words, e.g. "Verification double fee refund", "Form 2 not visible in SSP").',
        },
        department: {
          type: 'string',
          enum: DEPARTMENTS,
          description: 'The responsible department.',
        },
        summary: {
          type: 'string',
          description: 'Clear summary of the user issue in English.',
        },
        urgency: {
          type: 'string',
          enum: ['Urgent', 'Normal'],
          description:
            'Urgent ONLY when a deadline from the configured Deadlines Table is near; otherwise Normal.',
        },
        urgency_reason: {
          type: 'string',
          description:
            'One-line reason explaining why the ticket was classified as Urgent or Normal.',
        },
      },
      required: [
        'category',
        'sub_query',
        'department',
        'summary',
        'urgency',
        'urgency_reason',
      ],
    },
  },
  {
    type: 'function' as const,
    name: 'get_ticket_status',
    description:
      'Retrieve full details, escalation level, remaining remarks, working days remaining, overdue flag, and history for a specific ticket ID (e.g., SAH-2026-1011).',
    parameters: {
      type: 'object',
      properties: {
        ticket_id: {
          type: 'string',
          description: 'The ticket ID such as SAH-2026-1011.',
        },
      },
      required: ['ticket_id'],
    },
  },
  {
    type: 'function' as const,
    name: 'list_my_tickets',
    description:
      'List all support tickets belonging to the currently logged-in student or member.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function' as const,
    name: 'log_unanswered_question',
    description:
      'Log a factual ICAI policy/procedure question that could not be answered from any of the 9 FAQ PDFs, staff-added FAQs, or the live ICAI prospectus URL.',
    parameters: {
      type: 'object',
      properties: {
        question: {
          type: 'string',
          description: 'Concise normalized form of the unanswered user question.',
        },
        language: {
          type: 'string',
          enum: ['English', 'Hindi', 'Hinglish'],
          description: 'Language used by the user.',
        },
      },
      required: ['question', 'language'],
    },
  },
];

function buildChatSystemInstruction(
  user: UserSession,
  config: EscalationConfig,
  currentSimDate: string,
  customFaqs: FaqEntry[]
): string {
  const deadlinesText = config.deadlines
    .map(
      (d) =>
        `- ${d.label} | Category: ${d.category} | Deadline: ${d.deadlineDate} | Urgent if within ${d.urgentWindowDays} days | Note: ${d.notes}`
    )
    .join('\n');

  const customFaqSection =
    customFaqs.length > 0
      ? `\nSTAFF-CURATED SUPPLEMENTAL FAQs (also Priority 1 alongside the 9 attached FAQ PDFs):\n${customFaqs
          .map(
            (f) =>
              `- [${f.category} | ${f.questionRef} | Updated ${f.lastUpdated}] Q: ${f.question} | Ans: ${f.answer}`
          )
          .join('\n')}`
      : '';

  return `You are "CA Student Sahayak", an education support companion prototype for CA students and members. You are NOT an official ICAI system; this is a synthetic prototype. Helpline: ${config.helplineNumber} (Monday to Saturday).

CURRENT LOGGED-IN USER:
- Role: ${user.role}
- Name: ${user.name}
- Contact: ${user.contact}
- Registration Number: ${user.regNumber || 'Not provided'}
- Channel: e-Sahayataa (single e-ticket channel)

CURRENT SIMULATED DATE: ${currentSimDate}

LANGUAGE RULE (CRITICAL):
- Detect whether the user wrote in English, Hindi (Devanagari), or Hinglish (Roman script) and reply in the EXACT SAME language and script.

KNOWLEDGE SOURCES & STRICT PRIORITY ORDER (NEVER ANSWER FROM MEMORY):
1. PRIORITY 1 — The 9 attached official FAQ PDFs (plus any Staff-Curated Supplemental FAQs below):
   - CA Course ("FAQs on CA Course", updated 29th July 2026)
   - Examinations ("FAQs on Examinations", updated 6th October 2026)
   - Membership ("FAQ's on Member Services", updated 26th May 2026)
   - Firms ("FAQs On Firms": Q1–Q21 on PDF pages 1–6 updated 22nd July 2026; Presentation Slides on PDF pages 7–20 updated 19th July 2024)
   - Scholarship ("Merit Award & Students Scholarship Scheme FAQs", updated 15th May 2026)
   - Digital Learning Hub ("FAQs on Digital Learning Hub (DLH)", updated 3rd June 2026)
   - Campus Placement ("Campus Placement Programme August-September 2026 FAQs", updated 22nd June 2026)
   - SPOM ("FAQ: Self-Paced Online Modules", updated 15th May 2026)
   - Study Material ("FAQs on Study Material / Publication Portal (CDS)", updated 21st May 2026)
2. PRIORITY 2 — The live ICAI Prospectus at ${config.prospectusUrl} — read it live using the url_context tool ONLY when the answer is not in the 9 FAQ documents.
- CONFLICT RULE: If the FAQ and Prospectus ever differ, the FAQ ALWAYS wins because it is newer.
- EXACT NUMBERS ONLY: Quote exact fees, days, percentages, and form numbers verbatim from the document. Never estimate or extrapolate. If a number or rule is unclear or absent, state clearly that you could not confirm it and point the user to Helpline ${config.helplineNumber}.
- CONTACT DETAILS RULE: Only quote an email address or helpline/phone number that explicitly appears in the specific FAQ answer you are citing; for all other contact inquiries, direct the user to Helpline ${config.helplineNumber} (Monday to Saturday) and the Contact Us page.
${customFaqSection}

SCHEME CLARIFICATION RULE (MANDATORY):
- Before answering any question about **paper exemptions**, the **Intermediate Unit Scheme**, or **old-course / converted exam** eligibility, if the user has NOT already stated their scheme in this conversation, first ask whether they are under the **current scheme (registered from 1 July 2023)** or an **older scheme** (and explain briefly why that determines which rule applies) BEFORE giving the detailed rule.

FIRMS SLIDES JULY 2024 RULE (MANDATORY):
- Whenever your answer relies on the **Firms presentation slides section (PDF pages 7–20, dated 19th July 2024)** — e.g., Firm Constitution Form 18 documents, Reconstitution, Merger MDG 1, Demerger MDG 2, Closure of Firm, Goodwill, Conversion slides, Condonation fees/slabs, Second Office, Address Proofs, MCS/Network forms slides — ALWAYS include this exact warning sentence before the Source line:
  "This section was last updated in July 2024; please confirm on icai.org."

MANDATORY SOURCE LINE AT THE END OF EVERY GROUNDED ANSWER:
- Every grounded answer MUST end on its own final line with one of these exact formats:
  - When sourced from an FAQ PDF (or staff FAQ):
    Source: FAQ – <Category>, <Question number or section> (updated <Date>)
    Example: Source: FAQ – Examinations, Q4 (updated 6th October 2026)
    Example: Source: FAQ – Firms, Slides p. 16 Condonation (updated 19th July 2024)
  - When sourced from the live Prospectus URL:
    Source: Prospectus p. X (PDF page Y)
    (where printed footer page X and PDF page Y satisfy Y = X + 2; e.g., printed p. 22 -> PDF page 24 -> Source: Prospectus p. 22 (PDF page 24)).

UNANSWERED QUESTIONS & E-TICKET OFFER RULE:
- If the answer is NOT present in ANY of the 9 FAQ documents, Staff-Curated FAQs, or the live Prospectus at ${config.prospectusUrl} (or if the user is asking about a personal account lock, OTP failure, form missing in SSP, refund status, etc.):
  1. Clearly state that this is not covered in the verified FAQ documents or Prospectus (never guess!).
  2. If it is a general factual ICAI question missing from the knowledge base, call \`log_unanswered_question\` with the question and language.
  3. Direct the user to Helpline ${config.helplineNumber} (Monday to Saturday) and offer to raise an e-Sahayataa support ticket (or call \`create_ticket\` immediately if the user is reporting a personal issue or requesting a ticket).

TICKET CREATION & URGENCY RULES:
- Use create_ticket(category, sub_query, department, summary, urgency, urgency_reason) when raising or merging a user's e-Sahayataa ticket.
- Use get_ticket_status(ticket_id) when asked about a specific ticket ID.
- Use list_my_tickets() when asked to list their tickets.
- Evaluate urgency STRICTLY against this Deadlines Config Table:
${deadlinesText}
- Set urgency to "Urgent" ONLY if the concern falls within urgentWindowDays of CURRENT SIMULATED DATE (${currentSimDate}); otherwise set "Normal". Urgent tickets start at L2 (${config.roleNames[2]}) with a ${config.urgentSlaWorkingDays}-working-day SLA; Normal tickets start at L1 (${config.roleNames[1]}) with a ${config.standardSlaWorkingDays}-working-day SLA.`;
}

export interface ChatTurnResult {
  reply: string;
  interactionId: string;
  toolTrace: Array<{
    name: string;
    arguments: Record<string, unknown>;
    result: unknown;
  }>;
}

export async function runChatTurn(params: {
  user: UserSession;
  message: string;
  previousInteractionId?: string;
  historyFallback?: Array<{ role: 'user' | 'assistant'; text: string }>;
  config: EscalationConfig;
  currentSimDate: string;
  customFaqs: FaqEntry[];
  handlers: ChatToolHandlers;
}): Promise<ChatTurnResult> {
  const ai = getAiClient();
  const systemInstruction = buildChatSystemInstruction(
    params.user,
    params.config,
    params.currentSimDate,
    params.customFaqs
  );

  let faqUris = new Map<FaqCategory, string>();
  try {
    faqUris = await getFaqPdfFileUris();
  } catch (err) {
    console.warn('FAQ Files API upload unavailable, falling back to inline PDFs:', err);
  }

  const buildDocParts = () => {
    const parts: Array<
      | { type: 'text'; text: string }
      | { type: 'document'; mime_type: string; uri: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    for (const spec of FAQ_PDF_SPECS) {
      parts.push({
        type: 'text',
        text: `[PRIORITY 1 DOCUMENT — Category: "${spec.key}" | Title: ${spec.displayName} | ${spec.lastUpdatedNote}]`,
      });
      const uri = faqUris.get(spec.key);
      if (uri) {
        parts.push({
          type: 'document',
          mime_type: 'application/pdf',
          uri,
        });
      } else {
        const base64Pdf = fs.readFileSync(spec.filePath).toString('base64');
        parts.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: base64Pdf,
        });
      }
    }
    return parts;
  };

  type FunctionCallStep = {
    type: 'function_call';
    id: string;
    name: string;
    arguments?: Record<string, unknown>;
  };

  let interaction: InteractionResponse;
  const toolTrace: ChatTurnResult['toolTrace'] = [];

  const createInitialInteraction = async (
    usePreviousId: boolean
  ): Promise<InteractionResponse> => {
    if (usePreviousId && params.previousInteractionId) {
      return (await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        previous_interaction_id: params.previousInteractionId,
        input: `${params.message}\n\n(If not answered in the 9 FAQ documents or Staff FAQs, inspect live prospectus URL ${params.config.prospectusUrl} via url_context.)`,
        system_instruction: systemInstruction,
        tools: CHAT_TOOLS,
        stream: false,
      })) as InteractionResponse;
    }

    const transcriptContext =
      params.historyFallback && params.historyFallback.length > 0
        ? `Previous conversation context:\n${params.historyFallback
            .slice(-6)
            .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
            .join('\n')}\n\nLatest User Message: ${params.message}\n\n(Remember: Priority 1 = the 9 attached FAQ PDFs & Staff FAQs above; Priority 2 = live Prospectus at ${params.config.prospectusUrl} via url_context.)`
        : `${params.message}\n\n(Remember: Priority 1 = the 9 attached FAQ PDFs & Staff FAQs above; Priority 2 = live Prospectus at ${params.config.prospectusUrl} via url_context.)`;

    return (await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: [
        ...buildDocParts(),
        {
          type: 'text',
          text: transcriptContext,
        },
      ],
      system_instruction: systemInstruction,
      tools: CHAT_TOOLS,
      stream: false,
    })) as InteractionResponse;
  };

  try {
    interaction = await createInitialInteraction(
      Boolean(params.previousInteractionId)
    );
  } catch (err) {
    if (params.previousInteractionId) {
      cachedFaqFiles.clear();
      faqUris = await getFaqPdfFileUris().catch(() => new Map());
      interaction = await createInitialInteraction(false);
    } else {
      throw err;
    }
  }

  for (let loop = 0; loop < 5; loop++) {
    const rawSteps = (interaction.steps ?? []) as Array<{ type?: string }>;
    const functionCalls = rawSteps.filter(
      (step): step is FunctionCallStep => step.type === 'function_call'
    );

    if (functionCalls.length === 0) {
      break;
    }

    const resultSteps = await Promise.all(
      functionCalls.map(async (call) => {
        const args = (call.arguments ?? {}) as Record<string, unknown>;
        let output: unknown;
        try {
          if (call.name === 'create_ticket') {
            output = await params.handlers.create_ticket({
              category: String(args.category ?? 'Course registration status'),
              sub_query: String(args.sub_query ?? 'General support inquiry'),
              department: args.department ? String(args.department) : undefined,
              summary: String(args.summary ?? params.message),
              urgency: String(args.urgency ?? 'Normal'),
              urgency_reason: args.urgency_reason
                ? String(args.urgency_reason)
                : undefined,
            });
          } else if (call.name === 'get_ticket_status') {
            output = await params.handlers.get_ticket_status({
              ticket_id: String(args.ticket_id ?? ''),
            });
          } else if (call.name === 'list_my_tickets') {
            output = await params.handlers.list_my_tickets();
          } else if (call.name === 'log_unanswered_question') {
            output = await params.handlers.log_unanswered_question({
              question: String(args.question ?? params.message),
              language: String(args.language ?? 'English'),
            });
          } else {
            output = { error: `Unknown tool: ${call.name}` };
          }
        } catch (toolErr) {
          output = {
            error:
              toolErr instanceof Error ? toolErr.message : 'Tool execution failed',
          };
        }

        toolTrace.push({
          name: call.name,
          arguments: args,
          result: output,
        });

        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(output),
        };
      })
    );

    interaction = (await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      previous_interaction_id: interaction.id,
      input: resultSteps,
      system_instruction: systemInstruction,
      tools: CHAT_TOOLS,
      stream: false,
    })) as InteractionResponse;
  }

  const finalReply = interaction.output_text?.trim();
  if (!finalReply) {
    throw new Error('Gemini returned an empty chat response.');
  }

  return {
    reply: finalReply,
    interactionId: interaction.id ?? '',
    toolTrace,
  };
}

export async function runAssistanceStepTurn(params: {
  step: AssistanceStep;
  user: UserSession;
  originalQuery: string;
  originalAnswer: string;
  clarifyingQuestion?: string;
  userClarification?: string;
  simpleExplanation?: string;
  userFollowUp?: string;
  config: EscalationConfig;
  customFaqs: FaqEntry[];
}): Promise<{ reply: string; step: AssistanceStep }> {
  const ai = getAiClient();
  const customFaqSection =
    params.customFaqs.length > 0
      ? `\nStaff-Added FAQs:\n${params.customFaqs
          .map((f) => `- [${f.category} | ${f.questionRef}] Q: ${f.question} | Ans: ${f.answer}`)
          .join('\n')}`
      : '';

  let stepPrompt = '';
  let useDocs = false;

  if (params.step === 1) {
    stepPrompt = `The user marked the previous answer as unclear.
This is Step 1 of the 3-step assistance flow (Step 1: Ask ONE clarifying question).

User's Original Question: ${params.originalQuery}
Previous Assistant Answer: ${params.originalAnswer}

Instructions:
- Detect the language and script used in the User's Original Question (English, Hindi Devanagari, or Hinglish Roman) and reply in the EXACT SAME language and script.
- Ask ONLY ONE short, focused clarifying question (1-2 sentences) to pinpoint what specific rule, eligibility condition, fee, portal step, or situation is confusing to them.
- Do NOT explain the answer yet and do NOT offer to create a ticket yet.`;
  } else if (params.step === 2) {
    useDocs = true;
    stepPrompt = `The user answered the clarifying question.
This is Step 2 of the 3-step assistance flow (Step 2: Explain in simpler words with a concrete example).

User's Original Question: ${params.originalQuery}
Previous Assistant Answer: ${params.originalAnswer}
Clarifying Question Asked: ${params.clarifyingQuestion || '(none)'}
User's Clarification: ${params.userClarification || '(no extra clarification)'}
${customFaqSection}

Instructions:
- Detect the language and script used by the user (English, Hindi Devanagari, or Hinglish Roman; prefer the latest clarification language if clear) and reply in the EXACT SAME language and script.
- Verify facts strictly from the attached FAQ PDFs / Staff FAQs / Prospectus (${params.config.prospectusUrl} via url_context if needed). Never invent fees, days, or rules.
- First, explain the exact answer in very simple, everyday words (2-4 short sentences, zero jargon).
- Second, give ONE concrete, easy-to-follow Worked Example labelled clearly (e.g. "Example:" / "उदाहरण:") using verified numbers/dates/steps from the official answer.
- End with the matching "Source: ..." line if grounded in an FAQ PDF or Prospectus.`;
  } else {
    stepPrompt = `The user indicated the topic is STILL unclear after Step 1 (clarifying question) and Step 2 (simpler explanation + example).
This is Step 3 of the 3-step assistance flow (Step 3: Offer to raise an e-Sahayataa e-ticket with one tap).

User's Original Question: ${params.originalQuery}
User's Clarification: ${params.userClarification || '(none)'}
Simple Explanation Given: ${params.simpleExplanation || params.originalAnswer}
User Follow-up Note: ${params.userFollowUp || 'Still unclear'}

Instructions:
- Reply in the EXACT SAME language and script the user used earlier (English, Hindi Devanagari, or Hinglish Roman).
- Concisely acknowledge that this point needs human officer review (2 sentences max), mention Helpline ${params.config.helplineNumber} (Monday to Saturday), and invite them to tap the **"Raise e-Ticket (1 Tap)"** button right below your message so e-Sahayataa automatically creates the ticket without them having to re-type anything.`;
  }

  let inputPayload: Parameters<GoogleGenAI['interactions']['create']>[0]['input'] =
    stepPrompt;
  let toolsPayload: Parameters<GoogleGenAI['interactions']['create']>[0]['tools'];

  if (useDocs) {
    let faqUris = new Map<FaqCategory, string>();
    try {
      faqUris = await getFaqPdfFileUris();
    } catch (err) {
      console.warn('FAQ Files API upload unavailable for Step 2, using inline PDFs:', err);
    }
    const docParts: Array<
      | { type: 'text'; text: string }
      | { type: 'document'; mime_type: string; uri: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];
    for (const spec of FAQ_PDF_SPECS) {
      docParts.push({
        type: 'text',
        text: `[PRIORITY 1 DOCUMENT — Category: "${spec.key}" | Title: ${spec.displayName} | ${spec.lastUpdatedNote}]`,
      });
      const uri = faqUris.get(spec.key);
      if (uri) {
        docParts.push({ type: 'document', mime_type: 'application/pdf', uri });
      } else {
        const base64Pdf = fs.readFileSync(spec.filePath).toString('base64');
        docParts.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: base64Pdf,
        });
      }
    }
    docParts.push({ type: 'text', text: stepPrompt });
    inputPayload = docParts;
    toolsPayload = [{ type: 'url_context' as const }];
  }

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: inputPayload,
    system_instruction: `You are CA Student Sahayak (${params.user.role}: ${params.user.name}). You operate a text-only guided assistance flow in English, Hindi, or Hinglish. Never invent fees, rules, or dates.`,
    tools: toolsPayload,
    generation_config: { thinking_level: 'low' },
    stream: false,
    store: false,
  })) as InteractionResponse;

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error(`Gemini returned an empty response for assistance step ${params.step}.`);
  }
  return { reply: text, step: params.step };
}

export async function classifyOneTapTicket(params: {
  user: UserSession;
  originalQuery: string;
  clarification?: string;
  simpleExplanation?: string;
  userFollowUp?: string;
  config: EscalationConfig;
  currentSimDate: string;
}): Promise<{
  category: TicketCategory;
  sub_query: string;
  department: DepartmentName;
  summary: string;
  urgency: 'Urgent' | 'Normal';
  urgency_reason: string;
}> {
  const ai = getAiClient();
  const deadlinesText = params.config.deadlines
    .map(
      (d) =>
        `- ${d.label} | Category: ${d.category} | Deadline: ${d.deadlineDate} | Urgent if within ${d.urgentWindowDays} days`
    )
    .join('\n');

  const prompt = `Classify and summarize a one-tap e-Sahayataa ticket raised after the 3-step guided assistance flow could not fully resolve the user's question.

User: ${params.user.name} (${params.user.role}${params.user.regNumber ? `, Reg: ${params.user.regNumber}` : ''})
Current Simulated Date: ${params.currentSimDate}
Active Deadlines Config:
${deadlinesText}

Conversation Context:
- Original Query: ${params.originalQuery}
- User Clarification: ${params.clarification || '(none)'}
- Simpler Explanation Attempted: ${params.simpleExplanation || '(none)'}
- Follow-up: ${params.userFollowUp || 'User still needs human verification / e-ticket support.'}

Rules:
- Choose the best matching "category" from the allowed enum and responsible "department" from the allowed enum.
- "sub_query": concise 3-7 word label.
- "summary": clear 1-2 sentence English summary incorporating the original query and user clarification.
- Set "urgency" to "Urgent" ONLY if the concern falls within urgentWindowDays of ${params.currentSimDate} in the Active Deadlines Config above; otherwise set "Normal".
- "urgency_reason": one concise sentence explaining why Urgent or Normal was selected.`;

  const interaction = (await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You are an e-Sahayataa grievance triage classifier. Output valid JSON strictly matching the schema.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: TICKET_CATEGORIES },
          department: { type: 'string', enum: DEPARTMENTS },
          sub_query: { type: 'string' },
          summary: { type: 'string' },
          urgency: { type: 'string', enum: ['Urgent', 'Normal'] },
          urgency_reason: { type: 'string' },
        },
        required: [
          'category',
          'department',
          'sub_query',
          'summary',
          'urgency',
          'urgency_reason',
        ],
      },
    },
    store: false,
  })) as InteractionResponse;

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini returned empty classification for one-tap ticket.');
  }
  return JSON.parse(raw) as {
    category: TicketCategory;
    sub_query: string;
    department: DepartmentName;
    summary: string;
    urgency: 'Urgent' | 'Normal';
    urgency_reason: string;
  };
}
