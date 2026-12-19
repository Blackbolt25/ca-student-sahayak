import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2, LogOut, Phone } from 'lucide-react';
import type {
  AssistanceState,
  DepartmentName,
  EscalationConfig,
  FaqCategory,
  FaqEntry,
  FeedbackAnswerOutcome,
  FeedbackEntry,
  FeedbackExperienceOption,
  MemberTopicGuide,
  PrefilledTicketDraft,
  StageChecklistItem,
  StudentStage,
  SystemStateSnapshot,
  TicketCategory,
  TicketStatus,
  UserSession,
} from '../shared/types';
import AdminView, { type FastForwardDayLogItem } from './components/AdminView';
import type {
  ChatEndFeedbackSubmitResult,
  ChatEndRaiseTicketResult,
} from './components/ChatFeedbackModal';
import ChatView, { type ChatMessageItem } from './components/ChatView';
import ContactUsView from './components/ContactUsView';
import LearningView from './components/LearningView';
import LoginView, { type DemoPersona } from './components/LoginView';
import MyTicketsView from './components/MyTicketsView';

interface InitialStatePayload {
  snapshot: SystemStateSnapshot;
  demoPersonas: DemoPersona[];
  departments: DepartmentName[];
  categories: TicketCategory[];
}

interface FaqPayload {
  faqs: FaqEntry[];
  stageChecklists: Record<StudentStage, StageChecklistItem[]>;
  memberTopics: MemberTopicGuide[];
}

