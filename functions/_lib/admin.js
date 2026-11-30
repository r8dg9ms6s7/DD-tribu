import { b64url, decodeB64url, enc, sha256Hex, supabaseFetch } from "./supabase.js";

const DEFAULT_ADMIN_HASH = "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918";

function secret(env) {
  if (!env.ADMIN_SESSION_SECRET || String(env.ADMIN_SESSION_SECRET).length < 32) throw Object.assign(new Error("admin_secret_not_configured"), { status: 503 });
  return String(env.ADMIN_SESSION_SECRET);
}
async function hmacKey(value, usage) { return crypto.subtle.importKey("raw", enc.encode(value), { name: "HMAC", hash: "SHA-256" }, false, [usage]); }
async function sign(value, secretValue) { const signature = await crypto.subtle.sign("HMAC", await hmacKey(secretValue, "sign"), enc.encode(value)); return b64url(new Uint8Array(signature)); }
async function verifySignature(value, encoded, secretValue) { return crypto.subtle.verify("HMAC", await hmacKey(secretValue, "verify"), decodeB64url(encoded), enc.encode(value)); }
async function pbkdf2(password, salt, iterations = 120000) { const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]); const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: decodeB64url(salt), iterations, hash: "SHA-256" }, key, 256); return b64url(new Uint8Array(bits)); }

export async function adminToken(env, payload) { const header = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))); const body = b64url(enc.encode(JSON.stringify(payload))); return `${header}.${body}.${await sign(`${header}.${body}`, secret(env))}`; }
export async function verifyAdminToken(request, env, options = {}) {
  try {
    const value = request.headers.get("authorization") || ""; const token = value.startsWith("Bearer ") ? value.slice(7) : ""; const parts = token.split("."); if (parts.length !== 3 || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) throw new Error("invalid_admin_session"); const [header, body, signature] = parts;
    if (!header || !body || !signature) throw new Error("admin_login_required");
    const parsedHeader = JSON.parse(new TextDecoder().decode(decodeB64url(header))); if (parsedHeader.alg !== "HS256" || parsedHeader.typ !== "JWT") throw new Error("invalid_admin_session");
    if (!(await verifySignature(`${header}.${body}`, signature, secret(env)))) throw new Error("invalid_admin_session");
    const payload = JSON.parse(new TextDecoder().decode(decodeB64url(body))); if (!Number.isInteger(payload.exp) || payload.exp < Math.floor(Date.now() / 1000) || payload.role !== "admin" || typeof payload.sub !== "string") throw new Error("expired_admin_session");
    if (payload.forcePasswordChange && !options.allowPasswordChange) throw new Error("password_change_required");
    return payload;
  } catch (error) { throw Object.assign(new Error(error.message || "invalid_admin_session"), { status: error.status || 401 }); }
}
export async function adminPasswordHash(env) {
  let rows;
  try {
    rows = await supabaseFetch(env, "/rest/v1/app_settings?key=eq.admin_password&select=value", {}, true);
  } catch (error) {
    // The default account is a server-side first-login bridge. If the optional
    // custom hash is not configured and the settings row cannot be read, keep
    // the bridge available so an administrator can enter the dashboard and
    // repair the settings connection. A configured hash never falls back.
    if (!env.ADMIN_PASSWORD_HASH) return DEFAULT_ADMIN_HASH;
    throw Object.assign(new Error("admin_password_store_unavailable"), { status: 503, cause: error });
  }
  const value = rows?.[0]?.value?.hash;
  if (value) return value;
  return env.ADMIN_PASSWORD_HASH || DEFAULT_ADMIN_HASH;
}
export async function checkPassword(password, expected) {
  const normalized = String(expected || "").trim().replace(/^"|"$/g, "");
  if (normalized.startsWith("pbkdf2$")) { const [, iterations, salt, hash] = normalized.split("$"); return Number.isInteger(Number(iterations)) && Boolean(salt) && Boolean(hash) && (await pbkdf2(password, salt, Number(iterations))) === hash; }
  return (await sha256Hex(password)) === normalized.replace(/^sha256\$/, "");
}
export async function saveAdminPassword(env, password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const saltValue = b64url(salt);
  const hash = await pbkdf2(password, saltValue);
  await supabaseFetch(env, "/rest/v1/app_settings?on_conflict=key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ key: "admin_password", value: { hash: `pbkdf2$120000$${saltValue}$${hash}` }, updated_at: new Date().toISOString(), updated_by: "admin" })
  }, true);
}
