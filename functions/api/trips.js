import { json, fail, requireUser, supabaseFetch } from "../_lib/supabase.js";

export async function onRequestGet({ request, env }) {
  try { const { user } = await requireUser(request, env); const rows = await supabaseFetch(env, `/rest/v1/trips?user_id=eq.${encodeURIComponent(user.id)}&select=id,title,destination,plan,created_at,updated_at&order=updated_at.desc`, {}, true); return json({ trips: rows || [] }); } catch (error) { return fail(error, "login_required"); }
}
export async function onRequestPost({ request, env }) {
  try {
    const { user, profile } = await requireUser(request, env);
    const body = await request.json();
    if (!body.plan || typeof body.plan !== "object" || Array.isArray(body.plan)) return json({ code: "invalid_plan", error: "行程資料格式不正確。" }, 400);
    const serializedPlan = JSON.stringify(body.plan); if (serializedPlan.length > 900000) return json({ code: "plan_too_large", error: "行程資料過大，請刪減內容後再試。" }, 413);
    if (String(body.title || "").length > 200 || String(body.destination || "").length > 200) return json({ code: "invalid_plan", error: "行程標題或目的地過長。" }, 400);
    if (profile.role === "free") {
      const current = await supabaseFetch(env, `/rest/v1/trips?user_id=eq.${encodeURIComponent(user.id)}&select=id`, {}, true);
      if ((current || []).length >= 3) return json({ code: "free_trip_limit", error: "一般會員最多雲端儲存 3 筆行程。" }, 403);
    }
    const rows = await supabaseFetch(env, "/rest/v1/trips", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ user_id: user.id, title: String(body.title || ""), destination: String(body.destination || ""), plan: body.plan }) }, true);
    return json({ trip: rows?.[0] });
  } catch (error) { return fail(error, "save_trip_failed"); }
}
export async function onRequestDelete({ request, env }) {
  try { const { user } = await requireUser(request, env); const id = new URL(request.url).searchParams.get("id"); if (!id) return json({ code: "missing_id", error: "缺少行程編號。" }, 400); await supabaseFetch(env, `/rest/v1/trips?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`, { method: "DELETE" }, true); return json({ ok: true }); } catch (error) { return fail(error, "delete_trip_failed"); }
}
