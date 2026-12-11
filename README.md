<div align="center">
  <img src="./public/icon.svg" alt="Trip Pocket Logo" width="72" height="72" />
  <h1>Trip Pocket</h1>
  <p>取代 iPhone 備忘錄的個人極簡旅行規劃 PWA — 瀏覽防誤觸、結構固定、離線可看</p>
</div>

---

## 功能特色

- **瀏覽與編輯嚴格分離**：預設為防誤觸瀏覽模式，僅可勾選清單與開啟地點連結；點擊「編輯」才進入編輯模式。
- **一趟一頁，精簡切換**：頂部下拉選單切換旅程（支援封存舊旅程），支援匯入 Markdown 備忘錄與 JSON 備份還原。
- **行程時間軸與手勢**：日期 chips 與手機左右滑動切換單日行程，四位數時間自動排序，附引用備註塊與 `og:image` 地點預覽小卡。
- **所見即所得彈性分頁**：除固定「行程」頁外，支援自由新增、排序與自訂分頁，內建 TipTap 富文本編輯器（待辦清單、行李範本、重點標色與連結）並可從其他旅程複製分頁。
- **唯讀分享與留言串**：可為單趟旅程產生免登入唯讀分享連結（可隱藏私人分頁），朋友可在各項目旁點擊留言串討論，擁有者可於總覽跳轉並管理留言。
- **離線優先 + 跨裝置同步**：IndexedDB 本地快取確保無網路秒開與完整閱讀，連網時自動與 Turso 雲端同步。

## iPhone 安裝與使用

1. 使用 iPhone Safari 開啟部署網址並透過 Google 帳號登入。
2. 點擊底部工具列「分享」→「加入主畫面」。
3. 從主畫面開啟即可享有全螢幕獨立 App 體驗與完整離線閱讀。

## Tech Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS, TipTap, `vite-plugin-pwa`, Lucide Icons
- **Local Cache**: IndexedDB (Local-First offline persistence)
- **Backend / BFF**: Vercel Serverless Functions (`/api/*`)
- **Database**: Turso (libSQL, auto-schema)
- **Auth**: Google OAuth (`ALLOWED_EMAILS` whitelist) + `APP_ACCESS_KEY` fallback + `HttpOnly` JWT Cookie

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Environment Variables

所有金鑰僅存於 `.env.local`（本地）與 Vercel Environment Variables（線上），絕不提交至 Git：

- `TURSO_DATABASE_URL` (required for cloud sync, Turso 資料庫連線網址 `libsql://...`)
- `TURSO_AUTH_TOKEN` (required for cloud sync, Turso Auth Token)
- `GOOGLE_CLIENT_ID` (optional, Google OAuth Client ID)
- `GOOGLE_CLIENT_SECRET` (optional, Google OAuth Client Secret)
- `ALLOWED_EMAILS` (optional, 允許登入的 Google Email 白名單，逗號分隔)
- `AUTH_JWT_SECRET` (required when auth is enabled, `HttpOnly` Session Cookie 簽章密鑰)
- `APP_ACCESS_KEY` (optional, 單人存取備援密碼)
