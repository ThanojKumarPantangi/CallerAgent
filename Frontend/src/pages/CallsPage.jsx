import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AudioLines,
  Ban,
  Bell,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Disc,
  Loader2,
  MessageSquareText,
  PhoneCall,
  RotateCcw,
  Trash2,
  Volume2,
  Webhook,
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  alertLabel,
  cn,
  formatPhone,
  formatDate,
  formatDuration,
  LANGUAGE_LABELS,
  languageLabel,
  llmLabel,
  shortWebhookPath,
  statusVariant,
  storageLabel,
  telephonyLabel,
  urgencyVariant,
  voiceLabel,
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
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [testCountryCode, setTestCountryCode] = useState("+91");
  const [testPhone, setTestPhone] = useState("");
  const [filterMode, setFilterMode] = useState("all"); // all | unresolved | high | spam
  const [languageFilter, setLanguageFilter] = useState("");

  const { data: allCalls = [], isLoading } = useQuery({
    queryKey: ["calls", "list"],
    queryFn: async () => {
      const res = await api.get("/calls", { params: { limit: 100 } });
      return res.data.calls;
    },
  });

  const calls = useMemo(() => {
    return allCalls.filter((call) => {
      if (filterMode === "unresolved" && call.resolved) return false;
      if (filterMode === "high" && call.urgency !== "high") return false;
      if (filterMode === "spam" && !call.isSpam) return false;
      if (languageFilter && call.language !== languageFilter) return false;
      return true;
    });
  }, [allCalls, filterMode, languageFilter]);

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
      setDeleteTarget(null);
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
            className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center"
            onSubmit={(e) => {
              e.preventDefault();
              triggerTestCall.mutate();
            }}
          >
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <select
                aria-label="Country Code"
                className="shrink-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-900 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7]"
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
                className="min-w-0 flex-1 sm:w-44 sm:flex-none rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-sm text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#181B24] dark:text-[#F4F5F7] dark:placeholder:text-zinc-500"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full sm:w-auto" disabled={triggerTestCall.isPending}>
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-full sm:w-auto overflow-x-auto gap-1 rounded-lg border border-zinc-200 bg-white p-1 dark:border-white/[0.08] dark:bg-[#11131A]">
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
                  "flex-1 sm:flex-none whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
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
          className="w-full sm:w-auto rounded-lg border border-zinc-200 bg-white px-3 py-2 sm:py-1.5 text-xs sm:text-sm text-zinc-900 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 dark:border-white/[0.1] dark:bg-[#11131A] dark:text-[#F4F5F7]"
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
          selectedCallSid && "xl:grid-cols-[1fr_430px]"
        )}
      >
        <Card className="min-w-0">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
              </div>
            ) : calls.length === 0 ? (
              <div className="py-12 px-4 text-center text-sm text-zinc-500 dark:text-zinc-400">
                No calls match this filter.
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] md:hidden">
                  {calls.map((call) => {
                    const isSelected = selectedCallSid === call.callSid;
                    return (
                      <div
                        key={call._id}
                        onClick={() => setSelectedCallSid(isSelected ? null : call.callSid)}
                        className={cn(
                          "p-4 space-y-2.5 transition-colors cursor-pointer active:bg-zinc-50 dark:active:bg-white/[0.03]",
                          isSelected && "bg-teal-50/60 dark:bg-teal-500/[0.06]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                              {formatPhone(call.fromNumber)}
                            </span>
                            {call.isSpam && <Badge variant="danger">Spam</Badge>}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {call.callSummaryEnabled !== false && (
                              <Badge variant={urgencyVariant(call.urgency)}>{call.urgency}</Badge>
                            )}
                            <Badge variant={statusVariant(call.status)}>{call.status}</Badge>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 line-clamp-2">
                          {call.summary ||
                            (call.callSummaryEnabled === false
                              ? "AI analysis turned off"
                              : "No summary available.")}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                            <Badge variant="info">{languageLabel(call.language)}</Badge>
                            <span className="font-mono tabular-nums">
                              {formatDuration(call.durationSeconds)}
                            </span>
                            <span>· {formatDate(call.startedAt)}</span>
                          </div>
                          <div
                            className="inline-flex items-center gap-0.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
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
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={deleteCall.isPending && deleteTarget?.callSid === call.callSid}
                              onClick={() => setDeleteTarget(call)}
                              title="Delete call"
                            >
                              {deleteCall.isPending && deleteTarget?.callSid === call.callSid ? (
                                <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
                              ) : (
                                <Trash2 className="h-4 w-4 text-rose-500" />
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop & Tablet Table (md+) */}
                <div className="hidden md:block">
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
                            onClick={() =>
                              setSelectedCallSid(isSelected ? null : call.callSid)
                            }
                            className={cn(
                              "cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-white/[0.03]",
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
                              {call.summary ||
                                (call.callSummaryEnabled === false ? (
                                  <span className="text-xs text-zinc-400 dark:text-zinc-500">
                                    AI analysis off
                                  </span>
                                ) : (
                                  "--"
                                ))}
                            </TableCell>
                            <TableCell>
                              {call.callSummaryEnabled === false ? (
                                <span className="text-xs text-zinc-400 dark:text-zinc-500">--</span>
                              ) : (
                                <Badge variant={urgencyVariant(call.urgency)}>{call.urgency}</Badge>
                              )}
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
                              <div
                                className="inline-flex items-center gap-0.5"
                                onClick={(e) => e.stopPropagation()}
                              >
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
                                  disabled={deleteCall.isPending && deleteTarget?.callSid === call.callSid}
                                  onClick={() => setDeleteTarget(call)}
                                  title="Delete call"
                                >
                                  {deleteCall.isPending && deleteTarget?.callSid === call.callSid ? (
                                    <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
                                  ) : (
                                    <Trash2 className="h-4 w-4 text-rose-500" />
                                  )}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {selectedCallSid && (
          <div className="fixed inset-0 z-50 flex justify-end xl:static xl:inset-auto xl:z-auto xl:block">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs xl:hidden"
              onClick={() => setSelectedCallSid(null)}
              aria-hidden="true"
            />
            <Card className="relative z-10 flex h-full w-full max-w-md flex-col rounded-none border-y-0 border-r-0 shadow-2xl xl:sticky xl:top-6 xl:h-auto xl:max-w-none xl:rounded-xl xl:border xl:shadow-none">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7] truncate">
                  {selectedCall ? formatPhone(selectedCall.fromNumber) : selectedCallSid}
                </h3>
                {selectedCall && (
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {languageLabel(selectedCall.language)} · {selectedCall.turnCount} turns ·{" "}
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
                aria-label="Close call inspector"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1 space-y-4 overflow-y-auto xl:max-h-[75vh]">
              {selectedCall && (
                <>
                  {/* AI Summary */}
                  <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-white/[0.08] dark:bg-[#181B24]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                      Summary
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                      {selectedCall.summary ||
                        (selectedCall.callSummaryEnabled === false
                          ? "AI analysis is turned off in Settings."
                          : "No summary available for this call.")}
                    </p>
                  </div>

                  {/* Provider & Webhook Stack (2x2 compact grid) */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border border-zinc-200/80 bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#141720]">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <Webhook className="h-3.5 w-3.5 text-teal-500" />
                          Telephony & Webhook
                        </span>
                        {selectedCall.webhookUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(selectedCall.webhookUrl);
                              setCopiedWebhook(true);
                              setTimeout(() => setCopiedWebhook(false), 1500);
                            }}
                            className="rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                            title={selectedCall.webhookUrl}
                            aria-label="Copy webhook URL"
                          >
                            {copiedWebhook ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                        {telephonyLabel(selectedCall.telephonyProvider)}
                      </p>
                      <p
                        className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400"
                        title={selectedCall.webhookUrl}
                      >
                        {shortWebhookPath(selectedCall.webhookUrl)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-200/80 bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#141720]">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        <Bot className="h-3.5 w-3.5 text-teal-500" />
                        <span>AI / LLM Provider</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                        {llmLabel(selectedCall.llmProvider)}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {selectedCall.llmModel || "default"}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-200/80 bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#141720]">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        <AudioLines className="h-3.5 w-3.5 text-teal-500" />
                        <span>Voice (STT / TTS)</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                        {voiceLabel(selectedCall.voiceProvider).name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {voiceLabel(selectedCall.voiceProvider).detail}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-200/80 bg-white p-2.5 dark:border-white/[0.08] dark:bg-[#141720]">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        <Disc className="h-3.5 w-3.5 text-teal-500" />
                        <span>Call Recording</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                        {selectedCall.recordingKey
                          ? `Recorded (${storageLabel(selectedCall.storageProvider)})`
                          : selectedCall.recordingEnabled
                            ? "Enabled · No audio"
                            : "Disabled"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {selectedCall.recordingKey
                          ? "Play audio below"
                          : selectedCall.recordingEnabled
                            ? "Call had no stream audio"
                            : "Off in Settings"}
                      </p>
                    </div>

                    <div className="col-span-2 flex items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-2 dark:border-white/[0.08] dark:bg-[#141720]">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        <Bell className="h-3.5 w-3.5 text-teal-500" />
                        <span>Call Alerts</span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                          {alertLabel(selectedCall.alertChannel, selectedCall.alertTargets).title}
                        </span>
                        <span className="ml-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          · {alertLabel(selectedCall.alertChannel, selectedCall.alertTargets).detail}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {recordingData?.url && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-white/[0.08] dark:bg-[#181B24]">
                  <p className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Call recording
                  </p>
                  <audio controls src={recordingData.url} className="w-full" />
                </div>
              )}

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Transcript
                </p>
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
              </div>
            </CardContent>
          </Card>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete call record?"
        description={
          deleteTarget
            ? `This will permanently delete the call from ${formatPhone(deleteTarget.fromNumber)}${
                deleteTarget.recordingKey ? " and its cloud audio recording" : ""
              }. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete call"
        loadingLabel="Deleting..."
        isLoading={deleteCall.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteCall.mutate(deleteTarget.callSid);
        }}
      />
    </div>
  );
}
