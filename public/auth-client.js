let client = null;
let runtime = { supabaseUrl: "", supabaseAnonKey: "", maintenance: { enabled: false, notice: "" }, adSlots: [] };

function cleanConfigValue(value) {
  return typeof value === "string" ? value.trim().replace(/^['"]|['"]$/g, "") : "";
}

function normalizeConfig(config = {}) {
  return {
    ...runtime,
    ...config,
    supabaseUrl: cleanConfigValue(config.supabaseUrl || config.url).replace(/\/$/, ""),
    supabaseAnonKey: cleanConfigValue(config.supabaseAnonKey || config.anonKey || config.publishableKey)
  };
}

export async function initAuth() {
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    if (!response.ok) throw new Error(`config_request_failed_${response.status}`);
    runtime = normalizeConfig(await response.json());
    const hasPublicConfig = Boolean(runtime.supabaseUrl && runtime.supabaseAnonKey);
    const createClient = typeof window !== "undefined" && window.supabase?.createClient;
    if (hasPublicConfig && typeof createClient === "function") {
      client = window.supabase.createClient(runtime.supabaseUrl, runtime.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    }
  } catch {}
  return { client, runtime };
}
export function getAuthClient() { return client; }
export function getRuntimeConfig() { return runtime; }
export async function getSession() { return client ? (await client.auth.getSession()).data.session : null; }
export async function signInEmail(email, password) { if (!client) throw new Error("supabase_not_configured"); return client.auth.signInWithPassword({ email, password }); }
export async function signUpEmail(email, password, displayName) { if (!client) throw new Error("supabase_not_configured"); return client.auth.signUp({ email, password, options: { data: { full_name: displayName } } }); }
export async function signInGoogle() { if (!client) throw new Error("supabase_not_configured"); return client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/` } }); }
export async function signOut() { if (client) await client.auth.signOut(); localStorage.removeItem("dd-admin-token"); }
export async function authFetch(path, options = {}) { const session = await getSession(); const adminToken = localStorage.getItem("dd-admin-token"); const token = adminToken || session?.access_token; const headers = { "content-type": "application/json", ...(options.headers || {}) }; if (token) headers.Authorization = `Bearer ${token}`; const response = await fetch(path, { ...options, headers }); const payload = await response.json().catch(() => ({})); if (!response.ok) { const error = new Error(payload.error || payload.code || "request_failed"); error.code = payload.code; error.status = response.status; throw error; } return payload; }
export async function loadAccount() { try { return await authFetch("/api/account", { method: "GET" }); } catch { return null; } }
