import { json, fail, supabaseAuthFetch, supabaseFetch } from "../_lib/supabase.js";

function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim()); }

async function syncProfile(env, user, displayName = "") {
  const email = String(user.email || "").trim().toLowerCase();
  const fallbackName = email.split("@")[0] || "會員";
  const rows = await supabaseFetch(env, "/rest/v1/profiles", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      id: user.id,
      email,
      display_name: String(displayName || user.user_metadata?.full_name || user.user_metadata?.name || fallbackName).trim()
    })
  }, true);
  return rows?.[0] || { id: user.id, email, display_name: fallbackName, role: "free", credits: 0, force_password_change: false, ads_hidden: false };
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const action = body.action === "signup" ? "signup" : body.action === "signin" ? "signin" : "";
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!action || !validEmail(email) || password.length < 8 || password.length > 128) {
      return json({ code: "invalid_auth_input", error: "請輸入有效 Email 與 8 至 128 個字元的密碼。" }, 400);
    }

    const authPath = action === "signup" ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password";
    const authBody = action === "signup"
      ? { email, password, data: { full_name: String(body.displayName || email.split("@")[0]).trim() } }
      : { email, password };
    const result = await supabaseAuthFetch(env, authPath, { method: "POST", body: JSON.stringify(authBody) });
    const user = result.user;
    const session = result.session || (result.access_token ? {
      access_token: result.access_token,
      refresh_token: result.refresh_token,
      expires_in: result.expires_in,
      expires_at: result.expires_at,
      token_type: result.token_type || "bearer",
      user
    } : null);
    const profile = user ? await syncProfile(env, user, body.displayName) : null;
    return json({ ok: true, action, user, session, profile, requiresEmailConfirmation: Boolean(user && !session) });
  } catch (error) {
    const status = error.status === 422 ? 409 : error.status || 500;
    const code = error.payload?.error_code || (status === 409 ? "member_auth_failed" : error.message || "member_auth_failed");
    const message = status === 401 || status === 409 ? "Email 或密碼不正確，或帳號已存在。" : error.payload?.msg || error.payload?.message || error.message || "會員登入失敗，請稍後再試。";
    return json({ code, error: message }, status);
  }
}
