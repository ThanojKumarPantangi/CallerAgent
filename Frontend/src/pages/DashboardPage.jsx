import { useQuery } from "@tanstack/react-query";
import { Phone, CheckCircle2, AlertTriangle, ShieldAlert } from "lucide-react";
import api from "@/lib/api";
import { StatCard } from "@/components/dashboard/stat-card";
import { RecentCalls } from "@/components/dashboard/recent-calls";

export default function DashboardPage() {
  const { data: calls } = useQuery({
    queryKey: ["calls", "stats"],
    queryFn: async () => {
      const res = await api.get("/calls", { params: { limit: 100 } });
      return res.data.calls;
    },
  });

  const totalCalls = calls?.length ?? 0;
  const answeredCalls =
    calls?.filter((c) => c.status === "completed" || c.status === "cutoff_timeout").length ?? 0;
  const highUrgency = calls?.filter((c) => c.urgency === "high").length ?? 0;
  const blocked = calls?.filter((c) => c.status === "blocked").length ?? 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Personal answer-only AI call agent overview
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Calls" value={totalCalls} icon={Phone} />
        <StatCard title="Answered by AI" value={answeredCalls} icon={CheckCircle2} />
        <StatCard title="High Urgency" value={highUrgency} icon={AlertTriangle} />
        <StatCard title="Blocked Spam" value={blocked} icon={ShieldAlert} />
      </div>

      <RecentCalls />
    </div>
  );
}
