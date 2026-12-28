import { accountConfigured } from "./supabase/client";

/** What went wrong with signing in, for a shop owner: Supabase's own sentences
    ("Invalid login credentials") are written for programmers. */
const WORDS: Record<string, string> = {
  // Only the shared login can send a new password by itself.
  invalid_credentials: accountConfigured ? "That email and password don’t match. Try again, or press “Forgot password?”." : "That email and password don’t match. Try again, or write to contact@blackspace.ai if you’ve forgotten it.",
  email_not_confirmed: "Confirm your email first. Open the link we sent you, then sign in.",
  weak_password: "That password is too easy to guess. Make it longer, or mix in numbers.",
  same_password: "That’s the password you have now. Pick a new one.",
  over_email_send_rate_limit: "We’ve just sent you an email. Wait a minute before asking for another.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
  email_address_invalid: "That email doesn’t look right. Check it and try again.",
  user_banned: "This login is switched off. Write to us and we’ll sort it out.",
};

export function loginWords(e: unknown): string {
  const { code, name, message } = (e ?? {}) as { code?: string; name?: string; message?: string };
  if (code && WORDS[code]) return WORDS[code];
  if (name === "AuthRetryableFetchError" || /failed to fetch|load failed|network/i.test(message ?? "")) return "We couldn’t reach the server. Check your internet and try again.";
  return message || "Something went wrong. Try again.";
}
