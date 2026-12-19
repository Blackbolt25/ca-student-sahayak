import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquareHeart,
  PhoneCall,
  Star,
  TicketCheck,
  X,
} from 'lucide-react';
import type {
  EscalationConfig,
  FeedbackAnswerOutcome,
  FeedbackEntry,
  FeedbackExperienceOption,
  PrefilledTicketDraft,
  Ticket,
  UserSession,
} from '../../shared/types';

export interface ChatEndFeedbackSubmitResult {
  entry: FeedbackEntry;
  thankYouMessage: string;
  offerPrefilledTicket: boolean;
  prefilledTicket: PrefilledTicketDraft | null;
}

export interface ChatEndRaiseTicketResult {
  action: 'created' | 'merged';
  ticket: Ticket;
}

interface ChatFeedbackModalProps {
  open: boolean;
  triggerReason: 'user_ended' | 'inactivity_2min';
  user: UserSession;
  config: EscalationConfig;
  onSubmit: (payload: {
    starRating: 1 | 2 | 3 | 4 | 5;
    answeredNeeded: FeedbackAnswerOutcome;
    whatWentOptions: FeedbackExperienceOption[];
    comment?: string;
    contactMe: boolean;
    triggerReason: 'user_ended' | 'inactivity_2min';
  }) => Promise<ChatEndFeedbackSubmitResult>;
  onRaisePrefilledTicket: (payload: {
    feedbackId: string;
    prefilledTicket: PrefilledTicketDraft;
  }) => Promise<ChatEndRaiseTicketResult>;
  onSkip: () => void;
  onStartNewChat: () => void;
  onClose: () => void;
  onOpenMyTickets: () => void;
}

const ANSWER_OUTCOMES: FeedbackAnswerOutcome[] = ['Yes', 'Partly', 'No'];

const EXPERIENCE_OPTIONS: FeedbackExperienceOption[] = [
  'Clear answer',
  'Easy language',
  'Too slow',
  'Wrong or unclear answer',
  'Needed a human',
];

const STAR_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '1 / 5 · Very poor',
  2: '2 / 5 · Needs work',
  3: '3 / 5 · Okay',
  4: '4 / 5 · Good',
  5: '5 / 5 · Excellent',
};

