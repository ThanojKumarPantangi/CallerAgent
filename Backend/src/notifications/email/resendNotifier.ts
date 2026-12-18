export async function sendResendEmailAlert(
  resendApiKey: string,
  notifyEmail: string,
  subject: string,
  messageText: string
): Promise<void> {
  if (!resendApiKey || !notifyEmail) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "CallScreen AI <onboarding@resend.dev>",
        to: [notifyEmail],
        subject,
        text: messageText,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error("[notifier] Email error:", res.status, await res.text());
    }
  } catch (err) {
    console.error("[notifier] Email failed:", err);
  }
}
