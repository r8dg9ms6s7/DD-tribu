import { formatCooldown, getCooldownRemaining, requestPlan } from "./planner-api.js";
import { authFetch } from "./auth-client.js";

const getText = (value, locale) => value?.[locale] ?? value?.zh ?? value?.en ?? value ?? "";
const esc = (value = "") => String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));

const FREE_POSTERS = [
  ["minimal", "極簡清單", "Minimal list"], ["fresh", "清新卡片", "Fresh cards"], ["journal", "經典手札", "Classic journal"]
];
const PREMIUM_POSTERS = [
  ["wave", "海岸波線", "Coastal lines"], ["passport", "旅券印記", "Passport stamp"], ["postcard", "明信片旅圖", "Postcard route"], ["sunset", "落日橘光", "Sunset glow"], ["grid", "城市座標", "City grid"], ["paper", "紙張拼貼", "Paper collage"], ["mono", "單色留白", "Monochrome space"], ["ticket", "車票旅程", "Ticket route"], ["gallery", "藝廊視角", "Gallery view"], ["atlas", "旅行圖鑑", "Travel atlas"], ["destination", "地點專屬", "Destination theme"]
];

function pickPosterTheme(plan) {
  const destination = `${getText(plan?.trip?.destination, "zh")} ${getText(plan?.trip?.destination, "en")}`.toLowerCase();
  if (/日本|japan|東京|tokyo|京都|kyoto|大阪|osaka/.test(destination)) return "japan";
  if (/海島|沖繩|巴里|bali|okinawa|island|島/.test(destination)) return "island";
  if (/歐洲|法國|巴黎|義大利|羅馬|europe|paris|rome|london/.test(destination)) return "europe";
  return "ocean";
}

function getStoredPlan() {
  try { return JSON.parse(localStorage.getItem("dd-tribu-generated-plan") || "null"); } catch { return null; }
}
function setStoredPlan(plan) { localStorage.setItem("dd-tribu-generated-plan", JSON.stringify(plan)); }
function posterUnlockKey(plan) { return `dd-tribu-poster-${plan?.generatedAt || plan?.trip?.title?.en || "current"}`; }
function isPosterUnlocked(plan) { return localStorage.getItem(posterUnlockKey(plan)) === "true"; }
function getPosterId() { return localStorage.getItem("dd-tribu-poster-style") || "minimal"; }
function setPosterId(id) { localStorage.setItem("dd-tribu-poster-style", id); }

function renderDay(plan, day, locale) {
  const periodNames = { morning: locale === "zh" ? "早" : "AM", afternoon: locale === "zh" ? "午" : "PM", evening: locale === "zh" ? "晚" : "EVE" };
  return `<article class="result-day"><div class="result-day-number"><span>${locale === "zh" ? "第" : "DAY"}</span><strong>${String(day.day).padStart(2, "0")}</strong></div><div class="result-day-body"><div class="result-day-head"><h3>${esc(getText(day.title, locale))}</h3><span>${esc(day.date || "")}</span></div><div class="result-segments">${day.segments.map((segment) => `<div class="result-segment"><span class="segment-time">${periodNames[segment.period] || segment.period}</span><div><strong>${esc(getText(segment.place, locale))}</strong><p>${esc(getText(segment.description, locale))}</p><details><summary>${locale === "zh" ? "雨天室內備案" : "Indoor backup"}</summary><p>${esc(getText(segment.indoorBackup, locale))}</p></details></div><span class="segment-cost">${segment.cost.amount ? `${segment.cost.currency} ${segment.cost.amount}` : "—"}</span></div>`).join("")}</div><div class="daily-total"><span>${locale === "zh" ? "當日預估" : "Daily estimate"}</span><strong>${day.dailyCost.currency} ${day.dailyCost.amount}</strong></div></div></article>`;
}

