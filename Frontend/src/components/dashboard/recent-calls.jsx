import { Link } from "react-router-dom";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  formatPhone,
  formatDate,
  formatDuration,
  languageLabel,
  urgencyVariant,
  statusVariant,
} from "@/lib/utils";

export function RecentCalls({ calls: data, isLoading }) {

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-[#F4F5F7]">Recent calls</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Latest 10 incoming calls handled by your assistant
          </p>
        </div>
        <Link
          to="/admin/calls"
          className="text-xs font-medium text-teal-600 hover:text-teal-500 dark:text-teal-400 dark:hover:text-teal-300"
        >
          View all calls
        </Link>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-teal-500 border-t-transparent" />
          </div>
        ) : !data || data.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No calls recorded yet
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Place a test call from Call History or connect your forwarding number in the{" "}
              <Link
                to="/admin/guide"
                className="text-teal-600 hover:underline dark:text-teal-400"
              >
                Setup Guide
              </Link>
              .
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="divide-y divide-zinc-200 dark:divide-white/[0.06] md:hidden">
              {data.map((call) => (
                <div key={call._id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-[#F4F5F7]">
                      {formatPhone(call.fromNumber)}
                    </span>
                    <div className="flex items-center gap-1">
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
                  <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <Badge variant="info">{languageLabel(call.language)}</Badge>
                    <span className="font-mono tabular-nums">
                      {formatDuration(call.durationSeconds)}
                    </span>
                    <span>· {formatDate(call.startedAt)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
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
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((call) => (
                    <TableRow key={call._id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {formatPhone(call.fromNumber)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="info">{languageLabel(call.language)}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[260px] truncate text-zinc-600 dark:text-zinc-300">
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
                        <Badge variant={statusVariant(call.status)}>{call.status}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-zinc-500 dark:text-zinc-400">
                        {formatDate(call.startedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
