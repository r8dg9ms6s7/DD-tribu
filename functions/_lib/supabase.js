const enc = new TextEncoder();

export function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeB64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(normalized);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function setting(env, primary, fallback) {
  for (const key of [primary, fallback]) {
    const value = env?.[key];
    if (typeof value === "string" && value.trim()) return value.trim().replace(/^['"]|['"]$/g, "");
  }
  return "";
}

export function publicSupabaseConfig(env) {
  return {
    url: setting(env, "SUPABASE_URL", "VITE_SUPABASE_URL").replace(/\/$/, ""),
    anon: setting(env, "SUPABASE_ANON_KEY", "VITE_SUPABASE_ANON_KEY")
  };
}

function isModernApiKey(value) { return /^(sb_publishable_|sb_secret_)/.test(String(value || "")); }
function apiHeaders(apiKey, extra = {}) {
  const headers = { apikey: apiKey, "content-type": "application/json" };
  // Modern Supabase keys are not JWTs. They must not be sent as Bearer tokens.
  if (!isModernApiKey(apiKey)) headers.Authorization = `Bearer ${apiKey}`;
  return { ...headers, ...extra };
}

export function supabaseConfig(env) {
  const publicConfig = publicSupabaseConfig(env);
  const service = setting(env, "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY");
  if (!publicConfig.url || !service) throw new Error("supabase_not_configured");
  return { url: publicConfig.url, service, anon: publicConfig.anon };
}

export async function supabaseAuthFetch(env, path, options = {}) {
  const config = publicSupabaseConfig(env);
  if (!config.url || !config.anon) throw Object.assign(new Error("supabase_not_configured"), { status: 503 });
  const headers = apiHeaders(config.anon, options.headers || {});
  const response = await fetch(`${config.url}${path}`, { ...options, headers });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.message || payload?.error_description || payload?.msg || "supabase_auth_failed");
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

export async function supabaseFetch(env, path, options = {}, useService = true) {
  const config = supabaseConfig(env);
  const apiKey = useService ? config.service : config.anon;
  if (!apiKey) throw Object.assign(new Error("supabase_not_configured"), { status: 503 });
  const headers = apiHeaders(apiKey, options.headers || {});
  const response = await fetch(`${config.url}${path}`, { ...options, headers });
  const payload = await response.json().catch(() => null);
  if (!response.ok) { const error = new Error(payload?.message || payload?.error_description || "supabase_request_failed"); error.status = response.status; error.payload = payload; throw error; }
  return payload;
}

export function bearer(request) {
  const value = request.headers.get("authorization") || "";
  return value.startsWith("Bearer ") ? value.slice(7) : "";
}

export async function requireUser(request, env) {
  const token = bearer(request);
  if (!token) { const error = new Error("missing_token"); error.status = 401; throw error; }
  const user = await supabaseFetch(env, "/auth/v1/user", { headers: { Authorization: `Bearer ${token}`, apikey: publicSupabaseConfig(env).anon } }, false);
  const profiles = await supabaseFetch(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=id,email,display_name,role,credits,force_password_change,ads_hidden`, {}, true);
  return { user, profile: profiles?.[0] || { id: user.id, email: user.email, role: "free", credits: 0, force_password_change: false, ads_hidden: false }, token };
}

export async function json(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type" } }); }
export function fail(error, fallback = "request_failed") { return json({ code: error?.message || fallback, error: error?.payload?.message || error?.message || fallback }, error?.status || 500); }
export function requireMethod(request, method) { if (request.method !== method) { const error = new Error("method_not_allowed"); error.status = 405; throw error; } }
export { enc };