function renderPlanSummary(plan, locale) {
  const title = getText(plan.trip.title, locale);
  const departure = getText(plan.trip.departure, locale);
  const destination = getText(plan.trip.destination, locale);
  return `<section class="result-summary surface"><div><span class="eyebrow">${locale === "zh" ? "DD TRIBU 行程結果" : "DD TRIBU TRIP RESULT"}</span><h1>${esc(title)}</h1><p>${esc(departure)} <span>→</span> ${esc(destination)} · ${plan.trip.days} ${locale === "zh" ? "天" : "days"}</p><div class="result-summary-text">${esc(getText(plan.trip.summary, locale))}</div></div><div class="result-summary-badge"><span>${plan.tier === "flagship" ? (locale === "zh" ? "旗艦排程" : "Flagship") : (locale === "zh" ? "免費排程" : "Free plan")}</span><strong>${plan.trip.days}</strong><small>${locale === "zh" ? "天" : "days"}</small></div></section>`;
}

function renderMapSection(plan, locale) {
  return `<section class="result-card surface"><div class="result-card-head"><div><span class="eyebrow">${locale === "zh" ? "走法總覽" : "ROUTE OVERVIEW"}</span><h2>${locale === "zh" ? "把每天的移動放在同一張圖上" : "See each day's movement on one map"}</h2></div><span class="badge badge-free">Leaflet · OpenStreetMap</span></div><div id="result-map" class="result-map" data-locale="${locale}"><div class="map-fallback">${locale === "zh" ? "地圖載入中..." : "Loading map..."}</div></div></section>`;
}

function renderPacking(plan, locale) {
  return `<section class="result-card surface"><div class="result-card-head"><div><span class="eyebrow">${locale === "zh" ? "出發前" : "BEFORE YOU GO"}</span><h2>${locale === "zh" ? "行前打包清單" : "Packing list"}</h2></div><span class="badge badge-free">${locale === "zh" ? "免費 0 點" : "Free · 0 points"}</span></div><div class="packing-list">${plan.packing.map((item, index) => `<label class="packing-item"><input type="checkbox" data-packing="${index}"${item.checked ? " checked" : ""}/><span class="packing-box">✓</span><span><strong>${esc(getText(item.item, locale))}</strong><small>${esc(getText(item.note, locale))}</small></span></label>`).join("")}</div><button class="btn btn-secondary" type="button" data-result-action="copy-text">${locale === "zh" ? "一鍵複製純文字" : "Copy as plain text"}</button></section>`;
}

function renderFlagship(plan, locale) {
  if (!plan.flagship.enabled) return `<section class="result-card flagship-gate surface"><div><span class="eyebrow">${locale === "zh" ? "需要更完整的旅程細節？" : "WANT A MORE COMPLETE TRIP?"}</span><h2>${locale === "zh" ? "解鎖旗艦排程" : "Unlock flagship planning"}</h2><p>${locale === "zh" ? "用 1 點補上雨天備案、逐日花費與 5 句實用會話。解鎖後可重複查看，不會再次扣點。" : "Use 1 point to add rainy-day backups, daily expenses and five useful phrases. Reopening it never uses another point."}</p></div><button class="btn btn-orange" type="button" data-result-action="unlock-flagship">${locale === "zh" ? "消耗 1 點解鎖" : "Unlock with 1 point"}</button></section>`;
  return `<section class="result-card flagship-section surface"><div class="result-card-head"><div><span class="eyebrow">${locale === "zh" ? "旗艦排程" : "FLAGSHIP PLANNING"}</span><h2>${locale === "zh" ? "把旅程的細節再往前推一步" : "Take the trip one detail further"}</h2></div><span class="badge badge-paid">${locale === "zh" ? "已解鎖" : "Unlocked"}</span></div><div class="flagship-grid"><div><h3>${locale === "zh" ? "逐日花費精算" : "Daily expenses"}</h3><div class="expense-list">${plan.flagship.expenses.map((day) => `<div class="expense-day"><strong>${locale === "zh" ? `第 ${day.day} 天` : `Day ${day.day}`}</strong><span>${day.total.currency} ${day.total.amount}</span></div>`).join("")}</div></div><div><h3>${locale === "zh" ? "當地實用會話卡" : "Useful phrases"}</h3><div class="conversation-list">${plan.flagship.conversations.slice(0, 5).map((phrase) => `<div class="conversation"><strong>${esc(getText(phrase.phrase, locale))}</strong><span>${esc(phrase.pronunciation || "")}</span><small>${esc(getText(phrase.use, locale))}</small></div>`).join("")}</div></div></div><div class="tune-row"><span>${locale === "zh" ? "智慧微調，每次點擊消耗 1 點" : "Smart tweaks use 1 point per click"}</span><div>${[["shorten", locale === "zh" ? "縮減 20% 景點" : "Reduce stops by 20%"], ["food", locale === "zh" ? "加美食" : "Add food"], ["reroute", locale === "zh" ? "重排順路" : "Reorder route"]].map(([type, label]) => `<button class="btn btn-ghost btn-small" type="button" data-tune="${type}">${label}</button>`).join("")}</div></div></section>`;
}

