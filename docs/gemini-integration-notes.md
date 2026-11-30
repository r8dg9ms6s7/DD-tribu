# Gemini 結構化輸出整合備註

本階段 Cloudflare Pages Functions 使用 Gemini REST `generateContent`，從 `env.GEMINI_API_KEY` 讀取金鑰，模型可由 `env.GEMINI_MODEL` 指定，預設為 `gemini-2.5-flash`。

## 參考來源

- Gemini Structured outputs: https://ai.google.dev/gemini-api/docs/structured-output
- Gemini GenerateContent API: https://ai.google.dev/api/generate-content

## 專案實作重點

- `functions/api/generate.js` 使用 `generationConfig.responseMimeType = "application/json"` 與 `responseSchema`。
- 輸出必須包含 `zh` 與 `en` 雙語資料，前端在 `planner-api.js` 正規化後保存到 `localStorage`，切換語言不重新請求。
- Cloudflare Pages 必須設定 `GEMINI_API_KEY`；可選設定 `GEMINI_MODEL` 以切換相容模型。
- 本地開發未設定金鑰時，`dev-server.mjs` 會回傳 JSON 503，前端則展示離線示範資料，避免把 SPA HTML 誤當成 API 回應。
