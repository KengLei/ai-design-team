# 常見發佈錯誤碼與排除步驟

## Threads API

| Code / Message | 原因 | 排除步驟 |
|---|---|---|
| `OAuthException` 190 | access_token 失效 / 已被撤銷 | Refresh token；若 refresh 也失敗，請使用者重新授權 |
| `(#10) Application does not have permission` | App 沒申請 `threads_basic` / `threads_content_publish` | 到 Meta Developer Portal 補申請權限並通過審查 |
| `Media type doesn't match the URL content type` | image_url 回傳的不是圖片（常見：CDN 返回 HTML 錯誤頁） | 用 `curl -I` 確認 Content-Type；換 CDN 或上傳到新位置 |
| `Carousel must contain 2 to 20 items` | children 數量錯誤 | 檢查 children 陣列長度 |
| `Container is not ready for publishing` | 太快呼叫 publish | 等 30 秒以上再 publish；若是 carousel video，等 60 秒 |
| 429 Too Many Requests | 24h 內超過 250 則 | 暫停發佈，明天再來；或檢查是否有 bug 在重複發 |

---

## Instagram Graph API

| Code | Subcode | 含意 | 排除步驟 |
|---|---|---|---|
| 100 | - | Invalid parameter | 看訊息細節，通常是必填欄位漏了或型別錯 |
| 190 | - | Token 失效 | Refresh long-lived token |
| 200 | - | 缺權限 | 補申請 `instagram_content_publish` 並通過 Meta 審查 |
| 2207001 | - | 暫時性錯誤 | 可自動重試（exponential backoff，最多 3 次） |
| 2207003 | - | 上傳處理中 | container 還沒 FINISHED，繼續 poll |
| 2207020 | - | 上傳的媒體格式不支援 | 檢查影片編碼（H.264 + AAC）、解析度 |
| 2207026 | - | Media file failed to process | 多數是 video_url fetch 失敗或編碼問題；不要自動重試 |
| 2207028 | - | 超出每日發佈上限（50/24h） | 暫停發佈，等 24h 視窗滑過 |
| 2207032 | - | Caption 太長或 hashtag 過多 | 截短 / 砍 hashtag 到 30 以下 |
| 2207050 | - | Aspect ratio 不支援 | 圖片：建議 1:1 ~ 4:5；Reels：9:16 |
| 9004 | - | 該 IG 帳號未綁定 Facebook Page | 在 IG App → 設定 → 帳號 → 連接到 Facebook |

---

## 自動重試策略

```
if error in {2207001, 503, 504, network_timeout}:
    retry with exponential backoff: 30s, 60s, 120s; max 3 tries

elif error in {2207026, 2207020, 2207050, 100}:
    do NOT retry; surface to human

elif error in {190, 200, 9004}:
    do NOT retry; surface to human + 標記 token / 權限問題

elif error in {2207028, 429}:
    pause queue for this account; resume after 24h
```

---

## 偵錯時必看的東西

1. 完整 API response（不要只看 message，要看 `fbtrace_id` 才能上 Meta 那邊查）
2. 當下 access_token 的 scope（`GET /debug_token?input_token=...`）
3. Media URL 用 `curl -I` 的回應（Content-Type / Content-Length / status）
4. container 的 `status_code` + `status`（有時 publish 報錯是因為 container 早就 ERROR 了）