function renderPosterSection(plan, locale) {
  const unlocked = isPosterUnlocked(plan);
  const selected = getPosterId();
  const theme = pickPosterTheme(plan);
  const allStyles = [...FREE_POSTERS, ...(unlocked ? PREMIUM_POSTERS : [])];
  return `<section class="result-card poster-section surface"><div class="result-card-head"><div><span class="eyebrow">${locale === "zh" ? "一頁式旅遊排程海報" : "ONE-PAGE TRIP POSTER"}</span><h2>${locale === "zh" ? "把行程做成一張可以分享的圖" : "Turn the route into a shareable image"}</h2><p>${locale === "zh" ? "免費版可使用 3 種基礎版型與 5 種通用配色。" : "The free version includes 3 base layouts and 5 universal colour themes."}</p></div><span class="badge ${unlocked ? "badge-paid" : "badge-free"}">${unlocked ? (locale === "zh" ? "已解鎖 · 無限下載" : "Unlocked · unlimited downloads") : (locale === "zh" ? "免費 0 點" : "Free · 0 points")}</span></div><div class="poster-layout"><div class="poster-preview-wrap"><div id="trip-poster" class="trip-poster poster-${esc(selected)} theme-${esc(theme)}" data-theme="${esc(theme)}"><div class="poster-topline">DD TRIBU · ${plan.tier === "flagship" ? (locale === "zh" ? "旗艦排程" : "FLAGSHIP") : (locale === "zh" ? "旅程排程" : "TRIP PLAN")}</div><h3>${esc(getText(plan.trip.title, locale))}</h3><p>${esc(getText(plan.trip.departure, locale))} → ${esc(getText(plan.trip.destination, locale))}</p><div class="poster-days">${plan.days.slice(0, 5).map((day) => `<div class="poster-day"><span>${locale === "zh" ? "第" : "D"}${day.day}</span><strong>${esc(getText(day.segments[0]?.place, locale))}</strong><small>${esc(getText(day.segments[1]?.place, locale))}</small></div>`).join("")}</div>${unlocked ? "" : `<div class="poster-watermark">Made with DD Tribu</div>`}</div><div class="poster-actions"><button class="btn btn-secondary btn-small" type="button" data-result-action="copy-image">📋 ${locale === "zh" ? "複製圖片" : "Copy image"}</button><button class="btn btn-secondary btn-small" type="button" data-result-action="share-image">📲 ${locale === "zh" ? "分享至通訊軟體" : "Share"}</button><button class="btn btn-primary btn-small" type="button" data-result-action="download-image">💾 ${locale === "zh" ? "下載 PNG" : "Download PNG"}</button></div></div><div class="poster-controls"><h3>${locale === "zh" ? "選擇版型" : "Choose a layout"}</h3><div class="poster-style-grid">${allStyles.map(([id, zh, en]) => `<button type="button" class="poster-style${selected === id ? " selected" : ""}" data-poster-style="${id}"><span class="poster-style-swatch swatch-${id}"></span><span>${locale === "zh" ? zh : en}</span></button>`).join("")}</div>${!unlocked ? `<div class="poster-lock"><strong>${locale === "zh" ? "解鎖 10+ 種高階版型" : "Unlock 10+ premium layouts"}</strong><p>${locale === "zh" ? "每份行程消耗 1 點，解鎖後可無限切換與下載，並套用依目的地變化的專屬主題。" : "Use 1 point per trip to unlock unlimited layouts, downloads and destination themes."}</p><button class="btn btn-orange btn-small" type="button" data-result-action="unlock-poster">${locale === "zh" ? "用 1 點解鎖海報" : "Unlock poster with 1 point"}</button></div>` : `<div class="poster-lock unlocked"><strong>${locale === "zh" ? "地點智慧專屬主題：" : "Destination theme: "}${theme}</strong><p>${locale === "zh" ? "已移除浮水印，可無限切換與下載。" : "Watermark removed. Switch and download without limits."}</p></div>`}</div></div></section>`;
}

