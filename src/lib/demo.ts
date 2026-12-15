// Shared by the UI and server. Test subscriptions never expand the AI budget.
export const DEMO = {
  perAccount: 3,
  perSite: 30,
  sourceChars: 12_000,
  maxTokens: 2_048,
} as const;

export const sourceLimitMessage =
  "The demo accepts up to 12,000 characters of source text. Try a shorter excerpt.";
