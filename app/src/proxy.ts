import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getConfig, isOwnerEmail } from "@/lib/config";
export async function proxy(request: NextRequest) {
  const config = getConfig();
  const path = request.nextUrl.pathname;
  const publicPage = path === "/setup" || path === "/login" || path.startsWith("/auth/");
  if (!config) return publicPage ? NextResponse.next() : NextResponse.redirect(new URL("/setup", request.url));
  let response = NextResponse.next({ request });
  const client = createServerClient(config.supabaseUrl, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    }
  });
  const { data: { user }, error } = await client.auth.getUser();
  if (!publicPage && (error || !user || !user.email_confirmed_at || !isOwnerEmail(user.email, config.ownerEmail))) {
    const redirect = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    return redirect;
  }
  return response;
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)"] };
