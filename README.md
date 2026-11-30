# DD Tribu（DD 旅步）

DD Tribu 是以靜態前端為核心的響應式智慧旅遊規劃網站，使用海洋藍 `#0EA5E9` 搭配陽光暖橘 `#F97316`，提供繁中與英文同步介面、快速排程、四步驟詳細客製、行程庫、點數中心、靈感探索、管理者後台、關於我們與隱私權政策。

## 技術與結構

- `public/index.html`：SPA 入口與基本 SEO 標記。
- `public/app.js`：History API 路由、共用導覽與頁尾、排程表單、localStorage、地點補全、生成流程與結果頁接入。
- `public/planner-api.js`：前端行程生成服務層、180 秒冷卻、雙語 JSON 正規化與未設定金鑰時的離線展示資料。
- `public/result-page.js`：雙語結果頁、Leaflet 路線地圖、打包清單、旗艦排程、海報、分享與匯出工具。
- `functions/api/generate.js`：Cloudflare Pages Function，使用 Gemini 結構化輸出生成 `zh`／`en` 雙語行程。
- `functions/api/config.js`、`account.js`、`trips.js`、`orders.js`、`admin.js`：Supabase 會員、雲端行程、純點數訂單、管理者與維護模式 API；所有角色、點數與管理操作在後端驗證。
- `functions/_lib/`：Supabase service-role 請求、會員 Token、管理者 HMAC session 與密碼雜湊工具。
- `supabase/schema.sql`：完整資料表、觸發器與 RLS 建表語法。
- `public/_headers`：CSP、HSTS、XSS／iframe／權限等安全標頭。
- `public/styles.css`：響應式視覺系統與元件樣式。
- `public/locales/zh.json`、`public/locales/en.json`：完整繁中／英文語言包；語言資料會快取到瀏覽器 localStorage。
- `public/manus-routes.json`：完整頁面路由清單。
- `public/_redirects`：Cloudflare Pages SPA fallback。
- `app.config.ts`：專案品牌 logo metadata。

## 本地執行

```bash
npm run dev
```

預覽服務會監聽 `3000`。靜態建置使用：

```bash
npm run build
```

建置輸出在 `dist/`，可直接指定給 Cloudflare Pages 的輸出目錄。

## Cloudflare Pages

Build command：`npm run build`。Build output directory：`dist`。本階段不使用常駐伺服器、資料庫或 Redis；地點查詢優先使用內建城市資料，無匹配時才以 350ms 防抖動呼叫 OpenStreetMap Photon 公開服務。

部署到 Cloudflare Pages 後，請在 Pages Project Settings → Variables and Secrets 設定 `GEMINI_API_KEY`。可選設定 `GEMINI_MODEL` 覆寫預設的 `gemini-2.5-flash`。`functions/api/generate.js` 會透過 Gemini `generateContent` 的 JSON schema 要求同時回傳繁中 `zh` 與英文 `en`，前端保存完整結果，因此結果頁或海報切換語言不會重複呼叫後端或扣點。

本地未設定金鑰時，`dev-server.mjs` 的 `/api/generate` 會回傳 JSON 503；前端會展示離線示範資料，避免把 SPA HTML 誤當成 API 回應。Gemini 結構化輸出的參考記錄放在 [`docs/gemini-integration-notes.md`](docs/gemini-integration-notes.md)。

Supabase 與 Cloudflare Pages 的完整設定、Google OAuth、RLS、安全邊界、不可省略的 `ADMIN_SESSION_SECRET`，以及首次 `admin/admin` 過渡後使用 salt + PBKDF2 儲存管理者密碼的說明，請參考 [`docs/supabase-cloudflare-setup.md`](docs/supabase-cloudflare-setup.md) 與 [`supabase/schema.sql`](supabase/schema.sql)。
