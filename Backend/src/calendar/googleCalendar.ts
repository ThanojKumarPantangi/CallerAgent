/**
 * Lightweight Google Calendar (iCal .ics) free/busy reader.
 * Works with a user's private Google Calendar iCal URL with zero OAuth setup.
 */

const icsCache = new Map<string, { text: string; fetchedAt: number }>();
const CACHE_TTL_MS = 5 * 60_000;

function parseIcsDate(raw: string): Date | null {
  const clean = raw.trim();
  // Format: 20261218T103000Z or 20261218T103000
  const m = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${z ? "Z" : ""}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export async function getCurrentBusyStatus(icsUrl: string): Promise<string | null> {
  if (!icsUrl) return null;

  try {
    const cached = icsCache.get(icsUrl);
    let icsText = cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS ? cached.text : "";

    if (!icsText) {
      const res = await fetch(icsUrl, { signal: AbortSignal.timeout(1500) });
      if (!res.ok) return null;
      icsText = await res.text();
      icsCache.set(icsUrl, { text: icsText, fetchedAt: Date.now() });
    }

    const now = Date.now();
    const blocks = icsText.split("BEGIN:VEVENT").slice(1);

    for (const block of blocks) {
      const endIdx = block.indexOf("END:VEVENT");
      const content = endIdx >= 0 ? block.slice(0, endIdx) : block;

      const startMatch = content.match(/DTSTART[^:]*:([^\r\n]+)/);
      const endMatch = content.match(/DTEND[^:]*:([^\r\n]+)/);
      if (!startMatch || !endMatch) continue;

      const start = parseIcsDate(startMatch[1]);
      const end = parseIcsDate(endMatch[1]);
      if (!start || !end) continue;

      if (now >= start.getTime() && now < end.getTime()) {
        const summaryMatch = content.match(/SUMMARY:([^\r\n]+)/);
        const title = summaryMatch?.[1]?.trim();
        const until = end.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
        return title
          ? `Currently in "${title}" until ${until}`
          : `Currently busy in a scheduled event until ${until}`;
      }
    }
  } catch (err) {
    console.warn("[calendar] Failed to read iCal:", err);
  }

  return null;
}
