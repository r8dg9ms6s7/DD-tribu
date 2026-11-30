import { requireUser, supabaseFetch } from "../_lib/supabase.js";

const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*"
  }
});

const pairSchema = {
  type: "object",
  properties: { zh: { type: "string" }, en: { type: "string" } },
  required: ["zh", "en"]
};

const segmentSchema = {
  type: "object",
  properties: {
    period: { type: "string", enum: ["morning", "afternoon", "evening"] },
    title: pairSchema,
    place: pairSchema,
    description: pairSchema,
    indoorBackup: pairSchema,
    cost: { type: "object", properties: { amount: { type: "number" }, currency: { type: "string" } }, required: ["amount", "currency"] },
    lat: { type: "number", nullable: true },
    lng: { type: "number", nullable: true }
  },
  required: ["period", "title", "place", "description", "indoorBackup", "cost", "lat", "lng"]
};

const planSchema = {
  type: "object",
  properties: {
    schemaVersion: { type: "string" },
    tier: { type: "string", enum: ["free", "flagship"] },
    trip: { type: "object", properties: { title: pairSchema, departure: pairSchema, destination: pairSchema, days: { type: "integer" }, summary: pairSchema }, required: ["title", "departure", "destination", "days", "summary"] },
    days: { type: "array", items: { type: "object", properties: { day: { type: "integer" }, title: pairSchema, date: { type: "string" }, segments: { type: "array", items: segmentSchema }, dailyCost: { type: "object", properties: { amount: { type: "number" }, currency: { type: "string" } }, required: ["amount", "currency"] }, conversation: { type: "array", items: { type: "object", properties: { phrase: pairSchema, pronunciation: { type: "string" }, use: pairSchema }, required: ["phrase", "pronunciation", "use"] } } }, required: ["day", "title", "date", "segments", "dailyCost", "conversation"] } },
    packing: { type: "array", items: { type: "object", properties: { item: pairSchema, note: pairSchema }, required: ["item", "note"] } },
    flagship: { type: "object", properties: { enabled: { type: "boolean" }, rainPlans: { type: "array", items: { type: "object", properties: { day: { type: "integer" }, backup: pairSchema }, required: ["day", "backup"] } }, expenses: { type: "array", items: { type: "object", properties: { day: { type: "integer" }, items: { type: "array", items: { type: "object", properties: { label: pairSchema, amount: { type: "number" }, currency: { type: "string" } }, required: ["label", "amount", "currency"] } }, total: { type: "object", properties: { amount: { type: "number" }, currency: { type: "string" } }, required: ["amount", "currency"] } }, required: ["day", "items", "total"] } }, conversations: { type: "array", items: { type: "object", properties: { phrase: pairSchema, pronunciation: { type: "string" }, use: pairSchema }, required: ["phrase", "pronunciation", "use"] } } }, required: ["enabled", "rainPlans", "expenses", "conversations"] }
  },
  required: ["schemaVersion", "tier", "trip", "days", "packing", "flagship"]
};

function buildPrompt(input) {
  const requestedTier = input.flagshipRequested ? "flagship" : "free";
  return `你是 DD Tribu 的旅程指令引擎。請根據以下資料產生一份可直接呈現給旅客的旅程規劃 JSON。這是 ${requestedTier} 方案。

輸入資料：
${JSON.stringify(input, null, 2)}

硬性規則：
1. 只能輸出符合 schema 的 JSON，不要 Markdown，不要額外說明。
2. 所有旅程文字欄位都必須同時提供 zh（繁體中文）與 en（英文），兩個欄位都不可留白。
3. 每一天都要有 morning、afternoon、evening 三個時段，並為每個戶外景點提供 indoorBackup。
4. free 方案仍需輸出每日早中晚行程、地點座標、行前打包清單與每日費用摘要；flagship 方案另外填入雨天備案、逐日花費精算與 5 句當地實用會話，若輸入沒有明確金額請合理估算並標明貨幣。
5. 指定必去景點優先安排，避雷條件不可安排進主要行程。每個行程最多產生 14 天。
6. 不要在任何輸出文字使用被禁止的產品術語，請使用「智慧排程」或「系統規劃」。`;
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" } });
}

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return jsonResponse({ code: "missing_gemini_key", error: "GEMINI_API_KEY 尚未設定，請在 Cloudflare Pages Functions 環境變數中加入。" }, 503);
  let input;
  try { input = await request.json(); } catch { return jsonResponse({ code: "invalid_json", error: "請提供有效的 JSON 請求。" }, 400); }
  if (!input?.departure || !input?.destination || !Number(input?.days)) return jsonResponse({ code: "invalid_input", error: "出發地、目的地與天數為必要欄位。" }, 400);
  const paidFeature = input.adjustment ? "tweak" : input.flagshipRequested ? "flagship" : "";
  let account = null;
  if (paidFeature) {
    try { account = await requireUser(request, env); } catch (error) { return jsonResponse({ code: "login_required", error: "旗艦排程與智慧微調需要先登入會員。" }, 401); }
  }
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
  const body = { contents: [{ role: "user", parts: [{ text: buildPrompt(input) }] }], generationConfig: { responseMimeType: "application/json", responseSchema: planSchema, temperature: 0.55, maxOutputTokens: 16000 } };
  try {
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return jsonResponse({ code: "gemini_request_failed", error: payload?.error?.message || "Gemini API 請求失敗。" }, 502);
    const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
    if (!text) return jsonResponse({ code: "empty_generation", error: "Gemini 沒有回傳可用的旅程 JSON。" }, 502);
    let plan;
    try { plan = JSON.parse(text); } catch { return jsonResponse({ code: "invalid_generation_json", error: "旅程結果不是有效的結構化 JSON。" }, 502); }
    if (paidFeature && account.profile.role !== "admin") {
      const rules = await supabaseFetch(env, `/rest/v1/feature_rules?feature_key=eq.${encodeURIComponent(paidFeature)}&select=cost,enabled`, {}, true);
      const rule = rules?.[0] || { cost: 1, enabled: true };
      if (!rule.enabled) return jsonResponse({ code: "feature_disabled", error: "此功能目前暫停使用。" }, 403);
      const consumed = await supabaseFetch(env, "/rest/v1/rpc/consume_credits", { method: "POST", body: JSON.stringify({ p_user_id: account.user.id, p_cost: Number(rule.cost) }) }, true);
      if (consumed !== true) return jsonResponse({ code: "insufficient_credits", error: "點數不足，請先前往點數中心儲值。" }, 402);
    }
    return jsonResponse({ plan });
  } catch (error) {
    return jsonResponse({ code: "upstream_unreachable", error: error?.message || "無法連線至 Gemini API。" }, 502);
  }
}
