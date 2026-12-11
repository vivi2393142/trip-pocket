# Tasks — TripPocket 開發任務追蹤

## Phase 0：規格與設計文件（已完成）
- [x] 確立「零 LLM / 零付費 Maps API / 瀏覽防誤觸 / 離線優先」架構
- [x] 建立 [design.json](../design.json)、[STYLE.md](../STYLE.md) 與 [AGENTS.md](../AGENTS.md)
- [x] 建立 [docs/prd.md](./prd.md)、[docs/architecture.md](./architecture.md)、[docs/design-system.md](./design-system.md)
- [x] 建立 GitHub 展示用 [README.md](../README.md)

---

## Phase 1：MVP — 專案骨架、PWA 與設計系統
- [x] 初始化 Vite + React + TypeScript + Tailwind CSS（`Newsreader`、`Inter`、`Space Mono`）
- [x] 設定 `vite-plugin-pwa`、iOS `apple-mobile-web-app-capable`、manifest 與 `safe-area-inset`
- [x] 製作 `my-closet` 風格的極簡 PWA SVG / PNG Icon（`public/icon.svg`、`pwa-192x192.png`、`pwa-512x512.png`、`apple-touch-icon.png`）
- [x] 實作單人存取鎖（`/api/auth/*`：Google OAuth `ALLOWED_EMAILS` 白名單 + `APP_ACCESS_KEY` Passcode + `HttpOnly` JWT Cookie）與 `/api/health`

## Phase 2：MVP — 資料層、離線快取與範例資料
- [x] 建立 Supabase Postgres Schema（`trips`、`sections`、`checklist_items`、`days`、`entries`、`notes`、`packing_groups`、`packing_items`）
- [x] 實作 `IndexedDB` Local-First 讀寫層與 Outbox 離線同步佇列（`/api/sync`）
- [x] 實作 Vercel `/api/og` Serverless Function（抓取連結 `og:image` 並快取至 `placeThumb`）
- [x] 建立「武陵 12/13–14」與「白馬 2/8–2/15」兩趟完整範例資料（含預設預載與一鍵清空／重載選項）

## Phase 3：MVP — 核心介面與互動實作
- [x] 實作頂部旅程下拉選單（新增、切換、改名、刪除旅程）＋「瀏覽 / 編輯」模式切換鎖
- [x] 實作分頁系統（行程 / 待辦 / 行李 / 注意 / 自訂分頁；點擊切換；核心分頁刪除二次確認）
- [x] 實作 `[ 行程 ]`：日期 chips、手機左右滑切日手勢、四位數時間排序（含 `凌晨 0200（12/14）` 排最後）、淡色分類 Tag、引用備註塊、地點小卡與極簡編輯表單
- [x] 實作 `[ 待辦 / 想去 / 購物 ]`：巢狀勾選清單、群組收合/展開、全部收合/展開、`==標亮==`、`~~刪除線~~`、附加連結
- [x] 實作 `[ 行李 ]`：分組收合、打包進度計數、從上一趟複製行李分組模板
- [x] 實作 `[ 注意事項 ]`：整趟獨立備註塊清單
- [x] 實作四色螢光標記（黃 / 粉紅 / 綠 / 藍 / 無）於編輯模式選色、瀏覽模式顯示

## Phase 4：驗收、部署與 Notion 維運交接
- [x] 依 PRD 驗收標準逐項測試（武陵 12/13–14、白馬 2/8–2/15、0200 流星雨排序、瀏覽鎖、四位數時間、離線 PWA）
- [x] 實作唯讀分享連結（`/?share=<token>`）與管理分頁「分享時隱藏」開關（`/api/share`）
- [x] 升級非行程分頁為 TipTap 所見即所得備忘錄編輯器、Bottom Sheet 編輯、自製四位數時間選擇器與自動 Light/Dark Mode
- [x] 初始化 Git 版本控制（`git init`）
- [x] 部署至 Vercel Hobby（Turso libSQL + Google OAuth 白名單 + LIFF 分享入口）並於 iPhone Safari 實機測試
- [ ] 補齊真實 iPhone 實機截圖至 `docs/screenshots/` 並更新 `README.md`
- [x] 建立 Notion `Side Project: TripPocket` 維運紀錄子頁（於 `Side Projects` 下），記錄線上網址、GitHub Repo、免費額度與自動扣款狀態（Vercel / Turso / Google OAuth）、控制台與停用步驟、環境變數名稱及省額度機制

---

## Phase 2 (Post-MVP)：旅伴互動與進階擴充
- [x] 唯讀分享頁「自由位置留言串」功能（Append-Only 留言掛載於天數、單筆行程或分頁旁，支援編輯者回覆與總覽跳轉）
- [x] 補齊 Google OAuth 白名單登入（`/api/auth/google.ts`、`/api/auth/callback.ts`）
- [ ] 編輯快照與版本紀錄（`trip_revisions`：每次「完成編輯」自動存檔，於旅程選單可檢視並還原指定版本）
- [ ] 多人共編擴充（依分享 Token 或旅伴白名單開放編輯權限，搭配項目級 / 欄位級樂觀鎖或即時合併，避免覆蓋衝突）
