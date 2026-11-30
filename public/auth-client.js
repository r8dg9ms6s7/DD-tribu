let runtime = { maintenance: { enabled: false, notice: "" }, antiDebug: { enabled: false }, adSlots: [] };
const MEMBER_SESSION_KEY = "dd-tribu-member-session";

function saveMemberSession(session) {
  if (session?.access_token) localStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(MEMBER_SESSION_KEY);
}

function readMemberSession() {
  try {
    const session = JSON.parse(localStorage.getItem(MEMBER_SESSION_KEY) || "null");
    return session?.access_token ? session : null;
  } catch {
    localStorage.removeItem(MEMBER_SESSION_KEY);
    return null;
  }
}

async function memberAuth(action, email, password, displayName = "") {
  const response = await fetch("/api/member-auth", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, email, password, displayName })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || payload.code || "member_auth_failed");
    error.code = payload.code;
    error.status = response.status;
    throw error;
  }
  if (payload.session?.access_token) saveMemberSession(payload.session);
  return payload;
}

export async function initAuth() {
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    if (!response.ok) throw new Error(`config_request_failed_${response.status}`);
    const config = await response.json();
    runtime = { ...runtime, ...config };
  } catch {}
  return { runtime };
}

export function getRuntimeConfig() { return runtime; }
export async function getSession() { return readMemberSession(); }
export async function signInEmail(email, password) { return memberAuth("signin", email, password); }
export async function signUpEmail(email, password, displayName) { return memberAuth("signup", email, password, displayName); }
export async function signOut() { saveMemberSession(null); localStorage.removeItem("dd-admin-token"); }

export async function authFetch(path, options = {}) {
  const session = await getSession();
  const adminToken = localStorage.getItem("dd-admin-token");
  const token = adminToken || session?.access_token;
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || payload.code || "request_failed");
    error.code = payload.code;
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function loadAccount() {
  try { return await authFetch("/api/account", { method: "GET" }); } catch { return null; }
}
