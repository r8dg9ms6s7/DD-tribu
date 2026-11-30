import { json, publicSupabaseConfig, supabaseFetch } from "../_lib/supabase.js";

export async function onRequestGet({ env }) {
  const publicConfig = publicSupabaseConfig(env);
  let maintenance = { enabled: false, notice: "" };
  let antiDebug = { enabled: false };
  let adSlots = [];
  try { const rows = await supabaseFetch(env, "/rest/v1/app_settings?key=in.(maintenance,anti_debug)&select=key,value", {}, true); for (const row of rows || []) { if (row.key === "maintenance") maintenance = row.value || maintenance; if (row.key === "anti_debug") antiDebug = row.value || antiDebug; } adSlots = await supabaseFetch(env, "/rest/v1/ad_slots?select=slot_key,enabled,slot_id,placeholder_mode", {}, true); } catch {}
  return json({ supabaseUrl: publicConfig.url, supabaseAnonKey: publicConfig.anon, maintenance, antiDebug, adSlots });
}
