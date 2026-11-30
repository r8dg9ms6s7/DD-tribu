# DD Tribu（DD 旅步）實作待辦

## 全站雙語與模組化路由
- [x] 建立模組化分頁架構與全站同步雙語（zh-TW / en），抽離共用 Navbar、Footer、AdSlot。
- [x] 完成獨立路由：首頁（/）、我的行程庫（/my-trips）、點數中心（/pricing）、靈感探索（/explore）、管理者後台（/admin）、關於我們（/about）、隱私權政策（/privacy）。
- [x] 建立完整中英文語言包（locales/zh.json、locales/en.json）並存入 localStorage；右上角繁中 / EN 切換時，全站所有分頁介面、選項、說明與幣別 100% 同步更換，包含 NT$ 99 / 10點 ↔ US$ 3.5 / 10 Credits。

## 核心排程與地點補全
- [x] 頂部提供「快速排程（預設）」與「逐步詳細客製（4步驟精靈）」切換器。
- [x] 免費開放（0 點）：快速排程（出發地、目的地、天數），以及逐步客製前 2 步（同行對象、交通方式、作息節奏、全開放興趣主題標籤：美食/咖啡廳/古蹟/自然/購物/溫泉/夜景）。
- [x] 點數功能（消耗 1 點）：逐步客製後 2 步（已訂飯店定位、頭尾班機時間、指定必去景點最多 5 個、避雷黑名單）。
- [x] 地點自動補全：內建台灣及全球熱門旅遊城市中英文對照資料；輸入文字秒跳相似選項；無匹配時以 350ms 防抖動查詢免費 OpenStreetMap Photon API 補全地點與座標。

## 首頁內容與廣告預留
- [x] 首頁表單下方提供 5 題常見問題手風琴與服務免責聲明。
- [x] 頁尾納入 /about 與 /privacy，符合 AdSense 規範。
- [x] 全站預留 5 個廣告位：頂部橫幅、表單下方、每日行程間、桌面版右側邊欄與下載彈窗內；管理者可控制開關、slot ID 與虛線佔位預覽。實際廣告供應商 script／金流仍需另行接入。

## 視覺與品質
- [x] 採海洋藍 #0EA5E9 搭配陽光暖橘 #F97316，響應式適配手機、平板與桌面。
- [x] 全站標題、按鈕、說明與頁面嚴禁出現「AI」字眼，改用「智慧排程」或「系統規劃」。
- [x] 管理者後台、點數中心、行程庫與靈感探索頁提供一致的前端展示體驗。

## Gemini 後端與行程結果
- [x] 建立 Cloudflare Pages Function `/api/generate`，從 `GEMINI_API_KEY` 串接 Gemini 結構化 JSON；支援可選 `GEMINI_MODEL`。
- [x] 前端加入 180 秒生成冷卻，並保存完整 `zh`／`en` 雙語結果；結果頁切換語言不重新生成。
- [x] 新增 `/trip-result` 結果頁：早／午／晚行程、Leaflet＋OpenStreetMap 路線圖、行前打包清單與純文字複製。
- [x] 完成旗艦排程解鎖、逐日花費、雨天室內備案、5 句實用會話、智慧微調與點數保存。
- [x] 完成一頁式海報、3 種免費版型、5 種通用主題、10+ 種高階版型、目的地主題、浮水印、圖片複製、Web Share 與 PNG 下載。
- [x] 完成 PDF 列印匯出與 `.ics` 行事曆匯出；本地未設定金鑰時提供離線展示資料與 503 JSON fallback。

## 上線前設定
- [ ] 在 Cloudflare Pages 專案設定 `GEMINI_API_KEY`；如需切換相容模型，再設定 `GEMINI_MODEL`。

## Supabase 會員與管理後台
- [x] 建立 Supabase schema：free／vip／admin 三級角色、點數、雲端行程、儲值訂單、廣告位、功能規則與維護設定。
- [x] 建立 RLS：會員只能讀取自己的 profile、行程與訂單；管理資料表不開放瀏覽器角色，交由 Pages Functions service role 執行。
- [x] 支援 Supabase Email 登入、Google OAuth 一鍵登入與會員 Token 驗證；free 最多雲端保存 3 筆，vip／admin 無限保存並隱藏廣告。
- [x] 建立純點數儲值中心：NT$ 99／10 點、NT$ 399／50 點，支援匯款末五碼／交易編號訂單審核。
- [x] 建立後端管理者帳密驗證、預設 admin／admin 伺服器端雜湊比對、首次登入修改密碼與 HMAC session。
- [x] 建立獨立 admin 後台：會員角色與點數、功能扣點／上限／冷卻、5 個廣告位、訂單核准發點、營收、維護公告與防右鍵／F12 開關。
- [x] 新增 CSP／HSTS／X-Frame-Options／Permissions Policy 安全標頭與前後端 HTML 輸入轉義。
- [ ] 上線前在 Supabase 執行 `supabase/schema.sql`，並在 Cloudflare Pages 設定 `SUPABASE_URL`、`SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`、至少 32 字元且不可使用固定 fallback 的 `ADMIN_SESSION_SECRET`，以及正式的 `ADMIN_PASSWORD_HASH`；首次 `admin/admin` 登入只能作一次性過渡，必須立即改成 salt + PBKDF2 密碼。
