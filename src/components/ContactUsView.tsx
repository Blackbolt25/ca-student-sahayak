import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  GraduationCap,
  Mail,
  MessageSquarePlus,
  Phone,
} from 'lucide-react';

interface ContactUsViewProps {
  helplineNumber: string;
  isLoggedIn: boolean;
  onBack: () => void;
  onOpenChat?: () => void;
}

export default function ContactUsView({
  helplineNumber,
  isLoggedIn,
  onBack,
  onOpenChat,
}: ContactUsViewProps) {
  const telHref = `tel:+91${helplineNumber.replace(/\D/g, '')}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F2A44]">
            Contact Us
          </h2>
          <p className="text-xs text-[#0F2A44]/80 mt-0.5">
            Direct email and helpline channels for CA Students and Members
            (prototype directory).
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 bg-[#E4DACB] hover:bg-[#D8CCBA] border border-[#C6B7A1] text-[#0F2A44] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isLoggedIn ? 'Back to Learning Hub' : 'Back to Sign In'}</span>
        </button>
      </div>

      {/* Mandatory Warning Note */}
      <div className="bg-[#F9DCE0] border border-[#D21624] rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#0F2A44]">
          <AlertTriangle className="w-4 h-4 text-[#D21624] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-[#D21624]">Important Notice: </span>
            <span className="font-semibold">
              Emails are not tracked. To track your issue, raise an e-ticket.
            </span>
          </div>
        </div>
        {isLoggedIn && onOpenChat && (
          <button
            type="button"
            onClick={onOpenChat}
            className="px-3.5 py-2 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>Raise e-Ticket in Support Chat</span>
          </button>
        )}
      </div>

      {/* Two Cards: Students & Members */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#1664B0] text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F2A44]">
                For CA Students
              </h3>
              <p className="text-xs text-[#0F2A44]/80 mt-1 leading-relaxed">
                Queries related to Foundation, Intermediate, Final registration,
                CDS study material, Articleship, ICITSS/AICITSS, SPOM, and
                Scholarship.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#D2C5B3] space-y-2">
            <div className="text-[11px] font-semibold text-[#0F2A44]/75">
              Student Support Email
            </div>
            <a
              href="mailto:student@icai.in"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span className="font-mono">student@icai.in</span>
            </a>
          </div>
        </div>

        <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#1664B0] text-white flex items-center justify-center">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F2A44]">
                For ICAI Members
              </h3>
              <p className="text-xs text-[#0F2A44]/80 mt-1 leading-relaxed">
                Queries related to Associate/Fellow membership enrollment (Form
                2/Form 3), Certificate of Practice (Form 6), Firm Constitution
                (Form 117/18), and member services.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#D2C5B3] space-y-2">
            <div className="text-[11px] font-semibold text-[#0F2A44]/75">
              Member Support Email
            </div>
            <a
              href="mailto:member@icai.in"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span className="font-mono">member@icai.in</span>
            </a>
          </div>
        </div>
      </div>

      {/* Helpline Card */}
      <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[#0F2A44]">
            For queries and clarification
          </div>
          <p className="text-xs text-[#0F2A44]/80">
            Speak directly with the support helpline (Monday to Saturday).
          </p>
        </div>
        <a
          href={telHref}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-semibold rounded-lg transition-colors"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Helpline {helplineNumber} (Monday to Saturday)</span>
        </a>
      </div>
    </div>
  );
}
