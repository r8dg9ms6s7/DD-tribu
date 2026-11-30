# DD Tribu Supabase／Cloudflare Pages 部署教學

## 1. 建立 Supabase 專案

在 Supabase 建立免費專案後，開啟 SQL Editor，完整執行 [`supabase/schema.sql`](../supabase/schema.sql)。這會建立 `profiles`、`trips`、`topup_orders`、`app_settings`、`ad_slots` 與 `feature_rules`，並設定會員只能讀寫自己的行程與訂單；管理資料表不開放給 anon／authenticated，所有管理操作由 Cloudflare Pages Functions 使用 service role 執行。

Supabase Auth 請啟用 Email provider。若要使用 Google 一鍵登入，於 Authentication → Providers → Google 填入 Google Cloud OAuth client ID／secret，並把 Supabase callback URL 加入 Google Cloud 的 Authorized redirect URI。Site URL 設為正式 Cloudflare Pages 網址，Redirect URLs 至少加入正式網址與本地預覽網址。

## 2. Cloudflare Pages 環境變數

在 Pages Project Settings → Variables and Secrets 分別設定 Production 與 Preview 所需值：

| 變數 | 用途 | 秘密 |
|---|---|---|
| `SUPABASE_URL` | Supabase 專案網址，例如 `https://xxx.supabase.co` | 否 |
| `SUPABASE_ANON_KEY` | 前端 Supabase Auth 用的公開 anon key | 否（仍建議由 Functions 回傳） |
| `SUPABASE_SERVICE_ROLE_KEY` | Functions 讀寫管理資料與會員點數 | 是，絕不能放入 `public/` |
| `ADMIN_SESSION_SECRET` | 管理者登入 Token 的 HMAC 簽章秘密 | 是，請使用至少 32 位元組隨機值 |
| `ADMIN_PASSWORD_HASH` | 可選的初始 admin 密碼 SHA-256 雜湊 | 是 |
| `GEMINI_API_KEY` | 行程生成服務金鑰 | 是 |
| `GEMINI_MODEL` | 可選 Gemini 模型覆寫 | 否 |

建立一組初始管理者密碼雜湊可使用：

```bash
printf '%s' '請換成新的長密碼' | sha256sum
```

將輸出的 64 位元十六進位字串存為 `ADMIN_PASSWORD_HASH`。若未設定，後端只會暫時接受預設帳密 `admin`／`admin` 的伺服器端雜湊，第一次進入後台後必須立即改成至少 10 個字元的新密碼。密碼更新後會寫入 Supabase `app_settings`，不會回傳到瀏覽器。

## 3. 建置與部署

Cloudflare Pages 的 Build command 使用 `npm run build`，Build output directory 使用 `dist`。Pages Functions 位於專案根目錄的 `functions/`，不會被打包到 `dist`，Cloudflare 會在部署時自動辨識。`public/_headers` 會提供 CSP、HSTS、X-Frame-Options、Referrer Policy、Permissions Policy 與 API no-store 標頭。

部署後先測試 `/api/config` 是否回傳 Supabase URL 與 anon key，再測試 `/login` 的 Email 與 Google 登入。登入後在 `/pricing` 建立末五碼訂單，管理者以 `/login` 的管理者區塊登入，於 `/admin` 核准訂單；核准動作會在後端重新讀取訂單與會員點數，將會員升為 `vip` 並自動發放點數。

## 4. 資安邊界

前端的按鈕、localStorage 與防右鍵／F12 設定都不是安全邊界。真正的點數、角色、行程筆數上限、訂單核准、維護設定與管理操作均由 Pages Functions 驗證 Supabase Token 或管理者 HMAC Token 後執行。service role key 僅存在 Cloudflare 環境變數；不要把它放入前端、SQL、README 或 Git。

輸入值在前端顯示前會經過 HTML 轉義，後端也會驗證角色、數字範圍、訂單末五碼格式與行程資料型別。CSP 限制可載入的腳本與連線來源；正式建置是靜態複製流程，不產生 source map。管理者預設 `admin/admin` 僅是一次性過渡，首次登入必須修改；修改後由 Pages Function 產生隨機 salt 並以 PBKDF2 儲存，密碼不會出現在前端，且只在 HTTPS Functions 請求中傳輸。
