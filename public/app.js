import { buildDemoPlan, formatCooldown, getCooldownRemaining, requestPlan } from "./planner-api.js";
import { bindResultEvents, renderResultPage } from "./result-page.js";
import { authFetch, getRuntimeConfig, initAuth, loadAccount, signInEmail, signUpEmail, signOut } from "./auth-client.js";

const ROUTES = {
  "/": "home",
  "/trip-result": "result",
  "/login": "login",
  "/my-trips": "trips",
  "/pricing": "pricing",
  "/explore": "explore",
  "/admin": "admin",
  "/about": "about",
  "/privacy": "privacy"
};

const CITY_DATA = [
  { zh: "台北", en: "Taipei", countryZh: "台灣", countryEn: "Taiwan", lat: 25.033, lng: 121.5654, aliases: ["臺北", "台北市"] },
  { zh: "台中", en: "Taichung", countryZh: "台灣", countryEn: "Taiwan", lat: 24.1477, lng: 120.6736, aliases: ["臺中", "台中市"] },
  { zh: "台中機場", en: "Taichung International Airport", countryZh: "台灣", countryEn: "Taiwan", lat: 24.2647, lng: 120.6206, aliases: ["臺中機場", "台中國際機場", "臺中國際機場", "清泉崗機場", "RMQ"] },
  { zh: "桃園機場", en: "Taoyuan International Airport", countryZh: "台灣", countryEn: "Taiwan", lat: 25.0797, lng: 121.2342, aliases: ["臺灣桃園國際機場", "桃園國際機場", "TPE"] },
  { zh: "台北松山機場", en: "Taipei Songshan Airport", countryZh: "台灣", countryEn: "Taiwan", lat: 25.0697, lng: 121.5525, aliases: ["松山機場", "臺北松山機場", "TSA"] },
  { zh: "高雄機場", en: "Kaohsiung International Airport", countryZh: "台灣", countryEn: "Taiwan", lat: 22.5771, lng: 120.3500, aliases: ["高雄國際機場", "小港機場", "KHH"] },
  { zh: "台北車站", en: "Taipei Main Station", countryZh: "台灣", countryEn: "Taiwan", lat: 25.0478, lng: 121.517, aliases: ["臺北車站", "台北火車站"] },
  { zh: "高雄", en: "Kaohsiung", countryZh: "台灣", countryEn: "Taiwan", lat: 22.6273, lng: 120.3014 },
  { zh: "台南", en: "Tainan", countryZh: "台灣", countryEn: "Taiwan", lat: 22.9997, lng: 120.227 },
  { zh: "花蓮", en: "Hualien", countryZh: "台灣", countryEn: "Taiwan", lat: 23.9911, lng: 121.6112 },
  { zh: "宜蘭", en: "Yilan", countryZh: "台灣", countryEn: "Taiwan", lat: 24.757, lng: 121.753 },
  { zh: "墾丁", en: "Kenting", countryZh: "台灣", countryEn: "Taiwan", lat: 21.9465, lng: 120.798 },
  { zh: "沖繩", en: "Okinawa", countryZh: "日本", countryEn: "Japan", lat: 26.2124, lng: 127.6809 },
  { zh: "東京", en: "Tokyo", countryZh: "日本", countryEn: "Japan", lat: 35.6762, lng: 139.6503 },
  { zh: "成田機場", en: "Narita International Airport", countryZh: "日本", countryEn: "Japan", lat: 35.772, lng: 140.3929, aliases: ["成田", "NRT"] },
  { zh: "羽田機場", en: "Haneda Airport", countryZh: "日本", countryEn: "Japan", lat: 35.5494, lng: 139.7798, aliases: ["羽田", "東京羽田機場", "HND"] },
  { zh: "大阪", en: "Osaka", countryZh: "日本", countryEn: "Japan", lat: 34.6937, lng: 135.5023 },
  { zh: "關西機場", en: "Kansai International Airport", countryZh: "日本", countryEn: "Japan", lat: 34.4347, lng: 135.244, aliases: ["關西國際機場", "KIX"] },
  { zh: "京都", en: "Kyoto", countryZh: "日本", countryEn: "Japan", lat: 35.0116, lng: 135.7681 },
  { zh: "首爾", en: "Seoul", countryZh: "韓國", countryEn: "South Korea", lat: 37.5665, lng: 126.978 },
  { zh: "仁川機場", en: "Incheon International Airport", countryZh: "韓國", countryEn: "South Korea", lat: 37.4602, lng: 126.4407, aliases: ["仁川", "ICN"] },
  { zh: "曼谷", en: "Bangkok", countryZh: "泰國", countryEn: "Thailand", lat: 13.7563, lng: 100.5018 },
  { zh: "曼谷機場", en: "Suvarnabhumi Airport", countryZh: "泰國", countryEn: "Thailand", lat: 13.690, lng: 100.7501, aliases: ["素萬那普機場", "BKK"] },
  { zh: "新加坡", en: "Singapore", countryZh: "新加坡", countryEn: "Singapore", lat: 1.3521, lng: 103.8198 },
  { zh: "樟宜機場", en: "Singapore Changi Airport", countryZh: "新加坡", countryEn: "Singapore", lat: 1.3644, lng: 103.9915, aliases: ["新加坡機場", "Changi Airport", "SIN"] },
  { zh: "香港", en: "Hong Kong", countryZh: "香港", countryEn: "Hong Kong", lat: 22.3193, lng: 114.1694 },
  { zh: "河內", en: "Hanoi", countryZh: "越南", countryEn: "Vietnam", lat: 21.0278, lng: 105.8342 },
  { zh: "河內機場", en: "Noi Bai International Airport", countryZh: "越南", countryEn: "Vietnam", lat: 21.2212, lng: 105.8072, aliases: ["內排機場", "HAN"] },
  { zh: "胡志明市", en: "Ho Chi Minh City", countryZh: "越南", countryEn: "Vietnam", lat: 10.8231, lng: 106.6297, aliases: ["胡志明", "西貢", "Saigon", "Ho Chi Minh"] },
  { zh: "新山一機場", en: "Tan Son Nhat International Airport", countryZh: "越南", countryEn: "Vietnam", lat: 10.8188, lng: 106.6519, aliases: ["胡志明機場", "胡志明市機場", "SGN"] },
  { zh: "峴港", en: "Da Nang", countryZh: "越南", countryEn: "Vietnam", lat: 16.0544, lng: 108.2022, aliases: ["岘港", "Danang"] },
  { zh: "峴港機場", en: "Da Nang International Airport", countryZh: "越南", countryEn: "Vietnam", lat: 16.0439, lng: 108.1994, aliases: ["岘港機場", "DAD"] },
  { zh: "芽莊", en: "Nha Trang", countryZh: "越南", countryEn: "Vietnam", lat: 12.2388, lng: 109.1967, aliases: ["芽庄"] },
  { zh: "富國島", en: "Phu Quoc", countryZh: "越南", countryEn: "Vietnam", lat: 10.2899, lng: 103.984, aliases: ["富國"] },
  { zh: "峇里島", en: "Bali", countryZh: "印尼", countryEn: "Indonesia", lat: -8.4095, lng: 115.1889 },
  { zh: "雪梨", en: "Sydney", countryZh: "澳洲", countryEn: "Australia", lat: -33.8688, lng: 151.2093 },
  { zh: "紐約", en: "New York", countryZh: "美國", countryEn: "United States", lat: 40.7128, lng: -74.006 },
  { zh: "洛杉磯", en: "Los Angeles", countryZh: "美國", countryEn: "United States", lat: 34.0522, lng: -118.2437 },
  { zh: "溫哥華", en: "Vancouver", countryZh: "加拿大", countryEn: "Canada", lat: 49.2827, lng: -123.1207 },
  { zh: "倫敦", en: "London", countryZh: "英國", countryEn: "United Kingdom", lat: 51.5074, lng: -0.1278 },
  { zh: "巴黎", en: "Paris", countryZh: "法國", countryEn: "France", lat: 48.8566, lng: 2.3522 },
  { zh: "羅馬", en: "Rome", countryZh: "義大利", countryEn: "Italy", lat: 41.9028, lng: 12.4964 }
];

const storedCredits = localStorage.getItem("dd-tribu-credits");
if (storedCredits === null || storedCredits === "3") localStorage.setItem("dd-tribu-credits", "0");

