export async function sendTelegramAlert(
  botToken: string,
  chatId: string,
  messageText: string
): Promise<void> {
  if (!botToken || !chatId) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageText,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error("[notifier] Telegram error:", res.status, await res.text());
    }
  } catch (err) {
    console.error("[notifier] Telegram failed:", err);
  }
}
