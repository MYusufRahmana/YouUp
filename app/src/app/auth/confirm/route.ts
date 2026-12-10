import { NextResponse, type NextRequest } from "next/server";
import { getAppOrigin, getConfig, isOwnerEmail } from "@/lib/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const config = getConfig();
  if (!config) return NextResponse.redirect(new URL("/setup", getAppOrigin()));
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const code = request.nextUrl.searchParams.get("code");
  const client = await createSupabaseServerClient();
  const verification = tokenHash
    ? await client.auth.verifyOtp({ token_hash: tokenHash, type: "email" })
    : code ? await client.auth.exchangeCodeForSession(code) : null;
  if (!verification || verification.error) return NextResponse.redirect(new URL("/login?error=link", config.appUrl));
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email_confirmed_at || !isOwnerEmail(user.email, config.ownerEmail)) {
    await client.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=access", config.appUrl));
  }
  const { data, error } = await client.rpc("ensure_profile");
  if (error || !data) return NextResponse.redirect(new URL("/login?error=database", config.appUrl));
  return NextResponse.redirect(new URL("/", config.appUrl));
}