const state = {
  locale: localStorage.getItem("dd-tribu-locale") || "zh",
  localeData: {},
  route: normalizeRoute(window.location.pathname),
  menuOpen: false,
  planningMode: "quick",
  detailStep: 1,
  detailPlusUnlocked: localStorage.getItem("dd-tribu-detail-plus") === "true",
  credits: Number(localStorage.getItem("dd-tribu-credits") || 0),
  quickDraft: { departure: "", destination: "", days: "" },
  detailDraft: {
    departure: "", destination: "", days: "",
    companion: "solo", transport: ["publicTransit"], pace: "balanced", interests: ["food", "coffee"],
    hotel: "", arrival: "", leaving: "", mustSee: ["", "", "", "", ""], blacklist: ""
  },
  submittedTrip: null,
  generatedPlan: (() => { try { return JSON.parse(localStorage.getItem("dd-tribu-generated-plan") || "null"); } catch { return null; } })(),
  generatedInput: (() => { try { return JSON.parse(localStorage.getItem("dd-tribu-generated-input") || "null"); } catch { return null; } })(),
  cloudTrips: [],
  authUser: null,
  authProfile: null,
  adminData: null,
  modal: null
};

function normalizeRoute(path) {
  const cleaned = path.replace(/\/+$/, "") || "/";
  return ROUTES[cleaned] ? cleaned : "/";
}

function getByPath(object, path) {
  return path.split(".").reduce((value, key) => value?.[key], object);
}

