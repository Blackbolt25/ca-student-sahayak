import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  KeyRound,
  Phone,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type { UserRole, UserSession } from '../../shared/types';

export interface DemoPersona {
  role: UserRole;
  name: string;
  contact: string;
  regNumber?: string;
  description: string;
}

interface LoginViewProps {
  demoPersonas: DemoPersona[];
  helplineNumber: string;
  prospectusUrl: string;
  onLogin: (session: UserSession) => void;
  onOpenContactUs: () => void;
}

export default function LoginView({
  demoPersonas,
  helplineNumber,
  prospectusUrl,
  onLogin,
  onOpenContactUs,
}: LoginViewProps) {
  const [role, setRole] = useState<UserRole>('Student');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSelectPersona = (persona: DemoPersona) => {
    setRole(persona.role);
    setName(persona.name);
    setContact(persona.contact);
    setRegNumber(persona.regNumber ?? '');
    setError(null);
  };

  const handleContinueToOtp = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (contact.trim().length < 5) {
      setError('Please enter a valid synthetic phone number or email address.');
      return;
    }
    setError(null);
    setStep('otp');
  };

  const handleVerifyOtp = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter any 6-digit numeric OTP code (for example, 123456).');
      return;
    }
    setError(null);
    onLogin({
      role,
      name: name.trim(),
      contact: contact.trim(),
      regNumber: regNumber.trim() || undefined,
    });
  };

  const telHref = `tel:+91${helplineNumber.replace(/\D/g, '')}`;

  return (
    <div className="min-h-screen bg-[#EFE8DE] text-[#0F2A44] flex flex-col">
      {/* Aegean Sky Header */}
      <header className="bg-[#1664B0] text-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0F2A44] text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
              CS
            </div>
            <div>
              <h1 className="font-display text-lg font-bold leading-tight">
                CA Student Sahayak
              </h1>
              <p className="text-[11px] text-white/85">
                Education Support Companion & e-Sahayataa Prototype
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex flex-col sm:items-end">
              <a
                href={telHref}
                className="inline-flex items-center gap-1.5 bg-[#104D88] hover:bg-[#0F2A44] px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>Helpline {helplineNumber} (Monday to Saturday)</span>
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

      <main className="flex-1 flex flex-col justify-center px-4 py-8">
        <div className="max-w-4xl w-full mx-auto space-y-6">
          <div className="bg-[#F9DCE0] border border-[#D21624] rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-[#0F2A44]">
            <span className="bg-[#D21624] text-white px-2 py-0.5 rounded-md font-semibold text-[11px] shrink-0 mt-0.5 inline-flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" />
              PROTOTYPE
            </span>
            <p className="leading-relaxed">
              This is a working prototype, not an official ICAI product. Use
              synthetic data only (including registration numbers and complaint
              IDs) — nothing real is stored and no real emails or ICAI calls are
              made.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-7 bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-6 shadow-xs">
              {step === 'details' ? (
                <form onSubmit={handleContinueToOtp} className="space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F2A44]">
                      Sign in to Sahayak Portal
                    </h2>
                    <p className="text-xs text-[#0F2A44]/75 mt-0.5">
                      Choose Student or Member and enter synthetic details for
                      mock OTP verification.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F2A44] mb-1.5">
                      Account Type
                    </label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-[#E4DACB] rounded-lg border border-[#D2C5B3]">
                      {(['Student', 'Member'] as UserRole[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setRole(option)}
                          className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                            role === option
                              ? 'bg-[#1664B0] text-white shadow-xs'
                              : 'text-[#0F2A44] hover:bg-[#EFE8DE]'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-name"
                      className="block text-xs font-semibold text-[#0F2A44] mb-1.5"
                    >
                      Full Name <span className="text-[#D21624]">*</span>
                    </label>
                    <input
                      id="login-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        role === 'Student'
                          ? 'e.g. Aarav Sharma'
                          : 'e.g. CA Rajesh Kulkarni'
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] placeholder:text-[#0F2A44]/45 focus:outline-none focus:border-[#1664B0]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-contact"
                      className="block text-xs font-semibold text-[#0F2A44] mb-1.5"
                    >
                      Phone Number or Email{' '}
                      <span className="text-[#D21624]">*</span>
                    </label>
                    <input
                      id="login-contact"
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="Synthetic email or 10-digit mobile"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] placeholder:text-[#0F2A44]/45 focus:outline-none focus:border-[#1664B0]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-reg"
                      className="block text-xs font-semibold text-[#0F2A44] mb-1.5"
                    >
                      {role === 'Student'
                        ? 'Registration Number — SRN (Optional, synthetic)'
                        : 'Registration Number — MRN (Optional, synthetic)'}
                    </label>
                    <input
                      id="login-reg"
                      type="text"
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      placeholder={
                        role === 'Student' ? 'e.g. SRO0914820' : 'e.g. M518420'
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] placeholder:text-[#0F2A44]/45 focus:outline-none focus:border-[#1664B0]"
                    />
                  </div>

                  {error && (
                    <div className="text-xs text-white bg-[#D21624] rounded-lg px-3.5 py-2.5 font-medium">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 bg-[#1664B0] hover:bg-[#104D88] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Send Mock OTP</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F2A44]">
                        Verify 6-Digit OTP
                      </h2>
                      <p className="text-xs text-[#0F2A44]/75 mt-0.5">
                        Mock OTP issued for{' '}
                        <span className="font-semibold">{name}</span> ({contact}
                        ). Any 6 digits work.
                      </p>
                    </div>
                    <KeyRound className="w-5 h-5 text-[#1664B0] shrink-0" />
                  </div>

                  <div>
                    <label
                      htmlFor="login-otp"
                      className="block text-xs font-semibold text-[#0F2A44] mb-1.5"
                    >
                      6-Digit OTP Code
                    </label>
                    <input
                      id="login-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      autoFocus
                      className="w-full px-3.5 py-3 text-base font-mono tracking-[0.35em] text-center bg-[#EFE8DE] border border-[#C6B7A1] rounded-lg text-[#0F2A44] placeholder:text-[#0F2A44]/40 focus:outline-none focus:border-[#1664B0]"
                    />
                  </div>

                  {error && (
                    <div className="text-xs text-white bg-[#D21624] rounded-lg px-3.5 py-2.5 font-medium">
                      {error}
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('details');
                        setError(null);
                      }}
                      className="px-4 py-2.5 text-xs font-semibold text-[#0F2A44] bg-[#E4DACB] hover:bg-[#D8CCBA] rounded-lg transition-colors cursor-pointer"
                    >
                      Edit Details
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 px-4 bg-[#1664B0] hover:bg-[#104D88] text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Verify & Sign In</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="md:col-span-5 bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 shadow-xs">
              <div className="flex items-center gap-2 mb-2.5">
                <UserCheck className="w-4 h-4 text-[#1664B0]" />
                <h3 className="font-display text-sm font-bold text-[#0F2A44]">
                  Synthetic Demo Profiles
                </h3>
              </div>
              <p className="text-xs text-[#0F2A44]/75 mb-4 leading-relaxed">
                Click any synthetic persona to prefill credentials linked to
                seeded escalation, cooling period, remarks-cap, and 6-reopen
                cases.
              </p>
              <div className="divide-y divide-[#D2C5B3]">
                {demoPersonas.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handleSelectPersona(p)}
                    className="w-full text-left py-3 first:pt-1 last:pb-1 hover:bg-[#EFE8DE] px-2.5 -mx-2.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#1664B0]">
                        {p.name}
                      </span>
                      <span className="text-[11px] font-mono text-[#0F2A44]">
                        {p.role} · {p.regNumber}
                      </span>
                    </div>
                    <p className="text-xs text-[#0F2A44]/80 mt-1 leading-snug">
                      {p.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-[#E4DACB] border-t border-[#D2C5B3] py-3 px-4 text-xs text-[#0F2A44]">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>
            CA Student Sahayak · Prototype only (not an official ICAI product)
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={telHref}
              className="font-semibold text-[#1664B0] hover:underline"
            >
              Helpline {helplineNumber} (Monday to Saturday)
            </a>
            <button
              type="button"
              onClick={onOpenContactUs}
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
