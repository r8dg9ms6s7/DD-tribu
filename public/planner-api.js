import { authFetch } from "./auth-client.js";

const COOLDOWN_KEY = "dd-tribu-generate-cooldown";
const COOLDOWN_MS = 180000;

const bilingual = (zh, en) => ({ zh, en });

export function getCooldownRemaining() {
  const last = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
  return Math.max(0, COOLDOWN_MS - (Date.now() - last));
}

export function formatCooldown(ms, locale = "zh") {
  const seconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (locale === "zh") return `${minutes} 分 ${String(remainder).padStart(2, "0")} 秒`;
  return `${minutes}m ${String(remainder).padStart(2, "0")}s`;
}

export function markGenerated() {
  localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
}

function valuePair(value, fallbackZh = "", fallbackEn = "") {
  if (value && typeof value === "object") return { zh: value.zh ?? fallbackZh, en: value.en ?? fallbackEn };
  return bilingual(value || fallbackZh, value || fallbackEn);
}

function makeSegment({ period, place, description, backup, cost, lat, lng }, localeText) {
  return {
    period,
    title: valuePair(localeText?.title, period === "morning" ? "早晨安排" : period === "afternoon" ? "午後安排" : "晚間安排", period === "morning" ? "Morning plan" : period === "afternoon" ? "Afternoon plan" : "Evening plan"),
    place: valuePair(place, "待補地點", "Place to be confirmed"),
    description: valuePair(description, "依照旅程節奏保留剛好的探索時間。", "Keep the exploration time aligned with your travel rhythm."),
    indoorBackup: valuePair(backup, "室內備案：附近的展館、咖啡館或市場。", "Indoor backup: a nearby museum, café or market."),
    cost: { amount: Number(cost?.amount || 0), currency: cost?.currency || "TWD" },
    lat: Number(lat) || null,
    lng: Number(lng) || null
  };
}

