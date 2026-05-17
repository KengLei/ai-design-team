# Threads API + Instagram Graph API — Publish 欄位對照

> 來源：Meta 官方文件。本檔記錄的是「發佈」相關欄位，不含 insights / 留言管理。
> 版本：Threads API v1.0、Instagram Graph API v21.0（2026 年最新公開版本）

---

## 帳號前置要求

### Threads
- Threads for Business 帳號（一般個人 Threads 帳號也可申請 Threads API access）
- 在 Meta Developer Portal 建立 App，啟用 Threads API product
- 取得 long-lived access token（60 天，可 refresh）
- 取得 `threads_user_id`：呼叫 `GET https://graph.threads.net/v1.0/me?fields=id`

### Instagram
- IG 帳號必須是 **Business** 或 **Creator** 類型
- 需綁定一個 Facebook Page
- Meta App 啟用 Instagram Graph API + 申請 `instagram_basic` + `instagram_content_publish` 權限
- 取得 `ig_user_id`：透過綁定的 FB Page 查 `instagram_business_account`
- Long-lived token 60 天，到期前 refresh

---

## Threads — Publish 端點

### POST /{threads_user_id}/threads（建立 container）

| 參數 | 必填 | 說明 |
|------|------|------|
| `media_type` | ✅ | `TEXT` / `IMAGE` / `VIDEO` / `CAROUSEL` |
| `text` | 條件 | TEXT 必填；IMAGE/VIDEO/CAROUSEL 選填 |
| `image_url` | 條件 | media_type=IMAGE 必填，必須是公開 URL |
| `video_url` | 條件 | media_type=VIDEO 必填，必須是公開 URL |
| `is_carousel_item` | 條件 | carousel item container 必填 = true |
| `children` | 條件 | media_type=CAROUSEL 必填，逗號分隔的 item container ID |
| `reply_to_id` | 選填 | 若是回覆某則貼文 |
| `reply_control` | 選填 | `everyone` / `accounts_you_follow` / `mentioned_only` |
| `quote_post_id` | 選填 | 引用轉發 |
| `access_token` | ✅ | |

回傳：`{ "id": "<container_id>" }`

### POST /{threads_user_id}/threads_publish（發佈）

| 參數 | 必填 | 說明 |
|------|------|------|
| `creation_id` | ✅ | 上一步拿到的 container ID |
| `access_token` | ✅ | |

**重要：** Threads 建議 container 建立後 **等 30 秒** 再 publish，給後端處理媒體時間。Carousel 影片則建議等更久（60 秒以上）。

回傳：`{ "id": "<media_id>" }`

---

## Instagram — Publish 端點

### POST /{ig_user_id}/media（建立 container）

**單張圖：**

| 參數 | 必填 | 說明 |
|------|------|------|
| `image_url` | ✅ | 公開 jpg/png URL |
| `caption` | 選填 | ≤ 2200 字、≤ 30 個 hashtag |
| `location_id` | 選填 | FB Page location ID |
| `user_tags` | 選填 | JSON 陣列，標記人物 |
| `access_token` | ✅ | |

**Reels：**

| 參數 | 必填 | 說明 |
|------|------|------|
| `media_type` | ✅ | `REELS` |
| `video_url` | ✅ | 公開 mp4 URL |
| `caption` | 選填 | 同上 |
| `share_to_feed` | 選填 | true = 同時出現在 Feed |
| `cover_url` | 選填 | 自訂封面圖 URL |
| `thumb_offset` | 選填 | 從影片第幾毫秒截封面（cover_url 未提供時） |
| `audio_name` | 選填 | 顯示的音樂名稱 |
| `access_token` | ✅ | |

**Stories：**

| 參數 | 必填 | 說明 |
|------|------|------|
| `media_type` | ✅ | `STORIES` |
| `image_url` 或 `video_url` | ✅ | 9:16 |
| `access_token` | ✅ | |

**Carousel item container：**

```
媒體類型 = IMAGE / VIDEO（不是 REELS）
is_carousel_item = true
+ image_url 或 video_url
```

**Carousel parent container：**

```
媒體類型 = CAROUSEL
children = "id1,id2,id3"  ← 2~10 個 item container ID
caption = "..."
```

### GET /{container_id}?fields=status_code（檢查處理狀態）

回傳 `status_code`：
- `IN_PROGRESS` → 還在處理，繼續 poll
- `FINISHED` → 可以 publish 了
- `ERROR` → 失敗，查 `status` 欄位看詳細訊息
- `PUBLISHED` → 已經發佈過了
- `EXPIRED` → container 超過 24 小時未 publish，作廢

**Poll 策略建議：**
- 圖片：通常 < 5 秒處理完，poll 一次就好
- Reels：30~120 秒，建議 5 秒一次、最多等 5 分鐘
- Carousel：每個 item 都要 FINISHED 才能 publish parent

### POST /{ig_user_id}/media_publish（發佈）

| 參數 | 必填 | 說明 |
|------|------|------|
| `creation_id` | ✅ | container ID |
| `access_token` | ✅ | |

回傳：`{ "id": "<ig_media_id>" }`

---

## 配額限制

### Threads
- 每個用戶 24 小時內 **最多 250 則** 貼文（含回覆）
- 單一 carousel = 1 則計算

### Instagram
- 每個 IG Business 帳號 24 小時內 **最多 50 則 API publish**（不含 Stories）
- Stories 不算入此配額但有自己的速率限制

---

## Token 管理

- 兩個平台的 long-lived token 都是 60 天有效
- 建議在到期前 7 天 refresh：
  - Threads：`GET https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=...`
  - IG：`GET https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&...`
- 建議在 DB 存 `token_expires_at`，每天 cron job 檢查

---

## 媒體 URL 要求（兩平台共通）

- 必須是 HTTPS
- 不能是 signed URL（會在 Meta 端 fetch 時失敗）
- 不能在 publish 前過期（建議至少給 24 小時 TTL）
- 不能要 cookie / auth header
- Content-Type 必須正確（image/jpeg、image/png、video/mp4）
- 建議放 Cloudflare R2 / S3 + CloudFront / Cloudinary
