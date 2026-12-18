import { useQuery } from "@tanstack/react-query";
import { Phone, CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { StatCard } from "@/components/dashboard/stat-card";
import { RecentCalls } from "@/components/dashboard/recent-calls";

export default function DashboardPage() {
  const { data: calls, isLoading } = useQuery({
    queryKey: ["calls", "recent"],
    queryFn: async () => {
      const res = await api.get("/calls", { params: { limit: 10 } });
      return res.data.calls;
    },
  });

  const totalCalls = calls?.length ?? 0;
  const answeredCalls =
    calls?.filter((c) => c.status === "completed" || c.status === "cutoff_timeout").length ?? 0;
  const highUrgency = calls?.filter((c) => c.urgency === "high").length ?? 0;
  const blocked = calls?.filter((c) => c.status === "blocked").length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-[#F4F5F7]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Personal answer-only AI call agent overview
          </p>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Link
            to="/admin/calls"
            className="flex-1 sm:flex-none inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-zinc-200 dark:hover:bg-[#1E222E] transition-colors"
          >
            Test a call
          </Link>
          <Link
            to="/admin/settings"
            className="flex-1 sm:flex-none inline-flex items-center justify-center rounded-lg bg-teal-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-500 dark:bg-teal-500 dark:text-[#042F2E] dark:hover:bg-teal-400 transition-colors"
          >
            Configure agent
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total calls" value={totalCalls} icon={Phone} accent="teal" />
        <StatCard title="Answered by AI" value={answeredCalls} icon={CheckCircle2} accent="emerald" />
        <StatCard title="High urgency" value={highUrgency} icon={AlertTriangle} accent="amber" />
        <StatCard title="Blocked spam" value={blocked} icon={ShieldAlert} accent="rose" />
      </div>

      <RecentCalls calls={calls} isLoading={isLoading} />
    </div>
  );
}
