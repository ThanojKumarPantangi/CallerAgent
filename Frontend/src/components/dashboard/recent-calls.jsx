import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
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

export function RecentCalls() {
  const { data, isLoading } = useQuery({
    queryKey: ["calls", "recent"],
    queryFn: async () => {
      const res = await api.get("/calls", { params: { limit: 10 } });
      return res.data.calls;
    },
  });

  return (
    <Card>
      <CardHeader>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Calls</h3>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((call) => (
                <TableRow key={call._id}>
                  <TableCell className="font-medium">{formatPhone(call.fromNumber)}</TableCell>
                  <TableCell>
                    <Badge variant="info">{languageLabel(call.language)}</Badge>
                  </TableCell>
                  <TableCell className="max-w-[260px] truncate text-gray-600 dark:text-gray-300">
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
                </TableRow>
              ))}
              {(!data || data.length === 0) && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                    No calls yet
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
