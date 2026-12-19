import { useState } from 'react';
import {
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { QuizEvaluationItem, QuizQuestion } from '../../shared/types';

interface LearningAidPanelProps {
  topic: string;
  content: string;
  sourceLabel?: string;
  isJuly2024Slides?: boolean;
  defaultLanguage?: 'English' | 'Hindi' | 'Hinglish';
  compact?: boolean;
}

type AidLanguage = 'English' | 'Hindi' | 'Hinglish';

export default function LearningAidPanel({
  topic,
  content,
  sourceLabel,
  isJuly2024Slides,
  defaultLanguage = 'English',
  compact = false,
}: LearningAidPanelProps) {
  const [language, setLanguage] = useState<AidLanguage>(defaultLanguage);

  const [explainOpen, setExplainOpen] = useState(false);
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [simpleResult, setSimpleResult] = useState<{
    lang: AidLanguage;
    explanation: string;
    workedExample: string;
  } | null>(null);

  const [quizOpen, setQuizOpen] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [grading, setGrading] = useState(false);
  const [evaluations, setEvaluations] = useState<QuizEvaluationItem[] | null>(
    null
  );
  const [summaryTip, setSummaryTip] = useState<string | null>(null);

  const handleExplainSimply = async (chosenLang?: AidLanguage) => {
    const target = chosenLang ?? language;
    setLanguage(target);
    setExplainOpen(true);
    setExplainError(null);
    setExplainLoading(true);
    try {
      const res = await fetch('/api/learning/explain-simply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          content,
          targetLanguage: target,
          sourceLabel,
          isJuly2024Slides,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not simplify answer.');
      }
      setSimpleResult({
        lang: target,
        explanation: data.explanation,
        workedExample: data.workedExample,
      });
    } catch (err) {
      setExplainError(
        err instanceof Error ? err.message : 'Unable to generate explanation.'
      );
    } finally {
      setExplainLoading(false);
    }
  };

  const handleStartQuiz = async () => {
    setQuizOpen(true);
    setQuizError(null);
    setEvaluations(null);
    setSummaryTip(null);
    setUserAnswers({});
    setQuizLoading(true);
    try {
      const res = await fetch('/api/learning/test-me', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          content,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate quiz.');
      }
      setQuestions(data.questions ?? []);
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : 'Unable to generate quiz.'
      );
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (questions.length === 0) return;
    setGrading(true);
    setQuizError(null);
    try {
      const answerArray = questions.map((_, idx) =>
        userAnswers[idx] !== undefined ? userAnswers[idx] : -1
      );
      const res = await fetch('/api/learning/quiz-grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          content,
          questions,
          userAnswers: answerArray,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not evaluate answers.');
      }
      setEvaluations(data.evaluations ?? []);
      setSummaryTip(data.summaryTip ?? null);
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : 'Unable to evaluate quiz.'
      );
    } finally {
      setGrading(false);
    }
  };

  const allAnswered =
    questions.length > 0 &&
    questions.every((_, idx) => userAnswers[idx] !== undefined);
  const correctCount =
    evaluations?.filter((ev) => ev.isCorrect).length ?? 0;

  return (
    <div className={compact ? 'mt-2.5 space-y-2.5' : 'mt-3.5 space-y-3'}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center bg-[#E4DACB] border border-[#D2C5B3] rounded-lg p-0.5 gap-0.5">
          {(['English', 'Hindi', 'Hinglish'] as AidLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => {
                setLanguage(lang);
                if (explainOpen && simpleResult?.lang !== lang) {
                  handleExplainSimply(lang);
                }
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                language === lang
                  ? 'bg-[#1664B0] text-white'
                  : 'text-[#0F2A44] hover:bg-[#EFE8DE]'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => handleExplainSimply(language)}
          disabled={explainLoading}
          className="px-3 py-1.5 bg-[#1664B0] hover:bg-[#104D88] disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          {explainLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>Explain simply</span>
        </button>

        <button
          type="button"
          onClick={handleStartQuiz}
          disabled={quizLoading}
          className="px-3 py-1.5 bg-[#E4DACB] hover:bg-[#D8CCBA] border border-[#C6B7A1] disabled:opacity-60 text-[#0F2A44] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          {quizLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1664B0]" />
          ) : (
            <GraduationCap className="w-3.5 h-3.5 text-[#1664B0]" />
          )}
          <span>Test me</span>
        </button>
      </div>

      {explainOpen && (
        <div className="bg-[#EFE8DE] border border-[#1664B0]/40 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1664B0] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Simple Explanation ({language})
            </span>
            <button
              type="button"
              onClick={() => setExplainOpen(false)}
              className="text-[11px] font-semibold text-[#0F2A44]/70 hover:text-[#0F2A44] cursor-pointer"
            >
              Hide
            </button>
          </div>

          {explainLoading ? (
            <div className="flex items-center gap-2 text-xs text-[#0F2A44]/80 py-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1664B0]" />
              <span>Writing simple explanation and worked example in {language}...</span>
            </div>
          ) : explainError ? (
            <div className="text-xs text-[#D21624] bg-[#F9DCE0] border border-[#D21624] rounded-lg px-3 py-2 font-medium">
              {explainError}
            </div>
          ) : simpleResult ? (
            <div className="space-y-2 text-xs text-[#0F2A44] leading-relaxed">
              <p>{simpleResult.explanation}</p>
              <div className="bg-[#E4DACB] border border-[#D2C5B3] rounded-lg p-3">
                <div className="text-[11px] font-bold text-[#1664B0] mb-1">
                  Worked Example
                </div>
                <p className="whitespace-pre-wrap">{simpleResult.workedExample}</p>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {quizOpen && (
        <div className="bg-[#EFE8DE] border border-[#C6B7A1] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0F2A44] inline-flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#1664B0]" />
              Quick Check — 3 Questions ({language})
            </span>
            <button
              type="button"
              onClick={() => setQuizOpen(false)}
              className="text-[11px] font-semibold text-[#0F2A44]/70 hover:text-[#0F2A44] cursor-pointer"
            >
              Close
            </button>
          </div>

          {quizLoading ? (
            <div className="flex items-center gap-2 text-xs text-[#0F2A44]/80 py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1664B0]" />
              <span>Preparing 3 grounded check questions...</span>
            </div>
          ) : quizError ? (
            <div className="text-xs text-[#D21624] bg-[#F9DCE0] border border-[#D21624] rounded-lg px-3 py-2 font-medium">
              {quizError}
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q, qIdx) => {
                const evalItem = evaluations?.find((e) => e.questionId === q.id) ?? evaluations?.[qIdx];
                const picked = userAnswers[qIdx];

                return (
                  <div
                    key={q.id}
                    className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-lg p-3 space-y-2"
                  >
                    <p className="text-xs font-semibold text-[#0F2A44]">
                      Q{qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = picked === optIdx;
                        const isRightOpt = optIdx === q.correctIndex;

                        let optClass =
                          'bg-[#EFE8DE] border-[#D2C5B3] text-[#0F2A44] hover:bg-[#E4DACB]';
                        if (evaluations) {
                          if (isRightOpt) {
                            optClass =
                              'bg-[#E4DACB] border-[#1664B0] text-[#0F2A44] font-semibold';
                          } else if (isPicked && !isRightOpt) {
                            optClass =
                              'bg-[#F9DCE0] border-[#D21624] text-[#0F2A44] font-semibold';
                          }
                        } else if (isPicked) {
                          optClass =
                            'bg-[#1664B0] border-[#1664B0] text-white font-semibold';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={Boolean(evaluations) || grading}
                            onClick={() =>
                              setUserAnswers((prev) => ({
                                ...prev,
                                [qIdx]: optIdx,
                              }))
                            }
                            className={`w-full text-left px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer disabled:cursor-default flex items-center justify-between gap-2 ${optClass}`}
                          >
                            <span>
                              {String.fromCharCode(65 + optIdx)}. {opt}
                            </span>
                            {evaluations && isRightOpt && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#1664B0] shrink-0" />
                            )}
                            {evaluations && isPicked && !isRightOpt && (
                              <XCircle className="w-3.5 h-3.5 text-[#D21624] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {evalItem && (
                      <div
                        className={`text-xs rounded-lg px-3 py-2 border ${
                          evalItem.isCorrect
                            ? 'bg-[#EAE1D3] border-[#1664B0]/40 text-[#0F2A44]'
                            : 'bg-[#F9DCE0] border-[#D21624] text-[#0F2A44]'
                        }`}
                      >
                        <span className="font-bold mr-1">
                          {evalItem.isCorrect ? 'Correct:' : 'Explanation:'}
                        </span>
                        {evalItem.explanation}
                      </div>
                    )}
                  </div>
                );
              })}

              {!evaluations ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[#0F2A44]/75">
                    Select one option for all 3 questions to check answers.
                  </span>
                  <button
                    type="button"
                    disabled={!allAnswered || grading}
                    onClick={handleSubmitQuiz}
                    className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] disabled:opacity-50 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {grading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Check Answers</span>
                  </button>
                </div>
              ) : (
                <div className="bg-[#EAE1D3] border border-[#C6B7A1] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0F2A44]">
                  <div>
                    <span className="font-bold">
                      Score: {correctCount}/{questions.length}
                    </span>
                    {summaryTip && <span className="ml-2">{summaryTip}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={handleStartQuiz}
                    className="px-3 py-1 bg-[#1664B0] hover:bg-[#104D88] text-white text-[11px] font-semibold rounded-md cursor-pointer"
                  >
                    Try another 3 questions
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
