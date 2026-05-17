# apps/publisher

執行 `social-publisher` Skill 產出的 publish payload，把貼文實際發到 Threads / Instagram。

這是整個 AI 社媒自動發佈系統的「最後一哩」執行端：Skill 負責把內容轉成 JSON payload；本服務負責把 payload 餵進 Meta 官方 API、處理 carousel/reels 的多步流程、輪詢上傳狀態、回報結果。

## 技術棧

- Next.js 15（App Router）
- TypeScript + zod（payload schema 驗證）
- 純 fetch 呼叫 Threads API + Instagram Graph API（沒包 SDK，方便排錯）

## 快速開始

```bash
cd apps/publisher
npm install
cp .env.example .env.local
# 把 .env.local 裡的 token / user id 填好（取得方式見下方）

# 先用 dry-run 模式驗證 payload（不會真的發文）
DRY_RUN=true npm run publish:run -- examples/threads-image.json

# 真的發
npm run publish:run -- examples/threads-image.json

# 或開 Next.js dev server，用 HTTP POST
npm run dev
# 另一個 terminal：
curl -X POST http://localhost:3000/api/publish \
  -H "content-type: application/json" \
  -d @examples/threads-image.json
```

## 取得 token 與 user id

### Threads

1. 到 [Meta Developer Portal](https://developers.facebook.com) 建 App，類型選 Business
2. 啟用 Threads API product，申請 `threads_basic` + `threads_content_publish` 權限
3. 走完 OAuth 取得 short-lived token，換成 long-lived（60 天）
4. 取 user id：
   ```bash
   curl "https://graph.threads.net/v1.0/me?fields=id&access_token=$THREADS_TOKEN"
   ```

### Instagram

1. 同上的 Meta App，啟用 Instagram Graph API
2. IG 帳號必須是 Business / Creator 類型，並綁定一個 Facebook Page
3. 申請 `instagram_basic` + `instagram_content_publish` + `pages_show_list`
4. 取 ig_user_id：
   ```bash
   curl "https://graph.facebook.com/v21.0/me/accounts?access_token=$TOKEN"
   # 拿到 page_id 後：
   curl "https://graph.facebook.com/v21.0/$PAGE_ID?fields=instagram_business_account&access_token=$TOKEN"
   ```

## Payload schema

Schema 由 `src/lib/types.ts` 用 zod 定義，跟 `skills/social-publisher/SKILL.md` 的 Step 3 一致。

- `job_id`：每筆任務唯一識別
- `scheduled_at`：ISO 8601 含時區
- `approval`：人工審核狀態。`required=true` 且 `approved_at=null` 會被拒
- `targets[]`：每個元素一個平台，會被依序執行

範例見 `examples/`：
- `threads-image.json` — Threads 單張圖
- `ig-reels.json` — IG Reels
- `cross-post-carousel.json` — 同時發 Threads + IG carousel

## 路線圖

這個版本只做「跑得起來」的最小單元。下一步：

- [ ] DB（建議 Postgres + Drizzle）儲存 jobs、queue、發佈結果
- [ ] 排程器（建議 Cloudflare Cron Trigger 或 Vercel Cron）
- [ ] 多帳號管理（不同 brand / client 的 token）
- [ ] 重試策略落地（目前 SKILL.md 的 references/error-codes.md 寫了策略，但 worker 還沒實作）
- [ ] 半自動模式（小紅書 / 抖音的人工發佈包輸出 UI）
- [ ] 內容日曆 UI
- [ ] 數據回收（IG insights、Threads insights）

## 不會做的事

- 不包含 LLM 文案生成 — 那是 `script-writer` / `social-media` Skill 的工作
- 不包含 Canva / Higgsfield 等素材生成 — 那是 `marketing-materials` Skill 的工作
- 不對外暴露 publish 端點而沒加 auth — 部署到 production 前一定要加 API key / 簽章驗證