export function normalizePlan(raw, input = {}) {
  const source = raw || {};
  const destination = valuePair(source.trip?.destination || input.destination, input.destination || "目的地", input.destination || "Destination");
  const departure = valuePair(source.trip?.departure || input.departure, input.departure || "出發地", input.departure || "Departure");
  const days = Math.max(1, Number(source.trip?.days || input.days || source.days || 3));
  const defaultSegments = [
    { period: "morning", place: destination, description: bilingual("抵達後先從附近街區開始，讓身體跟上旅程。", "Start with the nearby neighbourhood and let your body settle into the trip."), backup: bilingual("室內備案：室內市場或在地展館。", "Indoor backup: an indoor market or local gallery."), cost: { amount: 350, currency: "TWD" }, lat: 25.033, lng: 121.5654 },
    { period: "afternoon", place: bilingual("城市散步與一間喜歡的咖啡廳", "A city walk and a café to linger in"), description: bilingual("把兩個相近的興趣點排在同一條路線，留下彈性。", "Pair two nearby interests on one route and keep room to adjust."), backup: bilingual("室內備案：書店、選物店或咖啡館。", "Indoor backup: a bookshop, design store or café."), cost: { amount: 500, currency: "TWD" }, lat: 25.0478, lng: 121.517 },
    { period: "evening", place: bilingual("在地晚餐與夜色散步", "Local dinner and an evening walk"), description: bilingual("用一頓舒服的晚餐收住今天，不必把行程塞滿。", "Close the day with a comfortable dinner instead of packing in another stop."), backup: bilingual("室內備案：商場美食街或小酒館。", "Indoor backup: a food hall or a small bistro."), cost: { amount: 650, currency: "TWD" }, lat: 25.033, lng: 121.5654 }
  ];
  const daySource = Array.isArray(source.days) ? source.days : [];
  const planDays = Array.from({ length: days }, (_, index) => {
    const day = daySource[index] || {};
    const rawSegments = Array.isArray(day.segments) && day.segments.length ? day.segments : defaultSegments;
    const segments = ["morning", "afternoon", "evening"].map((period, periodIndex) => {
      const match = rawSegments.find((item) => item.period === period) || rawSegments[periodIndex] || rawSegments[0];
      return makeSegment(match || {}, { title: match?.title, place: match?.place, description: match?.description, backup: match?.indoorBackup });
    });
    const total = segments.reduce((sum, item) => sum + Number(item.cost.amount || 0), 0);
    return {
      day: index + 1,
      title: valuePair(day.title, `第 ${index + 1} 天`, `Day ${index + 1}`),
      date: day.date || "",
      segments,
      dailyCost: { amount: Number(day.dailyCost?.amount || total), currency: day.dailyCost?.currency || "TWD" },
      conversation: Array.isArray(day.conversation) ? day.conversation.slice(0, 5).map((item) => ({ phrase: valuePair(item.phrase), pronunciation: item.pronunciation || "", use: valuePair(item.use) })) : []
    };
  });
  const packing = Array.isArray(source.packing) ? source.packing.slice(0, 12).map((item) => ({ item: valuePair(item.item || item), note: valuePair(item.note), checked: false })) : [
    { item: bilingual("護照與證件", "Passport and documents"), note: bilingual("出發前確認有效期限。", "Check validity before leaving."), checked: false },
    { item: bilingual("舒適鞋與輕便外套", "Comfortable shoes and a light layer"), note: bilingual("依照每日步行量準備。", "Pack for the walking rhythm."), checked: false },
    { item: bilingual("行動電源", "Power bank"), note: bilingual("讓地圖與翻譯隨時可用。", "Keep maps and translation ready."), checked: false }
  ];
  const flagship = source.flagship || {};
  return {
    schemaVersion: "dd-tribu-plan-v1",
    generatedAt: source.generatedAt || new Date().toISOString(),
    tier: source.tier || (input.flagshipRequested ? "flagship" : "free"),
    trip: {
      title: valuePair(source.trip?.title, `${destination.zh} 旅程`, `${destination.en} trip`),
      departure,
      destination,
      days,
      summary: valuePair(source.trip?.summary, "把交通、興趣與留白整理成舒服的旅程。", "A comfortable route shaped from transport, interests and breathing room.")
    },
    days: planDays,
    packing,
    flagship: {
      enabled: Boolean(input.flagshipRequested || source.tier === "flagship" || flagship.enabled),
      rainPlans: Array.isArray(flagship.rainPlans) ? flagship.rainPlans : planDays.map((day) => ({ day: day.day, backup: day.segments[0].indoorBackup })),
      expenses: Array.isArray(flagship.expenses) ? flagship.expenses : planDays.map((day) => ({ day: day.day, items: day.segments.map((segment) => ({ label: segment.place, amount: segment.cost.amount, currency: segment.cost.currency })), total: day.dailyCost })),
      conversations: Array.isArray(flagship.conversations) ? flagship.conversations.slice(0, 5) : [
        { phrase: bilingual("請問這個怎麼走？", "How do I get there?"), pronunciation: "Qǐng wèn zhè ge zěn me zǒu?", use: bilingual("問路", "Ask for directions") },
        { phrase: bilingual("請給我一份這個。", "One of these, please."), pronunciation: "Qǐng gěi wǒ yí fèn zhè ge.", use: bilingual("點餐", "Order food") },
        { phrase: bilingual("可以不要辣嗎？", "Could you make it not spicy?"), pronunciation: "Kě yǐ bú yào là ma?", use: bilingual("飲食需求", "Food preference") },
        { phrase: bilingual("請問幾點開始？", "What time does it start?"), pronunciation: "Qǐng wèn jǐ diǎn kāi shǐ?", use: bilingual("詢問時間", "Ask about time") },
        { phrase: bilingual("謝謝你的幫忙。", "Thank you for your help."), pronunciation: "Xiè xie nǐ de bāng máng.", use: bilingual("禮貌回應", "Polite reply") }
      ]
    }
  };
}

export function buildDemoPlan(input = {}) {
  return normalizePlan({
    tier: input.flagshipRequested ? "flagship" : "free",
    trip: { departure: input.departure, destination: input.destination, days: input.days },
    days: [],
    generatedAt: new Date().toISOString()
  }, input);
}

export async function requestPlan(input = {}) {
  const remaining = getCooldownRemaining();
  if (remaining > 0) {
    const error = new Error("cooldown");
    error.code = "cooldown";
    error.remaining = remaining;
    throw error;
  }
  const payload = await authFetch("/api/generate", { method: "POST", body: JSON.stringify({ ...input, requestedAt: new Date().toISOString() }) });
  const plan = normalizePlan(payload.plan, input);
  markGenerated();
  return plan;
}
