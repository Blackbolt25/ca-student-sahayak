import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import type {
  AssistanceState,
  DeadlineConfigItem,
  EscalationConfig,
  FaqCategory,
  FeedbackAnswerOutcome,
  FeedbackEntry,
  FeedbackExperienceOption,
  PrefilledTicketDraft,
  QuizQuestion,
  TicketLevel,
  TicketStatus,
  UserSession,
} from './shared/types.ts';
import {
  CATEGORY_TO_DEPARTMENT,
  DEPARTMENTS,
  FAQ_CATEGORIES,
  TICKET_CATEGORIES,
  TICKET_SOURCES,
} from './server/config.ts';
import { store } from './server/escalationEngine.ts';
import { MEMBER_TOPIC_GUIDES, STAGE_CHECKLISTS } from './server/faqCatalog.ts';
import {
  analyzeChatSessionFeedback,
  classifyOneTapTicket,
  draftFeedbackPrefilledTicket,
  evaluateQuizAnswers,
  explainSimply,
  generateTopicQuiz,
  getFaqPdfFileUris,
  runAssistanceStepTurn,
  runChatTurn,
  tagUserFeedback,
} from './server/geminiService.ts';
import { DEMO_PERSONAS } from './server/seedData.ts';

const VALID_STATUSES: TicketStatus[] = [
  'New',
  'Escalated',
  'On Hold',
  'Forwarded',
  'Reopened',
  'Resolved',
];

function isValidUserSession(raw: unknown): raw is UserSession {
  if (!raw || typeof raw !== 'object') return false;
  const u = raw as Record<string, unknown>;
  if (u.role !== 'Student' && u.role !== 'Member') return false;
  if (typeof u.name !== 'string' || u.name.trim().length < 2) return false;
  if (typeof u.contact !== 'string' || u.contact.trim().length < 3) return false;
  if (u.regNumber !== undefined && typeof u.regNumber !== 'string') return false;
  return true;
}

