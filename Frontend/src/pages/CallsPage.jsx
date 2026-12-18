import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  MessageSquareText,
  PhoneCall,
  RotateCcw,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import api from "@/lib/api";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  cn,
  formatPhone,
  formatDate,
  formatDuration,
  LANGUAGE_LABELS,
  languageLabel,
  urgencyVariant,
  statusVariant,
} from "@/lib/utils";

const TEST_COUNTRY_CODES = [
  { code: "+91", label: "IN (+91)" },
  { code: "+1", label: "US/CA (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+971", label: "UAE (+971)" },
];

export default function CallsPage() {
  const queryClient = useQueryClient();
  const [selectedCallSid, setSelectedCallSid] = useState(null);
  const [testCountryCode, setTestCountryCode] = useState("+91");
  const [testPhone, setTestPhone] = useState("");
  const [filterMode, setFilterMode] = useState("all"); // all | unresolved | high | spam
  const [languageFilter, setLanguageFilter] = useState("");

  const { data: calls = [], isLoading } = useQuery({
    queryKey: ["calls", filterMode, languageFilter],
    queryFn: async () => {
      const params = { limit: 100 };
      if (filterMode === "unresolved") params.resolved = "false";
      if (filterMode === "high") params.urgency = "high";
      if (filterMode === "spam") params.spam = "true";
      if (languageFilter) params.language = languageFilter;
      const res = await api.get("/calls", { params });
      return res.data.calls;
    },
  });

  const { data: selectedCall, isLoading: loadingDetail } = useQuery({
    queryKey: ["calls", selectedCallSid],
    enabled: Boolean(selectedCallSid),
    queryFn: async () => {
      const res = await api.get(`/calls/${selectedCallSid}`);
      return res.data.call;
    },
  });

  const { data: recordingData } = useQuery({
    queryKey: ["calls", selectedCallSid, "recording"],
    enabled: Boolean(selectedCall?.recordingKey),
    queryFn: async () => {
      const res = await api.get(`/calls/${selectedCallSid}/recording`);
      return res.data;
    },
  });

  const deleteCall = useMutation({
    mutationFn: (callSid) => api.delete(`/calls/${callSid}`),
    onSuccess: (_data, callSid) => {
      if (selectedCallSid === callSid) setSelectedCallSid(null);
      queryClient.invalidateQueries({ queryKey: ["calls"] });
    },
  });

  const toggleResolve = useMutation({
    mutationFn: ({ callSid, resolved }) => api.patch(`/calls/${callSid}/resolve`, { resolved }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["calls"] }),
  });

  const blockCaller = useMutation({
    mutationFn: (callSid) => api.post(`/calls/${callSid}/block`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calls"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  const triggerTestCall = useMutation({
    mutationFn: () => {
      const cleaned = testPhone.replace(/[\s\-()]/g, "");
      const toNumber = cleaned.startsWith("+")
        ? cleaned
        : `${testCountryCode}${cleaned.replace(/^0+/, "")}`;
      return api.post("/calls/test-call", { toNumber });
    },
    onSuccess: () => {
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ["calls"] }), 3000);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-[#F4F5F7]">
          Call History
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          All calls answered by your personal AI agent
        </p>
      </div>

      {/* Test AI Call */}
      <Card>
        <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-[#F4F5F7]">
              Test AI call
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Places a test call using your saved telephony provider and 6-language AI agent
            </p>
          </div>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              triggerTestCall.mutate();
            }}
          >
            <select
              aria-label="Country Code"
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-900 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7]"
              value={testCountryCode}
              onChange={(e) => setTestCountryCode(e.target.value)}
            >
              {TEST_COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="tel"
              placeholder="Phone number"
              className="w-44 rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-sm text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7] dark:placeholder:text-zinc-500"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              required
            />
            <Button type="submit" disabled={triggerTestCall.isPending}>
              <PhoneCall className="mr-2 h-4 w-4" />
              {triggerTestCall.isPending ? "Calling..." : "Place test call"}
            </Button>
          </form>
        </CardContent>
        {triggerTestCall.isSuccess && (
          <div className="border-t border-zinc-200/70 px-5 py-3 text-xs font-medium text-emerald-600 dark:border-white/[0.06] dark:text-emerald-400">
            Ringing your phone now. Answer the call to test the 6-language AI agent.
          </div>
        )}
        {triggerTestCall.isError && (
          <div className="border-t border-zinc-200/70 px-5 py-3 text-xs font-medium text-rose-600 dark:border-white/[0.06] dark:text-rose-400">
            {triggerTestCall.error?.response?.data?.error ?? "Failed to start test call."}
          </div>
        )}
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 rounded-lg border border-zinc-200 bg-white p-1 dark:border-white/[0.08] dark:bg-[#11131A]">
          {[
            { id: "all", label: "All calls" },
            { id: "unresolved", label: "Unresolved" },
            { id: "high", label: "High urgency" },
            { id: "spam", label: "Spam" },
          ].map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-teal-600 text-white dark:bg-teal-500 dark:text-[#042F2E] font-semibold"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filter by language"
          className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-zinc-900 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#11131A] dark:text-[#F4F5F7]"
          value={languageFilter}
          onChange={(e) => setLanguageFilter(e.target.value)}
        >
          <option value="">All languages</option>
          {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Master-Detail Grid */}
      <div
        className={cn(
          "grid grid-cols-1 gap-6 items-start",
          selectedCallSid && "xl:grid-cols-[1fr_400px]"
        )}
      >
        <Card className="min-w-0">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Caller</TableHead>
                    <TableHead>Language</TableHead>
                    <TableHead>Summary</TableHead>
                    <TableHead>Urgency</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead className="w-36 text-right"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calls.map((call) => {
                    const isSelected = selectedCallSid === call.callSid;
                    return (
                      <TableRow
                        key={call._id}
                        className={cn(
                          isSelected && "bg-teal-50/60 dark:bg-teal-500/[0.06]"
                        )}
                      >
                        <TableCell className="font-mono text-xs font-medium">
                          <div className="flex items-center gap-2">
                            <span>{formatPhone(call.fromNumber)}</span>
                            {call.isSpam && <Badge variant="danger">Spam</Badge>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="info">{languageLabel(call.language)}</Badge>
                        </TableCell>
                        <TableCell className="max-w-[240px] truncate text-zinc-600 dark:text-zinc-300">
                          {call.summary || "--"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={urgencyVariant(call.urgency)}>{call.urgency}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                          {formatDuration(call.durationSeconds)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={statusVariant(call.status)}>{call.status}</Badge>
                            {call.resolved && <Badge variant="success">Resolved</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-zinc-500 dark:text-zinc-400">
                          {formatDate(call.startedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-0.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                toggleResolve.mutate({
                                  callSid: call.callSid,
                                  resolved: !call.resolved,
                                })
                              }
                              title={call.resolved ? "Mark unresolved" : "Mark resolved"}
                            >
                              {call.resolved ? (
                                <RotateCcw className="h-4 w-4 text-zinc-400" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => blockCaller.mutate(call.callSid)}
                              title="Block caller as spam"
                            >
                              <Ban className="h-4 w-4 text-amber-500" />
                            </Button>
                            {call.recordingKey && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedCallSid(call.callSid)}
                                title="Listen to recording"
                              >
                                <Volume2 className="h-4 w-4 text-emerald-500" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedCallSid(call.callSid)}
                              title="View transcript"
                            >
                              <MessageSquareText className="h-4 w-4 text-teal-500" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteCall.mutate(call.callSid)}
                              title="Delete call"
                            >
                              <Trash2 className="h-4 w-4 text-rose-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {calls.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400"
                      >
                        No calls match this filter.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {selectedCallSid && (
          <Card className="xl:sticky xl:top-6">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7] truncate">
                  {selectedCall ? formatPhone(selectedCall.fromNumber) : selectedCallSid}
                </h3>
                {selectedCall && (
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {languageLabel(selectedCall.language)}, {selectedCall.turnCount} turns,{" "}
                    <span className="font-mono tabular-nums">
                      {formatDuration(selectedCall.durationSeconds)}
                    </span>
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedCallSid(null)}
                aria-label="Close transcript"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 max-h-[70vh] overflow-y-auto">
              {recordingData?.url && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-white/[0.08] dark:bg-[#181B24]">
                  <p className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Call recording
                  </p>
                  <audio controls src={recordingData.url} className="w-full" />
                </div>
              )}
              {loadingDetail ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading transcript...</p>
              ) : selectedCall?.transcript && selectedCall.transcript.length > 0 ? (
                <div className="space-y-2.5">
                  {selectedCall.transcript.map((entry, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "rounded-lg px-3.5 py-2.5 text-sm leading-relaxed",
                        entry.role === "caller"
                          ? "bg-zinc-100 text-zinc-900 dark:bg-[#181B24] dark:text-zinc-100"
                          : "border border-teal-200/70 bg-teal-50/70 text-teal-950 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-100"
                      )}
                    >
                      <span className="block text-xs font-semibold capitalize text-zinc-500 dark:text-zinc-400 mb-0.5">
                        {entry.role}
                      </span>
                      <span>{entry.text}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No transcript recorded for this call.
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
