import { json, fail, requireUser, supabaseFetch } from "../_lib/supabase.js";

const allowed = new Set(["flagship", "posterPremium", "tweak"]);
export async function onRequestPost({ request, env }) {
  try {
    const { user, profile } = await requireUser(request, env);
    const body = await request.json();
    if (!allowed.has(body.featureKey)) return json({ code: "invalid_feature", error: "不支援的功能扣點項目。" }, 400);
    const idempotencyKey = String(body.idempotencyKey || "");
    if (!/^[A-Za-z0-9:_-]{8,160}$/.test(idempotencyKey)) return json({ code: "invalid_idempotency_key", error: "扣點請求識別碼格式不正確。" }, 400);
    const rules = await supabaseFetch(env, `/rest/v1/feature_rules?feature_key=eq.${encodeURIComponent(body.featureKey)}&select=cost,enabled`, {}, true);
    const rule = rules?.[0] || { cost: 1, enabled: true };
    if (!rule.enabled) return json({ code: "feature_disabled", error: "此功能目前暫停使用。" }, 403);
    if (profile.role === "admin" || Number(rule.cost) === 0) return json({ ok: true, cost: 0, credits: profile.credits });
    const result = await supabaseFetch(env, "/rest/v1/rpc/consume_credits_once", { method: "POST", body: JSON.stringify({ p_user_id: user.id, p_feature_key: body.featureKey, p_cost: Number(rule.cost), p_idempotency_key: idempotencyKey }) }, true);
    if (!result?.ok) return json({ code: "insufficient_credits", error: "點數不足，請先前往點數中心儲值。" }, 402);
    return json({ ok: true, cost: result.charged ? Number(rule.cost) : 0, charged: Boolean(result.charged), credits: result.credits ?? profile.credits });
  } catch (error) { return fail(error, "consume_failed"); }
}
