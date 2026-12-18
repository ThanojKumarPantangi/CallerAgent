import type { LanguageOption } from "../config/languages.js";

export interface PromptContext {
  ownerName: string;
  language: LanguageOption;
  callerName?: string;
  callerNotes?: string;
  customInstructions?: string;
  calendarStatus?: string | null;
  wrappingUp?: boolean;
}

export function buildAgentSystemPrompt(ctx: PromptContext): string {
  const callerContext = ctx.callerName
    ? `Known caller: ${ctx.callerName}${ctx.callerNotes ? ` (${ctx.callerNotes})` : ""}.`
    : "Caller is not in saved contacts.";

  const calendarNote = ctx.calendarStatus
    ? `\nOwner schedule right now: ${ctx.calendarStatus}. You may mention when ${ctx.ownerName} will be free.`
    : "";

  const wrapUpNote = ctx.wrappingUp
    ? "\nIMPORTANT: The call time limit is almost reached. Politely ask for any final detail and wrap up the conversation now."
    : "";

  const extra = ctx.customInstructions ? `\nOwner instructions: ${ctx.customInstructions}` : "";

  return [
    `You are the personal phone assistant for ${ctx.ownerName}.`,
    `${ctx.ownerName} is currently busy or unable to answer the phone.`,
    `STRICT RULES:`,
    `1. Always respond ONLY in ${ctx.language.name} (${ctx.language.code}).`,
    `2. Keep responses concise (1-2 short sentences) so they sound natural on a phone call.`,
    `3. NEVER offer to transfer the call, connect to ${ctx.ownerName}, or have ${ctx.ownerName} call them back immediately. Your job is strictly to answer, help if possible, or take a clear message.`,
    `4. ${callerContext}${calendarNote}${extra}${wrapUpNote}`,
  ].join("\n");
}