export function renderResultPage({ state, t }) {
  const plan = state.generatedPlan || getStoredPlan();
  const locale = state.locale;
  if (!plan) return `<main class="page-wrap"><section class="page-hero"><span class="eyebrow">DD TRIBU</span><h1>${locale === "zh" ? "還沒有可查看的行程" : "No trip is ready yet"}</h1><p>${locale === "zh" ? "先從首頁建立一份快速排程或詳細客製，結果會保存在這裡。" : "Build a quick or custom plan on the home page first. Your result will stay here."}</p><button class="btn btn-primary" type="button" data-nav="/">${locale === "zh" ? "回到首頁規劃" : "Plan from home"}</button></section></main>`;
  return `<main class="page-wrap result-page">${renderPlanSummary(plan, locale)}<div class="result-toolbar"><div><span class="badge badge-free">${locale === "zh" ? "切換語言不重新生成" : "Language switch does not regenerate"}</span><span class="cooldown-note">${locale === "zh" ? "生成冷卻：180 秒" : "Generation cooldown: 180 seconds"}</span></div><div class="result-toolbar-actions"><button class="btn btn-secondary btn-small" type="button" data-result-action="copy-text">${locale === "zh" ? "複製純文字" : "Copy text"}</button><button class="btn btn-secondary btn-small" type="button" data-result-action="export-pdf">${locale === "zh" ? "匯出 PDF" : "Export PDF"}</button><button class="btn btn-secondary btn-small" type="button" data-result-action="export-ics">${locale === "zh" ? ".ics 行事曆" : ".ics calendar"}</button></div></div><div class="result-grid"><div class="result-main"><section class="result-card surface"><div class="result-card-head"><div><span class="eyebrow">${locale === "zh" ? "每日安排" : "DAILY FLOW"}</span><h2>${locale === "zh" ? "早、中、晚都留有清楚節奏" : "A clear rhythm for morning, afternoon and evening"}</h2></div><span class="badge badge-free">${locale === "zh" ? "免費 0 點" : "Free · 0 points"}</span></div><div class="result-days">${plan.days.map((day) => renderDay(plan, day, locale)).join("")}</div></section>${renderMapSection(plan, locale)}${renderPacking(plan, locale)}${renderFlagship(plan, locale)}${renderPosterSection(plan, locale)}</div><aside class="result-sidebar">${t ? `<div class="result-side-note surface"><strong>${locale === "zh" ? "這份結果會保存在本機" : "This result stays on this device"}</strong><p>${locale === "zh" ? "重新查看或切換語言不會重新呼叫後端，也不會再次扣點。" : "Reopening or switching language does not call the backend or use another point."}</p></div>` : ""}<div class="ad-slot sidebar">${locale === "zh" ? "結果頁側欄廣告預留位" : "Result page sidebar ad space"}</div></aside></div></main>`;
}

function makePlainText(plan, locale) {
  const lines = [`${getText(plan.trip.title, locale)}`, `${getText(plan.trip.departure, locale)} → ${getText(plan.trip.destination, locale)}`, `${plan.trip.days} ${locale === "zh" ? "天" : "days"}`, ""];
  plan.days.forEach((day) => { lines.push(`${locale === "zh" ? "第" : "Day "}${day.day} ${getText(day.title, locale)}`); day.segments.forEach((segment) => lines.push(`- ${segment.period}: ${getText(segment.place, locale)} — ${getText(segment.description, locale)}`)); lines.push(""); });
  lines.push(locale === "zh" ? "行前打包清單" : "Packing list"); plan.packing.forEach((item) => lines.push(`- ${getText(item.item, locale)}: ${getText(item.note, locale)}`));
  return lines.join("\n");
}