type AppTab = 'learning' | 'chat' | 'tickets' | 'admin' | 'contact';

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('learning');
  const [showPublicContact, setShowPublicContact] = useState(false);

  const [snapshot, setSnapshot] = useState<SystemStateSnapshot | null>(null);
  const [demoPersonas, setDemoPersonas] = useState<DemoPersona[]>([]);
  const [departments, setDepartments] = useState<DepartmentName[]>([]);
  const [categories, setCategories] = useState<TicketCategory[]>([]);

  const [faqs, setFaqs] = useState<FaqEntry[]>([]);
  const [stageChecklists, setStageChecklists] = useState<
    Record<StudentStage, StageChecklistItem[]>
  >({
    Foundation: [],
    Intermediate: [],
    Final: [],
    Articleship: [],
  });
  const [memberTopics, setMemberTopics] = useState<MemberTopicGuide[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [interactionId, setInteractionId] = useState<string | undefined>(
    undefined
  );
  const [assistanceState, setAssistanceState] = useState<AssistanceState>({
    attemptsCompleted: 0,
    activeAttempt: null,
  });
  const [sendingChat, setSendingChat] = useState(false);
  const [prefillChat, setPrefillChat] = useState<string | undefined>(undefined);

  const fetchAll = useCallback(async () => {
    try {
      const [stateRes, faqRes] = await Promise.all([
        fetch('/api/state'),
        fetch('/api/faqs'),
      ]);
      if (!stateRes.ok) {
        throw new Error('Failed to load CA Student Sahayak state.');
      }
      const data = (await stateRes.json()) as InitialStatePayload;
      setSnapshot(data.snapshot);
      setDemoPersonas(data.demoPersonas);
      setDepartments(data.departments);
      setCategories(data.categories);

      if (faqRes.ok) {
        const faqData = (await faqRes.json()) as FaqPayload;
        setFaqs(faqData.faqs ?? []);
        if (faqData.stageChecklists) {
          setStageChecklists(faqData.stageChecklists);
        }
        setMemberTopics(faqData.memberTopics ?? []);
      }

      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to reach support server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const userTickets = useMemo(() => {
    if (!snapshot || !user) return [];
    return snapshot.tickets.filter((t) => {
      if (t.isBulkBacklog) return false;
      if (
        user.regNumber &&
        t.regNumber &&
        user.regNumber.trim().toLowerCase() === t.regNumber.trim().toLowerCase()
      ) {
        return true;
      }
      return (
        user.contact.trim().toLowerCase() === t.userContact.trim().toLowerCase()
      );
    });
  }, [snapshot, user]);

  const handleLogin = (session: UserSession) => {
    setUser(session);
    setMessages([]);
    setInteractionId(undefined);
    setAssistanceState({ attemptsCompleted: 0, activeAttempt: null });
    setShowPublicContact(false);
    setActiveTab('learning');
  };

  const handleSignOut = () => {
    setUser(null);
    setMessages([]);
    setInteractionId(undefined);
    setAssistanceState({ attemptsCompleted: 0, activeAttempt: null });
    setShowPublicContact(false);
    setActiveTab('learning');
  };

  const handleSendMessage = async (text: string) => {
    if (!user) return;
    const userMsg: ChatMessageItem = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const historyFallback = messages
      .filter((m) => !m.error)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setSendingChat(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user,
          message: text,
          previousInteractionId: interactionId,
          historyFallback,
          assistanceState,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Chat request failed.');
      }

      setInteractionId(data.interactionId || undefined);
      if (data.assistanceState) {
        setAssistanceState(data.assistanceState);
      }
      if (data.snapshot) {
        setSnapshot(data.snapshot);
      }

      const assistantMsg: ChatMessageItem = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        toolTrace: data.toolTrace,
        assistanceMeta: data.assistanceMeta,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach Gemini support service.',
          error: true,
        },
      ]);
    } finally {
      setSendingChat(false);
    }
  };

  const handleStartAssistance = async (
    messageText: string,
    originalQuery: string
  ) => {
    if (!user) return;
    setSendingChat(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user,
          previousInteractionId: interactionId,
          assistanceState,
          assistanceAction: 'start_step_1',
          targetMessageText: messageText,
          originalQuery,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to start Step 1 clarification.');
      }
      if (data.assistanceState) {
        setAssistanceState(data.assistanceState);
      }
      if (data.snapshot) {
        setSnapshot(data.snapshot);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-step1-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          assistanceMeta: data.assistanceMeta,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach Gemini guided assistance.',
          error: true,
        },
      ]);
    } finally {
      setSendingChat(false);
    }
  };

  const handleAssistanceStillUnclear = async () => {
    if (!user) return;
    setSendingChat(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user,
          previousInteractionId: interactionId,
          assistanceState,
          assistanceAction: 'still_unclear',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to advance to Step 3.');
      }
      if (data.assistanceState) {
        setAssistanceState(data.assistanceState);
      }
      if (data.snapshot) {
        setSnapshot(data.snapshot);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-step3-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          assistanceMeta: data.assistanceMeta,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach Gemini for Step 3.',
          error: true,
        },
      ]);
    } finally {
      setSendingChat(false);
    }
  };

  const handleResolveAssistance = async () => {
    if (!user) return;
    setSendingChat(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user,
          previousInteractionId: interactionId,
          assistanceState,
          assistanceAction: 'mark_resolved',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to finalize attempt count.');
      }
      if (data.assistanceState) {
        setAssistanceState(data.assistanceState);
      }
      if (data.snapshot) {
        setSnapshot(data.snapshot);
      }
    } finally {
      setSendingChat(false);
    }
  };

  const handleOneTapTicket = async (messageId: string) => {
    if (!user || !assistanceState.activeAttempt) return;
    const active = assistanceState.activeAttempt;
    const res = await fetch('/api/chat/one-tap-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user,
        originalQuery: active.originalQuery,
        clarification: active.userClarification,
        simpleExplanation: active.simpleExplanation,
        userFollowUp: 'Still unclear after 3-step guided assistance',
        assistanceState,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: data.error || 'Failed to classify and raise 1-tap ticket.',
          error: true,
        },
      ]);
      return;
    }
    if (data.assistanceState) {
      setAssistanceState(data.assistanceState);
    }
    if (data.snapshot) {
      setSnapshot(data.snapshot);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.assistanceMeta
          ? {
              ...m,
              assistanceMeta: {
                ...m.assistanceMeta,
                ticketResult: {
                  action: data.action,
                  ticket: data.ticket,
                },
              },
            }
          : m
      )
    );
  };

  const handleSubmitFeedback = async (payload: {
    targetType: 'chat' | 'ticket';
    targetId: string;
    targetLabel: string;
    contextSnippet: string;
    rating: 'Helpful' | 'Unclear';
    comment?: string;
  }): Promise<FeedbackEntry> => {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user,
        ...payload,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save feedback tag.');
    }
    if (data.snapshot) {
      setSnapshot(data.snapshot);
    }
    return data.entry as FeedbackEntry;
  };

  const handleSubmitChatEndFeedback = async (payload: {
    starRating: 1 | 2 | 3 | 4 | 5;
    answeredNeeded: FeedbackAnswerOutcome;
    whatWentOptions: FeedbackExperienceOption[];
    comment?: string;
    contactMe: boolean;
    triggerReason: 'user_ended' | 'inactivity_2min';
  }): Promise<ChatEndFeedbackSubmitResult> => {
    const transcript = messages
      .filter((m) => !m.error)
      .map((m) => ({ role: m.role, text: m.text }));

    const res = await fetch('/api/feedback/chat-end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user,
        ...payload,
        transcript,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to analyze end-of-chat feedback.');
    }
    if (data.snapshot) {
      setSnapshot(data.snapshot);
    }
    return {
      entry: data.entry,
      thankYouMessage: data.thankYouMessage,
      offerPrefilledTicket: data.offerPrefilledTicket,
      prefilledTicket: data.prefilledTicket ?? null,
    };
  };

  const handleRaiseFeedbackTicket = async (payload: {
    feedbackId: string;
    prefilledTicket: PrefilledTicketDraft;
  }): Promise<ChatEndRaiseTicketResult> => {
    const res = await fetch('/api/feedback/chat-end/raise-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user,
        feedbackId: payload.feedbackId,
        prefilledTicket: payload.prefilledTicket,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to raise pre-filled e-ticket.');
    }
    if (data.snapshot) {
      setSnapshot(data.snapshot);
    }
    return {
      action: data.action,
      ticket: data.ticket,
    };
  };

  const handleResetChatSession = () => {
    setMessages([]);
    setInteractionId(undefined);
    setAssistanceState({ attemptsCompleted: 0, activeAttempt: null });
  };

  const handleLogFollowUp = async (ticketId: string, note: string) => {
    const res = await fetch(
      `/api/tickets/${encodeURIComponent(ticketId)}/followup`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user, note }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to log follow-up.');
    if (data.snapshot) setSnapshot(data.snapshot);
    return data;
  };

  const handleAttemptReopen = async (ticketId: string, reason: string) => {
    const res = await fetch(
      `/api/tickets/${encodeURIComponent(ticketId)}/reopen`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user, reason }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to evaluate reopen.');
    if (data.snapshot) setSnapshot(data.snapshot);
    return data;
  };

  const handleNotifyL2Cooling = async (ticketId: string, note: string) => {
    const res = await fetch(
      `/api/tickets/${encodeURIComponent(ticketId)}/still-not-resolved`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user, note }),
      }
    );
    const data = await res.json();
    if (!res.ok)
      throw new Error(data.error || 'Failed to notify L2 coordinator.');
    if (data.snapshot) setSnapshot(data.snapshot);
    return data;
  };

  const handleFastForward = async (
    days: 1 | 4
  ): Promise<FastForwardDayLogItem[]> => {
    const res = await fetch('/api/admin/fast-forward', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Fast-forward failed.');
    if (data.snapshot) setSnapshot(data.snapshot);
    return data.dayLog;
  };

  const handleResetDemo = async () => {
    const res = await fetch('/api/admin/reset', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Reset failed.');
    if (data.snapshot) setSnapshot(data.snapshot);
    const faqRes = await fetch('/api/faqs');
    if (faqRes.ok) {
      const faqData = (await faqRes.json()) as FaqPayload;
      setFaqs(faqData.faqs ?? []);
    }
  };

  const handleCloseTicket = async (
    ticketId: string,
    closingRemark: string
  ) => {
    const res = await fetch(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/close`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          closingRemark,
          actor: user?.name || 'Admin Officer',
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to close ticket.');
    if (data.snapshot) setSnapshot(data.snapshot);
  };

  const handleAddOfficerRemark = async (ticketId: string, remark: string) => {
    const res = await fetch(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/remark`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          remark,
          actor: user?.name || 'Admin Officer',
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to add remark.');
    if (data.snapshot) setSnapshot(data.snapshot);
    return data;
  };

  const handleUpdateStatus = async (ticketId: string, status: TicketStatus) => {
    const res = await fetch(
      `/api/admin/tickets/${encodeURIComponent(ticketId)}/status`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          actor: user?.name || 'Admin Officer',
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update status.');
    if (data.snapshot) setSnapshot(data.snapshot);
  };

  const handleCompleteCallback = async (taskId: string) => {
    const res = await fetch(
      `/api/admin/callbacks/${encodeURIComponent(taskId)}/complete`,
      { method: 'POST' }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to complete callback.');
    if (data.snapshot) setSnapshot(data.snapshot);
  };

  const handlePromoteFaq = async (params: {
    unansweredId: string;
    category: FaqCategory;
    section: string;
    question: string;
    answer: string;
  }) => {
    const res = await fetch(
      `/api/admin/unanswered/${encodeURIComponent(params.unansweredId)}/promote-faq`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to publish FAQ.');
    if (data.snapshot) setSnapshot(data.snapshot);
    if (data.faqs) setFaqs(data.faqs);
  };

  const handleSaveConfig = async (partial: Partial<EscalationConfig>) => {
    const res = await fetch('/api/admin/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to save config.');
    if (data.snapshot) setSnapshot(data.snapshot);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#EFE8DE] flex items-center justify-center gap-2 text-sm text-[#0F2A44]">
        <Loader2 className="w-4 h-4 animate-spin text-[#1664B0]" />
        <span>Loading CA Student Sahayak...</span>
      </div>
    );
  }

  if (loadError || !snapshot) {
    return (
      <div className="min-h-screen bg-[#EFE8DE] flex items-center justify-center p-4">
        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-6 max-w-md w-full text-center space-y-3">
          <p className="text-sm font-semibold text-[#D21624]">
            {loadError || 'Unable to initialize application.'}
          </p>
          <button
            type="button"
            onClick={fetchAll}
            className="px-4 py-2 bg-[#1664B0] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const helpline = snapshot.config.helplineNumber;
  const prospectusUrl = snapshot.config.prospectusUrl;
  const telHref = `tel:+91${helpline.replace(/\D/g, '')}`;

  if (!user && showPublicContact) {
    return (
      <div className="min-h-screen bg-[#EFE8DE] text-[#0F2A44] flex flex-col">
        <header className="bg-[#1664B0] text-white shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0F2A44] text-white flex items-center justify-center font-display font-bold text-xs">
                CS
              </div>
              <span className="font-display text-sm sm:text-base font-bold tracking-tight">
                CA Student Sahayak
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex flex-col sm:items-end">
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1.5 bg-[#104D88] hover:bg-[#0F2A44] px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>Helpline {helpline} (Monday to Saturday)</span>
                </a>
                <span className="text-[10px] text-white/85 mt-0.5">
                  For queries and clarification
                </span>
              </div>
              <a
                href={prospectusUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-[#0F2A44] hover:bg-[#104D88] px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors"
              >
                <span>View original prospectus</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </header>
        <main className="flex-1">
          <ContactUsView
            helplineNumber={helpline}
            isLoggedIn={false}
            onBack={() => setShowPublicContact(false)}
          />
        </main>
        <footer className="bg-[#E4DACB] border-t border-[#D2C5B3] py-3 px-4 text-xs text-[#0F2A44]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              CA Student Sahayak · Prototype only (not an official ICAI product)
            </span>
            <div className="flex items-center gap-4">
              <a
                href={telHref}
                className="font-semibold text-[#1664B0] hover:underline"
              >
                Helpline {helpline} (Monday to Saturday)
              </a>
              <button
                type="button"
                onClick={() => setShowPublicContact(true)}
                className="font-bold text-[#1664B0] hover:underline cursor-pointer"
              >
                Contact Us
              </button>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        demoPersonas={demoPersonas}
        helplineNumber={helpline}
        prospectusUrl={prospectusUrl}
        onLogin={handleLogin}
        onOpenContactUs={() => setShowPublicContact(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#EFE8DE] text-[#0F2A44] flex flex-col">
      {/* Aegean Sky Header */}
      <header className="bg-[#1664B0] text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#0F2A44] text-white flex items-center justify-center font-display font-bold text-xs">
              CS
            </div>
            <span className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap">
              CA Student Sahayak
            </span>
          </div>

          <nav className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('learning')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'learning'
                  ? 'bg-[#0F2A44] text-white'
                  : 'text-white/90 hover:bg-[#104D88]'
              }`}
            >
              Learning Hub
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#0F2A44] text-white'
                  : 'text-white/90 hover:bg-[#104D88]'
              }`}
            >
              Support Chat
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tickets')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'tickets'
                  ? 'bg-[#0F2A44] text-white'
                  : 'text-white/90 hover:bg-[#104D88]'
              }`}
            >
              My Tickets ({userTickets.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-[#0F2A44] text-white'
                  : 'text-white/90 hover:bg-[#104D88]'
              }`}
            >
              Admin Dashboard ({snapshot.tickets.length})
            </button>
          </nav>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="hidden lg:flex flex-col items-end">
              <a
                href={telHref}
                className="inline-flex items-center gap-1.5 bg-[#104D88] hover:bg-[#0F2A44] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white transition-colors"
              >
                <Phone className="w-3 h-3 shrink-0" />
                <span>Helpline {helpline} (Monday to Saturday)</span>
              </a>
              <span className="text-[10px] text-white/85">
                For queries and clarification
              </span>
            </div>

            <a
              href={prospectusUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#0F2A44] hover:bg-[#104D88] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
            >
              <span>View original prospectus</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>

            <button
              type="button"
              onClick={handleSignOut}
              className="px-2.5 py-1.5 text-xs font-semibold bg-[#D21624] hover:bg-[#A8111D] text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Context Bar */}
        <div className="bg-[#E4DACB] border-b border-[#D2C5B3] text-[#0F2A44]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div>
              <span className="font-bold">{user.name}</span> ·{' '}
              <span>{user.role}</span>
              {user.regNumber && (
                <span className="font-mono font-semibold">
                  {' '}
                  · {user.regNumber}
                </span>
              )}
              <span> · {user.contact}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={telHref}
                className="lg:hidden font-semibold text-[#1664B0] hover:underline"
              >
                Helpline {helpline} (Monday to Saturday) — For queries and
                clarification
              </a>
              <span>
                Prototype · Not an official ICAI product · Synthetic data only ·
                Sim Date:{' '}
                <span className="font-mono font-bold">
                  {snapshot.currentSimDate}
                </span>
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === 'learning' && (
          <LearningView
            user={user}
            config={snapshot.config}
            faqs={faqs}
            stageChecklists={stageChecklists}
            memberTopics={memberTopics}
            onAskInChat={(prefill) => {
              if (prefill) setPrefillChat(prefill);
              setActiveTab('chat');
            }}
          />
        )}

        {activeTab === 'chat' && (
          <ChatView
            user={user}
            userTickets={userTickets}
            config={snapshot.config}
            faqs={faqs}
            currentSimDate={snapshot.currentSimDate}
            messages={messages}
            sending={sendingChat}
            assistanceState={assistanceState}
            feedbackEntries={snapshot.feedbackEntries}
            prefillMessage={prefillChat}
            onConsumePrefill={() => setPrefillChat(undefined)}
            onSendMessage={handleSendMessage}
            onStartAssistance={handleStartAssistance}
            onAssistanceStillUnclear={handleAssistanceStillUnclear}
            onResolveAssistance={handleResolveAssistance}
            onOneTapTicket={handleOneTapTicket}
            onSubmitFeedback={handleSubmitFeedback}
            onSubmitChatEndFeedback={handleSubmitChatEndFeedback}
            onRaiseFeedbackTicket={handleRaiseFeedbackTicket}
            onResetChatSession={handleResetChatSession}
            onOpenMyTickets={() => setActiveTab('tickets')}
          />
        )}

        {activeTab === 'tickets' && (
          <MyTicketsView
            user={user}
            tickets={userTickets}
            config={snapshot.config}
            currentSimDate={snapshot.currentSimDate}
            feedbackEntries={snapshot.feedbackEntries}
            onLogFollowUp={handleLogFollowUp}
            onAttemptReopen={handleAttemptReopen}
            onNotifyL2Cooling={handleNotifyL2Cooling}
            onSubmitFeedback={handleSubmitFeedback}
          />
        )}

        {activeTab === 'admin' && (
          <AdminView
            currentSimDate={snapshot.currentSimDate}
            config={snapshot.config}
            tickets={snapshot.tickets}
            outbox={snapshot.outbox}
            callbackQueue={snapshot.callbackQueue}
            departmentAlerts={snapshot.departmentAlerts}
            unansweredQuestions={snapshot.unansweredQuestions}
            feedbackEntries={snapshot.feedbackEntries}
            departments={departments}
            categories={categories}
            onFastForward={handleFastForward}
            onResetDemo={handleResetDemo}
            onCloseTicket={handleCloseTicket}
            onAddOfficerRemark={handleAddOfficerRemark}
            onUpdateStatus={handleUpdateStatus}
            onCompleteCallback={handleCompleteCallback}
            onPromoteFaq={handlePromoteFaq}
            onSaveConfig={handleSaveConfig}
          />
        )}

        {activeTab === 'contact' && (
          <ContactUsView
            helplineNumber={helpline}
            isLoggedIn={true}
            onBack={() => setActiveTab('learning')}
            onOpenChat={() => setActiveTab('chat')}
          />
        )}
      </main>

      <footer className="bg-[#E4DACB] border-t border-[#D2C5B3] py-3 px-4 text-xs text-[#0F2A44] mt-8">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>
            CA Student Sahayak · Prototype only (not an official ICAI product) ·
            Synthetic data only
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={telHref}
              className="font-semibold text-[#1664B0] hover:underline"
            >
              Helpline {helpline} (Monday to Saturday)
            </a>
            <button
              type="button"
              onClick={() => setActiveTab('contact')}
              className="font-bold text-[#1664B0] hover:underline cursor-pointer"
            >
              Contact Us
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