export default function ChatFeedbackModal({
  open,
  triggerReason,
  user,
  config,
  onSubmit,
  onRaisePrefilledTicket,
  onSkip,
  onStartNewChat,
  onClose,
  onOpenMyTickets,
}: ChatFeedbackModalProps) {
  const [starRating, setStarRating] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [answeredNeeded, setAnsweredNeeded] =
    useState<FeedbackAnswerOutcome | null>(null);
  const [whatWentOptions, setWhatWentOptions] = useState<
    FeedbackExperienceOption[]
  >([]);
  const [comment, setComment] = useState('');
  const [contactMe, setContactMe] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<ChatEndFeedbackSubmitResult | null>(
    null
  );

  const [raisingTicket, setRaisingTicket] = useState(false);
  const [raiseError, setRaiseError] = useState<string | null>(null);
  const [raisedResult, setRaisedResult] =
    useState<ChatEndRaiseTicketResult | null>(null);

  if (!open) return null;

  const toggleOption = (opt: FeedbackExperienceOption) => {
    setWhatWentOptions((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const willOfferTicket =
    answeredNeeded === 'No' ||
    answeredNeeded === 'Partly' ||
    (starRating > 0 && starRating <= 2);

  const canSubmit = starRating >= 1 && answeredNeeded !== null && !submitting;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || starRating === 0 || !answeredNeeded) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await onSubmit({
        starRating: starRating as 1 | 2 | 3 | 4 | 5,
        answeredNeeded,
        whatWentOptions,
        comment: comment.trim() || undefined,
        contactMe,
        triggerReason,
      });
      setResult(res);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit feedback.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOneTapTicket = async () => {
    if (!result?.prefilledTicket || raisingTicket) return;
    setRaisingTicket(true);
    setRaiseError(null);
    try {
      const created = await onRaisePrefilledTicket({
        feedbackId: result.entry.id,
        prefilledTicket: result.prefilledTicket,
      });
      setRaisedResult(created);
    } catch (err) {
      setRaiseError(
        err instanceof Error ? err.message : 'Unable to create e-ticket.'
      );
    } finally {
      setRaisingTicket(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2A44]/65 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-feedback-title"
    >
      <div className="bg-[#EFE8DE] border border-[#C6B7A1] rounded-2xl max-w-xl w-full shadow-lg overflow-hidden my-auto">
        {/* Aegean Sky Header */}
        <div className="bg-[#1664B0] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <MessageSquareHeart className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <h2
                id="chat-feedback-title"
                className="font-display text-base font-bold leading-snug"
              >
                Share Chat Feedback
              </h2>
              <p className="text-xs text-white/90 mt-0.5 flex items-center gap-1.5">
                {triggerReason === 'inactivity_2min' ? (
                  <>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Opened automatically after 2 minutes of chat inactivity
                    </span>
                  </>
                ) : (
                  <span>You ended this support chat · Feedback is optional</span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={result ? onClose : onSkip}
            aria-label={result ? 'Close feedback' : 'Skip feedback'}
            className="px-2.5 py-1 rounded-lg bg-[#104D88] hover:bg-[#0F2A44] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
          >
            <span>{result ? 'Close' : 'Skip'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 max-h-[80vh] overflow-y-auto">
          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* 1 to 5 Stars */}
              <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-bold text-[#0F2A44]">
                    Rate this chat (1 to 5 stars) *
                  </span>
                  {starRating > 0 && (
                    <span
                      className={`text-xs font-mono font-bold ${
                        starRating <= 2 ? 'text-[#D21624]' : 'text-[#1664B0]'
                      }`}
                    >
                      {STAR_LABELS[starRating as 1 | 2 | 3 | 4 | 5]}
                    </span>
                  )}
                </div>
                <div
                  className="flex items-center gap-2"
                  role="radiogroup"
                  aria-label="Star rating from 1 to 5"
                >
                  {([1, 2, 3, 4, 5] as const).map((star) => {
                    const active = star <= (hoveredStar || starRating);
                    const isLow = (hoveredStar || starRating) <= 2;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={starRating === star}
                        aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        onMouseEnter={() => setHoveredStar(star)}
                        onMouseLeave={() => setHoveredStar(0)}
                        onClick={() => setStarRating(star)}
                        className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? isLow
                              ? 'bg-[#F9DCE0] border-[#D21624] text-[#D21624]'
                              : 'bg-[#DFEAF5] border-[#1664B0] text-[#1664B0]'
                            : 'bg-[#EFE8DE] border-[#D2C5B3] text-[#0F2A44]/40 hover:border-[#1664B0]'
                        }`}
                      >
                        <Star
                          className={`w-6 h-6 ${active ? 'fill-current' : ''}`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* (a) Did you get the answer you needed? */}
              <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-4 space-y-2.5">
                <label className="block text-xs font-bold text-[#0F2A44]">
                  (a) Did you get the answer you needed? *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {ANSWER_OUTCOMES.map((outcome) => {
                    const selected = answeredNeeded === outcome;
                    const isAlert = outcome === 'No' || outcome === 'Partly';
                    return (
                      <button
                        key={outcome}
                        type="button"
                        onClick={() => setAnsweredNeeded(outcome)}
                        className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          selected
                            ? isAlert
                              ? 'bg-[#D21624] border-[#D21624] text-white'
                              : 'bg-[#1664B0] border-[#1664B0] text-white'
                            : 'bg-[#EFE8DE] border-[#C6B7A1] text-[#0F2A44] hover:bg-[#E4DACB]'
                        }`}
                      >
                        {outcome}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* (b) What went well or badly? */}
              <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-4 space-y-2.5">
                <span className="block text-xs font-bold text-[#0F2A44]">
                  (b) What went well or badly? (tick all that apply)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {EXPERIENCE_OPTIONS.map((opt) => {
                    const checked = whatWentOptions.includes(opt);
                    const isNegativeOpt =
                      opt === 'Too slow' ||
                      opt === 'Wrong or unclear answer' ||
                      opt === 'Needed a human';
                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          checked
                            ? isNegativeOpt
                              ? 'bg-[#F9DCE0] border-[#D21624] text-[#0F2A44]'
                              : 'bg-[#DFEAF5] border-[#1664B0] text-[#0F2A44]'
                            : 'bg-[#EFE8DE] border-[#D2C5B3] text-[#0F2A44] hover:bg-[#E4DACB]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOption(opt)}
                          className="accent-[#1664B0] w-3.5 h-3.5 shrink-0"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* (c) Optional comment box */}
              <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-4 space-y-2">
                <label
                  htmlFor="chat-feedback-comment"
                  className="block text-xs font-bold text-[#0F2A44]"
                >
                  (c) Optional comment (English, Hindi, or Hinglish)
                </label>
                <textarea
                  id="chat-feedback-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share any detail—Gemini will tag issues (Language, Wrong information, Speed, Missing FAQ) and sentiment live..."
                  className="w-full px-3 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] placeholder:text-[#0F2A44]/50 focus:outline-none focus:border-[#1664B0]"
                />
              </div>

              {/* (d) Optional checkbox Contact me about this */}
              <label className="flex items-start gap-2.5 bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactMe}
                  onChange={(e) => setContactMe(e.target.checked)}
                  className="accent-[#1664B0] w-4 h-4 mt-0.5 shrink-0"
                />
                <div className="text-xs text-[#0F2A44]">
                  <span className="font-bold block">
                    (d) Contact me about this
                  </span>
                  <span className="text-[11px] text-[#0F2A44]/75">
                    Uses your login contact:{' '}
                    <span className="font-mono font-semibold text-[#1664B0]">
                      {user.contact}
                    </span>
                  </span>
                </div>
              </label>

              {/* Deterministic Ticket Offer Notice */}
              {willOfferTicket && (
                <div className="bg-[#F9DCE0] border border-[#D21624] rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[#0F2A44]">
                  <AlertTriangle className="w-4 h-4 text-[#D21624] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#D21624]">
                      One-tap e-ticket ready after submit:
                    </span>{' '}
                    Because your rating is 1–2 stars or your question was not
                    fully answered, Gemini will draft a pre-filled e-ticket
                    summary of this chat so you can raise it into the escalation
                    engine in one tap.
                  </div>
                </div>
              )}

              {submitError && (
                <div className="bg-[#F9DCE0] border border-[#D21624] rounded-lg px-3 py-2 text-xs font-semibold text-[#D21624]">
                  {submitError}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onSkip}
                  disabled={submitting}
                  className="px-4 py-2 bg-[#E4DACB] hover:bg-[#D2C5B3] text-[#0F2A44] text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Skip Feedback
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="px-5 py-2.5 bg-[#1664B0] hover:bg-[#104D88] disabled:opacity-50 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {submitting
                      ? 'Analyzing with Gemini...'
                      : 'Submit Feedback'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Live Gemini Thank-You Message in user's language */}
              <div className="bg-[#F6F1EA] border border-[#1664B0] rounded-xl p-4 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#1664B0] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono font-bold text-[#1664B0] uppercase">
                      Thank You · {result.entry.aiTags.language}
                    </div>
                    <p className="text-sm font-semibold text-[#0F2A44] leading-relaxed">
                      {result.thankYouMessage}
                    </p>
                  </div>
                </div>

                {/* Live Gemini Tagging Summary */}
                <div className="pt-2.5 border-t border-[#D2C5B3] space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[11px] uppercase ${
                        result.entry.aiTags.sentiment === 'negative'
                          ? 'bg-[#D21624] text-white'
                          : 'bg-[#1664B0] text-white'
                      }`}
                    >
                      Sentiment: {result.entry.aiTags.sentiment}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#E4DACB] font-mono text-[11px] font-semibold text-[#0F2A44]">
                      {result.entry.starRating}/5 ★ · {result.entry.answeredNeeded}
                    </span>
                    {result.entry.aiTags.chatTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-[#F9DCE0] border border-[#D21624] text-[#0F2A44] font-semibold text-[11px]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="text-[11px] text-[#0F2A44]/85">
                    <span className="font-semibold text-[#0F2A44]">
                      Gemini Tag Summary:{' '}
                    </span>
                    {result.entry.aiTags.actionableSummary}
                  </div>
                  {result.entry.contactMe && result.entry.userContact && (
                    <div className="text-[11px] font-semibold text-[#1664B0] flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Follow-up contact noted: {result.entry.userContact}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Pre-filled 1-Tap e-Ticket Offer (when No / Partly / 1–2 stars) */}
              {result.offerPrefilledTicket && result.prefilledTicket && (
                <div className="bg-[#F9DCE0] border-2 border-[#D21624] rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TicketCheck className="w-4 h-4 text-[#D21624]" />
                      <h3 className="font-display text-sm font-bold text-[#0F2A44]">
                        Pre-filled e-Ticket (Gemini Conversation Summary)
                      </h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        result.prefilledTicket.urgency === 'Urgent'
                          ? 'bg-[#D21624] text-white'
                          : 'bg-[#1664B0] text-white'
                      }`}
                    >
                      {result.prefilledTicket.urgency}
                    </span>
                  </div>

                  <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-lg p-3 space-y-1.5 text-xs text-[#0F2A44]">
                    <div>
                      <span className="font-bold">Category:</span>{' '}
                      {result.prefilledTicket.category} ·{' '}
                      <span className="font-bold">Department:</span>{' '}
                      {result.prefilledTicket.department}
                    </div>
                    <div>
                      <span className="font-bold">Sub-query:</span>{' '}
                      {result.prefilledTicket.sub_query}
                    </div>
                    <div>
                      <span className="font-bold">Summary:</span>{' '}
                      {result.prefilledTicket.summary}
                    </div>
                    <div className="text-[11px] text-[#0F2A44]/80">
                      <span className="font-bold">Urgency reason:</span>{' '}
                      {result.prefilledTicket.urgency_reason}
                    </div>
                  </div>

                  {raiseError && (
                    <div className="text-xs font-semibold text-[#D21624]">
                      {raiseError}
                    </div>
                  )}

                  {raisedResult ? (
                    <div className="bg-[#EFE8DE] border border-[#1664B0] rounded-lg p-3 space-y-2 text-xs text-[#0F2A44]">
                      <div className="font-semibold">
                        {raisedResult.action === 'merged'
                          ? 'Merged into your existing open case'
                          : 'e-Ticket created in escalation engine'}{' '}
                        <span className="font-mono font-bold text-[#1664B0]">
                          {raisedResult.ticket.id}
                        </span>{' '}
                        · Level{' '}
                        <span className="font-mono font-bold">
                          L{raisedResult.ticket.level}
                        </span>{' '}
                        ({config.roleNames[raisedResult.ticket.level]}) ·{' '}
                        {raisedResult.ticket.department}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMyTickets();
                        }}
                        className="px-3.5 py-1.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Track in My Tickets</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={raisingTicket}
                      onClick={handleOneTapTicket}
                      className="w-full py-2.5 px-4 bg-[#D21624] hover:bg-[#A8111D] disabled:opacity-50 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {raisingTicket ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <TicketCheck className="w-4 h-4" />
                      )}
                      <span>
                        {raisingTicket
                          ? 'Submitting to Escalation Engine...'
                          : 'Raise Pre-filled e-Ticket (1 Tap)'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onStartNewChat}
                  className="px-4 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  Start New Chat
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[#E4DACB] hover:bg-[#D2C5B3] text-[#0F2A44] text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  Return to Chat
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
