import { Link } from "react-router-dom";
import {
  Bell,
  Calendar,
  Globe,
  HardDrive,
  Moon,
  PhoneIncoming,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { useTheme } from "@/lib/theme";

const FEATURES = [
  {
    icon: PhoneIncoming,
    title: "Answer-only when busy",
    desc: "Conditional call forwarding routes unanswered or declined calls to your AI—never placing unsolicited callbacks.",
  },
  {
    icon: Globe,
    title: "Six Indian languages",
    desc: "Callers press 1–6 for English, Hindi, Telugu, Tamil, Kannada, or Malayalam with native voice greetings and replies.",
  },
  {
    icon: Bell,
    title: "Instant Telegram and email alerts",
    desc: "Receive a concise summary, transcript, and urgency rating the moment a call ends—without opening the dashboard.",
  },
  {
    icon: Calendar,
    title: "Google Calendar aware",
    desc: "Reads your private schedule so the assistant can naturally tell callers when you are in a meeting and when you are free.",
  },
  {
    icon: ShieldAlert,
    title: "Automatic spam screening",
    desc: "Flags robocalls and telemarketers automatically and lets you block repeat spam numbers in one click.",
  },
  {
    icon: HardDrive,
    title: "Encrypted keys and B2 recording",
    desc: "API keys are encrypted with AES-256-GCM in MongoDB, with optional private Backblaze B2 call recordings.",
  },
];

const LANGUAGES = [
  { key: "1", label: "English" },
  { key: "2", label: "हिन्दी" },
  { key: "3", label: "తెలుగు" },
  { key: "4", label: "தமிழ்" },
  { key: "5", label: "ಕನ್ನಡ" },
  { key: "6", label: "മലയാളം" },
];

const FLOW_STEPS = [
  {
    step: "01",
    title: "Phone forwards unanswered call",
    desc: "Your carrier routes the call only when you decline or do not pick up.",
  },
  {
    step: "02",
    title: "Caller picks language (1–6)",
    desc: "Your chosen LLM and voice provider converse naturally within your turn and time limits.",
  },
  {
    step: "03",
    title: "Summary delivered immediately",
    desc: "Transcript, urgency rating, and optional B2 audio recording arrive on Telegram or email.",
  },
];

export default function HomePage() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#090A0F] dark:text-[#F4F5F7]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-white/[0.07] dark:bg-[#090A0F]/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/icon.png"
              alt="CallScreen AI"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-black/10 dark:ring-white/10"
            />
            <span className="text-base font-bold tracking-tight">CallScreen AI</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-zinc-200 bg-white p-2 text-zinc-600 hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-[#11131A] dark:text-zinc-300 dark:hover:bg-[#181B24] transition-colors cursor-pointer"
              aria-label="Toggle theme"
              title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/sign-in"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.06] transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/sign-up"
              className="inline-flex items-center rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-500 dark:bg-teal-500 dark:text-[#042F2E] dark:hover:bg-teal-400 transition-colors"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Split Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-20">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-white/[0.1] dark:bg-[#11131A] dark:text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
              Twilio, Plivo, Exotel, and Vobiz ready
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl sm:leading-[1.1] dark:text-[#F4F5F7]">
              Your personal AI call agent, in six languages.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
              Never miss an important call when you are busy. CallScreen answers forwarded calls,
              speaks your caller&apos;s language, screens out spam, and sends an instant summary.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/sign-up"
                className="inline-flex items-center justify-center rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-500 dark:bg-teal-500 dark:text-[#042F2E] dark:hover:bg-teal-400 transition-colors"
              >
                Create free account
              </Link>
              <Link
                to="/sign-in"
                className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.1] dark:bg-[#11131A] dark:text-zinc-200 dark:hover:bg-[#181B24] transition-colors"
              >
                Sign in to dashboard
              </Link>
            </div>

            {/* Keypad Language Strip */}
            <div className="mt-9 pt-6 border-t border-zinc-200/80 dark:border-white/[0.07]">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-3">
                Caller keypad language selection
              </p>
              <div className="flex flex-wrap gap-2">
                {LANGUAGES.map((lang) => (
                  <span
                    key={lang.key}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 dark:border-white/[0.08] dark:bg-[#11131A] dark:text-zinc-300"
                  >
                    <span className="font-mono text-[11px] text-teal-600 dark:text-teal-400">
                      {lang.key}
                    </span>
                    {lang.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right Framed Showcase */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-2 dark:border-white/[0.08] dark:bg-[#11131A]">
              <img
                src="/Home.png"
                alt="CallScreen AI Console"
                className="w-full rounded-xl object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Call Flow */}
      <section className="border-y border-zinc-200/80 bg-white/60 dark:border-white/[0.07] dark:bg-[#0D0F14]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {FLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-white/[0.07] dark:bg-[#11131A]"
              >
                <span className="font-mono text-xs font-medium text-teal-600 dark:text-teal-400">
                  {item.step}
                </span>
                <h2 className="mt-2 text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-[#F4F5F7]">
            Built for personal call screening
          </h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Bring your own telephony, LLM, and voice keys—stored encrypted and isolated per account.
          </p>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-white/[0.08] dark:bg-[#11131A]"
            >
              <div className="mb-3.5 inline-flex rounded-lg bg-teal-50 p-2.5 dark:bg-teal-500/10">
                <f.icon className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                {f.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-zinc-200 py-8 text-center text-xs text-zinc-500 dark:border-white/[0.07] dark:text-zinc-400">
        CallScreen AI — Personal answer-only call assistant
      </footer>
    </div>
  );
}
