// Shared with client components, so it must not import the database.
export const EMOJIS = ["😭", "🔥", "🫠", "✨"] as const;
export type Heat = { s: number; e: string; n: number };
