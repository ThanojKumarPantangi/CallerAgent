import { SignIn, SignUp, useAuth } from "@clerk/react";
import { Moon, Sun, ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Sidebar } from "@/components/layout/sidebar";
import { setAuthTokenGetter } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import CallsPage from "@/pages/CallsPage";
import ContactsPage from "@/pages/ContactsPage";
import DashboardPage from "@/pages/DashboardPage";
import GuidePage from "@/pages/GuidePage";
import HomePage from "@/pages/HomePage";
import SettingsPage from "@/pages/SettingsPage";

function AuthShell({ children }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-12 dark:bg-[#090A0F]">
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-6 py-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-lg border border-zinc-200 bg-white p-2 text-zinc-600 hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-[#11131A] dark:text-zinc-300 dark:hover:bg-[#181B24] transition-colors cursor-pointer"
          title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="mb-6 text-center">
        <img
          src="/icon.png"
          alt="CallScreen AI"
          className="mx-auto mb-3 h-11 w-11 rounded-xl object-cover ring-1 ring-black/10 dark:ring-white/10"
        />
        <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-[#F4F5F7]">
          CallScreen AI
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Sign in to manage your personal AI call-answering agent
        </p>
      </div>
      {children}
    </div>
  );
}

export default function App() {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    setAuthTokenGetter(() => getToken());
  }, [getToken]);

  if (!isLoaded) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-50 dark:bg-[#090A0F]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/sign-in/*"
          element={
            <AuthShell>
              <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
            </AuthShell>
          }
        />
        <Route
          path="/sign-up/*"
          element={
            <AuthShell>
              <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
            </AuthShell>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-zinc-50 dark:bg-[#090A0F]">
      <Sidebar />
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Routes>
            <Route path="/" element={<Navigate to="/admin" replace />} />
            <Route path="/admin" element={<DashboardPage />} />
            <Route path="/admin/calls" element={<CallsPage />} />
            <Route path="/admin/contacts" element={<ContactsPage />} />
            <Route path="/admin/settings" element={<SettingsPage />} />
            <Route path="/admin/guide" element={<GuidePage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
