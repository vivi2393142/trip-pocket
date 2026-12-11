# Design System — Quiet-Luxury Editorial Travel Notebook

本設計規範源自 [STYLE.md](../STYLE.md) 與 [design.json](../design.json)，承襲 `my-closet` 與 `bus-tracker` 的 **Editorial-restraint, quiet-luxury** 美學，專為 **iPhone 單手瀏覽、零誤觸閱讀行程** 設計。

---

## 1. 核心視覺原則 (Visual Philosophy)

- **行程與地點才是主角，介面徹底安靜**：以冷瓷白底色（`#f5f4f2`）搭配純白卡片（`#ffffff`）與墨黑文字（`#17161a`），讓時間軸、備註塊與地點小卡保持高對比與清晰層次。
- **單一品牌強調色紀律**：全站 Chrome 僅使用一個飽和強調色 **Oxblood 深酒紅 `#8a2233`**（選中分頁底線、選中日期 chip 指示、主要 CTA、編輯模式切換鈕）。
- **零干擾元素**：不使用漸層（No gradients）、不使用發光特效（No glow）、不使用彩色 emoji 充當介面圖示。

---

## 2. 色彩系統 (Color Tokens)

### 基礎色票
| Token 名稱 | 色碼 | 用途說明 |
| :--- | :--- | :--- |
| `--bg-ground` | `#f5f4f2` | **Cool Porcelain Off-White**，全站主背景。 |
| `--bg-surface` | `#ffffff` | 卡片、地點小卡、Bottom Sheet、編輯表單底板。 |
| `--bg-note` | `#efefec` | 備註塊背景（搭配左側 `3px` `#c9c6bf` 引用線條與微內縮）。 |
| `--ink-primary` | `#17161a` | **Near-Black**，旅程標題、行程內容、待辦文字。 |
| `--ink-muted` | `#6b6a72` | 次要資訊（日期範圍、網域名稱、副標題、已勾選淡化文字）。 |
| `--border-hairline` | `#e3e1dd` | `1px` / `0.5px` 細緻分隔線與輸入框邊線。 |
| `--accent-oxblood` | `#8a2233` | **唯一品牌強調色**：選中分頁底線、主 CTA、編輯鈕高亮。 |

### 行程類型 Tag 色票（淡底配深色字＋小 Lucide Icon）
不使用灰底、不使用彩色 emoji，保持柔和且一眼可辨的分類色：

| 類型 (`kind`) | 中文 | 背景色 | 文字/Icon 色 | Lucide Icon |
| :--- | :--- | :--- | :--- | :--- |
| `transport` | 交通 | `#e8f0fa` | `#1e4b82` | `TrainFront` |
| `flight` | 飛機 | `#eaecfc` | `#2e358f` | `Plane` |
| `food` | 吃飯 | `#fdf0e4` | `#924212` | `Utensils` |
| `activity` | 活動 | `#e7f4ea` | `#1d5e34` | `Compass` |
| `stay` | 住宿 | `#f2ecfa` | `#552d85` | `BedDouble` |
| `confirmed` | 已確認 | `#e3f5f3` | `#135d58` | `CheckCircle2` |
| `wishlist` | 想去 | `#fcebf1` | `#8d244b` | `Heart` |

### 四色螢光標記 (Highlights)
類似 Apple Notes 螢光筆，編輯模式選色、瀏覽模式直接顯示柔和底色：
- `none`: `transparent`
- `yellow`: `#fef7d6`（邊框 `#f3df8a`）
- `pink`: `#fce9f0`（邊框 `#f2bdd2`）
- `green`: `#e8f5e9`（邊框 `#b5dfc0`）
- `blue`: `#e8f2fc`（邊框 `#b7d6f5`）

---

## 3. 字體系統 (Three-Face Typography)

1. **Display Serif — `Newsreader`**
   - 用途：旅程大標題（如「武陵農場 追星露營」、「白馬滑雪」）、空白狀態標題。
   - 風格：Medium (`500`)、字距 `-0.02em`。
2. **Grotesk Sans — `Inter` + `PingFang TC`**
   - 用途：行程短句、備註塊、待辦事項、行李清單、編輯表單與分頁標籤。
3. **Monospace — `Space Mono`**
   - 用途：**嚴格限定**於四位數時間（`0605–0713`、`1500`）、日期 chips、大寫 Eyebrow 微標籤與行李打包進度（`4/10`）。

---

## 4. 形狀、元件與陰影語言

- **圓角**：膠囊按鈕 `8px`（`rounded-lg`）、卡片與地點小卡 `12px`（`rounded-xl`）、日期 chips `9999px`。
- **Embedded UI 多層柔陰影**：
  ```css
  box-shadow:
    0 2px 3px -1px rgba(0, 0, 0, 0.08),
    0 0 0 0.5px rgba(23, 22, 26, 0.10),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  ```
- **備註塊 (Note Block)**：背景 `#efefec`、左側 `3px` 實線引用條、內縮 `12px`，條列短句清楚呈現。
- **地點小卡 (Place Mini-Card)**：白色卡片 + Embedded 陰影；左側固定正方形縮圖（`og:image` 或素色地點圖示佔位），右側顯示地點名稱與精簡網域（不顯示評分/評論數/地址）；整張可點擊開連結（僅名稱無連結時則不可點擊）。
- **PWA App Icon**：承襲 `my-closet/public/icon.svg` 風格——`#f5f4f2` 圓角底、`#e3e1dd` 細框線、`#17161a` 極簡幾何線條（折疊地圖 / 指南針標記）配單一 `#8a2233` 圓點。

---

## 5. iPhone PWA 佈局與手勢規範 (Mobile UX)

1. **Safe Area 與動態視窗**：
   - 頂部預留 `env(safe-area-inset-top)`，底部預留 `env(safe-area-inset-bottom)`。
   - 使用 `100dvh` 防止 iOS Safari 工具列伸縮造成畫面跳動。
2. **手勢衝突隔離**：
   - **分頁切換（行程 / 待辦 / 行李 / 注意）**：僅支援「點擊」切換，**禁用左右滑動切分頁**。
   - **行程切換日期**：於行程內容區偵測觸控手勢，僅在 `|deltaX| > 48px` 且 `|deltaX| > |deltaY| * 1.5` 時觸發（左滑下一天、右滑上一天），不阻擋正常的上下捲動；切換後頂部日期 chips 自動 `scrollIntoView` 至該日。
3. **防誤觸鎖定 (Browse Mode Lock)**：
   - 瀏覽模式下禁止任何 `input` / `textarea` 渲染，點擊文字無反應；只有勾選框、收合鈕、日期 chips 與地點小卡連結可操作。
   - 編輯模式下行程列完整顯示不截斷，點擊整行展開精簡表單，刪除鍵收進表單底部。
