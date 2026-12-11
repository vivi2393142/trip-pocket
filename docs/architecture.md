# System Architecture — TripPocket

本文件定義 `trippocket` 的系統架構、免費服務選型（Zero-Cost Stack）、資料流、資料庫結構與單人驗證機制。

---

## 1. 技術選型與免費服務矩陣 (Zero-Cost Stack)

| 層級 | 選型方案 | 免費額度 / 限制 | 決策理由 |
| :--- | :--- | :--- | :--- |
| **託管與部署** | **Vercel (Hobby Plan)** | 100GB 流量 / 月、Serverless Functions | 單一平台託管靜態前端與 `/api/*` BFF，GitHub Push 自動部署，零維運。 |
| **前端框架** | **React + Vite + TypeScript + Tailwind CSS** | NT$ 0 | 輕量、手機首屏極快；搭配 `vite-plugin-pwa` 產出 iOS 獨立 App 與完整離線快取。 |
| **資料庫** | **Supabase (Free Tier)** | 500MB Postgres | 純文字與中繼資料（旅程、行程、清單、備註）體積極小，數百趟旅程仍遠低於 500MB 上限。 |
| **本地快取** | **瀏覽器 IndexedDB** | 視裝置空間 | Local-First 離線儲存，確保 < 100ms 秒開與無網路完整閱讀／打勾。 |
| **地點預覽圖** | **Vercel `/api/og` 代理** | 包含於 Vercel 免費額度 | 抓取連結 HTML 的 `og:image` meta tag 並存回 `placeThumb`，抓不到回傳 `null` 顯示素色圖示，**0 Maps API 費用**。 |
| **AI / LLM** | **無 (0 LLM)** | NT$ 0 | 本專案完全不需要 LLM，零 token 成本與零配額焦慮。 |

> [!NOTE]
> **Supabase Free Tier 休眠提醒**：Supabase 免費專案連續 7 天完全無請求會暫停（Pause）。可透過輕量 `/api/health` 定期喚醒（例如 GitHub Actions 每 5 天 ping 一次）維持常駐。

---

## 2. 零 LLM 架構矩陣

| 使用者動作 | 實際執行引擎 | 外部付費依賴 | 預估延遲 |
| :--- | :--- | :---: | :--- |
| 開啟 App 瀏覽旅程 | `IndexedDB` 本地快取 + 背景同步 | ❌ 無 | < 100ms |
| 切換旅程 / 分頁 / 日期滑動 | React 記憶體狀態 + 本地排序 | ❌ 無 | < 16ms |
| 打勾、收合、編輯儲存 | 立即寫入 `IndexedDB` + 佇列同步至 Supabase | ❌ 無 | 樂觀更新 < 10ms |
| 貼上地點連結抓預覽圖 | Vercel `/api/og` 擷取 `og:image`（僅於連結變更時觸發一次） | ❌ 無 | ~300–800ms |
| 離線閱讀與打勾 | Service Worker + `IndexedDB`（連網後自動補送變更） | ❌ 無 | < 100ms |

---

## 3. 系統架構與資料流 (Architecture & Data Flow)

```mermaid
flowchart LR
  PWA["iPhone Safari PWA<br/>(React + IndexedDB + Service Worker)"] -->|"1. 離線/秒開讀寫"| IDB["IndexedDB<br/>(Local-First Mirror & Sync Queue)"]
  PWA -->|"2. 連網同步 & 驗證"| BFF["Vercel Serverless Functions<br/>(/api/auth/*, /api/trips/*, /api/og)"]
  BFF -->|"3. CRUD 持久化"| Supa["Supabase Postgres<br/>(Free Tier)"]
  BFF -->|"4. 擷取一次 og:image"| Web["目標網頁 / Google Maps 短網址"]
```

### 離線優先同步策略 (Local-First Sync)
1. **讀取**：App 啟動先從 `IndexedDB` 立即渲染所有旅程資料（< 100ms）；若在線且已驗證，背景向 `/api/sync` 拉取最新狀態比對更新。
2. **寫入**：瀏覽模式打勾或編輯模式存檔時，先樂觀寫入 `IndexedDB` 並記錄待同步操作（Outbox Queue）；若在線則即時同步至 `/api/sync`，若離線則保留於佇列中待恢復連線後自動補送。

---

## 4. 資料庫模型 (Supabase Postgres)

採單一使用者個人筆記結構，透過旅程與關聯表儲存（或對應 `Trip`、`Section`、`ChecklistItem`、`Day`、`Entry`、`Note`、`PackingGroup`、`PackingItem`）：

```sql
create table trips (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  dates_label text not null default '',
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table sections (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  key text not null,
  type text not null check (type in ('itinerary', 'checklist', 'packing', 'notes')),
  title text not null,
  sort_order integer not null default 0,
  unique (trip_id, key)
);

create table checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  section_key text not null,
  parent_id uuid references checklist_items(id) on delete cascade,
  depth integer not null default 0,
  text text not null,
  link_url text,
  done boolean not null default false,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);

create table days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  label text not null,
  title text not null default '',
  sort_order integer not null default 0
);

create table entries (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references days(id) on delete cascade,
  start_time text not null default '',
  end_time text not null default '',
  kind text not null default 'activity',
  text text not null,
  note_text text not null default '',
  place_name text not null default '',
  place_url text not null default '',
  place_thumb text,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);

create table notes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  text text not null,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);

create table packing_groups (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0
);

create table packing_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references packing_groups(id) on delete cascade,
  parent_id uuid references packing_items(id) on delete cascade,
  depth integer not null default 0,
  text text not null,
  done boolean not null default false,
  highlight text not null default 'none' check (highlight in ('none', 'yellow', 'pink', 'green', 'blue')),
  sort_order integer not null default 0
);
```

---

## 5. 安全與單人存取鎖 (Auth Gate)
- **雙重驗證入口**：
  1. Google OAuth（驗證 Email 是否存在於 `ALLOWED_EMAILS` 環境變數白名單）。
  2. 備援 Passcode（比對 `APP_ACCESS_KEY`）。
- 驗證通過後由 `/api/auth/*` 簽發 `HttpOnly`、`Secure`、`SameSite=Lax` 的 JWT Cookie（使用 `AUTH_JWT_SECRET`）。
- 所有 `/api/sync`、`/api/trips/*`、`/api/og` 皆須驗證該 JWT Cookie。
- **離線寬容**：已登入並將資料快取於 `IndexedDB` 的裝置，在離線時仍可開啟 PWA 完整瀏覽與打勾，不因無法連線驗證而鎖死畫面。
