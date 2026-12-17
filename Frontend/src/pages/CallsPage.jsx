import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareText, PhoneCall, Trash2, Volume2, X } from "lucide-react";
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
  formatPhone,
  formatDate,
  formatDuration,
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

  const { data: calls = [], isLoading } = useQuery({
    queryKey: ["calls"],
    queryFn: async () => {
      const res = await api.get("/calls", { params: { limit: 100 } });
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
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Call History</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          All calls answered by your personal AI agent
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
              Test AI Call (Free via Twilio Trial Credits)
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Twilio calls your verified phone number and connects you to the 6-language AI agent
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
              className="rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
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
              placeholder="9392396486"
              className="w-44 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              required
            />
            <Button type="submit" disabled={triggerTestCall.isPending}>
              <PhoneCall className="mr-2 h-4 w-4" />
              {triggerTestCall.isPending ? "Calling..." : "Test Call"}
            </Button>
          </form>
        </CardContent>
        {triggerTestCall.isSuccess && (
          <div className="px-6 pb-4 text-sm text-green-600 dark:text-green-400">
            Ringing your phone now! Answer the call to test the 6-language AI agent.
          </div>
        )}
        {triggerTestCall.isError && (
          <div className="px-6 pb-4 text-sm text-red-600 dark:text-red-400">
            {triggerTestCall.error?.response?.data?.error ?? "Failed to start test call."}
          </div>
        )}
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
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
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {calls.map((call) => (
                  <TableRow key={call._id}>
                    <TableCell className="font-medium">{formatPhone(call.fromNumber)}</TableCell>
                    <TableCell>
                      <Badge variant="info">{languageLabel(call.language)}</Badge>
                    </TableCell>
                    <TableCell className="text-gray-600 dark:text-gray-300 max-w-[260px] truncate">
                      {call.summary || "--"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={urgencyVariant(call.urgency)}>{call.urgency}</Badge>
                    </TableCell>
                    <TableCell className="text-gray-500 dark:text-gray-400">
                      {formatDuration(call.durationSeconds)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(call.status)}>{call.status}</Badge>
                    </TableCell>
                    <TableCell className="text-gray-500 dark:text-gray-400">{formatDate(call.startedAt)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {call.recordingKey && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedCallSid(call.callSid)}
                            title="Listen to recording"
                          >
                            <Volume2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedCallSid(call.callSid)}
                          title="View transcript"
                        >
                          <MessageSquareText className="h-4 w-4 text-blue-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteCall.mutate(call.callSid)}
                          title="Delete call"
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {calls.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-gray-500 py-12">
                      No calls recorded yet
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selectedCallSid && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Transcript — {selectedCall ? formatPhone(selectedCall.fromNumber) : selectedCallSid}
              </h3>
              {selectedCall && (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {languageLabel(selectedCall.language)} • {selectedCall.turnCount} turns •{" "}
                  {formatDuration(selectedCall.durationSeconds)}
                </p>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedCallSid(null)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {recordingData?.url && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-800/60">
                <p className="mb-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                  Call Recording
                </p>
                <audio controls src={recordingData.url} className="w-full" />
              </div>
            )}
            {loadingDetail ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading transcript...</p>
            ) : selectedCall?.transcript && selectedCall.transcript.length > 0 ? (
              <div className="space-y-3">
                {selectedCall.transcript.map((entry, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg px-4 py-2.5 text-sm ${
                      entry.role === "caller"
                        ? "bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100"
                        : "bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200"
                    }`}
                  >
                    <span className="font-semibold capitalize">{entry.role}: </span>
                    <span>{entry.text}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No transcript recorded for this call.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
