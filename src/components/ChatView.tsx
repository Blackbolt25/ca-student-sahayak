import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  HelpCircle,
  Loader2,
  MessageSquareHeart,
  Send,
  ThumbsDown,
  ThumbsUp,
  TicketCheck,
  Wrench,
} from 'lucide-react';
import type {
  AssistanceState,
  AssistanceStep,
  EscalationConfig,
  FaqCategory,
  FaqEntry,
  FeedbackAnswerOutcome,
  FeedbackEntry,
  FeedbackExperienceOption,
  PrefilledTicketDraft,
  Ticket,
  UserSession,
} from '../../shared/types';
import ChatFeedbackModal, {
  type ChatEndFeedbackSubmitResult,
  type ChatEndRaiseTicketResult,
} from './ChatFeedbackModal';
import LearningAidPanel from './LearningAidPanel';
import SourceDocumentModal, {
  type ActiveSourceDocument,
} from './SourceDocumentModal';

export interface ChatToolTraceItem {
  name: string;
  arguments: Record<string, unknown>;
  result: unknown;
}

export interface AssistanceMessageMeta {
  step: AssistanceStep;
  attemptNumber: number;
  offerOneTapTicket?: boolean;
  ticketResult?: {
    action: 'created' | 'merged';
    ticket: Ticket;
  };
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  toolTrace?: ChatToolTraceItem[];
  error?: boolean;
  assistanceMeta?: AssistanceMessageMeta;
}

interface ChatViewProps {
  user: UserSession;
  userTickets: Ticket[];
  config: EscalationConfig;
  faqs?: FaqEntry[];
  currentSimDate: string;
  messages: ChatMessageItem[];
  sending: boolean;
  assistanceState: AssistanceState;
  feedbackEntries: FeedbackEntry[];
  prefillMessage?: string;
  onConsumePrefill?: () => void;
  onSendMessage: (text: string) => Promise<void>;
  onStartAssistance: (
    messageText: string,
    originalQuery: string
  ) => Promise<void>;
  onAssistanceStillUnclear: () => Promise<void>;
  onResolveAssistance: () => Promise<void>;
  onOneTapTicket: (messageId: string) => Promise<void>;
  onSubmitFeedback: (payload: {
    targetType: 'chat' | 'ticket';
    targetId: string;
    targetLabel: string;
    contextSnippet: string;
    rating: 'Helpful' | 'Unclear';
    comment?: string;
  }) => Promise<FeedbackEntry>;
  onSubmitChatEndFeedback: (payload: {
    starRating: 1 | 2 | 3 | 4 | 5;
    answeredNeeded: FeedbackAnswerOutcome;
    whatWentOptions: FeedbackExperienceOption[];
    comment?: string;
    contactMe: boolean;
    triggerReason: 'user_ended' | 'inactivity_2min';
  }) => Promise<ChatEndFeedbackSubmitResult>;
  onRaiseFeedbackTicket: (payload: {
    feedbackId: string;
    prefilledTicket: PrefilledTicketDraft;
  }) => Promise<ChatEndRaiseTicketResult>;
  onResetChatSession: () => void;
  onOpenMyTickets: () => void;
}

const SAMPLE_PROMPTS = [
  {
    lang: 'English · Exam FAQ',
    text: 'What is the fee for verification of marks in CA Intermediate/Final, and what happens if fee is deducted twice?',
  },
  {
    lang: 'Hindi · Course & Scholarship',
    text: 'सीए इंटरमीडिएट (Intermediate) रजिस्ट्रेशन की फीस कितनी है और छात्रवृत्ति (Scholarship) के लिए क्या नियम हैं?',
  },
  {
    lang: 'English · Scheme Check',
    text: 'How do paper exemptions and the Intermediate Unit Scheme work if I scored 60% in one paper?',
  },
  {
    lang: 'Hinglish · Urgent e-Ticket',
    text: 'Mera verification fee payment 2 baar kat gaya hai aur 2026-12-20 deadline paas hai, please urgent e-ticket raise karo.',
  },
];

