# AGENTS.md — TripPocket 專案開發規範

本檔案為 AI Coding Agent（含 Antigravity）在 `trippocket` 專案中的通用規則與開發指引。

## 1. 專案總覽與常駐文件
本專案為專為 **iPhone Safari PWA** 設計的個人極簡旅行規劃應用，旨在取代 iPhone 備忘錄的旅遊筆記：一趟一頁、結構固定、**預設瀏覽鎖定防誤觸**、支援完整離線閱讀，並透過 Vercel + Supabase 達成跨裝置（電腦編輯、手機離線看）同步。

開發與修改前，請優先參閱以下常駐文件：
- [design.json](./design.json)：設計 Token 與元件色票基準（可供程式與設計工具直接讀取）
- [STYLE.md](./STYLE.md)：Editorial Quiet-Luxury 視覺規範
- [docs/prd.md](./docs/prd.md)：功能需求規格、資料模型、非目標項目與驗收標準
- [docs/architecture.md](./docs/architecture.md)：免費服務選型、非 LLM 架構、資料流、DB Schema 與驗證機制
- [docs/design-system.md](./docs/design-system.md)：色彩 Tokens、分類 Tag 色票、三字體系統與手機手勢規範
- [docs/tasks.md](./docs/tasks.md)：開發階段與任務進度追蹤

## 2. 技術棧與環境規範
- **前端**：React + Vite + TypeScript + Tailwind CSS（搭配 `vite-plugin-pwa`）
- **後端代理 (BFF)**：Vercel Serverless Functions（位於 `/api/*`，處理驗證、同步與 `/api/og` 預覽圖抓取）
- **資料庫**：Supabase Free Tier（Postgres，儲存旅程、分頁、行程、清單、備註與行李）
- **本地快取**：瀏覽器 IndexedDB（Local-First 架構，確保離線可完整瀏覽與 < 100ms 秒開）
- **目標平台**：專注 iPhone Safari PWA（`display: standalone`、`safe-area-inset`、`100dvh`、防誤觸瀏覽模式）。

## 3. 核心開發原則：「零 LLM」與「防誤觸瀏覽優先」
1. **100% 非 LLM 架構**：
   - 本專案完全不依賴任何付費或免費 LLM API、不接付費 Google Maps API。
   - 地點預覽圖透過 `/api/og` 抓取目標連結的 `og:image` 並快取於資料庫，抓不到即顯示素色地點佔位圖示（不使用假照片）。
2. **瀏覽與編輯嚴格分離**：
   - 預設為**瀏覽模式**：所有文字不可編輯、點擊文字不會跳出鍵盤，僅「勾選框」、「群組收合/展開」、「日期 chips / 左右滑」、「地點連結」可互動。
   - 必須明確點擊「編輯」切換至**編輯模式**，才可新增、修改、排序、標記螢光色或刪除項目。
3. **極簡欄位紀律**：
   - 行程編輯表單僅保留：開始時間、結束時間（選填）、類型、內容、備註、地點名稱、連結。
   - **禁止**在編輯表單加入評分、評論數、類型、地址或「深夜跨夜」勾選欄位。
   - 嚴格不實作分享功能（無分享鍵、無公開頁、無朋友版）。

## 4. 設計與 UI 紀律
- 嚴格遵守 [docs/design-system.md](./docs/design-system.md) 與 [design.json](./design.json)：
  - 底色 `#f5f4f2`（Cool Porcelain）、卡片 `#ffffff`、備註塊 `#efefec`、主字 `#17161a`、次要字 `#6b6a72`、分隔線 `#e3e1dd`。
  - **單一品牌強調色**：`#8a2233`（Oxblood）僅用於分頁底線、主 CTA、編輯模式指示與 Eyebrow 標籤。
  - **行程類型 Tag**：淡底配深色字＋小 Lucide icon，不用灰底、不用彩色 emoji。
  - **三字體系統**：`Newsreader`（旅程標題）、`Inter` + `PingFang TC`（UI 內文）、`Space Mono`（四位數時間、日期、Eyebrow、打包進度）。
  - **禁止事項**：不使用漸層、不使用發光特效、不加入廣告。

## 5. 安全與金鑰規範
- **金鑰保護**：`SUPABASE_SERVICE_ROLE_KEY`、`APP_ACCESS_KEY`、`GOOGLE_CLIENT_SECRET`、`AUTH_JWT_SECRET` 等僅能存於 Vercel 環境變數與 `/api/*` Serverless Functions 中，嚴禁寫入前端程式碼或提交至 Git。
- **單人存取鎖**：所有 `/api/*` 端點（除登入驗證與 `/api/health` 外）皆須驗證使用者 Session（Google OAuth `ALLOWED_EMAILS` 白名單或 `APP_ACCESS_KEY` Passcode + `HttpOnly` JWT Cookie）。

## 6. Git 與工作流程規範
- **Conventional Commits**：所有 commit 訊息須遵循 Conventional Commits 格式（如 `docs: ...`、`feat: ...`、`fix: ...`、`chore: ...`）。
- **進度同步**：每完成一個實作階段或重要任務，須同步更新 [docs/tasks.md](./docs/tasks.md) 中的勾選狀態。
