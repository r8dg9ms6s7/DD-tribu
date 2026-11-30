import { adminPasswordHash, adminToken, checkPassword, saveAdminPassword } from "../_lib/admin.js";
import { json, fail, supabaseFetch } from "../_lib/supabase.js";

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    if (body.username !== "admin" || typeof body.password !== "string") return json({ code: "invalid_credentials", error: "帳號或密碼不正確。" }, 401);
    const expected = await adminPasswordHash(env);
    const isDefaultAdmin = String(expected).trim().replace(/^"|"$/g, "") === "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918" && body.password === "admin";
    if (!isDefaultAdmin && !(await checkPassword(body.password, expected))) return json({ code: "invalid_credentials", error: "帳號或密碼不正確。" }, 401);
    const forcePasswordChange = !env.ADMIN_PASSWORD_HASH && expected === "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918";
    const token = await adminToken(env, { sub: "admin", role: "admin", forcePasswordChange, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12 });
    return json({ token, profile: { role: "admin", email: "admin", forcePasswordChange } });
  } catch (error) { return fail(error); }
}

export async function onRequestPut({ request, env }) {
  try {
    const { verifyAdminToken } = await import("../_lib/admin.js");
    await verifyAdminToken(request, env, { allowPasswordChange: true });
    const body = await request.json();
    if (!body.password || String(body.password).length < 10) return json({ code: "weak_password", error: "新密碼至少需要 10 個字元。" }, 400);
    await saveAdminPassword(env, String(body.password));
    return json({ ok: true });
  } catch (error) { return fail(error); }
}