function findFaqCategoryFromCitation(
  text: string,
  faqLinks: Record<FaqCategory, string>
): FaqCategory | null {
  const lower = text.toLowerCase();
  const categories = Object.keys(faqLinks) as FaqCategory[];
  for (const cat of categories) {
    if (lower.includes(cat.toLowerCase())) {
      return cat;
    }
  }
  if (lower.includes('digital learning hub') || lower.includes('dlh')) {
    return 'Digital Learning Hub';
  }
  if (lower.includes('campus placement') || lower.includes('placement')) {
    return 'Campus Placement';
  }
  if (
    lower.includes('spom') ||
    lower.includes('self-paced') ||
    lower.includes('self paced')
  ) {
    return 'SPOM';
  }
  if (
    lower.includes('study material') ||
    lower.includes('publication portal') ||
    lower.includes('cds')
  ) {
    return 'Study Material';
  }
  if (lower.includes('ca course') || lower.includes('course')) {
    return 'CA Course';
  }
  if (lower.includes('exam')) {
    return 'Examinations';
  }
  if (lower.includes('member')) {
    return 'Membership';
  }
  if (lower.includes('firm')) {
    return 'Firms';
  }
  if (lower.includes('scholar')) {
    return 'Scholarship';
  }
  return null;
}

function renderSourceOrInlineCitations(
  line: string,
  config: EscalationConfig,
  onOpenLocalDoc: (doc: ActiveSourceDocument) => void,
  faqs?: FaqEntry[]
) {
  const cleanLine = line.replace(/^[*_`]+|[*_`]+$/g, '').trim();

  // Check for "Source: Prospectus p. X (PDF page Y)"
  const prospectusMatch = cleanLine.match(
    /^Source:\s*Prospectus\s+p\.\s*\d+\s*\(PDF page\s+(\d+)\)/i
  );
  if (prospectusMatch) {
    const pdfPage = prospectusMatch[1];
    return (
      <a
        href={`${config.prospectusUrl}#page=${pdfPage}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#1664B0] hover:underline"
      >
        <span>{cleanLine}</span>
        <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
    );
  }

  // Check for "Source: FAQ – <Category>, ..."
  if (/^Source:\s*FAQ/i.test(cleanLine)) {
    const cat = findFaqCategoryFromCitation(cleanLine, config.faqLinks);
    const href = cat ? config.faqLinks[cat] : config.prospectusUrl;
    if (href.startsWith('/')) {
      return (
        <button
          type="button"
          onClick={() =>
            onOpenLocalDoc({
              title: cleanLine,
              url: href,
              category: cat ?? undefined,
              faqs,
            })
          }
          className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#1664B0] hover:underline text-left cursor-pointer"
        >
          <span>{cleanLine}</span>
          <Download className="w-3 h-3 shrink-0" />
        </button>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#1664B0] hover:underline"
      >
        <span>{cleanLine}</span>
        <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
    );
  }

  // Highlight inline [Page ...] or warning text
  if (
    line.includes('This section was last updated in July 2024; please confirm on icai.org')
  ) {
    return (
      <span className="inline-block bg-[#F9DCE0] border border-[#D21624] rounded-md px-2.5 py-1 text-xs font-semibold text-[#0F2A44]">
        {line}
      </span>
    );
  }

  const parts = line.split(/(\[Page[^\]]+\])/gi);
  return parts.map((part, idx) => {
    if (/^\[Page[^\]]+\]$/i.test(part)) {
      return (
        <span
          key={idx}
          className="font-mono text-[12px] font-bold text-[#1664B0] mx-0.5"
        >
          {part}
        </span>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function FormattedReply({
  text,
  config,
  faqs,
  onOpenLocalDoc,
}: {
  text: string;
  config: EscalationConfig;
  faqs?: FaqEntry[];
  onOpenLocalDoc: (doc: ActiveSourceDocument) => void;
}) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[#0F2A44]">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1" />;
        }
        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#1664B0] shrink-0" />
              <span>
                {renderSourceOrInlineCitations(
                  trimmed.replace(/^[-*•]\s+/, ''),
                  config,
                  onOpenLocalDoc,
                  faqs
                )}
              </span>
            </div>
          );
        }
        return (
          <p key={i}>
            {renderSourceOrInlineCitations(trimmed, config, onOpenLocalDoc, faqs)}
          </p>
        );
      })}
    </div>
  );
}

export default function ChatView({
  user,
  userTickets,
  config,
  faqs,
  currentSimDate,
  messages,
  sending,
  assistanceState,
  feedbackEntries,
  prefillMessage,
  onConsumePrefill,
  onSendMessage,
  onStartAssistance,
  onAssistanceStillUnclear,
  onResolveAssistance,
  onOneTapTicket,
  onSubmitFeedback,
  onSubmitChatEndFeedback,
  onRaiseFeedbackTicket,
  onResetChatSession,
  onOpenMyTickets,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [activeDoc, setActiveDoc] = useState<ActiveSourceDocument | null>(null);
  const [oneTapBusyId, setOneTapBusyId] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState<{
    messageId: string;
    rating: 'Helpful' | 'Unclear';
    comment: string;
  } | null>(null);
  const [feedbackBusyId, setFeedbackBusyId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [endFeedbackModal, setEndFeedbackModal] = useState<{
    open: boolean;
    triggerReason: 'user_ended' | 'inactivity_2min';
    sessionKey: number;
  }>({
    open: false,
    triggerReason: 'user_ended',
    sessionKey: 0,
  });
  const lastInactivityPromptCountRef = useRef<number>(0);

  useEffect(() => {
    if (prefillMessage) {
      setInput(prefillMessage);
      onConsumePrefill?.();
    }
  }, [prefillMessage, onConsumePrefill]);

  // Deterministic 2-minute (120,000 ms) inactivity trigger for end-of-chat feedback
  useEffect(() => {
    if (messages.length === 0) {
      lastInactivityPromptCountRef.current = 0;
      return;
    }
    if (sending || endFeedbackModal.open) return;
    if (lastInactivityPromptCountRef.current === messages.length) return;

    const INACTIVITY_TIMEOUT_MS = 120_000;
    const timerId = window.setTimeout(() => {
      lastInactivityPromptCountRef.current = messages.length;
      setEndFeedbackModal((prev) => ({
        open: true,
        triggerReason: 'inactivity_2min',
        sessionKey: prev.sessionKey + 1,
      }));
    }, INACTIVITY_TIMEOUT_MS);

    return () => window.clearTimeout(timerId);
  }, [messages.length, input, sending, endFeedbackModal.open]);

  const handleOpenEndChatFeedback = () => {
    if (messages.length === 0 || sending) return;
    lastInactivityPromptCountRef.current = messages.length;
    setEndFeedbackModal((prev) => ({
      open: true,
      triggerReason: 'user_ended',
      sessionKey: prev.sessionKey + 1,
    }));
  };

  const handleCloseEndFeedbackModal = () => {
    setEndFeedbackModal((prev) => ({ ...prev, open: false }));
  };

  const handleStartNewChatFromFeedback = () => {
    setEndFeedbackModal((prev) => ({ ...prev, open: false }));
    lastInactivityPromptCountRef.current = 0;
    onResetChatSession();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput('');
    await onSendMessage(text);
  };

  const handleFeedbackSave = async (msg: ChatMessageItem, originalQuery: string) => {
    if (!feedbackDraft || feedbackDraft.messageId !== msg.id) return;
    setFeedbackBusyId(msg.id);
    setFeedbackError(null);
    try {
      await onSubmitFeedback({
        targetType: 'chat',
        targetId: msg.id,
        targetLabel: `Chat Reply (${originalQuery.slice(0, 60)})`,
        contextSnippet: msg.text,
        rating: feedbackDraft.rating,
        comment: feedbackDraft.comment.trim() || undefined,
      });
      setFeedbackDraft(null);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Failed to save AI feedback tag.'
      );
    } finally {
      setFeedbackBusyId(null);
    }
  };

  const activeAttempt = assistanceState.activeAttempt;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl flex flex-col min-h-[620px] max-h-[calc(100vh-12rem)] shadow-xs">
        <div className="px-5 py-3.5 border-b border-[#D2C5B3] bg-[#EAE1D3] rounded-t-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-[#1664B0]" />
            <div>
              <h2 className="font-display text-sm font-bold text-[#0F2A44]">
                Sahayak FAQ, Prospectus & e-Sahayataa Assistant
              </h2>
              <p className="text-xs text-[#0F2A44]/75">
                Priority 1: 9 Official FAQ Documents · Priority 2: Live ICAI
                Prospectus · Text-only (English, Hindi & Hinglish)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 bg-[#1664B0] text-white rounded-md text-[11px] font-semibold">
              Channel: e-Sahayataa
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                disabled={sending}
                onClick={handleOpenEndChatFeedback}
                className="px-3 py-1 bg-[#D21624] hover:bg-[#A8111D] disabled:opacity-50 text-white rounded-md text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <MessageSquareHeart className="w-3.5 h-3.5" />
                <span>End Chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Deterministic 3-Step Assistance Attempt Tracker */}
        <div className="px-5 py-2 border-b border-[#D2C5B3] bg-[#EFE8DE] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-[#0F2A44]">
              Guided Attempts Completed: {assistanceState.attemptsCompleted}
            </span>
            {activeAttempt ? (
              <span className="px-2 py-0.5 rounded-md bg-[#D21624] text-white font-semibold text-[11px]">
                Attempt #{activeAttempt.attemptNumber} · Step {activeAttempt.step}/3
                (1. Clarify → 2. Simpler + Example → 3. 1-Tap e-Ticket)
              </span>
            ) : (
              <span className="text-[#0F2A44]/75">
                Unclear reply flow: Clarify → Simplify + Example → 1-Tap e-Ticket (counts together as 1 attempt)
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="py-4 space-y-6">
              <div className="max-w-2xl">
                <p className="text-sm text-[#0F2A44] font-semibold">
                  Namaste {user.name}. Ask any CA Course, Examination,
                  Membership, Firms, Scholarship, Digital Learning Hub, Campus
                  Placement, SPOM, or Study Material question in English, Hindi,
                  or Hinglish, or raise an e-Sahayataa ticket.
                </p>
                <p className="text-xs text-[#0F2A44]/80 mt-1.5 leading-relaxed">
                  Every grounded answer includes a clickable source citation and
                  supports <span className="font-semibold">Explain simply</span>{' '}
                  and <span className="font-semibold">Test me</span> right below
                  the reply.
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#0F2A44] mb-2.5">
                  Try a grounded FAQ or e-Sahayataa prompt:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SAMPLE_PROMPTS.map((sample) => (
                    <button
                      key={sample.lang}
                      type="button"
                      disabled={sending}
                      onClick={() => onSendMessage(sample.text)}
                      className="text-left p-3.5 bg-[#EFE8DE] hover:bg-[#E4DACB] border border-[#D2C5B3] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="text-[11px] font-mono font-bold text-[#1664B0] mb-1">
                        {sample.lang}
                      </div>
                      <div className="text-xs text-[#0F2A44] leading-snug">
                        {sample.text}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const prevUserMsg =
                idx > 0 && messages[idx - 1]?.role === 'user'
                  ? messages[idx - 1].text
                  : activeAttempt?.originalQuery || 'CA Topic Discussed';
              const existingFeedback = feedbackEntries.find(
                (f) => f.targetType === 'chat' && f.targetId === msg.id
              );
              const stepMeta = msg.assistanceMeta;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-[#0F2A44]/70 mb-1 flex flex-wrap items-center gap-2">
                    <span>
                      {msg.role === 'user'
                        ? `${user.name} · e-Sahayataa`
                        : 'CA Student Sahayak'}
                    </span>
                    {stepMeta && (
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold text-[10px] ${
                          stepMeta.step === 3
                            ? 'bg-[#D21624] text-white'
                            : 'bg-[#1664B0] text-white'
                        }`}
                      >
                        Attempt #{stepMeta.attemptNumber} · Step {stepMeta.step}/3:{' '}
                        {stepMeta.step === 1
                          ? 'Clarifying Question'
                          : stepMeta.step === 2
                            ? 'Simpler Words + Example'
                            : '1-Tap e-Ticket Offer'}
                      </span>
                    )}
                  </div>

                  <div
                    className={`max-w-[90%] rounded-xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-[#1664B0] text-white text-sm leading-relaxed'
                        : msg.error
                          ? 'bg-[#F9DCE0] border border-[#D21624] text-[#0F2A44] text-sm'
                          : stepMeta?.step === 3
                            ? 'bg-[#F9DCE0] border border-[#D21624] text-[#0F2A44]'
                            : 'bg-[#EFE8DE] border border-[#D2C5B3] text-[#0F2A44]'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    ) : msg.error ? (
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-[#D21624] shrink-0 mt-0.5" />
                        <span>{msg.text}</span>
                      </div>
                    ) : (
                      <div>
                        <FormattedReply
                          text={msg.text}
                          config={config}
                          faqs={faqs}
                          onOpenLocalDoc={setActiveDoc}
                        />

                        {/* Step 1 cue */}
                        {stepMeta?.step === 1 && activeAttempt?.step === 1 && (
                          <div className="mt-3 pt-2.5 border-t border-[#D2C5B3] text-xs font-medium text-[#1664B0]">
                            Reply below in English, Hindi, or Hinglish to receive Step 2 (simpler explanation with an example).
                          </div>
                        )}

                        {/* Step 2 controls */}
                        {stepMeta?.step === 2 && activeAttempt?.step === 2 && (
                          <div className="mt-3 pt-3 border-t border-[#D2C5B3] flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={sending}
                              onClick={onResolveAssistance}
                              className="px-3 py-1.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Got it, resolved (+1 attempt counted)</span>
                            </button>
                            <button
                              type="button"
                              disabled={sending}
                              onClick={onAssistanceStillUnclear}
                              className="px-3 py-1.5 bg-[#D21624] hover:bg-[#A8111D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <span>Still unclear → Step 3 (1-Tap e-Ticket)</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* Step 3 1-Tap e-Ticket CTA or Result */}
                        {stepMeta?.step === 3 && (
                          <div className="mt-3 pt-3 border-t border-[#D2C5B3] space-y-2">
                            {stepMeta.ticketResult ? (
                              <div className="bg-[#F6F1EA] border border-[#1664B0] rounded-lg p-3 text-xs space-y-1.5">
                                <div className="font-bold text-[#1664B0] flex flex-wrap items-center gap-2">
                                  <TicketCheck className="w-4 h-4 shrink-0" />
                                  <span>
                                    {stepMeta.ticketResult.action === 'merged'
                                      ? 'Merged into open e-Sahayataa ticket'
                                      : 'Created e-Sahayataa ticket'}{' '}
                                    {stepMeta.ticketResult.ticket.id}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      stepMeta.ticketResult.ticket.urgency === 'Urgent'
                                        ? 'bg-[#D21624] text-white'
                                        : 'bg-[#1664B0] text-white'
                                    }`}
                                  >
                                    {stepMeta.ticketResult.ticket.urgency}
                                  </span>
                                </div>
                                <div className="text-[#0F2A44]">
                                  {stepMeta.ticketResult.ticket.department} · Level L
                                  {stepMeta.ticketResult.ticket.level} (
                                  {config.roleNames[stepMeta.ticketResult.ticket.level]}) ·{' '}
                                  {stepMeta.ticketResult.ticket.urgencyReason}
                                </div>
                                <button
                                  type="button"
                                  onClick={onOpenMyTickets}
                                  className="text-xs font-bold text-[#1664B0] hover:underline cursor-pointer"
                                >
                                  Open My Tickets Timeline →
                                </button>
                              </div>
                            ) : (
                              activeAttempt?.step === 3 && (
                                <button
                                  type="button"
                                  disabled={sending || oneTapBusyId === msg.id}
                                  onClick={async () => {
                                    setOneTapBusyId(msg.id);
                                    try {
                                      await onOneTapTicket(msg.id);
                                    } finally {
                                      setOneTapBusyId(null);
                                    }
                                  }}
                                  className="px-4 py-2 bg-[#D21624] hover:bg-[#A8111D] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  {oneTapBusyId === msg.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <TicketCheck className="w-3.5 h-3.5" />
                                  )}
                                  <span>Raise e-Ticket (1 Tap)</span>
                                </button>
                              )
                            )}
                          </div>
                        )}

                        {!stepMeta && (
                          <>
                            <LearningAidPanel
                              compact
                              topic={prevUserMsg}
                              content={msg.text}
                            />

                            {/* Unclear 3-step trigger + Live Gemini Feedback Tagging */}
                            <div className="mt-3 pt-2.5 border-t border-[#D2C5B3] flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                disabled={sending || Boolean(activeAttempt)}
                                onClick={() =>
                                  onStartAssistance(msg.text, prevUserMsg)
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold bg-[#E4DACB] hover:bg-[#D2C5B3] text-[#0F2A44] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <HelpCircle className="w-3.5 h-3.5 text-[#D21624]" />
                                <span>Unclear? Guide me (Step 1)</span>
                              </button>

                              {!existingFeedback && (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] text-[#0F2A44]/70">
                                    Feedback:
                                  </span>
                                  <button
                                    type="button"
                                    disabled={feedbackBusyId === msg.id}
                                    onClick={() =>
                                      setFeedbackDraft({
                                        messageId: msg.id,
                                        rating: 'Helpful',
                                        comment: '',
                                      })
                                    }
                                    className="px-2 py-1 text-[11px] font-semibold bg-[#F6F1EA] hover:bg-[#DFEAF5] border border-[#C6B7A1] text-[#0F2A44] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ThumbsUp className="w-3 h-3 text-[#1664B0]" />
                                    <span>Helpful</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={feedbackBusyId === msg.id}
                                    onClick={() =>
                                      setFeedbackDraft({
                                        messageId: msg.id,
                                        rating: 'Unclear',
                                        comment: '',
                                      })
                                    }
                                    className="px-2 py-1 text-[11px] font-semibold bg-[#F6F1EA] hover:bg-[#F9DCE0] border border-[#C6B7A1] text-[#0F2A44] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <ThumbsDown className="w-3 h-3 text-[#D21624]" />
                                    <span>Unclear</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {feedbackDraft?.messageId === msg.id && !existingFeedback && (
                              <div className="mt-2.5 p-2.5 bg-[#F6F1EA] border border-[#C6B7A1] rounded-lg space-y-2">
                                <div className="text-[11px] font-semibold text-[#0F2A44]">
                                  Rate as{' '}
                                  <span
                                    className={
                                      feedbackDraft.rating === 'Helpful'
                                        ? 'text-[#1664B0]'
                                        : 'text-[#D21624]'
                                    }
                                  >
                                    {feedbackDraft.rating}
                                  </span>{' '}
                                  (tagged live by Gemini):
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    value={feedbackDraft.comment}
                                    onChange={(e) =>
                                      setFeedbackDraft((prev) =>
                                        prev ? { ...prev, comment: e.target.value } : null
                                      )
                                    }
                                    placeholder="Optional comment (English, Hindi, or Hinglish)..."
                                    className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] focus:outline-none focus:border-[#1664B0]"
                                  />
                                  <button
                                    type="button"
                                    disabled={feedbackBusyId === msg.id}
                                    onClick={() => handleFeedbackSave(msg, prevUserMsg)}
                                    className="px-3 py-1.5 bg-[#1664B0] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                  >
                                    {feedbackBusyId === msg.id && (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    )}
                                    <span>Save Tag</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setFeedbackDraft(null)}
                                    className="px-2.5 py-1.5 text-xs bg-[#E4DACB] text-[#0F2A44] rounded-lg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                                {feedbackError && (
                                  <div className="text-[11px] font-semibold text-[#D21624]">
                                    {feedbackError}
                                  </div>
                                )}
                              </div>
                            )}

                            {existingFeedback && (
                              <div className="mt-2.5 p-2.5 bg-[#F6F1EA] border border-[#D2C5B3] rounded-lg text-[11px] space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-bold ${
                                      existingFeedback.aiTags.sentiment ===
                                      'negative'
                                        ? 'bg-[#D21624] text-white'
                                        : 'bg-[#1664B0] text-white'
                                    }`}
                                  >
                                    {existingFeedback.aiTags.sentiment}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#E4DACB] font-semibold text-[#0F2A44]">
                                    {existingFeedback.aiTags.primaryTag}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#EAE1D3] font-mono text-[#0F2A44]">
                                    {existingFeedback.aiTags.topicArea} ·{' '}
                                    {existingFeedback.aiTags.language}
                                  </span>
                                </div>
                                <div className="text-[#0F2A44]/85">
                                  AI Summary: {existingFeedback.aiTags.actionableSummary}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.toolTrace && msg.toolTrace.length > 0 && (
                    <div className="mt-2 max-w-[90%] w-full bg-[#EFE8DE] border border-[#D2C5B3] rounded-xl px-3.5 py-2.5 text-xs space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-[#0F2A44]">
                        <Wrench className="w-3.5 h-3.5 text-[#1664B0]" />
                        <span>Gemini Function Call Trace</span>
                      </div>
                      {msg.toolTrace.map((trace, tIdx) => {
                        const resObj =
                          trace.result && typeof trace.result === 'object'
                            ? (trace.result as Record<string, unknown>)
                            : null;
                        const createdTicket =
                          resObj?.ticket && typeof resObj.ticket === 'object'
                            ? (resObj.ticket as Ticket)
                            : null;

                        return (
                          <div
                            key={tIdx}
                            className="pt-1.5 border-t border-[#D2C5B3] text-[#0F2A44]"
                          >
                            <div className="font-mono text-[11px] text-[#1664B0] font-semibold">
                              {trace.name}(
                              {Object.entries(trace.arguments)
                                .map(([k, v]) => `${k}="${String(v)}"`)
                                .join(', ')}
                              )
                            </div>
                            {trace.name === 'create_ticket' && createdTicket && (
                              <div className="mt-1 text-xs">
                                {resObj?.action === 'merged'
                                  ? 'Merged into open e-Sahayataa ticket'
                                  : 'Created e-Sahayataa ticket'}{' '}
                                <span className="font-mono font-bold">
                                  {createdTicket.id}
                                </span>{' '}
                                · {createdTicket.department} · Level{' '}
                                <span className="font-mono font-bold">
                                  L{createdTicket.level}
                                </span>{' '}
                                ({config.roleNames[createdTicket.level]}) ·{' '}
                                {createdTicket.urgency === 'Urgent' ? (
                                  <span className="bg-[#D21624] text-white px-1.5 py-0.5 rounded font-semibold text-[11px]">
                                    Urgent
                                  </span>
                                ) : (
                                  <span className="font-semibold">Normal</span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs font-medium text-[#1664B0]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Checking 9 official FAQs & live ICAI Prospectus via Gemini...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#D2C5B3] bg-[#EAE1D3] rounded-b-xl flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder={
              activeAttempt?.step === 1
                ? 'Type your clarification (Step 2 will explain simply with an example)...'
                : activeAttempt?.step === 2
                  ? 'Type follow-up or tap Still unclear / Resolved above...'
                  : 'Ask in English, Hindi, or Hinglish, or request an e-Sahayataa ticket...'
            }
            className="flex-1 px-3.5 py-2.5 text-sm bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] placeholder:text-[#0F2A44]/50 focus:outline-none focus:border-[#1664B0] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 bg-[#1664B0] hover:bg-[#104D88] disabled:opacity-50 text-white text-sm font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>

      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <TicketCheck className="w-4 h-4 text-[#1664B0]" />
              <h3 className="font-display text-sm font-bold text-[#0F2A44]">
                My e-Tickets ({userTickets.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenMyTickets}
              className="text-xs font-semibold text-[#1664B0] hover:underline cursor-pointer"
            >
              View Timeline
            </button>
          </div>

          {userTickets.length === 0 ? (
            <p className="text-xs text-[#0F2A44]/75 leading-relaxed">
              No tickets found for {user.name}. Report any issue in chat to raise
              an e-Sahayataa ticket.
            </p>
          ) : (
            <div className="divide-y divide-[#D2C5B3]">
              {userTickets.slice(0, 6).map((t) => (
                <div key={t.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F2A44]">
                      {t.id}
                    </span>
                    <span className="text-xs font-mono font-semibold text-[#1664B0]">
                      L{t.level} · {t.status}
                    </span>
                  </div>
                  <div className="text-xs text-[#0F2A44] mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span>{t.category}</span>
                    {t.urgency === 'Urgent' && (
                      <span className="bg-[#D21624] text-white px-1.5 py-0.5 rounded text-[10px] font-semibold">
                        Urgent
                      </span>
                    )}
                    {t.priorityCase && (
                      <span className="bg-[#D21624] text-white px-1.5 py-0.5 rounded text-[10px] font-semibold">
                        Priority Case
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#0F2A44]/70 mt-1">
                    Remarks left at L{t.level}:{' '}
                    {Math.max(
                      0,
                      config.maxRemarksPerLevel - t.remarksAtCurrentLevel
                    )}
                    /{config.maxRemarksPerLevel} · Total {t.totalRemarksUsed}/
                    {config.maxTotalRemarks}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <CalendarClock className="w-4 h-4 text-[#1664B0]" />
            <h3 className="font-display text-sm font-bold text-[#0F2A44]">
              Active Urgent Deadlines Table
            </h3>
          </div>
          <p className="text-xs text-[#0F2A44]/75 mb-3 leading-relaxed">
            Sim Date: <span className="font-mono font-bold">{currentSimDate}</span>.
            Urgent tickets skip L1 and start at L2 (
            {config.urgentSlaWorkingDays}-working-day SLA).
          </p>
          <div className="divide-y divide-[#D2C5B3]">
            {config.deadlines.map((dl) => (
              <div key={dl.id} className="py-2.5 first:pt-1 last:pb-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F2A44]">
                    {dl.category}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#1664B0] tabular-nums">
                    {dl.deadlineDate}
                  </span>
                </div>
                <div className="text-[11px] text-[#0F2A44]/75 mt-0.5">
                  {dl.label} · Urgent ≤ {dl.urgentWindowDays}d
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <SourceDocumentModal doc={activeDoc} onClose={() => setActiveDoc(null)} />
      <ChatFeedbackModal
        key={endFeedbackModal.sessionKey}
        open={endFeedbackModal.open}
        triggerReason={endFeedbackModal.triggerReason}
        user={user}
        config={config}
        onSubmit={onSubmitChatEndFeedback}
        onRaisePrefilledTicket={onRaiseFeedbackTicket}
        onSkip={handleCloseEndFeedbackModal}
        onStartNewChat={handleStartNewChatFromFeedback}
        onClose={handleCloseEndFeedbackModal}
        onOpenMyTickets={onOpenMyTickets}
      />
    </div>
  );
}