function t(key, variables = {}) {
  let value = getByPath(state.localeData, key);
  if (value === undefined || value === null) value = key;
  return String(value).replace(/\{(\w+)\}/g, (_, name) => variables[name] ?? `{${name}}`);
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function icon(name, size = 18) {
  const paths = {
    pin: '<path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/>',
    arrow: '<path d="M5 12h13M13 6l6 6-6 6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M7 2.8v3.5M17 2.8v3.5M3 9h18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    spark: '<path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3ZM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"/>',
    trash: '<path d="M4 7h16M10 11v5M14 11v5M6 7l1 13h10l1-13M9 7V4h6v3"/>'
  };
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
}

function labelForCity(city) {
  if (city.countryEn === "OpenStreetMap") return city.name;
  return state.locale === "zh" ? `${city.zh} · ${city.en}` : `${city.en} · ${city.zh}`;
}

function countryForCity(city) {
  if (city.countryEn === "OpenStreetMap") return `${city.countryZh} / ${city.countryEn}`;
  return state.locale === "zh" ? `${city.countryZh} / ${city.countryEn}` : `${city.countryEn} / ${city.countryZh}`;
}

function citySearchText(city) {
  return [city.zh, city.en, city.countryZh, city.countryEn, ...(city.aliases || [])].join(" ").toLowerCase();
}

function cityToValue(city) {
  return JSON.stringify({ label: labelForCity(city), lat: city.lat, lng: city.lng, country: countryForCity(city) });
}

function renderAdSlot(key, compact = false) {
  if (state.authProfile?.role === "vip" || state.authProfile?.role === "admin") return "";
  const runtimeKey = key === "afterForm" ? "formBottom" : key;
  const setting = getRuntimeConfig().adSlots?.find((slot) => slot.slot_key === runtimeKey);
  if (!setting?.enabled) return "";
  const label = t(`home.${key}`) || key;
  const slotId = setting?.slot_id ? ` data-ad-slot-id="${escapeHtml(setting.slot_id)}"` : "";
  const content = setting?.placeholder_mode === false && setting?.slot_id ? "" : escapeHtml(label);
  return `<div class="ad-slot${compact ? " compact" : ""}" data-ad-slot="${escapeHtml(runtimeKey)}"${slotId} aria-label="${escapeHtml(label)}">${content}</div>`;
}

function renderNavbar() {
  const links = [
    ["/", "nav.home"], ["/my-trips", "nav.trips"], ["/pricing", "nav.pricing"],
    ["/explore", "nav.explore"]
  ];
  return `<header class="navbar"><div class="nav-inner">
    <a href="/" class="brand" data-nav="/"><span class="brand-mark"><span>DD</span></span><span class="brand-copy"><span class="brand-name">${t("brand.name")}</span><span class="brand-tagline">${t("brand.tagline")}</span></span></a>
    <nav class="main-nav${state.menuOpen ? " open" : ""}" aria-label="${t("common.primaryNav")}">${links.map(([path, key]) => `<a class="nav-link${state.route === path ? " active" : ""}" href="${path}" data-nav="${path}">${t(key)}</a>`).join("")}</nav>
    <div class="nav-actions"><span class="points-pill"><span class="points-dot"></span>${state.authProfile ? state.authProfile.credits : state.credits} ${state.locale === "zh" ? t("common.points") : t("common.credits")}</span><a class="account-link" href="${state.authProfile ? "/pricing" : "/login"}" ${state.authProfile ? `data-nav="/pricing"` : `data-action="open-member-login"`}>${state.authProfile ? escapeHtml(state.authProfile.display_name || state.authProfile.email || t("auth.member")) : t("auth.memberEntry")}</a><button class="lang-toggle" id="locale-toggle" type="button" aria-label="${t("common.language")}">${state.locale === "zh" ? "EN" : "繁中"}</button><button class="menu-toggle" id="menu-toggle" type="button" aria-label="${t("common.menu")}">${icon(state.menuOpen ? "close" : "menu", 18)}</button></div>
  </div></header>`;
}

function renderFooter() {
  return `<footer class="site-footer"><div class="footer-inner">
    <div class="footer-brand"><a href="/" class="brand" data-nav="/"><span class="brand-mark"><span>DD</span></span><span class="brand-copy"><span class="brand-name">${t("brand.name")}</span><span class="brand-tagline">${t("brand.tagline")}</span></span></a><p class="footer-description">${t("footer.description")}</p></div>
    <nav class="footer-links" aria-label="${t("common.footerNav")}"><a href="/about" data-nav="/about">${t("nav.about")}</a><a href="/privacy" data-nav="/privacy">${t("nav.privacy")}</a><a href="/my-trips" data-nav="/my-trips">${t("nav.trips")}</a><a href="/pricing" data-nav="/pricing">${t("nav.pricing")}</a><a href="/explore" data-nav="/explore">${t("nav.explore")}</a></nav>
    <p class="footer-note">${t("footer.support")}</p>
  </div><div class="footer-bottom"><span>${t("footer.rights")}</span><a class="admin-entry" href="/admin" data-action="open-admin-login">${t("auth.adminEntry")}</a></div></footer>`;
}

function renderLocationField({ name, label, value = "", fieldKey, required = false }) {
  return `<div class="field"><label class="field-label" for="${name}"><span>${label}</span><span>${t("location.local")}</span></label><div class="location-wrap"><span class="location-icon">${icon("pin", 17)}</span><input id="${name}" name="${name}" data-location="true" data-field="${fieldKey || name}" value="${escapeHtml(value)}" placeholder="${escapeHtml(t("home.chooseCity"))}" autocomplete="off" ${required ? "required" : ""}/><div class="suggestions" role="listbox"></div></div></div>`;
}

function renderHome() {
  return `<main>
    <section class="hero"><div class="page-wrap hero-grid"><div class="hero-copy"><span class="eyebrow">${t("home.eyebrow")}</span><h1>${t("home.title").replace(t("home.highlight"), `<em>${t("home.highlight")}</em>`)}</h1><p class="hero-description">${t("home.description")}</p><div class="hero-points"><span class="hero-point"><strong>${t("common.free")}</strong> · ${t("home.quickMode")}</span><span class="hero-point">${icon("compass", 15)} ${t("home.freeSteps")}</span><span class="hero-point">${icon("pin", 15)} ${t("location.local")}</span></div></div><div class="hero-art"><div class="sun-shape"></div><div class="route-card"><div class="route-card-top"><div><div class="route-card-kicker">${t("home.routeKicker")}</div><div class="route-card-title">${t("home.routeTitle")}</div></div><span class="route-badge">${t("home.routeBadge")}</span></div><div class="route-map"><span class="route-line"></span><span class="route-pin one"></span><span class="route-pin two"></span></div><div class="route-card-bottom"><div class="route-stats"><span class="route-stat"><small>${t("home.days")}</small><strong>05 ${t("home.daysUnit")}</strong></span><span class="route-stat"><small>${t("home.pace")}</small><strong>${t("home.balanced")}</strong></span></div>${icon("arrow", 22)}</div></div></div></div></section>
    ${renderAdSlot("topBanner", true)}
    <div class="section"><div class="page-wrap section-inner"><div class="section-heading"><div><span class="eyebrow">${t("home.plannerEyebrow")}</span><h2>${t("home.plannerTitle")}</h2><p>${t("home.plannerSubtitle")}</p></div></div><div class="planner-layout"><div><div class="planner-card">${renderPlannerCard()}</div>${renderAdSlot("afterForm")} ${state.submittedTrip ? renderItinerary(state.submittedTrip) : ""}</div><aside>${renderAdSlot("sidebar")}</aside></div></div></div>
    <section class="section" id="faq"><div class="page-wrap section-inner"><div class="section-heading"><div><span class="eyebrow">${t("home.faqEyebrow")}</span><h2>${t("home.faqTitle")}</h2><p>${t("home.faqSubtitle")}</p></div></div>${renderFaq()}<div class="disclaimer"><h3>${t("home.disclaimerTitle")}</h3><p>${t("home.disclaimer")}</p></div></div></section>
  </main>`;
}

function renderPlannerCard() {
  const isQuick = state.planningMode === "quick";
  return `<div class="planner-head"><div><h2>${isQuick ? t("home.quickMode") : t("home.detailedTitle")}</h2><p>${isQuick ? t("home.quickModeHint") : t("home.detailedNote")}</p></div></div><div class="mode-tabs"><button class="mode-tab${isQuick ? " active" : ""}" type="button" data-mode="quick"><span class="mode-icon">⚡</span><span><strong>${t("home.quickMode")}</strong><small>${t("home.quickModeHint")}</small></span></button><button class="mode-tab${!isQuick ? " active" : ""}" type="button" data-mode="detailed"><span class="mode-icon">🧭</span><span><strong>${t("home.detailMode")}</strong><small>${t("home.detailModeHint")}</small></span></button></div>${isQuick ? renderQuickForm() : renderDetailedForm()}`;
}

function renderQuickForm() {
  const draft = state.quickDraft;
  return `<form class="form-content" id="quick-planner-form"><div class="form-grid three">${renderLocationField({ name: "departure", fieldKey: "departure", label: t("home.departure"), value: draft.departure, required: true })}${renderLocationField({ name: "destination", fieldKey: "destination", label: t("home.destination"), value: draft.destination, required: true })}<div class="field"><label class="field-label" for="quick-days"><span>${t("home.days")}</span><span>${t("home.daysUnit")}</span></label><select id="quick-days" name="days" required><option value="">${t("home.daysPlaceholder")}</option>${[2, 3, 4, 5, 6, 7, 10, 14].map((day) => `<option value="${day}"${String(draft.days) === String(day) ? " selected" : ""}>${day} ${t("home.daysUnit")}</option>`).join("")}</select></div></div><div class="form-footer"><span class="form-note">${t("home.quickNote")}</span><button class="btn btn-primary" type="submit">${t("home.quickSubmit")} ${icon("arrow", 16)}</button></div></form>`;
}

function renderDetailedForm() {
  const stepLabels = ["home.stepOne", "home.stepTwo", "home.stepThree", "home.stepFour"];
  const d = state.detailDraft;
  return `<form class="form-content" id="detailed-planner-form"><div class="form-grid three" style="margin-bottom:22px">${renderLocationField({ name: "departure", fieldKey: "departure", label: t("home.departure"), value: d.departure, required: true })}${renderLocationField({ name: "destination", fieldKey: "destination", label: t("home.destination"), value: d.destination, required: true })}<div class="field"><label class="field-label" for="detail-days"><span>${t("home.days")}</span><span>${t("home.daysUnit")}</span></label><select id="detail-days" name="days" required><option value="">${t("home.daysPlaceholder")}</option>${[2, 3, 4, 5, 6, 7, 10, 14].map((day) => `<option value="${day}"${String(d.days) === String(day) ? " selected" : ""}>${day} ${t("home.daysUnit")}</option>`).join("")}</select></div></div><div class="stepper">${stepLabels.map((label, index) => `<div class="step-item${index + 1 === state.detailStep ? " active" : ""}${index + 1 < state.detailStep ? " done" : ""}"><span class="step-number">${index + 1 < state.detailStep ? "✓" : index + 1}</span><span class="step-label">${t(label)}</span></div>`).join("")}</div>${renderDetailStep()}${renderWizardActions()}</form>`;
}

function renderDetailStep() {
  const d = state.detailDraft;
  if (state.detailStep === 1) return `<div class="wizard-title"><div><h3>${t("home.companion")}</h3><p>${t("home.companionHint")}</p></div></div><div class="option-grid">${[["solo", "🧍", "home.solo"], ["partner", "🫶", "home.partner"], ["family", "👨‍👩‍👧", "home.family"], ["friends", "🧑‍🤝‍🧑", "home.friends"]].map(([value, emoji, key]) => `<label class="option-card${d.companion === value ? " selected" : ""}"><input class="visually-hidden" type="radio" name="companion" value="${value}"${d.companion === value ? " checked" : ""}/><span class="option-emoji">${emoji}</span><strong>${t(key)}</strong></label>`).join("")}</div>`;
  if (state.detailStep === 2) return `<div class="wizard-title"><div><h3>${t("home.transport")}</h3><p>${t("home.transportHint")}</p></div></div><div class="chip-grid">${[["publicTransit", "🚇"], ["rentalCar", "🚗"], ["walk", "🚶"], ["taxi", "🚕"]].map(([value, emoji]) => `<label class="choice-chip${d.transport.includes(value) ? " selected" : ""}"><input class="visually-hidden" type="checkbox" name="transport" value="${value}"${d.transport.includes(value) ? " checked" : ""}/>${emoji} ${t(`home.${value}`)}</label>`).join("")}</div><div class="selection-label">${t("home.pace")}</div><div class="chip-grid">${[["relaxed", "home.relaxed"], ["balanced", "home.balanced"], ["full", "home.full"]].map(([value, key]) => `<label class="choice-chip${d.pace === value ? " selected" : ""}"><input class="visually-hidden" type="radio" name="pace" value="${value}"${d.pace === value ? " checked" : ""}/>${t(key)}</label>`).join("")}</div><div class="selection-label">${t("home.interests")}</div><p class="helper-text">${t("home.interestsHint")}</p><div class="chip-grid">${[["food", "🍜"], ["coffee", "☕"], ["heritage", "🏛️"], ["nature", "🌿"], ["shopping", "🛍️"], ["onsen", "♨️"], ["nightView", "🌙"]].map(([value, emoji]) => `<label class="choice-chip${d.interests.includes(value) ? " selected" : ""}"><input class="visually-hidden" type="checkbox" name="interests" value="${value}"${d.interests.includes(value) ? " checked" : ""}/>${emoji} ${t(`home.${value}`)}</label>`).join("")}</div>`;
  if (state.detailStep === 3 && !state.detailPlusUnlocked) return renderPaywall();
  if (state.detailStep === 3) return `<div class="wizard-title"><div><h3>${t("home.stepThree")}</h3><p>${t("home.timeHint")}</p></div><span class="badge badge-paid">${t("home.paidBadge")}</span></div><div class="form-grid">${renderLocationField({ name: "hotel", fieldKey: "hotel", label: t("home.hotel"), value: d.hotel })}<div class="field"><label class="field-label" for="arrival"><span>${t("home.flightStart")}</span><span>${t("home.daysUnit")}</span></label><input id="arrival" name="arrival" type="time" value="${escapeHtml(d.arrival)}"/></div><div class="field"><label class="field-label" for="leaving"><span>${t("home.flightEnd")}</span><span>${t("home.daysUnit")}</span></label><input id="leaving" name="leaving" type="time" value="${escapeHtml(d.leaving)}"/></div></div>`;
  return `<div class="wizard-title"><div><h3>${t("home.stepFour")}</h3><p>${t("home.mustSeeHint")}</p></div><span class="badge badge-paid">${t("home.paidBadge")}</span></div><div class="form-grid"><div class="field full"><label class="field-label"><span>${t("home.mustSee")}</span><span>0 / 5</span></label><div class="must-see-list">${d.mustSee.map((place, index) => `<div class="must-see-row"><span class="must-see-number">${index + 1}</span><input name="mustSee${index}" data-location="true" data-field="mustSee${index}" value="${escapeHtml(place)}" placeholder="${escapeHtml(t("home.chooseCity"))}" autocomplete="off"/><div class="suggestions" role="listbox"></div></div>`).join("")}</div></div><div class="field full"><label class="field-label" for="blacklist"><span>${t("home.blacklist")}</span><span>${t("home.blacklistHint")}</span></label><textarea id="blacklist" name="blacklist" placeholder="${escapeHtml(t("home.blacklistPlaceholder"))}">${escapeHtml(d.blacklist)}</textarea></div></div>`;
}

function renderPaywall() {
  return `<div class="paywall"><div class="paywall-icon">✦</div><div><h4>${t("home.unlockTitle")}</h4><p>${t("home.unlockDescription")}</p></div><button class="btn btn-orange" type="button" data-action="unlock-plus">${t("home.unlockButton")}</button></div>`;
}

function renderWizardActions() {
  if (state.detailStep === 3 && !state.detailPlusUnlocked) return `<div class="wizard-actions"><button class="btn btn-ghost" type="button" data-action="prev-step">${icon("arrow", 15)} ${t("common.back")}</button><span class="form-note">${t("home.paidSteps")}</span></div>`;
  return `<div class="wizard-actions"><button class="btn btn-ghost" type="button" data-action="${state.detailStep === 1 ? "reset-mode" : "prev-step"}">${state.detailStep === 1 ? t("common.cancel") : `${icon("arrow", 15)} ${t("common.back")}`}</button><div class="action-group">${state.detailStep < 4 ? `<button class="btn btn-primary" type="button" data-action="next-step">${t("common.next")} ${icon("arrow", 15)}</button>` : `<button class="btn btn-orange" type="button" data-action="submit-detailed">${t("home.detailedSubmit")} ${icon("arrow", 15)}</button>`}</div></div>`;
}

function renderItinerary(trip) {
  const totalDays = Math.max(2, Math.min(Number(trip.days) || 3, 7));
  const stops = state.locale === "zh" ? ["抵達城市，先用一段散步熟悉街區", "把熱門景點與一間喜歡的咖啡廳排在同一條線", "留一個午後給市場、古蹟或臨時起意", "把遠一點的自然景色放在體力最好的時段", "用一頓舒服的晚餐收住旅程"] : ["Arrive, then take a gentle walk to meet the neighbourhood", "Pair a signature stop with a café you can linger in", "Leave an afternoon for a market, heritage stop or a happy detour", "Use your freshest energy for the farther natural view", "Close the trip with a dinner that feels just right"];
  return `<section class="itinerary"><div class="itinerary-head"><div><span class="eyebrow">${t("home.itineraryEyebrow")}</span><h3>${escapeHtml(trip.departure)} → ${escapeHtml(trip.destination)}</h3><p>${trip.days} ${t("home.daysUnit")} · ${t("home.balanced")} · ${t("home.quickMode")}</p></div><button class="btn btn-secondary" type="button" data-action="open-download">${icon("download", 15)} ${t("home.downloadTrip")}</button></div><div class="timeline">${Array.from({ length: totalDays }, (_, index) => `${index === 1 ? renderAdSlot("dayBreak", true) : ""}<div class="day-card"><div class="day-label"><span>${t("home.dayLabel")}</span><strong>${String(index + 1).padStart(2, "0")}</strong></div><div class="day-content"><strong>${stops[index % stops.length]}</strong><p>${t("home.itineraryNote")}</p></div></div>`).join("")}</div></section>`;
}

function renderFaq() {
  return `<div class="faq-grid">${[1, 2, 3, 4, 5].map((index) => `<article class="faq-item"><button class="faq-trigger" type="button" data-faq="${index}"><span>${t(`home.faq${index}Q`)}</span><span>+</span></button><div class="faq-answer">${t(`home.faq${index}A`)}</div></article>`).join("")}</div>`;
}

function renderDownloadModal() {
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" data-modal-content role="dialog" aria-modal="true" aria-labelledby="download-title"><div class="modal-head"><div><span class="eyebrow">${t("home.downloadKicker")}</span><h2 id="download-title">${t("home.downloadTitle")}</h2></div><button class="modal-close" type="button" data-action="close-modal" aria-label="${t("common.close")}">${icon("close", 16)}</button></div><p>${t("home.downloadDescription")}</p>${renderAdSlot("download", true)}<div class="modal-actions"><button class="btn btn-ghost" type="button" data-action="close-modal">${t("common.cancel")}</button><button class="btn btn-primary" type="button" data-action="download-file">${icon("download", 15)} ${t("home.downloadFile")}</button></div></section></div>`;
}

function renderMemberLoginModal() {
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal auth-modal" data-modal-content role="dialog" aria-modal="true" aria-labelledby="member-login-title"><div class="modal-head"><div><span class="eyebrow">${t("auth.eyebrow")}</span><h2 id="member-login-title">${t("auth.title")}</h2></div><button class="modal-close" type="button" data-action="close-modal" aria-label="${t("common.close")}">${icon("close", 16)}</button></div><p>${t("auth.subtitle")}</p><form id="email-login-form" class="form-content" autocomplete="off"><div class="field"><label class="field-label" for="modal-auth-email">${t("auth.email")}</label><input id="modal-auth-email" name="email" type="email" required autocomplete="off"/></div><div class="field"><label class="field-label" for="modal-auth-password">${t("auth.password")}</label><input id="modal-auth-password" name="password" type="password" required minlength="8" autocomplete="new-password"/></div><div class="auth-actions"><button class="btn btn-primary" type="submit">${t("auth.signIn")}</button><button class="btn btn-secondary" type="button" data-auth-action="signup">${t("auth.signUp")}</button></div></form></section></div>`;
}

function renderAdminLoginModal() {
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal auth-modal" data-modal-content role="dialog" aria-modal="true" aria-labelledby="admin-login-title"><div class="modal-head"><div><span class="eyebrow">${t("auth.adminBadge")}</span><h2 id="admin-login-title">${t("auth.adminTitle")}</h2></div><button class="modal-close" type="button" data-action="close-modal" aria-label="${t("common.close")}">${icon("close", 16)}</button></div><p>${t("auth.adminDescription")}</p><form id="admin-login-form" class="form-content" autocomplete="off"><div class="field"><label class="field-label" for="modal-admin-username">${t("auth.username")}</label><input id="modal-admin-username" name="username" required autocomplete="off"/></div><div class="field"><label class="field-label" for="modal-admin-password">${t("auth.password")}</label><input id="modal-admin-password" name="password" type="password" required autocomplete="new-password"/></div><button class="btn btn-orange" type="submit">${t("auth.adminSignIn")}</button></form></section></div>`;
}

function renderGlobalModal() {
  if (state.modal === "download") return renderDownloadModal();
  if (state.modal === "member-login") return renderMemberLoginModal();
  if (state.modal === "admin-login") return renderAdminLoginModal();
  return "";
}

function pageHeader(eyebrow, title, subtitle) { return `<section class="page-hero"><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${subtitle}</p></section>`; }

function renderTripsPage() {
  const trips = state.authProfile ? state.cloudTrips.map((item) => ({ id: item.id, departure: item.plan?.trip?.departure?.zh || item.plan?.trip?.departure?.en || "—", destination: item.destination || item.plan?.trip?.destination?.zh || "—", days: item.plan?.trip?.days || item.plan?.days?.length || 0, mode: item.plan?.tier === "flagship" ? "detailed" : "quick", createdLabel: item.created_at ? new Date(item.created_at).toLocaleDateString() : "—" })) : readTrips();
  return `<main class="page-wrap">${pageHeader(t("trip.eyebrow"), t("trip.title"), t("trip.subtitle"))}<section class="trips-list">${trips.length ? trips.map((trip) => `<article class="trip-card surface"><div><h3>${escapeHtml(trip.departure)} → ${escapeHtml(trip.destination)}</h3><div class="trip-meta"><span>${trip.days} ${t("trip.days")}</span><span>${t("trip.created")} ${escapeHtml(trip.createdLabel || "—")}</span><span>${trip.mode === "detailed" ? t("home.paidSteps") : t("home.quickNote")}</span></div></div><div class="trip-actions"><button class="btn btn-secondary btn-small" type="button" data-view-trip="${trip.id}">${t("trip.open")}</button><button class="btn btn-ghost btn-small" type="button" data-delete-trip="${trip.id}">${icon("trash", 14)} ${t("trip.delete")}</button></div></article>`).join("") : `<article class="surface empty-state"><div class="empty-icon">${icon("calendar", 28)}</div><h2>${t("trip.emptyTitle")}</h2><p>${t("trip.emptyDescription")}</p><button class="btn btn-primary" type="button" data-nav="/">${t("common.startPlanning")} ${icon("arrow", 15)}</button></article>`}</section></main>`;
}

function renderPricingPage() {
  const accountGate = state.authProfile ? `<div class="account-summary"><strong>${escapeHtml(state.authProfile.email || "")}</strong><span>${t("auth.role")}：${escapeHtml(state.authProfile.role)}</span><button class="btn btn-ghost btn-small" type="button" data-auth-action="logout">${t("auth.logout")}</button></div>` : `<div class="login-required surface"><h3>${t("auth.loginRequired")}</h3><p>${t("auth.loginRequiredText")}</p><button class="btn btn-primary" type="button" data-nav="/login">${t("auth.login")}</button></div>`;
  return `<main class="page-wrap">${pageHeader(t("pricing.eyebrow"), t("pricing.title"), t("pricing.subtitle"))}${accountGate}<section class="pricing-grid"><article class="price-card surface"><span class="badge badge-paid">${t("pricing.starterBadge")}</span><h2>${t("pricing.starterTitle")}</h2><p class="price-description">${t("pricing.starterDescription")}</p><div class="price"><strong>${state.locale === "zh" ? "NT$ 99" : "US$ 3.5"}</strong><span>10 ${t("common.points")}</span></div><button class="btn btn-orange" type="button" data-package="starter">${t("pricing.submitOrder")}</button></article><article class="price-card surface featured"><span class="badge badge-paid">${t("pricing.valueBadge")}</span><h2>${t("pricing.valueTitle")}</h2><p class="price-description">${t("pricing.valueDescription")}</p><div class="price"><strong>${state.locale === "zh" ? "NT$ 399" : "US$ 12.9"}</strong><span>50 ${t("common.points")}</span></div><button class="btn btn-orange" type="button" data-package="value">${t("pricing.submitOrder")}</button></article></section><section class="content-card surface order-panel" id="order-panel" hidden><h2>${t("pricing.orderTitle")}</h2><p>${t("pricing.orderDescription")}</p><form id="topup-order-form" class="form-content"><input type="hidden" name="packageCode"/><div class="field"><label class="field-label" for="reference-last5">${t("pricing.referenceLabel")}</label><input id="reference-last5" name="referenceLast5" required maxlength="32" placeholder="${t("pricing.referencePlaceholder")}"/></div><button class="btn btn-primary" type="submit">${t("pricing.sendOrder")}</button></form></section><p class="helper-text">${t("pricing.note")}</p></main>`;
}

function renderLoginPage() {
  return `<main class="page-wrap auth-page">${pageHeader(t("auth.eyebrow"), t("auth.title"), t("auth.subtitle"))}<section class="auth-grid"><article class="content-card surface"><h2>${t("auth.emailTitle")}</h2><form id="email-login-form" class="form-content" autocomplete="off"><div class="field"><label class="field-label" for="auth-email">${t("auth.email")}</label><input id="auth-email" name="email" type="email" required autocomplete="off"/></div><div class="field"><label class="field-label" for="auth-password">${t("auth.password")}</label><input id="auth-password" name="password" type="password" required minlength="8" autocomplete="new-password"/></div><div class="auth-actions"><button class="btn btn-primary" type="submit">${t("auth.signIn")}</button><button class="btn btn-secondary" type="button" data-auth-action="signup">${t("auth.signUp")}</button></div></form></article></section></main>`;
}

function renderExplorePage() {
  const ideas = [["city", "taipeiTitle", "taipeiText", "taipeiKicker", false], ["slow", "kyotoTitle", "kyotoText", "kyotoKicker", true], ["nature", "okinawaTitle", "okinawaText", "okinawaKicker", false], ["night", "seoulTitle", "seoulText", "seoulKicker", true]];
  return `<main class="page-wrap">${pageHeader(t("explore.eyebrow"), t("explore.title"), t("explore.subtitle"))}<div class="explore-filters"><button class="filter-chip active" type="button">${t("explore.all")}</button><button class="filter-chip" type="button">${t("explore.city")}</button><button class="filter-chip" type="button">${t("explore.slow")}</button><button class="filter-chip" type="button">${t("explore.food")}</button><button class="filter-chip" type="button">${t("explore.nature")}</button><button class="filter-chip" type="button">${t("explore.night")}</button></div><section class="explore-grid">${ideas.map(([tag, title, text, kicker, orange], index) => `<article class="idea-card surface${orange ? " orange" : ""}"><span class="idea-kicker">${t(`explore.${kicker}`)}</span><h2>${t(`explore.${title}`)}</h2><p>${t(`explore.${text}`)}</p><button class="btn btn-secondary btn-small" type="button" data-idea="${index}">${t("explore.useIdea")} ${icon("arrow", 14)}</button></article>`).join("")}</section></main>`;
}

function renderAdminPage() {
  if (!localStorage.getItem("dd-admin-token")) return `<main class="page-wrap">${pageHeader(t("admin.eyebrow"), t("admin.title"), t("admin.subtitle"))}<section class="login-required surface"><h2>${t("auth.adminLoginRequired")}</h2><p>${t("auth.adminLoginRequiredText")}</p><button class="btn btn-orange" type="button" data-action="open-admin-login">${t("auth.adminSignIn")}</button></section></main>`;
  const data = state.adminData || { members: [], ads: [], features: [], orders: [], settings: [] };
  const maintenance = data.settings.find((item) => item.key === "maintenance")?.value || { enabled: false, notice: "" };
  const antiDebug = data.settings.find((item) => item.key === "anti_debug")?.value || { enabled: false };
  const revenue = data.settings.find((item) => item.key === "revenue")?.value || { total: 0 };
  if (state.adminData?.forcePasswordChange) return `<main class="page-wrap admin-page">${pageHeader(t("admin.eyebrow"), t("admin.title"), t("admin.subtitle"))}<section class="content-card surface"><h2>${t("admin.passwordChange")}</h2><p>${t("auth.changePasswordPrompt")}</p><form id="admin-password-form" class="form-content" autocomplete="off"><input type="password" name="password" minlength="10" required autocomplete="new-password" placeholder="${t("auth.newPassword")}"/><button class="btn btn-orange" type="submit">${t("admin.updatePassword")}</button></form></section></main>`;
  return `<main class="page-wrap admin-page">${pageHeader(t("admin.eyebrow"), t("admin.title"), t("admin.subtitle"))}<div class="admin-toolbar"><span class="badge badge-paid">${t("admin.secureArea")}</span><button class="btn btn-ghost btn-small" type="button" data-auth-action="logout">${t("auth.logout")}</button></div><section class="admin-grid">
    <article class="content-card surface"><h2>${t("admin.members")}</h2><input class="admin-search" data-admin-search placeholder="${t("admin.searchMember")}"/><div class="admin-table">${data.members.map((member) => `<div class="admin-row" data-member-row data-search="${escapeHtml(`${member.email || ""} ${member.display_name || ""}`)}"><div><strong>${escapeHtml(member.email || "—")}</strong><small>${escapeHtml(member.display_name || "")}</small></div><select data-member-role="${escapeHtml(member.id)}">${["free", "vip", "admin"].map((role) => `<option value="${role}"${member.role === role ? " selected" : ""}>${role}</option>`).join("")}</select><input type="number" min="0" data-member-credits="${escapeHtml(member.id)}" value="${escapeHtml(member.credits)}"/><button class="btn btn-secondary btn-small" data-member-save="${escapeHtml(member.id)}">${t("common.save")}</button></div>`).join("") || `<p class="helper-text">${t("admin.noMembers")}</p>`}</div></article>
    <article class="content-card surface"><h2>${t("admin.revenue")}</h2><div class="balance-banner"><div class="balance-label">${t("admin.totalRevenue")}</div><div class="balance-value">NT$ ${Number(revenue.total || 0).toLocaleString()}</div></div><h3>${t("admin.orders")}</h3><div class="admin-table">${data.orders.map((order) => `<div class="admin-row"><div><strong>${escapeHtml(order.package_code)} · ${order.credits} ${t("common.points")}</strong><small>${escapeHtml(order.reference_last5)} · ${escapeHtml(order.status)}</small></div>${order.status === "pending" ? `<button class="btn btn-orange btn-small" data-order-review="${order.id}" data-order-status="approved">${t("admin.approve")}</button><button class="btn btn-ghost btn-small" data-order-review="${order.id}" data-order-status="rejected">${t("admin.reject")}</button>` : ""}</div>`).join("") || `<p class="helper-text">${t("admin.noOrders")}</p>`}</div></article>
    <article class="content-card surface"><h2>${t("admin.maintenance")}</h2><label class="toggle-row"><input type="checkbox" data-maintenance-toggle${maintenance.enabled ? " checked" : ""}/> ${t("admin.maintenanceToggle")}</label><textarea data-maintenance-notice placeholder="${t("admin.noticePlaceholder")}">${escapeHtml(maintenance.notice || "")}</textarea><button class="btn btn-primary btn-small" data-maintenance-save>${t("common.save")}</button><label class="toggle-row"><input type="checkbox" data-anti-debug-toggle${antiDebug.enabled ? " checked" : ""}/> ${t("admin.antiDebugToggle")}</label><button class="btn btn-secondary btn-small" data-anti-debug-save>${t("common.save")}</button><h3>${t("admin.passwordChange")}</h3><form id="admin-password-form" class="form-content" autocomplete="off"><input type="password" name="password" minlength="10" required autocomplete="new-password" placeholder="${t("auth.newPassword")}"/><button class="btn btn-secondary btn-small" type="submit">${t("admin.updatePassword")}</button></form></article>
    <article class="content-card surface"><h2>${t("admin.adsAndRules")}</h2><div class="admin-table">${data.ads.map((slot) => `<div class="admin-row"><div><strong>${escapeHtml(slot.slot_key)}</strong></div><label><input type="checkbox" data-ad-enabled="${escapeHtml(slot.slot_key)}"${slot.enabled ? " checked" : ""}/> ${t("admin.enabled")}</label><label><input type="checkbox" data-ad-placeholder="${escapeHtml(slot.slot_key)}"${slot.placeholder_mode ? " checked" : ""}/> ${t("admin.placeholderPreview") || "Placeholder"}</label><input data-ad-slot="${escapeHtml(slot.slot_key)}" value="${escapeHtml(slot.slot_id || "")}" placeholder="Ad Slot ID"/><button class="btn btn-secondary btn-small" data-ad-save="${escapeHtml(slot.slot_key)}">${t("common.save")}</button></div>`).join("")}</div><h3>${t("admin.featureRules")}</h3><div class="admin-table">${data.features.map((rule) => `<div class="admin-row"><div><strong>${escapeHtml(rule.feature_key)}</strong></div><input type="number" min="0" data-rule-cost="${escapeHtml(rule.feature_key)}" value="${escapeHtml(rule.cost)}"/><input type="number" min="0" data-rule-limit="${escapeHtml(rule.feature_key)}" value="${escapeHtml(rule.daily_limit)}"/><input type="number" min="0" data-rule-cooldown="${escapeHtml(rule.feature_key)}" value="${escapeHtml(rule.cooldown_seconds)}"/><button class="btn btn-secondary btn-small" data-rule-save="${escapeHtml(rule.feature_key)}">${t("common.save")}</button></div>`).join("")}</div></article>
  </section></main>`;
}
function renderAboutPage() {
  return `<main class="page-wrap">${pageHeader(t("about.eyebrow"), t("about.title"), t("about.subtitle"))}<section class="about-layout"><article class="about-story surface"><h2>${t("about.storyTitle")}</h2><p>${t("about.story")}</p></article><div class="value-grid"><article class="value-card surface"><h3>${t("about.value1Title")}</h3><p>${t("about.value1")}</p></article><article class="value-card surface"><h3>${t("about.value2Title")}</h3><p>${t("about.value2")}</p></article><article class="value-card surface"><h3>${t("about.value3Title")}</h3><p>${t("about.value3")}</p></article></div></section></main>`;
}

function renderPrivacyPage() {
  return `<main class="page-wrap">${pageHeader(t("privacy.eyebrow"), t("privacy.title"), t("privacy.subtitle"))}<section class="page-grid"><article class="content-card surface"><div class="policy-updated">${t("privacy.updated")}</div><div class="policy-list">${[1, 2, 3, 4].map((index) => `<section class="policy-section"><h2>${t(`privacy.section${index}Title`)}</h2><p>${t(`privacy.section${index}`)}</p></section>`).join("")}</div></article><aside>${renderAdSlot("sidebar")}</aside></section></main>`;
}

function renderMaintenancePage() {
  const notice = getRuntimeConfig().maintenance?.notice || t("maintenance.defaultNotice");
  return `<main class="page-wrap maintenance-page"><section class="page-hero"><span class="eyebrow">DD TRIBU</span><h1>${t("maintenance.title")}</h1><p>${escapeHtml(notice)}</p><span class="badge badge-paid">${t("maintenance.badge")}</span></section></main>`;
}

function renderPage() {
  if (getRuntimeConfig().maintenance?.enabled && !localStorage.getItem("dd-admin-token") && state.route !== "/login" && state.route !== "/admin") return renderMaintenancePage();
  if (state.route === "/") return renderHome();
  if (state.route === "/trip-result") return renderResultPage({ state, t });
  if (state.route === "/login") return renderLoginPage();
  if (state.route === "/my-trips") return renderTripsPage();
  if (state.route === "/pricing") return renderPricingPage();
  if (state.route === "/explore") return renderExplorePage();
  if (state.route === "/admin") return renderAdminPage();
  if (state.route === "/about") return renderAboutPage();
  return renderPrivacyPage();
}

function render() {
  document.documentElement.lang = state.locale === "zh" ? "zh-Hant" : "en";
  const pageTitle = state.route === "/" ? "DD Tribu｜DD 旅步" : state.route === "/trip-result" ? `${t("home.resultTitle")}｜DD Tribu` : state.route === "/login" ? `${t("auth.title")}｜DD Tribu` : `${t(`nav.${ROUTES[state.route] === "trips" ? "trips" : ROUTES[state.route]}`)}｜DD Tribu`;
  document.title = pageTitle;
  document.querySelector("#app").innerHTML = `<div class="site-shell">${renderNavbar()}${renderPage()}${renderFooter()}${renderGlobalModal()}</div>`;
  bindEvents();
}

async function loadLocale() {
  const cacheKey = `dd-tribu-locale-v3-${state.locale}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    try { state.localeData = JSON.parse(cached); return; } catch { localStorage.removeItem(cacheKey); }
  }
  try {
    const response = await fetch(`/locales/${state.locale}.json`);
    if (!response.ok) throw new Error("locale request failed");
    state.localeData = await response.json();
    localStorage.setItem(cacheKey, JSON.stringify(state.localeData));
  } catch (error) {
    if (state.locale !== "zh") {
      state.locale = "zh";
      return loadLocale();
    }
    state.localeData = {};
  }
}

function readTrips() {
  try { return JSON.parse(localStorage.getItem("dd-tribu-trips") || "[]"); } catch { return []; }
}

function writeTrips(trips) { localStorage.setItem("dd-tribu-trips", JSON.stringify(trips)); }

function saveTrip(trip) {
  const trips = readTrips();
  trips.unshift({ ...trip, id: `${Date.now()}`, createdLabel: new Intl.DateTimeFormat(state.locale === "zh" ? "zh-TW" : "en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date()) });
  writeTrips(trips.slice(0, 20));
}

function syncPlannerDraft() {
  const quickForm = document.querySelector("#quick-planner-form");
  if (quickForm) {
    const data = new FormData(quickForm);
    state.quickDraft = { departure: data.get("departure") || "", destination: data.get("destination") || "", days: data.get("days") || "" };
  }
  const detailForm = document.querySelector("#detailed-planner-form");
  if (detailForm) {
    const data = new FormData(detailForm);
    state.detailDraft = {
      ...state.detailDraft,
      departure: data.get("departure") || state.detailDraft.departure,
      destination: data.get("destination") || state.detailDraft.destination,
      days: data.get("days") || state.detailDraft.days,
      companion: data.get("companion") || state.detailDraft.companion,
      transport: data.getAll("transport"),
      pace: data.get("pace") || state.detailDraft.pace,
      interests: data.getAll("interests"),
      hotel: data.get("hotel") || "",
      arrival: data.get("arrival") || "",
      leaving: data.get("leaving") || "",
      mustSee: [0, 1, 2, 3, 4].map((index) => data.get(`mustSee${index}`) || ""),
      blacklist: data.get("blacklist") || ""
    };
  }
}

function showToast(message) {
  const root = document.querySelector("#toast-root");
  if (!root) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  root.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3600);
}

function navigate(path) {
  const target = normalizeRoute(path);
  if (target === state.route) { state.menuOpen = false; render(); return; }
  syncPlannerDraft();
  history.pushState({}, "", target);
  state.route = target;
  state.menuOpen = false;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function selectLocation(input, city) {
  input.value = labelForCity(city);
  input.dataset.locationValue = cityToValue(city);
  const suggestions = input.closest(".location-wrap, .must-see-row")?.querySelector(".suggestions");
  if (suggestions) { suggestions.classList.remove("open"); suggestions.innerHTML = ""; }
}

function renderSuggestions(input, cities, loading = false) {
  const container = input.closest(".location-wrap, .must-see-row")?.querySelector(".suggestions");
  if (!container) return;
  if (loading) {
    container.innerHTML = `<div class="suggestion-option"><span class="suggestion-main">${t("location.searching")}</span></div>`;
    container.classList.add("open");
    return;
  }
  if (!cities.length) {
    container.innerHTML = `<div class="suggestion-option"><span class="suggestion-main">${t("location.noMatch")}</span></div>`;
    container.classList.add("open");
    return;
  }
  container.innerHTML = cities.slice(0, 6).map((city, index) => `<button class="suggestion-option" type="button" data-suggestion-index="${index}"><span class="suggestion-main">${escapeHtml(labelForCity(city))}</span><span class="suggestion-meta">${escapeHtml(countryForCity(city))}</span></button>`).join("");
  container.classList.add("open");
  container.querySelectorAll("[data-suggestion-index]").forEach((button) => button.addEventListener("mousedown", (event) => { event.preventDefault(); selectLocation(input, cities[Number(button.dataset.suggestionIndex)]); }));
}

async function queryPhoton(input, query) {
  renderSuggestions(input, [], true);
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=${state.locale === "zh" ? "zh" : "en"}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Photon request failed");
    const data = await response.json();
    const results = (data.features || []).map((feature) => {
      const props = feature.properties || {};
      const [lng, lat] = feature.geometry?.coordinates || [];
      const name = props.name || props.city || props.country || query;
      return { name: `${name}${props.city && props.city !== name ? ` · ${props.city}` : ""}`, zh: name, en: name, countryZh: props.country || "", countryEn: "OpenStreetMap", lat, lng };
    }).filter((city) => Number.isFinite(city.lat) && Number.isFinite(city.lng));
    renderSuggestions(input, results);
  } catch {
    renderSuggestions(input, []);
  }
}

function attachAutocomplete(input) {
  if (input.dataset.autocompleteReady) return;
  input.dataset.autocompleteReady = "true";
  let timer;
  input.addEventListener("input", () => {
    input.dataset.locationValue = "";
    const query = input.value.trim().toLowerCase();
    window.clearTimeout(timer);
    if (query.length < 2) {
      const box = input.closest(".location-wrap, .must-see-row")?.querySelector(".suggestions");
      if (box) { box.classList.remove("open"); box.innerHTML = ""; }
      return;
    }
    const matches = CITY_DATA.filter((city) => citySearchText(city).includes(query));
    if (matches.length) { renderSuggestions(input, matches); return; }
    timer = window.setTimeout(() => queryPhoton(input, input.value.trim()), 350);
  });
  input.addEventListener("focus", () => { if (input.value.trim().length >= 2) { const matches = CITY_DATA.filter((city) => citySearchText(city).includes(input.value.trim().toLowerCase())); renderSuggestions(input, matches); } });
}

async function generateAndOpenPlan(input, trip, successKey) {
  const remaining = getCooldownRemaining();
  if (remaining > 0) { showToast(`${state.locale === "zh" ? "生成冷卻中，還剩 " : "Generation cooldown: "}${formatCooldown(remaining, state.locale)}`); return; }
  const submitter = document.activeElement?.matches?.("button[type=submit]") ? document.activeElement : null;
  if (submitter) submitter.disabled = true;
  try {
    state.generatedInput = input;
    state.generatedPlan = await requestPlan(input);
  } catch (error) {
    if (error.code === "missing_gemini_key") {
      state.generatedPlan = buildDemoPlan(input);
      showToast(state.locale === "zh" ? "目前使用離線展示資料；部署後設定 GEMINI_API_KEY 即可生成完整行程。" : "Showing offline demo data. Set GEMINI_API_KEY after deployment for full generation.");
    } else {
      showToast(error.code === "cooldown" ? `${state.locale === "zh" ? "生成冷卻中，還剩 " : "Generation cooldown: "}${formatCooldown(error.remaining, state.locale)}` : (state.locale === "zh" ? "生成失敗，請稍後再試。" : "Generation failed. Please try again."));
      return;
    }
  } finally { if (submitter) submitter.disabled = false; }
  state.submittedTrip = trip;
  localStorage.setItem("dd-tribu-generated-plan", JSON.stringify(state.generatedPlan));
  localStorage.setItem("dd-tribu-generated-input", JSON.stringify(input));
  saveTrip(trip);
  if (state.authProfile) {
    try { await authFetch("/api/trips", { method: "POST", body: JSON.stringify({ title: state.generatedPlan.trip.title, destination: trip.destination, plan: state.generatedPlan }) }); } catch (error) { if (error.code === "free_trip_limit") showToast(t("trip.cloudLimit")); }
  }
  navigate("/trip-result");
  showToast(t(successKey));
}

async function handleQuickSubmit(event) {
  event.preventDefault();
  syncPlannerDraft();
  const { departure, destination, days } = state.quickDraft;
  if (!departure || !destination || !days) return;
  const trip = { departure, destination, days: Number(days), mode: "quick" };
  await generateAndOpenPlan({ ...trip, interests: ["food", "coffee", "culture", "nature"], pace: "balanced" }, trip, "toast.quickCreated");
}

async function handleDetailedSubmit() {
  syncPlannerDraft();
  const d = state.detailDraft;
  const trip = { departure: d.departure || (state.locale === "zh" ? "你的出發地" : "Your departure"), destination: d.destination || (state.locale === "zh" ? "你的目的地" : "Your destination"), days: Number(d.days || 4), mode: "detailed", ...d };
  await generateAndOpenPlan({ ...trip, flagshipRequested: Boolean(state.detailPlusUnlocked) }, trip, "toast.detailCreated");
}

function handleAction(action) {
  if (action === "next-step") { syncPlannerDraft(); state.detailStep = Math.min(4, state.detailStep + 1); render(); return; }
  if (action === "prev-step") { syncPlannerDraft(); state.detailStep = Math.max(1, state.detailStep - 1); render(); return; }
  if (action === "reset-mode") { state.planningMode = "quick"; state.detailStep = 1; render(); return; }
  if (action === "unlock-plus") {
    if (!state.authProfile) { navigate("/login"); return; }
    syncPlannerDraft(); state.detailPlusUnlocked = true; localStorage.setItem("dd-tribu-detail-plus", "true"); render(); showToast(t("toast.unlocked"));
    return;
  }
  if (action === "submit-detailed") { void handleDetailedSubmit(); return; }
  if (action === "open-download") { state.modal = "download"; render(); return; }
  if (action === "open-member-login") { state.modal = "member-login"; render(); return; }
  if (action === "open-admin-login") { state.modal = "admin-login"; render(); return; }
  if (action === "close-modal") { state.modal = null; render(); return; }
  if (action === "download-file") {
    const trip = state.submittedTrip;
    const text = `${t("brand.name")}\n${trip?.departure || ""} → ${trip?.destination || ""}\n${trip?.days || ""} ${t("home.daysUnit")}\n\n${t("home.disclaimer")}`;
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })); link.download = "dd-tribu-trip.txt"; link.click(); URL.revokeObjectURL(link.href); state.modal = null; render(); showToast(t("toast.downloadReady")); return;
  }
  if (action === "topup") { state.credits += 10; localStorage.setItem("dd-tribu-credits", String(state.credits)); render(); showToast(t("pricing.addedToast", { count: state.credits })); }
}

async function refreshAccount() {
  const account = await loadAccount();
  state.authUser = account?.user || null;
  state.authProfile = account?.profile || null;
  if (state.authProfile) state.credits = Number(state.authProfile.credits || 0);
  if (state.authProfile) { try { state.cloudTrips = (await authFetch("/api/trips")).trips || []; } catch { state.cloudTrips = []; } }
}

async function bindAuthEvents() {
  document.querySelector("#email-login-form")?.addEventListener("submit", async (event) => {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    try { await signInEmail(String(data.get("email")), String(data.get("password"))); await refreshAccount(); state.modal = null; navigate("/"); showToast(t("auth.signedIn")); } catch (error) { event.currentTarget.reset(); showToast(t("auth.invalidCredentials")); }
  });
  document.querySelector("[data-auth-action=signup]")?.addEventListener("click", async () => { const form = document.querySelector("#email-login-form"); const data = new FormData(form); try { const result = await signUpEmail(String(data.get("email")), String(data.get("password")), String(data.get("email"))); if (result.session) { await refreshAccount(); state.modal = null; navigate("/"); showToast(t("auth.signedIn")); } else { form.reset(); showToast(t("auth.checkEmail")); } } catch { form.reset(); showToast(t("auth.signUpFailed")); } });
  document.querySelector("#admin-login-form")?.addEventListener("submit", async (event) => { event.preventDefault(); const data = new FormData(event.currentTarget); try { const result = await fetch("/api/admin-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: data.get("username"), password: data.get("password") }) }).then(async (response) => { const payload = await response.json(); if (!response.ok) throw Object.assign(new Error(payload.error), payload); return payload; }); localStorage.setItem("dd-admin-token", result.token); state.adminData = await authFetch("/api/admin"); state.modal = null; navigate("/admin"); showToast(result.profile.forcePasswordChange ? t("auth.changePasswordPrompt") : t("auth.signedIn")); } catch (error) { event.currentTarget.reset(); showToast(t("auth.invalidCredentials")); } });
  document.querySelector("[data-auth-action=logout]")?.addEventListener("click", async () => { await signOut(); state.authUser = null; state.authProfile = null; state.adminData = null; navigate("/"); });
  document.querySelectorAll("[data-package]").forEach((button) => button.addEventListener("click", () => { if (!state.authProfile) { navigate("/login"); return; } const panel = document.querySelector("#order-panel"); panel.hidden = false; panel.querySelector("[name=packageCode]").value = button.dataset.package; panel.scrollIntoView({ behavior: "smooth", block: "center" }); }));
  document.querySelector("#topup-order-form")?.addEventListener("submit", async (event) => { event.preventDefault(); const data = new FormData(event.currentTarget); try { await authFetch("/api/orders", { method: "POST", body: JSON.stringify({ packageCode: data.get("packageCode"), referenceLast5: data.get("referenceLast5") }) }); showToast(t("pricing.orderSent")); event.currentTarget.reset(); } catch (error) { showToast(error.code === "login_required" ? t("auth.loginRequired") : t("pricing.orderFailed")); } });
  document.querySelector("[data-admin-search]")?.addEventListener("input", (event) => { const query = event.target.value.toLowerCase(); document.querySelectorAll("[data-member-row]").forEach((row) => { row.hidden = !row.dataset.search.toLowerCase().includes(query); }); });
  document.querySelectorAll("[data-member-save]").forEach((button) => button.addEventListener("click", async () => { const id = button.dataset.memberSave; const role = document.querySelector(`[data-member-role="${id}"]`).value; const credits = Number(document.querySelector(`[data-member-credits="${id}"]`).value); try { await authFetch("/api/admin", { method: "POST", body: JSON.stringify({ action: "member", id, role, credits }) }); showToast(t("common.saved")); } catch { showToast(t("admin.operationFailed")); } }));
  document.querySelectorAll("[data-order-review]").forEach((button) => button.addEventListener("click", async () => { try { await authFetch("/api/admin", { method: "POST", body: JSON.stringify({ action: "review-order", id: button.dataset.orderReview, status: button.dataset.orderStatus }) }); state.adminData = await authFetch("/api/admin"); render(); showToast(t("common.saved")); } catch { showToast(t("admin.operationFailed")); } }));
  document.querySelector("[data-maintenance-save]")?.addEventListener("click", async () => { try { await authFetch("/api/admin", { method: "POST", body: JSON.stringify({ action: "setting", key: "maintenance", value: { enabled: document.querySelector("[data-maintenance-toggle]").checked, notice: document.querySelector("[data-maintenance-notice]").value } }) }); showToast(t("common.saved")); } catch { showToast(t("admin.operationFailed")); } });
  document.querySelector("[data-anti-debug-save]")?.addEventListener("click", async () => { try { await authFetch("/api/admin", { method: "POST", body: JSON.stringify({ action: "setting", key: "anti_debug", value: { enabled: document.querySelector("[data-anti-debug-toggle]").checked } }) }); showToast(t("common.saved")); } catch { showToast(t("admin.operationFailed")); } });
  document.querySelector("#admin-password-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button[type=submit]");
    const password = new FormData(form).get("password");
    const originalLabel = button?.textContent || "";
    if (button) { button.disabled = true; button.textContent = state.locale === "zh" ? "儲存中…" : "Saving…"; }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/admin-login", { method: "PUT", headers: { "content-type": "application/json", Authorization: `Bearer ${localStorage.getItem("dd-admin-token")}` }, body: JSON.stringify({ password }), signal: controller.signal });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw Object.assign(new Error(payload.error || "password_update_failed"), payload);
      showToast(t("common.saved"));
      form.reset();
      localStorage.removeItem("dd-admin-token");
      navigate("/login");
    } catch (error) {
      form.reset();
      showToast(error.name === "AbortError" ? (state.locale === "zh" ? "連線逾時，請稍後再試。" : "The request timed out. Please try again.") : t("admin.operationFailed"));
    } finally {
      window.clearTimeout(timeout);
      if (button?.isConnected) { button.disabled = false; button.textContent = originalLabel; }
    }
  });
  document.querySelectorAll("[data-ad-save]").forEach((button) => button.addEventListener("click", async () => { const key = button.dataset.adSave; try { await authFetch("/api/admin", { method: "POST", body: JSON.stringify({ action: "ad", slotKey: key, enabled: document.querySelector(`[data-ad-enabled="${key}"]`).checked, slotId: document.querySelector(`[data-ad-slot="${key}"]`).value, placeholderMode: document.querySelector(`[data-ad-placeholder="${key}"]`).checked }) }); showToast(t("common.saved")); } catch { showToast(t("admin.operationFailed")); } }));
  document.querySelectorAll("[data-rule-save]").forEach((button) => button.addEventListener("click", async () => { const key = button.dataset.ruleSave; try { await authFetch("/api/admin", { method: "POST", body: JSON.stringify({ action: "feature", featureKey: key, enabled: true, cost: Number(document.querySelector(`[data-rule-cost="${key}"]`).value), dailyLimit: Number(document.querySelector(`[data-rule-limit="${key}"]`).value), cooldownSeconds: Number(document.querySelector(`[data-rule-cooldown="${key}"]`).value) }) }); showToast(t("common.saved")); } catch { showToast(t("admin.operationFailed")); } }));
}

function applyAntiDebugPreference() {
  if (!getRuntimeConfig().antiDebug?.enabled || window.__ddAntiDebugBound) return;
  window.__ddAntiDebugBound = true;
  document.addEventListener("contextmenu", (event) => event.preventDefault());
  document.addEventListener("keydown", (event) => { if (event.key === "F12" || (event.ctrlKey && event.shiftKey && ["I", "J", "C"].includes(event.key.toUpperCase())) || (event.ctrlKey && event.key.toUpperCase() === "U")) event.preventDefault(); });
}

function bindEvents() {
  document.querySelectorAll("[data-nav]").forEach((element) => element.addEventListener("click", (event) => { event.preventDefault(); navigate(element.dataset.nav); }));
  document.querySelector("#menu-toggle")?.addEventListener("click", () => { state.menuOpen = !state.menuOpen; render(); });
  document.querySelector("#locale-toggle")?.addEventListener("click", async () => { syncPlannerDraft(); state.locale = state.locale === "zh" ? "en" : "zh"; localStorage.setItem("dd-tribu-locale", state.locale); await loadLocale(); render(); showToast(t("toast.languageChanged", { language: state.locale === "zh" ? "繁中" : "EN" })); });
  document.querySelectorAll("[data-mode]").forEach((element) => element.addEventListener("click", () => { syncPlannerDraft(); state.planningMode = element.dataset.mode; state.detailStep = 1; render(); }));
  document.querySelector("#quick-planner-form")?.addEventListener("submit", handleQuickSubmit);
  document.querySelector("#detailed-planner-form")?.addEventListener("change", () => { syncPlannerDraft(); render(); });
  document.querySelectorAll("[data-action]").forEach((element) => element.addEventListener("click", (event) => { if (element.tagName === "A") event.preventDefault(); handleAction(element.dataset.action); }));
  document.querySelector("[data-modal-content]")?.addEventListener("click", (event) => event.stopPropagation());
  document.querySelectorAll("[data-faq]").forEach((element) => element.addEventListener("click", () => { const item = element.closest(".faq-item"); item.classList.toggle("open"); element.querySelector("span:last-child").textContent = item.classList.contains("open") ? "−" : "+"; }));
  document.querySelectorAll("[data-location]").forEach(attachAutocomplete);
  document.querySelectorAll("[data-delete-trip]").forEach((element) => element.addEventListener("click", () => { writeTrips(readTrips().filter((trip) => trip.id !== element.dataset.deleteTrip)); render(); showToast(t("trip.deletedToast")); }));
  document.querySelectorAll("[data-view-trip]").forEach((element) => element.addEventListener("click", () => { const cloud = state.cloudTrips.find((item) => item.id === element.dataset.viewTrip); if (cloud?.plan) { state.generatedPlan = cloud.plan; state.generatedInput = cloud.plan.trip; localStorage.setItem("dd-tribu-generated-plan", JSON.stringify(cloud.plan)); navigate("/trip-result"); return; } const trip = readTrips().find((item) => item.id === element.dataset.viewTrip); if (!trip) return; state.submittedTrip = trip; state.quickDraft = { departure: trip.departure, destination: trip.destination, days: trip.days }; navigate("/"); }));
  document.querySelectorAll("[data-idea]").forEach((element) => element.addEventListener("click", () => { const destination = ["台北 · Taipei", "京都 · Kyoto", "沖繩 · Okinawa", "首爾 · Seoul"][Number(element.dataset.idea)]; state.quickDraft.destination = destination; state.planningMode = "quick"; navigate("/"); }));
  if (state.route === "/trip-result") bindResultEvents({ state, render, navigate, showToast, t });
  void bindAuthEvents();
}

window.addEventListener("popstate", () => { state.route = normalizeRoute(window.location.pathname); state.menuOpen = false; render(); });

(async function start() {
  await initAuth();
  applyAntiDebugPreference();
  await loadLocale();
  await refreshAccount();
  if (localStorage.getItem("dd-admin-token")) { try { state.adminData = await authFetch("/api/admin"); } catch { localStorage.removeItem("dd-admin-token"); } }
  render();
})();