async function posterBlob() {
  const node = document.querySelector("#trip-poster");
  if (!node || !window.html2canvas) throw new Error("poster_renderer_unavailable");
  const canvas = await window.html2canvas(node, { scale: 2, backgroundColor: null, useCORS: true });
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png", 1));
}

function downloadBlob(blob, filename) { const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = filename; link.click(); window.setTimeout(() => URL.revokeObjectURL(link.href), 1000); }
function downloadText(text, filename, type = "text/plain;charset=utf-8") { downloadBlob(new Blob([text], { type }), filename); }

function toICS(plan, locale) {
  const title = getText(plan.trip.title, locale).replace(/[,;\\n]/g, " ");
  const description = getText(plan.trip.summary, locale).replace(/[,;\\n]/g, " ");
  const events = plan.days.map((day) => `BEGIN:VEVENT\nUID:dd-tribu-${plan.generatedAt}-${day.day}\nSUMMARY:${title} · ${locale === "zh" ? "第" : "Day "}${day.day}\nDESCRIPTION:${description}\nDTSTART;VALUE=DATE:${new Date(Date.now() + (day.day - 1) * 86400000).toISOString().slice(0, 10).replace(/-/g, "")}\nEND:VEVENT`).join("\n");
  return `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//DD Tribu//Trip Plan//EN\n${events}\nEND:VCALENDAR`;
}

function initMap(plan, locale) {
  const node = document.querySelector("#result-map");
  if (!node || !window.L) return;
  if (node.dataset.ready === "true") return;
  const points = plan.days.flatMap((day) => day.segments.map((segment) => ({ lat: segment.lat, lng: segment.lng, label: getText(segment.place, locale) }))).filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lng));
  if (!points.length) return;
  node.dataset.ready = "true";
  node.innerHTML = "";
  const map = window.L.map(node, { scrollWheelZoom: false }).setView([points[0].lat, points[0].lng], 12);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors" }).addTo(map);
  points.forEach((point, index) => window.L.marker([point.lat, point.lng]).addTo(map).bindPopup(`${index + 1}. ${esc(point.label)}`));
  if (points.length > 1) { const line = window.L.polyline(points.map((point) => [point.lat, point.lng]), { color: "#0EA5E9", weight: 4, dashArray: "8 8" }).addTo(map); map.fitBounds(line.getBounds(), { padding: [24, 24] }); }
  window.setTimeout(() => map.invalidateSize(), 120);
}

function updatePacking(plan) {
  document.querySelectorAll("[data-packing]").forEach((input) => { plan.packing[Number(input.dataset.packing)].checked = input.checked; });
  setStoredPlan(plan);
}

