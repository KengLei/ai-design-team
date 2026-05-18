# 🛒 OnePage Shop ｜ 一頁式購物網站範本

仿台灣 Facebook 廣告常見的一頁式商品銷售網站（如 seerq.io 等平台的典型版型），含完整前台銷售頁 + 訂單管理後台。

> ⚠️ 本專案為**示範用途**。實際上線銷售前，請先強化安全性（HTTPS、JWT、密碼雜湊）並串接真實金流 / 物流。
>
> 商品內容、評價、圖片皆為虛構，不代表任何真實產品。

---

## ✨ 功能總覽

### 前台 `/`
台灣一頁式購物網站的 14 個常見區塊，由上而下：

1. **頂部通知列** — 限時優惠提醒（可關閉）
2. **Hero 主視覺** — 商品大圖、Hook 標題、副標、CTA 按鈕
3. **痛點段** — 4 個圖示說明使用者的問題
4. **商品介紹** — 文字 + 引用見證
5. **商品特色** — 6 張 feature 卡片
6. **使用情境** — 3 步驟使用方法（左右交錯版型）
7. **規格表** — 成分、容量、產地等
8. **使用前後對比** — Before / After 並排
9. **客戶評價** — 6 則五星見證
10. **常見問題 FAQ** — 6 題可展開折疊
11. **限時優惠 + 倒數計時** — JS 即時倒數至每日 23:59:59
12. **訂購表單** — 姓名、電話、地址、數量、付款方式、配送方式、備註
13. **信任標章 Footer** — 鑑賞期、客服、版權
14. **浮動底部 CTA** — 滾動超過 hero 後黏底顯示

下單成功後自動跳轉到 `/thanks.html` 顯示訂單編號。

### 後台 `/admin/`
- **登入頁** — 帳密驗證，token 存 localStorage
- **訂單管理 Dashboard**
  - 統計卡片：總訂單數、今日訂單、累計營業額
  - 篩選：狀態（待處理 / 已出貨 / 已完成 / 已取消）+ 關鍵字搜尋
  - 訂單列表：直接於下拉切換狀態、點「詳情」看完整資料
  - **CSV 匯出**：下載完整訂單明細（UTF-8 BOM，Excel 可正常開啟）
  - 登出

---

## 🚀 安裝與啟動

需求：Node.js 18+

```bash
npm install
npm start
```

開啟瀏覽器：

- 前台：http://localhost:3000/
- 後台：http://localhost:3000/admin/
- 預設帳密：`admin` / `admin123`

> 想換 port、改帳密？設環境變數：
> ```bash
> PORT=8080 ADMIN_USER=myuser ADMIN_PASS=mypass node server.js
> ```

---

## 📁 檔案結構

```
.
├── package.json            # express 依賴
├── server.js               # Express API 伺服器
├── data/                   # 訂單檔（orders.json runtime 產生，已被 .gitignore）
└── public/                 # 全部前端靜態檔
    ├── index.html          # 一頁式銷售頁
    ├── thanks.html         # 訂購完成頁
    ├── css/
    │   ├── style.css
    │   └── admin.css
    ├── js/
    │   ├── main.js         # 倒數計時、FAQ、浮動 CTA、數量切換
    │   ├── order.js        # 訂單表單送出
    │   ├── admin-login.js  # 後台登入
    │   └── admin.js        # 後台訂單管理
    └── admin/
        ├── index.html      # 後台登入頁
        └── dashboard.html  # 訂單管理頁
```

---

## 🔌 API 一覽

| Method | Endpoint | 說明 |
|---|---|---|
| POST | `/api/orders` | 建立訂單（公開） |
| POST | `/api/admin/login` | 後台登入，回傳 token |
| GET | `/api/admin/orders?status=&keyword=` | 訂單列表 + 統計（需 token） |
| PATCH | `/api/admin/orders/:id` | 更新訂單狀態（需 token） |
| GET | `/api/admin/orders.csv` | 匯出 CSV（需 token） |

**驗證**：admin 端點需要 `Authorization: Bearer <token>` header。token 是 base64(`username:timestamp`)，12 小時後過期。

**訂單儲存**：`data/orders.json`，每次寫入時整檔讀寫（流量不大的單一商品頁完全夠用）。

---

## 🔒 安全注意事項（上線前必做）

目前實作為示範等級，**請勿直接拿來收真實訂單**。上線前至少要：

1. **HTTPS** — 用 nginx / Cloudflare / Caddy 加上 SSL 憑證
2. **真正的密碼雜湊** — 把 `ADMIN_PASS` 改成 bcrypt hash，server.js 改用 `bcrypt.compare`
3. **JWT 取代 base64 token** — 用 `jsonwebtoken` 套件
4. **rate limit** — 對 `/api/admin/login` 加 `express-rate-limit` 防爆破
5. **CSRF 防護** — 若改用 cookie session
6. **資料庫** — 訂單量上來後改 SQLite / PostgreSQL，不要繼續用 JSON 檔
7. **環境變數** — 把帳密放 `.env`（已在 `.gitignore` 排除）

---

## 🎨 客製化方向

| 想改什麼 | 改哪裡 |
|---|---|
| 商品名稱 / 圖片 / 文案 | `public/index.html`（裡面的文字都直接編輯） |
| 主色（紅色） | `public/css/style.css` 開頭的 `--primary` 變數 |
| 商品價格 / 折扣級距 | `server.js` 的 `PRODUCT` 物件 + `public/js/main.js` 的 `prices` |
| 商品圖（目前是 CSS 漸層 placeholder） | 把 `public/images/` 放真實圖片，改 `.product-image` CSS |
| 加更多區塊（影片、Instagram feed） | 在 `index.html` 對應位置插 `<section>` |
| Facebook Pixel / GA | 在 `index.html` 的 `<head>` 加追蹤碼 |

---

## 📄 授權

MIT License — 自由使用、修改。
