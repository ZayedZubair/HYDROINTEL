import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedSupabase: SupabaseClient | null = null;
let cachedConfigKey = '';

function readSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (
    !url ||
    !serviceRoleKey ||
    url.includes('YOUR_SUPABASE') ||
    serviceRoleKey.includes('YOUR_SUPABASE')
  ) {
    return null;
  }
  return { url, serviceRoleKey };
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseConfig() !== null;
}

/**
 * Server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * NEVER import this module into client-side src/ files.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const cfg = readSupabaseConfig();
  if (!cfg) {
    cachedSupabase = null;
    cachedConfigKey = '';
    return null;
  }
  const key = `${cfg.url}:${cfg.serviceRoleKey.slice(-8)}`;
  if (!cachedSupabase || cachedConfigKey !== key) {
    cachedSupabase = createClient(cfg.url, cfg.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedConfigKey = key;
  }
  return cachedSupabase;
}