function userOwnsTicket(
  user: UserSession,
  ticket: { regNumber?: string; userContact: string }
): boolean {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const aistudioAssetsDir = path.resolve(
    process.cwd(),
    'public/assets/aistudio'
  );
  if (fs.existsSync(aistudioAssetsDir)) {
    app.use('/assets/aistudio', (req: Request, res: Response, next) => {
      if (req.path.toLowerCase().endsWith('.pdf')) {
        res.setHeader('Content-Type', 'application/pdf');
        const baseName = path
          .basename(req.path)
          .replace(/_[a-f0-9]{8}(\.pdf)$/i, '$1');
        res.setHeader(
          'Content-Disposition',
          req.query.download === '1'
            ? `attachment; filename="${baseName}"`
            : 'inline'
        );
      }
      next();
    });
    app.use('/assets/aistudio', express.static(aistudioAssetsDir));
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, simDate: store.getCurrentSimDate() });
  });

  app.get('/api/state', (_req: Request, res: Response) => {
    res.json({
      snapshot: store.getSnapshot(),
      demoPersonas: DEMO_PERSONAS,
      departments: DEPARTMENTS,
      categories: TICKET_CATEGORIES,
      sources: TICKET_SOURCES,
      categoryDepartments: CATEGORY_TO_DEPARTMENT,
    });
  });

  app.get('/api/faqs', (_req: Request, res: Response) => {
    res.json({
      faqs: store.getAllFaqs(),
      stageChecklists: STAGE_CHECKLISTS,
      memberTopics: MEMBER_TOPIC_GUIDES,
      categories: FAQ_CATEGORIES,
    });
  });

  app.post('/api/learning/explain-simply', async (req: Request, res: Response) => {
    try {
      const { topic, content, targetLanguage, sourceLabel, isJuly2024Slides } =
        req.body ?? {};
      if (typeof content !== 'string' || !content.trim()) {
        res.status(400).json({ error: 'Content is required to explain simply.' });
        return;
      }
      const lang =
        targetLanguage === 'Hindi' || targetLanguage === 'Hinglish'
          ? targetLanguage
          : 'English';
      const result = await explainSimply({
        topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'ICAI Topic',
        content: content.trim().slice(0, 6000),
        targetLanguage: lang,
        sourceLabel: typeof sourceLabel === 'string' ? sourceLabel : undefined,
        isJuly2024Slides: Boolean(isJuly2024Slides),
      });
      res.json(result);
    } catch (err) {
      console.error('Explain simply error:', err);
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Unable to generate simple explanation.',
      });
    }
  });

  app.post('/api/learning/test-me', async (req: Request, res: Response) => {
    try {
      const { topic, content, language } = req.body ?? {};
      if (typeof content !== 'string' || !content.trim()) {
        res.status(400).json({ error: 'Topic content is required to generate quiz.' });
        return;
      }
      const lang =
        language === 'Hindi' || language === 'Hinglish' ? language : 'English';
      const result = await generateTopicQuiz({
        topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'ICAI Topic',
        content: content.trim().slice(0, 6000),
        language: lang,
      });
      res.json(result);
    } catch (err) {
      console.error('Test me quiz generation error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to generate quiz.',
      });
    }
  });

  app.post('/api/learning/quiz-grade', async (req: Request, res: Response) => {
    try {
      const { topic, content, questions, userAnswers, language } = req.body ?? {};
      if (
        typeof content !== 'string' ||
        !Array.isArray(questions) ||
        !Array.isArray(userAnswers)
      ) {
        res.status(400).json({
          error: 'content, questions, and userAnswers are required.',
        });
        return;
      }
      const lang =
        language === 'Hindi' || language === 'Hinglish' ? language : 'English';
      const result = await evaluateQuizAnswers({
        topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'ICAI Topic',
        content: content.trim().slice(0, 6000),
        questions: questions as QuizQuestion[],
        userAnswers: userAnswers.map((a) => Number(a)),
        language: lang,
      });
      res.json(result);
    } catch (err) {
      console.error('Quiz grade error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to evaluate quiz answers.',
      });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const {
        user,
        message,
        previousInteractionId,
        historyFallback,
        assistanceState,
        assistanceAction,
        targetMessageText,
        originalQuery,
      } = req.body ?? {};
      if (!isValidUserSession(user)) {
        res.status(400).json({ error: 'Valid logged-in user session is required.' });
        return;
      }

      const cleanUser: UserSession = {
        role: user.role,
        name: user.name.trim(),
        contact: user.contact.trim(),
        regNumber: user.regNumber?.trim() || undefined,
      };

      const incomingState: AssistanceState =
        assistanceState && typeof assistanceState === 'object'
          ? {
              attemptsCompleted: Math.max(
                0,
                Number((assistanceState as AssistanceState).attemptsCompleted) || 0
              ),
              activeAttempt: (assistanceState as AssistanceState).activeAttempt ?? null,
            }
          : { attemptsCompleted: 0, activeAttempt: null };

      if (assistanceAction === 'mark_resolved') {
        const nextState: AssistanceState = {
          attemptsCompleted:
            incomingState.attemptsCompleted + (incomingState.activeAttempt ? 1 : 0),
          activeAttempt: null,
        };
        res.json({
          reply: '',
          interactionId:
            typeof previousInteractionId === 'string' ? previousInteractionId : '',
          toolTrace: [],
          assistanceState: nextState,
          snapshot: store.getSnapshot(),
        });
        return;
      }

      if (assistanceAction === 'start_step_1') {
        const origQuery =
          typeof originalQuery === 'string' && originalQuery.trim()
            ? originalQuery.trim().slice(0, 2000)
            : 'CA Topic Clarification';
        const origAnswer =
          typeof targetMessageText === 'string' && targetMessageText.trim()
            ? targetMessageText.trim().slice(0, 4000)
            : '';
        if (!origAnswer) {
          res
            .status(400)
            .json({ error: 'targetMessageText is required to start guided assistance.' });
          return;
        }
        const attemptNumber = incomingState.attemptsCompleted + 1;
        const stepResult = await runAssistanceStepTurn({
          step: 1,
          user: cleanUser,
          originalQuery: origQuery,
          originalAnswer: origAnswer,
          config: store.getConfig(),
          customFaqs: store.getCustomFaqs(),
        });
        const nextState: AssistanceState = {
          attemptsCompleted: incomingState.attemptsCompleted,
          activeAttempt: {
            attemptNumber,
            step: 1,
            originalQuery: origQuery,
            originalAnswer: origAnswer,
            clarifyingQuestion: stepResult.reply,
          },
        };
        res.json({
          reply: stepResult.reply,
          interactionId:
            typeof previousInteractionId === 'string' ? previousInteractionId : '',
          toolTrace: [],
          assistanceState: nextState,
          assistanceMeta: {
            step: 1 as const,
            attemptNumber,
          },
          snapshot: store.getSnapshot(),
        });
        return;
      }

      if (assistanceAction === 'still_unclear') {
        const active = incomingState.activeAttempt;
        if (!active) {
          res.status(400).json({ error: 'No active assistance attempt found.' });
          return;
        }
        const stepResult = await runAssistanceStepTurn({
          step: 3,
          user: cleanUser,
          originalQuery: active.originalQuery,
          originalAnswer: active.originalAnswer,
          clarifyingQuestion: active.clarifyingQuestion,
          userClarification: active.userClarification,
          simpleExplanation: active.simpleExplanation,
          userFollowUp:
            typeof message === 'string' && message.trim()
              ? message.trim().slice(0, 1000)
              : 'Still unclear after simpler explanation and example.',
          config: store.getConfig(),
          customFaqs: store.getCustomFaqs(),
        });
        const nextState: AssistanceState = {
          attemptsCompleted: incomingState.attemptsCompleted,
          activeAttempt: {
            ...active,
            step: 3,
          },
        };
        res.json({
          reply: stepResult.reply,
          interactionId:
            typeof previousInteractionId === 'string' ? previousInteractionId : '',
          toolTrace: [],
          assistanceState: nextState,
          assistanceMeta: {
            step: 3 as const,
            attemptNumber: active.attemptNumber,
            offerOneTapTicket: true,
          },
          snapshot: store.getSnapshot(),
        });
        return;
      }

      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }
      if (message.trim().length > 4000) {
        res.status(400).json({ error: 'Message exceeds maximum allowed length.' });
        return;
      }

      const trimmedMessage = message.trim();

      if (incomingState.activeAttempt?.step === 1) {
        const active = incomingState.activeAttempt;
        const stepResult = await runAssistanceStepTurn({
          step: 2,
          user: cleanUser,
          originalQuery: active.originalQuery,
          originalAnswer: active.originalAnswer,
          clarifyingQuestion: active.clarifyingQuestion,
          userClarification: trimmedMessage,
          config: store.getConfig(),
          customFaqs: store.getCustomFaqs(),
        });
        const nextState: AssistanceState = {
          attemptsCompleted: incomingState.attemptsCompleted,
          activeAttempt: {
            ...active,
            step: 2,
            userClarification: trimmedMessage,
            simpleExplanation: stepResult.reply,
          },
        };
        res.json({
          reply: stepResult.reply,
          interactionId:
            typeof previousInteractionId === 'string' ? previousInteractionId : '',
          toolTrace: [],
          assistanceState: nextState,
          assistanceMeta: {
            step: 2 as const,
            attemptNumber: active.attemptNumber,
          },
          snapshot: store.getSnapshot(),
        });
        return;
      }

      if (incomingState.activeAttempt?.step === 2) {
        const active = incomingState.activeAttempt;
        const stepResult = await runAssistanceStepTurn({
          step: 3,
          user: cleanUser,
          originalQuery: active.originalQuery,
          originalAnswer: active.originalAnswer,
          clarifyingQuestion: active.clarifyingQuestion,
          userClarification: active.userClarification,
          simpleExplanation: active.simpleExplanation,
          userFollowUp: trimmedMessage,
          config: store.getConfig(),
          customFaqs: store.getCustomFaqs(),
        });
        const nextState: AssistanceState = {
          attemptsCompleted: incomingState.attemptsCompleted,
          activeAttempt: {
            ...active,
            step: 3,
          },
        };
        res.json({
          reply: stepResult.reply,
          interactionId:
            typeof previousInteractionId === 'string' ? previousInteractionId : '',
          toolTrace: [],
          assistanceState: nextState,
          assistanceMeta: {
            step: 3 as const,
            attemptNumber: active.attemptNumber,
            offerOneTapTicket: true,
          },
          snapshot: store.getSnapshot(),
        });
        return;
      }

      const activeChannel = 'e-Sahayataa' as const;

      const safeHistory = Array.isArray(historyFallback)
        ? historyFallback
            .filter(
              (m): m is { role: 'user' | 'assistant'; text: string } =>
                Boolean(m) &&
                (m.role === 'user' || m.role === 'assistant') &&
                typeof m.text === 'string'
            )
            .slice(-8)
        : undefined;

      const result = await runChatTurn({
        user: cleanUser,
        message: trimmedMessage,
        previousInteractionId:
          typeof previousInteractionId === 'string' && previousInteractionId
            ? previousInteractionId
            : undefined,
        historyFallback: safeHistory,
        config: store.getConfig(),
        currentSimDate: store.getCurrentSimDate(),
        customFaqs: store.getCustomFaqs(),
        handlers: {
          create_ticket: async (args) => {
            return store.createOrMergeTicket({
              user: cleanUser,
              category: args.category,
              sub_query: args.sub_query,
              department: args.department,
              summary: args.summary,
              urgency: args.urgency,
              urgencyReason: args.urgency_reason,
              source: activeChannel,
            });
          },
          get_ticket_status: async ({ ticket_id }) => {
            const ticket = store.getTicketById(ticket_id);
            if (!ticket) {
              return { found: false, message: `Ticket ${ticket_id} was not found.` };
            }
            if (!userOwnsTicket(cleanUser, ticket)) {
              return {
                found: false,
                message: `Ticket ${ticket_id} does not belong to the signed-in user.`,
              };
            }
            return { found: true, ticket };
          },
          list_my_tickets: async () => {
            return {
              tickets: store.listTicketsForUser(cleanUser),
              currentSimDate: store.getCurrentSimDate(),
            };
          },
          log_unanswered_question: async ({ question, language }) => {
            return store.logUnansweredQuestion({
              question,
              language,
              askedByRole: cleanUser.role,
            });
          },
        },
      });

      res.json({
        reply: result.reply,
        interactionId: result.interactionId,
        toolTrace: result.toolTrace,
        assistanceState: incomingState,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Chat route error:', err);
      const msg =
        err instanceof Error ? err.message : 'Unable to process chat turn.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/chat/one-tap-ticket', async (req: Request, res: Response) => {
    try {
      const {
        user,
        originalQuery,
        clarification,
        simpleExplanation,
        userFollowUp,
        assistanceState,
      } = req.body ?? {};
      if (!isValidUserSession(user)) {
        res.status(400).json({ error: 'Valid logged-in user session is required.' });
        return;
      }
      const cleanUser: UserSession = {
        role: user.role,
        name: user.name.trim(),
        contact: user.contact.trim(),
        regNumber: user.regNumber?.trim() || undefined,
      };
      const origQ =
        typeof originalQuery === 'string' && originalQuery.trim()
          ? originalQuery.trim().slice(0, 2000)
          : '';
      if (!origQ) {
        res.status(400).json({ error: 'originalQuery is required to raise ticket.' });
        return;
      }

      const cls = await classifyOneTapTicket({
        user: cleanUser,
        originalQuery: origQ,
        clarification:
          typeof clarification === 'string' ? clarification.trim().slice(0, 1500) : undefined,
        simpleExplanation:
          typeof simpleExplanation === 'string'
            ? simpleExplanation.trim().slice(0, 3000)
            : undefined,
        userFollowUp:
          typeof userFollowUp === 'string' ? userFollowUp.trim().slice(0, 1000) : undefined,
        config: store.getConfig(),
        currentSimDate: store.getCurrentSimDate(),
      });

      const created = await store.createOrMergeTicket({
        user: cleanUser,
        category: cls.category,
        sub_query: cls.sub_query,
        department: cls.department,
        summary: `${cls.summary}\n[Raised via 1-Tap after 3-step guided assistance]`,
        urgency: cls.urgency,
        urgencyReason: cls.urgency_reason,
        source: 'e-Sahayataa',
      });

      const incomingState: AssistanceState =
        assistanceState && typeof assistanceState === 'object'
          ? {
              attemptsCompleted: Math.max(
                0,
                Number((assistanceState as AssistanceState).attemptsCompleted) || 0
              ),
              activeAttempt: (assistanceState as AssistanceState).activeAttempt ?? null,
            }
          : { attemptsCompleted: 0, activeAttempt: null };

      const nextState: AssistanceState = {
        attemptsCompleted:
          incomingState.attemptsCompleted + (incomingState.activeAttempt ? 1 : 0),
        activeAttempt: null,
      };

      res.json({
        ...created,
        classification: cls,
        assistanceState: nextState,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('One-tap ticket route error:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to classify and create one-tap ticket.',
      });
    }
  });

  app.post('/api/feedback', async (req: Request, res: Response) => {
    try {
      const { user, targetType, targetId, targetLabel, contextSnippet, rating, comment } =
        req.body ?? {};
      if (!isValidUserSession(user)) {
        res.status(400).json({ error: 'Valid user session is required.' });
        return;
      }
      if (targetType !== 'chat' && targetType !== 'ticket') {
        res.status(400).json({ error: 'targetType must be chat or ticket.' });
        return;
      }
      if (rating !== 'Helpful' && rating !== 'Unclear') {
        res.status(400).json({ error: 'rating must be Helpful or Unclear.' });
        return;
      }
      if (typeof targetId !== 'string' || !targetId.trim()) {
        res.status(400).json({ error: 'targetId is required.' });
        return;
      }
      const cleanUser: UserSession = {
        role: user.role,
        name: user.name.trim(),
        contact: user.contact.trim(),
        regNumber: user.regNumber?.trim() || undefined,
      };
      const cleanTargetLabel =
        typeof targetLabel === 'string' && targetLabel.trim()
          ? targetLabel.trim().slice(0, 160)
          : targetId.trim();
      const cleanSnippet =
        typeof contextSnippet === 'string'
          ? contextSnippet.trim().slice(0, 1500)
          : '';
      const cleanComment =
        typeof comment === 'string' && comment.trim()
          ? comment.trim().slice(0, 600)
          : undefined;

      const aiTags = await tagUserFeedback({
        targetType,
        targetLabel: cleanTargetLabel,
        contextSnippet: cleanSnippet,
        rating,
        comment: cleanComment,
        user: cleanUser,
      });

      const entry = store.addFeedbackEntry({
        userName: cleanUser.name,
        userRole: cleanUser.role,
        targetType,
        targetId: targetId.trim().slice(0, 80),
        targetLabel: cleanTargetLabel,
        rating,
        comment: cleanComment,
        aiTags,
      });

      res.json({
        entry,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Feedback tagging route error:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to tag feedback via Gemini.',
      });
    }
  });

  const ALLOWED_EXPERIENCE_OPTIONS: FeedbackExperienceOption[] = [
    'Clear answer',
    'Easy language',
    'Too slow',
    'Wrong or unclear answer',
    'Needed a human',
  ];

  app.post('/api/feedback/chat-end', async (req: Request, res: Response) => {
    try {
      const {
        user,
        starRating,
        answeredNeeded,
        whatWentOptions,
        comment,
        contactMe,
        triggerReason,
        transcript,
      } = req.body ?? {};

      if (!isValidUserSession(user)) {
        res.status(400).json({ error: 'Valid user session is required.' });
        return;
      }

      const parsedStars = Number(starRating);
      if (!Number.isInteger(parsedStars) || parsedStars < 1 || parsedStars > 5) {
        res.status(400).json({ error: 'starRating must be an integer from 1 to 5.' });
        return;
      }
      const validStars = parsedStars as 1 | 2 | 3 | 4 | 5;

      const validAnswer: FeedbackAnswerOutcome =
        answeredNeeded === 'Yes' ||
        answeredNeeded === 'Partly' ||
        answeredNeeded === 'No'
          ? answeredNeeded
          : (() => {
              throw new Error('INVALID_ANSWER');
            })();

      const cleanUser: UserSession = {
        role: user.role,
        name: user.name.trim(),
        contact: user.contact.trim(),
        regNumber: user.regNumber?.trim() || undefined,
      };

      const cleanOptions: FeedbackExperienceOption[] = Array.isArray(whatWentOptions)
        ? Array.from(
            new Set(
              whatWentOptions.filter((o): o is FeedbackExperienceOption =>
                ALLOWED_EXPERIENCE_OPTIONS.includes(o as FeedbackExperienceOption)
              )
            )
          )
        : [];

      const cleanComment =
        typeof comment === 'string' && comment.trim()
          ? comment.trim().slice(0, 1000)
          : undefined;
      const cleanContactMe = Boolean(contactMe);
      const cleanTrigger: 'user_ended' | 'inactivity_2min' =
        triggerReason === 'inactivity_2min' ? 'inactivity_2min' : 'user_ended';

      const cleanTranscript = Array.isArray(transcript)
        ? transcript
            .filter(
              (m): m is { role: 'user' | 'assistant'; text: string } =>
                Boolean(m) &&
                (m.role === 'user' || m.role === 'assistant') &&
                typeof m.text === 'string' &&
                m.text.trim().length > 0
            )
            .slice(-16)
        : [];

      // Deterministic trigger rule: offer 1-tap pre-filled e-ticket if No / Partly or 1–2 stars
      const offerPrefilledTicket =
        validAnswer === 'No' || validAnswer === 'Partly' || validStars <= 2;

      const [aiTags, prefilledTicket] = await Promise.all([
        analyzeChatSessionFeedback({
          user: cleanUser,
          starRating: validStars,
          answeredNeeded: validAnswer,
          whatWentOptions: cleanOptions,
          comment: cleanComment,
          contactMe: cleanContactMe,
          triggerReason: cleanTrigger,
          transcript: cleanTranscript,
        }),
        offerPrefilledTicket
          ? draftFeedbackPrefilledTicket({
              user: cleanUser,
              starRating: validStars,
              answeredNeeded: validAnswer,
              whatWentOptions: cleanOptions,
              comment: cleanComment,
              contactMe: cleanContactMe,
              transcript: cleanTranscript,
              config: store.getConfig(),
              currentSimDate: store.getCurrentSimDate(),
            })
          : Promise.resolve(null),
      ]);

      const entry = store.addFeedbackEntry({
        userName: cleanUser.name,
        userRole: cleanUser.role,
        targetType: 'chat_session',
        targetId: `chat-session-${Date.now()}`,
        targetLabel: `End-of-Chat Feedback (${validStars}/5 ★ · Answered: ${validAnswer})`,
        rating: `${validStars}-star` as FeedbackEntry['rating'],
        starRating: validStars,
        answeredNeeded: validAnswer,
        whatWentOptions: cleanOptions,
        contactMe: cleanContactMe,
        userContact: cleanContactMe ? cleanUser.contact : undefined,
        triggerReason: cleanTrigger,
        comment: cleanComment,
        aiTags,
      });

      res.json({
        entry,
        thankYouMessage: aiTags.thankYouMessage ?? '',
        offerPrefilledTicket,
        prefilledTicket,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'INVALID_ANSWER') {
        res
          .status(400)
          .json({ error: 'answeredNeeded must be Yes, Partly, or No.' });
        return;
      }
      console.error('End-of-chat feedback route error:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to analyze end-of-chat feedback via Gemini.',
      });
    }
  });

  app.post(
    '/api/feedback/chat-end/raise-ticket',
    async (req: Request, res: Response) => {
      try {
        const { user, feedbackId, prefilledTicket, contactMe } = req.body ?? {};
        if (!isValidUserSession(user)) {
          res.status(400).json({ error: 'Valid user session is required.' });
          return;
        }
        if (!prefilledTicket || typeof prefilledTicket !== 'object') {
          res.status(400).json({ error: 'prefilledTicket payload is required.' });
          return;
        }
        const draft = prefilledTicket as Partial<PrefilledTicketDraft>;
        if (
          typeof draft.summary !== 'string' ||
          !draft.summary.trim() ||
          typeof draft.category !== 'string' ||
          typeof draft.department !== 'string'
        ) {
          res.status(400).json({ error: 'Incomplete pre-filled ticket draft.' });
          return;
        }

        const cleanUser: UserSession = {
          role: user.role,
          name: user.name.trim(),
          contact: user.contact.trim(),
          regNumber: user.regNumber?.trim() || undefined,
        };

        const contactNote = contactMe
          ? `\n[User requested follow-up at ${cleanUser.contact} via End-of-Chat Feedback]`
          : '\n[Raised in 1 tap from End-of-Chat Feedback]';

        const created = await store.createOrMergeTicket({
          user: cleanUser,
          category: draft.category,
          sub_query:
            typeof draft.sub_query === 'string' && draft.sub_query.trim()
              ? draft.sub_query.trim().slice(0, 120)
              : 'Unresolved chat query',
          department: draft.department,
          summary: `${draft.summary.trim().slice(0, 1800)}${contactNote}`,
          urgency: draft.urgency === 'Urgent' ? 'Urgent' : 'Normal',
          urgencyReason:
            typeof draft.urgency_reason === 'string' && draft.urgency_reason.trim()
              ? draft.urgency_reason.trim().slice(0, 280)
              : 'Escalated from end-of-chat feedback.',
          source: 'e-Sahayataa',
        });

        if (typeof feedbackId === 'string' && feedbackId.trim()) {
          store.linkFeedbackTicket(feedbackId.trim(), created.ticket.id);
        }

        res.json({
          ...created,
          snapshot: store.getSnapshot(),
        });
      } catch (err) {
        console.error('End-of-chat raise-ticket route error:', err);
        res.status(500).json({
          error:
            err instanceof Error
              ? err.message
              : 'Unable to create ticket from end-of-chat feedback.',
        });
      }
    }
  );

  app.post('/api/tickets/:id/followup', async (req: Request, res: Response) => {
    try {
      const ticketId = String(req.params.id ?? '');
      const { user, note, channel } = req.body ?? {};
      if (!isValidUserSession(user)) {
        res.status(400).json({ error: 'Valid user session required.' });
        return;
      }
      const existing = store.getTicketById(ticketId);
      if (!existing) {
        res.status(404).json({ error: `Ticket ${ticketId} not found.` });
        return;
      }
      if (!userOwnsTicket(user, existing)) {
        res.status(403).json({ error: 'You can only update your own tickets.' });
        return;
      }

      const result = await store.recordFollowUpContact(
        ticketId,
        user.name.trim(),
        typeof note === 'string' ? note.trim().slice(0, 500) : undefined,
        typeof channel === 'string' ? channel : undefined
      );
      res.json({
        ...result,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Followup route error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to log follow-up.',
      });
    }
  });

  app.post('/api/tickets/:id/reopen', async (req: Request, res: Response) => {
    try {
      const ticketId = String(req.params.id ?? '');
      const { user, reason } = req.body ?? {};
      if (!isValidUserSession(user)) {
        res.status(400).json({ error: 'Valid user session required.' });
        return;
      }
      const existing = store.getTicketById(ticketId);
      if (!existing) {
        res.status(404).json({ error: `Ticket ${ticketId} not found.` });
        return;
      }
      if (!userOwnsTicket(user, existing)) {
        res.status(403).json({ error: 'You can only reopen your own tickets.' });
        return;
      }

      const cleanReason =
        typeof reason === 'string' && reason.trim()
          ? reason.trim().slice(0, 600)
          : 'Issue persists after closure.';

      const result = await store.attemptReopen(
        ticketId,
        cleanReason,
        user.name.trim()
      );
      res.json({
        ...result,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Reopen route error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to evaluate reopen.',
      });
    }
  });

  app.post(
    '/api/tickets/:id/still-not-resolved',
    async (req: Request, res: Response) => {
      try {
        const ticketId = String(req.params.id ?? '');
        const { user, note } = req.body ?? {};
        if (!isValidUserSession(user)) {
          res.status(400).json({ error: 'Valid user session required.' });
          return;
        }
        const existing = store.getTicketById(ticketId);
        if (!existing) {
          res.status(404).json({ error: `Ticket ${ticketId} not found.` });
          return;
        }
        if (!userOwnsTicket(user, existing)) {
          res.status(403).json({ error: 'You can only update your own tickets.' });
          return;
        }

        const result = await store.notifyL2Cooling(
          ticketId,
          user.name.trim(),
          typeof note === 'string' ? note.trim().slice(0, 500) : undefined
        );
        res.json({
          ...result,
          snapshot: store.getSnapshot(),
        });
      } catch (err) {
        console.error('Cooling notify error:', err);
        res.status(500).json({
          error:
            err instanceof Error ? err.message : 'Failed to notify L2 coordinator.',
        });
      }
    }
  );

  app.post('/api/admin/tickets/:id/remark', async (req: Request, res: Response) => {
    try {
      const ticketId = String(req.params.id ?? '');
      const { remark, actor } = req.body ?? {};
      if (typeof remark !== 'string' || !remark.trim()) {
        res.status(400).json({ error: 'Officer remark text is required.' });
        return;
      }
      const result = await store.addOfficerRemark(
        ticketId,
        typeof actor === 'string' && actor.trim()
          ? actor.trim().slice(0, 80)
          : 'Support Officer',
        remark.trim().slice(0, 1000)
      );
      res.json({
        ...result,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Admin remark error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to add remark.',
      });
    }
  });

  app.post('/api/admin/tickets/:id/status', async (req: Request, res: Response) => {
    try {
      const ticketId = String(req.params.id ?? '');
      const { status, actor, note } = req.body ?? {};
      if (!VALID_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Invalid ticket status.' });
        return;
      }
      const ticket = await store.updateTicketStatus(
        ticketId,
        status,
        typeof actor === 'string' && actor.trim()
          ? actor.trim().slice(0, 80)
          : 'Admin Officer',
        typeof note === 'string' ? note.trim().slice(0, 500) : undefined
      );
      res.json({
        ticket,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Admin status error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update status.',
      });
    }
  });

  app.post('/api/admin/tickets/:id/close', async (req: Request, res: Response) => {
    try {
      const ticketId = String(req.params.id ?? '');
      const { closingRemark, actor } = req.body ?? {};
      if (typeof closingRemark !== 'string') {
        res.status(400).json({ error: 'closingRemark string is required.' });
        return;
      }
      const ticket = await store.closeTicket(
        ticketId,
        closingRemark.slice(0, 1000),
        typeof actor === 'string' && actor.trim()
          ? actor.trim().slice(0, 80)
          : 'Admin Officer'
      );
      res.json({
        ticket,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Admin close ticket error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to close ticket.',
      });
    }
  });

  app.post('/api/admin/callbacks/:id/complete', (req: Request, res: Response) => {
    try {
      const taskId = String(req.params.id ?? '');
      const task = store.completeCallbackTask(taskId);
      res.json({
        task,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      res.status(404).json({
        error: err instanceof Error ? err.message : 'Callback task not found.',
      });
    }
  });

  app.post('/api/admin/fast-forward', async (req: Request, res: Response) => {
    try {
      const rawDays = Number(req.body?.days);
      if (!Number.isInteger(rawDays) || rawDays < 1 || rawDays > 14) {
        res.status(400).json({ error: 'days must be an integer between 1 and 14.' });
        return;
      }
      const result = await store.fastForwardDays(rawDays);
      res.json(result);
    } catch (err) {
      console.error('Fast-forward error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to advance time.',
      });
    }
  });

  app.post(
    '/api/admin/unanswered/:id/promote-faq',
    (req: Request, res: Response) => {
      try {
        const unansweredId = String(req.params.id ?? '');
        const { category, section, question, answer, lastUpdated } =
          req.body ?? {};
        if (
          typeof category !== 'string' ||
          !FAQ_CATEGORIES.includes(category as FaqCategory)
        ) {
          res.status(400).json({ error: 'Valid FAQ category is required.' });
          return;
        }
        if (typeof question !== 'string' || !question.trim()) {
          res.status(400).json({ error: 'Question text is required.' });
          return;
        }
        if (typeof answer !== 'string' || !answer.trim()) {
          res.status(400).json({ error: 'Answer text is required.' });
          return;
        }

        const result = store.promoteUnansweredToFaq({
          unansweredId,
          category: category as FaqCategory,
          section:
            typeof section === 'string' && section.trim()
              ? section.trim().slice(0, 100)
              : 'Staff-Added Guidance',
          question: question.trim().slice(0, 400),
          answer: answer.trim().slice(0, 3000),
          lastUpdated:
            typeof lastUpdated === 'string' && lastUpdated.trim()
              ? lastUpdated.trim().slice(0, 40)
              : undefined,
        });

        res.json({
          ...result,
          faqs: store.getAllFaqs(),
          snapshot: store.getSnapshot(),
        });
      } catch (err) {
        console.error('Promote FAQ error:', err);
        res.status(404).json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to promote unanswered question to FAQ.',
        });
      }
    }
  );

  app.put('/api/admin/config', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const partial: Partial<EscalationConfig> = {};

      if (typeof body.helplineNumber === 'string' && body.helplineNumber.trim()) {
        partial.helplineNumber = body.helplineNumber.trim().slice(0, 32);
      }

      if (typeof body.prospectusUrl === 'string' && body.prospectusUrl.trim()) {
        partial.prospectusUrl = body.prospectusUrl.trim().slice(0, 400);
      }

      if (body.faqLinks && typeof body.faqLinks === 'object') {
        const currentLinks = store.getConfig().faqLinks;
        const cleanedLinks: Record<FaqCategory, string> = { ...currentLinks };
        for (const cat of FAQ_CATEGORIES) {
          const val = (body.faqLinks as Record<string, unknown>)[cat];
          if (typeof val === 'string' && val.trim()) {
            cleanedLinks[cat] = val.trim().slice(0, 400);
          }
        }
        partial.faqLinks = cleanedLinks;
      }

      if (body.roleNames && typeof body.roleNames === 'object') {
        const currentRoles = store.getConfig().roleNames;
        const cleaned: Record<TicketLevel, string> = { ...currentRoles };
        for (const lvl of [1, 2, 3, 4] as TicketLevel[]) {
          const val = (body.roleNames as Record<string, unknown>)[String(lvl)];
          if (typeof val === 'string' && val.trim().length > 0) {
            cleaned[lvl] = val.trim().slice(0, 80);
          }
        }
        partial.roleNames = cleaned;
      }

      const numKeys = [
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
      ] as const;

      for (const k of numKeys) {
        if (body[k] !== undefined) {
          const num = Number(body[k]);
          if (Number.isFinite(num) && num >= 1 && num <= 10000) {
            partial[k] = Math.floor(num);
          }
        }
      }

      if (Array.isArray(body.repeatContactThresholds)) {
        partial.repeatContactThresholds = [
          Math.max(1, Number(body.repeatContactThresholds[0]) || 3),
          Math.max(2, Number(body.repeatContactThresholds[1]) || 6),
        ];
      }

      if (Array.isArray(body.deadlines)) {
        const validated: DeadlineConfigItem[] = [];
        for (const item of body.deadlines) {
          if (!item || typeof item !== 'object') continue;
          const d = item as Record<string, unknown>;
          if (
            typeof d.id === 'string' &&
            typeof d.label === 'string' &&
            typeof d.category === 'string' &&
            TICKET_CATEGORIES.includes(
              d.category as (typeof TICKET_CATEGORIES)[number]
            ) &&
            typeof d.deadlineDate === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(d.deadlineDate)
          ) {
            validated.push({
              id: d.id,
              label: d.label.trim().slice(0, 120),
              category: d.category as DeadlineConfigItem['category'],
              deadlineDate: d.deadlineDate,
              urgentWindowDays: Math.max(
                0,
                Math.min(30, Number(d.urgentWindowDays) || 0)
              ),
              notes:
                typeof d.notes === 'string' ? d.notes.trim().slice(0, 300) : '',
            });
          }
        }
        partial.deadlines = validated;
      }

      const updatedConfig = await store.updateConfig(partial);
      res.json({
        config: updatedConfig,
        snapshot: store.getSnapshot(),
      });
    } catch (err) {
      console.error('Update config error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update config.',
      });
    }
  });

  app.post('/api/admin/reset', (_req: Request, res: Response) => {
    const snapshot = store.reset();
    res.json({ snapshot });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output missing.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CA Student Sahayak listening on http://localhost:${port}`);
    getFaqPdfFileUris().catch((err) => {
      console.warn(
        'FAQ PDFs pre-upload deferred:',
        err instanceof Error ? err.message : err
      );
    });
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
