import { createClient } from "@supabase/supabase-js";
import { createServerClient as createSSR } from "@supabase/ssr";
import { cookies } from "next/headers";
import { config } from "@/infra/config";

export function serviceRoleClient() {
  return createClient(config.supabaseUrl, config.supabaseServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function serverClient() {
  const c = await cookies();
  return createSSR(config.supabaseUrl, config.supabaseAnonKey, {
    cookies: {
      getAll: () => c.getAll(),
      setAll: (set) => set.forEach(({ name, value, options }) => c.set(name, value, options)),
    },
  });
}

export function browserClient() {
  return createClient(config.supabaseUrl, config.supabaseAnonKey);
}
