import { z } from "zod";
const schema = z.object({
  supabaseUrl: z.url().refine(v => /^https?:\/\//.test(v)),
  publishableKey: z.string().min(10),
  ownerEmail: z.email().transform(v => v.toLowerCase()),
  appUrl: z.url().refine(v => /^https?:\/\//.test(v))
});
export type AppConfig = z.infer<typeof schema>;
export function getConfig(): AppConfig | null {
  const result = schema.safeParse({
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ownerEmail: process.env.OWNER_EMAIL?.trim(),
    appUrl: process.env.APP_URL
  });
  return result.success ? result.data : null;
}
export function isOwnerEmail(email: string | undefined, ownerEmail: string): boolean {
  return !!email && email.trim().toLowerCase() === ownerEmail.trim().toLowerCase();
}

export function getAppOrigin(): string {
  const value = z.url().safeParse(process.env.APP_URL);
  if (value.success && /^https?:/.test(value.data)) return new URL(value.data).origin;
  return "http://localhost:3000";
}
