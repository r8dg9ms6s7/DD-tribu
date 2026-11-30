import { json, fail, requireUser, supabaseFetch } from "../_lib/supabase.js";

export async function onRequestGet({ request, env }) { try { return json(await requireUser(request, env)); } catch (error) { return fail(error, "login_required"); } }

export async function onRequestPost({ request, env }) {
  try {
    const { user, profile } = await requireUser(request, env);
    const body = await request.json();
    if (body.action === "profile") {
      const rows = await supabaseFetch(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=id,email,display_name,role,credits,force_password_change,ads_hidden`, {}, true);
      return json({ user, profile: rows?.[0] || profile });
    }
    return json({ code: "unsupported_action", error: "不支援的會員操作。" }, 400);
  } catch (error) { return fail(error, "login_required"); }
}