export function bindResultEvents({ state, render, navigate, showToast, t }) {
  const plan = state.generatedPlan || getStoredPlan();
  if (!plan) return;
  const locale = state.locale;
  window.setTimeout(() => initMap(plan, locale), 0);
  document.querySelectorAll("[data-packing]").forEach((input) => input.addEventListener("change", () => updatePacking(plan)));
  document.querySelectorAll("[data-poster-style]").forEach((button) => button.addEventListener("click", () => { if (!isPosterUnlocked(plan) && PREMIUM_POSTERS.some(([id]) => id === button.dataset.posterStyle)) { showToast(locale === "zh" ? "先解鎖高階版型。" : "Unlock premium layouts first."); return; } setPosterId(button.dataset.posterStyle); render(); }));
  document.querySelectorAll("[data-tune]").forEach((button) => button.addEventListener("click", async () => {
    const remaining = getCooldownRemaining();
    if (remaining > 0) { showToast(`${locale === "zh" ? "生成冷卻中，還剩 " : "Cooldown remaining: "}${formatCooldown(remaining, locale)}`); return; }
    if (state.credits < 1) { showToast(t("home.notEnoughPoints")); return; }
    button.disabled = true;
    try {
      const refreshed = await requestPlan({ ...state.generatedInput, flagshipRequested: true, adjustment: button.dataset.tune });
      try { const account = await authFetch("/api/account"); state.authProfile = account.profile; state.credits = Number(account.profile?.credits || state.credits); } catch {} state.generatedPlan = refreshed; setStoredPlan(refreshed); render(); showToast(locale === "zh" ? "已使用 1 點完成微調。" : "1 point used for the tweak.");
    } catch (error) { button.disabled = false; showToast(error.code === "cooldown" ? formatCooldown(error.remaining, locale) : error.code === "login_required" ? (locale === "zh" ? "請先登入會員。" : "Please log in first.") : (locale === "zh" ? "微調失敗，請稍後再試。" : "The tweak failed. Please try again.")); }
  }));
  document.querySelectorAll("[data-result-action]").forEach((button) => button.addEventListener("click", async () => {
    const action = button.dataset.resultAction;
    if (action === "copy-text") { await navigator.clipboard?.writeText(makePlainText(plan, locale)); showToast(locale === "zh" ? "已複製純文字行程。" : "Plain text copied."); }
    if (action === "export-pdf") window.print();
    if (action === "export-ics") { downloadText(toICS(plan, locale), "dd-tribu-trip.ics", "text/calendar;charset=utf-8"); showToast(locale === "zh" ? "手機行事曆檔案已下載。" : "Calendar file downloaded."); }
    if (action === "unlock-flagship") { try { const charge = await authFetch("/api/consume", { method: "POST", body: JSON.stringify({ featureKey: "flagship", idempotencyKey: `flagship:${plan.generatedAt}` }) }); state.credits = charge.credits ?? Math.max(0, state.credits - Number(charge.cost || 1)); if (state.authProfile) state.authProfile.credits = state.credits; plan.tier = "flagship"; plan.flagship.enabled = true; setStoredPlan(plan); state.generatedPlan = plan; render(); showToast(locale === "zh" ? "旗艦排程已解鎖。" : "Flagship planning unlocked."); } catch (error) { showToast(error.code === "login_required" ? (locale === "zh" ? "請先登入會員。" : "Please log in first.") : t("home.notEnoughPoints")); } }
    if (action === "unlock-poster") { try { const charge = await authFetch("/api/consume", { method: "POST", body: JSON.stringify({ featureKey: "posterPremium", idempotencyKey: `poster:${posterUnlockKey(plan)}` }) }); state.credits = charge.credits ?? Math.max(0, state.credits - Number(charge.cost || 1)); if (state.authProfile) state.authProfile.credits = state.credits; localStorage.setItem(posterUnlockKey(plan), "true"); render(); showToast(locale === "zh" ? "海報高階版型已解鎖。" : "Premium poster layouts unlocked."); } catch (error) { showToast(error.code === "login_required" ? (locale === "zh" ? "請先登入會員。" : "Please log in first.") : t("home.notEnoughPoints")); } }
    if (action === "download-image" || action === "copy-image" || action === "share-image") {
      try {
        const blob = await posterBlob();
        if (action === "download-image") { downloadBlob(blob, "dd-tribu-trip.png"); showToast(locale === "zh" ? "高畫質 PNG 已下載。" : "High-resolution PNG downloaded."); }
        if (action === "copy-image") { if (navigator.clipboard?.write && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); showToast(locale === "zh" ? "圖片已複製，可貼到 LINE。" : "Image copied. Paste it into your messenger."); } else { downloadBlob(blob, "dd-tribu-trip.png"); showToast(locale === "zh" ? "目前瀏覽器不支援圖片剪貼簿，已改為下載。" : "Image clipboard is unavailable, so the PNG was downloaded."); } }
        if (action === "share-image") { if (navigator.share) await navigator.share({ title: getText(plan.trip.title, locale), text: makePlainText(plan, locale) }); else { await navigator.clipboard?.writeText(makePlainText(plan, locale)); showToast(locale === "zh" ? "此裝置不支援系統分享，已複製行程文字。" : "System sharing is unavailable, so the trip text was copied."); } }
      } catch { showToast(locale === "zh" ? "海報匯出失敗，請稍後再試。" : "Poster export failed. Please try again."); }
    }
  }));
}
