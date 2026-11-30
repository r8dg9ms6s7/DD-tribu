import { json, supabaseFetch } from "../_lib/supabase.js";

export async function onRequestGet({ env }) {
  let maintenance = { enabled: false, notice: "" };
  let antiDebug = { enabled: false };
  let adSlots = [];
  try { const rows = await supabaseFetch(env, "/rest/v1/app_settings?key=in.(maintenance,anti_debug)&select=key,value", {}, true); for (const row of rows || []) { if (row.key === "maintenance") maintenance = row.value || maintenance; if (row.key === "anti_debug") antiDebug = row.value || antiDebug; } adSlots = await supabaseFetch(env, "/rest/v1/ad_slots?select=slot_key,enabled,slot_id,placeholder_mode", {}, true); } catch {}
  return json({ supabaseUrl: env.SUPABASE_URL || "", supabaseAnonKey: env.SUPABASE_ANON_KEY || "", maintenance, antiDebug, adSlots });
}
