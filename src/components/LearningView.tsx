import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CheckSquare,
  Download,
  ExternalLink,
  MessageSquarePlus,
  Search,
  Square,
} from 'lucide-react';
import type {
  EscalationConfig,
  FaqCategory,
  FaqEntry,
  MemberTopicGuide,
  StageChecklistItem,
  StudentStage,
  UserSession,
} from '../../shared/types';
import LearningAidPanel from './LearningAidPanel';
import SourceDocumentModal, {
  type ActiveSourceDocument,
} from './SourceDocumentModal';

interface LearningViewProps {
  user: UserSession;
  config: EscalationConfig;
  faqs: FaqEntry[];
  stageChecklists: Record<StudentStage, StageChecklistItem[]>;
  memberTopics: MemberTopicGuide[];
  onAskInChat: (prefill?: string) => void;
}

const STUDENT_STAGES: StudentStage[] = [
  'Foundation',
  'Intermediate',
  'Final',
  'Articleship',
];

const FAQ_TABS: Array<'All' | FaqCategory> = [
  'All',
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

export default function LearningView({
  user,
  config,
  faqs,
  stageChecklists,
  memberTopics,
  onAskInChat,
}: LearningViewProps) {
  const [selectedStage, setSelectedStage] = useState<StudentStage>('Foundation');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [activeCategory, setActiveCategory] = useState<'All' | FaqCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDoc, setActiveDoc] = useState<ActiveSourceDocument | null>(null);

  const storageKey = `sahayak_checklist_${user.role}_${user.regNumber || user.contact}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setCheckedSteps(JSON.parse(saved) as Record<string, boolean>);
      }
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  const toggleStep = (stepId: string) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [stepId]: !prev[stepId] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const currentChecklist = stageChecklists[selectedStage] ?? [];
  const completedCount = currentChecklist.filter((i) => checkedSteps[i.id]).length;

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter((f) => {
      if (activeCategory !== 'All' && f.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.section.toLowerCase().includes(q) ||
        f.questionRef.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    });
  }, [faqs, activeCategory, searchQuery]);

  const getSourceHref = (cat?: FaqCategory, prospectusPage?: number): string => {
    if (cat && config.faqLinks[cat]) {
      return config.faqLinks[cat];
    }
    if (prospectusPage) {
      return `${config.prospectusUrl}#page=${prospectusPage + 2}`;
    }
    return config.prospectusUrl;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* Top Personalized Guidance Section */}
      {user.role === 'Student' ? (
        <section className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#1664B0] uppercase tracking-wide">
                Student Learning Companion
              </div>
              <h2 className="font-display text-xl font-bold text-[#0F2A44] mt-0.5">
                Pick Your CA Stage for Your Next-Steps Checklist
              </h2>
              <p className="text-xs text-[#0F2A44]/80 mt-1">
                Every milestone links directly to the verified FAQ document or
                ICAI Prospectus section.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskInChat(
                  `I am at the ${selectedStage} stage. Can you clarify my next registration or exam steps?`
                )
              }
              className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Ask Sahayak Assistant</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap bg-[#E4DACB] border border-[#D2C5B3] rounded-xl p-1 gap-1">
              {STUDENT_STAGES.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setSelectedStage(stage)}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    selectedStage === stage
                      ? 'bg-[#1664B0] text-white shadow-xs'
                      : 'text-[#0F2A44] hover:bg-[#EFE8DE]'
                  }`}
                >
                  {stage}
                </button>
              ))}
            </div>
            <div className="text-xs font-mono font-semibold text-[#0F2A44]">
              Checklist progress: {completedCount}/{currentChecklist.length} done
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {currentChecklist.map((item) => {
              const done = Boolean(checkedSteps[item.id]);
              const href = getSourceHref(item.faqCategory, item.prospectusPage);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    done
                      ? 'bg-[#EAE1D3] border-[#1664B0]/50'
                      : 'bg-[#EFE8DE] border-[#D2C5B3]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleStep(item.id)}
                      aria-label={`Mark ${item.title} as ${done ? 'incomplete' : 'complete'}`}
                      className="mt-0.5 text-[#1664B0] shrink-0 cursor-pointer"
                    >
                      {done ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <div className="flex-1 space-y-1.5">
                      <div
                        className={`text-sm font-bold text-[#0F2A44] ${
                          done ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {item.title}
                      </div>
                      <p className="text-xs text-[#0F2A44]/85 leading-relaxed">
                        {item.detail}
                      </p>
                      <div className="pt-1">
                        {href.startsWith('/') ? (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveDoc({
                                title: `Source: ${item.sourceLabel}`,
                                url: href,
                                category: item.faqCategory,
                                faqs,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1664B0] hover:underline text-left cursor-pointer"
                          >
                            <span>Source: {item.sourceLabel}</span>
                            <Download className="w-3 h-3 shrink-0" />
                          </button>
                        ) : (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1664B0] hover:underline"
                          >
                            <span>Source: {item.sourceLabel}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#1664B0] uppercase tracking-wide">
                Member Guidance Companion
              </div>
              <h2 className="font-display text-xl font-bold text-[#0F2A44] mt-0.5">
                Membership, Firms, Scholarship, DLH & Publications
              </h2>
              <p className="text-xs text-[#0F2A44]/80 mt-1">
                Verified operational procedures from ICAI Member Services,
                Firms, Scholarship, Digital Learning Hub, and Study Material
                FAQ documents.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskInChat(
                  'Can you explain the steps and timelines for Form 117 / Form 18 or Certificate of Practice?'
                )
              }
              className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Ask Sahayak Assistant</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {memberTopics.map((topic) => (
              <div
                key={topic.id}
                className="bg-[#EFE8DE] border border-[#D2C5B3] rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1664B0]">
                      <Briefcase className="w-3.5 h-3.5" />
                      {topic.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCategory(topic.category)}
                      className="text-[11px] font-semibold text-[#1664B0] hover:underline cursor-pointer"
                    >
                      Filter FAQs
                    </button>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#0F2A44]">
                    {topic.title}
                  </h3>
                  <p className="text-xs text-[#0F2A44]/85 leading-relaxed">
                    {topic.summary}
                  </p>
                  <ul className="space-y-1.5 pt-1">
                    {topic.keyPoints.map((pt, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-[#0F2A44] flex items-start gap-2"
                      >
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#1664B0] shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                  {topic.isJuly2024Slides && (
                    <div className="bg-[#F9DCE0] border border-[#D21624] rounded-lg px-3 py-2 text-[11px] text-[#0F2A44] font-medium flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#D21624] shrink-0 mt-0.5" />
                      <span>
                        This section was last updated in July 2024; please
                        confirm on icai.org.
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#D2C5B3]">
                  {config.faqLinks[topic.category].startsWith('/') ? (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveDoc({
                          title: `Source: ${topic.sourceLabel}`,
                          url: config.faqLinks[topic.category],
                          category: topic.category,
                          faqs,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1664B0] hover:underline text-left cursor-pointer"
                    >
                      <span>Source: {topic.sourceLabel}</span>
                      <Download className="w-3 h-3 shrink-0" />
                    </button>
                  ) : (
                    <a
                      href={config.faqLinks[topic.category]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1664B0] hover:underline"
                    >
                      <span>Source: {topic.sourceLabel}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQ Browse & Search */}
      <section className="space-y-4">
        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1664B0]" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F2A44]">
                  Browse & Search Grounded FAQs ({filteredFaqs.length})
                </h2>
                <p className="text-xs text-[#0F2A44]/75">
                  Priority knowledge base across 9 official FAQ categories. Use{' '}
                  <span className="font-semibold">Explain simply</span> or{' '}
                  <span className="font-semibold">Test me</span> on any answer.
                </p>
              </div>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#0F2A44]/55 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fees, SPOM, DLH, placement, CDS..."
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] placeholder:text-[#0F2A44]/50 focus:outline-none focus:border-[#1664B0]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FAQ_TABS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-[#1664B0] border-[#1664B0] text-white'
                    : 'bg-[#EFE8DE] border-[#D2C5B3] text-[#0F2A44] hover:bg-[#E4DACB]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredFaqs.length === 0 ? (
          <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#0F2A44]">
              No matching FAQ entries found for "{searchQuery}".
            </p>
            <p className="text-xs text-[#0F2A44]/75">
              Ask in Support Chat so Sahayak can check the live ICAI Prospectus
              or log your question for staff review.
            </p>
            <button
              type="button"
              onClick={() => onAskInChat(searchQuery)}
              className="px-4 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Ask in Support Chat</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFaqs.map((faq) => (
              <article
                key={faq.id}
                className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 bg-[#1664B0] text-white rounded-md text-[11px] font-semibold">
                      {faq.category}
                    </span>
                    <span className="text-xs font-mono font-semibold text-[#0F2A44]">
                      {faq.questionRef} · {faq.section}
                    </span>
                    {faq.isCustomAdded && (
                      <span className="px-2 py-0.5 bg-[#E4DACB] border border-[#1664B0] text-[#1664B0] rounded-md text-[11px] font-bold">
                        Staff Added FAQ
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[#0F2A44]/75">
                    Last updated: {faq.lastUpdated}
                  </span>
                </div>

                <h3 className="font-display text-sm sm:text-base font-bold text-[#0F2A44]">
                  {faq.question}
                </h3>

                <p className="text-sm text-[#0F2A44] leading-relaxed whitespace-pre-line">
                  {faq.answer}
                </p>

                {faq.isJuly2024Slides && (
                  <div className="bg-[#F9DCE0] border border-[#D21624] rounded-lg px-3.5 py-2 text-xs text-[#0F2A44] font-medium flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#D21624] shrink-0 mt-0.5" />
                    <span>
                      This section was last updated in July 2024; please confirm
                      on icai.org.
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-[#D2C5B3] flex flex-wrap items-center justify-between gap-2">
                  {config.faqLinks[faq.category].startsWith('/') ? (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveDoc({
                          title: `${faq.questionRef} — ${faq.sourceLabel}`,
                          url: config.faqLinks[faq.category],
                          category: faq.category,
                          faqs,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1664B0] hover:underline text-left cursor-pointer"
                    >
                      <span>Source: {faq.sourceLabel}</span>
                      <Download className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  ) : (
                    <a
                      href={config.faqLinks[faq.category]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1664B0] hover:underline"
                    >
                      <span>Source: {faq.sourceLabel}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  )}
                </div>

                <LearningAidPanel
                  topic={faq.question}
                  content={`${faq.question}\n\n${faq.answer}\n\nSource: ${faq.sourceLabel}`}
                  sourceLabel={faq.sourceLabel}
                  isJuly2024Slides={faq.isJuly2024Slides}
                />
              </article>
            ))}
          </div>
        )}
      </section>

      <SourceDocumentModal doc={activeDoc} onClose={() => setActiveDoc(null)} />
    </div>
  );
}
