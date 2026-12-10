import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

// Supabase client for Server Components, Server Actions and Route Handlers
// (card #66). It acts as the signed-in visitor: the session comes from the
// cookies, and Row Level Security decides what they can read or write.
// Create a new one per request, never share it between requests.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. Not a problem: proxy.ts
          // refreshes the session on every request that carries one.
        }
      },
    },
  });
}
