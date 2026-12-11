import type {
  ChecklistItem,
  Day,
  Entry,
  EntryKind,
  NoteItem,
  PackingGroup,
  Section,
  Trip,
} from '../types/travel';

export const AI_IMPORT_PROMPT = `請把我這趟旅程整理成以下 Markdown 格式（方便我直接存成 .md 檔匯入 Trip Pocket），不要省略時間、備註與地點連結：

格式規範：
1. 第一行標題：# 《旅程名稱｜MM/DD～MM/DD》
2. 分頁標頭固定用中括號（可依需求增減）：
   - # [ TODOs ] （待辦清單，用 - [ ] 條列，可用 ### 小標題分組）
   - # [ 行程 ] （每日行程）
   - # [ 注意 ] （純文字注意事項）
3. 每天標題：## 📌 M/D (週) 當日主題
4. 單筆行程格式：<分類符號> <4位數時間(選填)> <內容>
   - 分類符號：✈ 航班、↘︎ 交通、⊗ 吃飯、✪ 景點／活動、⏾ 住宿
   - 時間格式：四位數 24 小時制（如 0930 或 0930-1120），無確定時間可省略
5. 單筆備註：緊接在該筆行程下一行用 > 備註內容（或 \`\`\` 多行區塊 \`\`\`）
6. 地點連結：緊接在該筆行程下方獨立一行 [地點名稱](https://...)

輸出範例：
\`\`\`markdown
# 《🇯🇵 東京五日行｜3/7～3/11》

# [ TODOs ]
- [ ] 確認護照效期
- [ ] 預訂機場快線車票

# [ 行程 ]
## 📌 3/7 (六) 台北 → 東京
✈ 0850-1255 BR198 TPE → NRT
> 訂位代號：ABC123，提前 2.5 小時到機場
↘︎ 1400-1500 成田特快 → 新宿
⏾ 1530 飯店 Check-in
[Hotel Shinjuku](https://maps.app.goo.gl/example)
⊗ 1830 晚餐：燒肉
> 已訂位 18:30，遲到超過 10 分鐘會取消

# [ 注意 ]
- 日本電壓 100V，雙孔扁插頭可直接使用
\`\`\`

請直接輸出完整的 Markdown 內容給我複製或下載成 .md 檔。`;

function uid(): string {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function detectKind(line: string): { kind: EntryKind; rest: string } {
  const cleaned = line.replace(/\*{2,}/g, '').trim();
  if (cleaned.startsWith('✈')) return { kind: 'flight', rest: cleaned.slice(1).trim() };
  if (cleaned.startsWith('↘︎') || cleaned.startsWith('↘')) return { kind: 'transport', rest: cleaned.replace(/^↘︎?/, '').trim() };
  if (cleaned.startsWith('⊗') || cleaned.startsWith('﹅')) return { kind: 'food', rest: cleaned.slice(1).trim() };
  if (cleaned.startsWith('✪')) return { kind: 'activity', rest: cleaned.slice(1).trim() };
  if (cleaned.startsWith('⏾')) return { kind: 'stay', rest: cleaned.slice(1).trim() };
  if (cleaned.startsWith('✔︎') || cleaned.startsWith('✔')) return { kind: 'confirmed', rest: cleaned.replace(/^✔︎?/, '').trim() };
  if (cleaned.startsWith('❤︎') || cleaned.startsWith('❤')) return { kind: 'wishlist', rest: cleaned.replace(/^❤︎?/, '').trim() };
  return { kind: 'activity', rest: cleaned };
}

function parseTimePrefix(text: string): { startTime: string; endTime: string; rest: string } {
  const match = text.match(/^(\d{4})(?:\s*[–-]\s*(\d{4}))?\s*(.*)$/);
  if (!match) return { startTime: '', endTime: '', rest: text };
  return {
    startTime: match[1],
    endTime: match[2] || '',
    rest: match[3].trim(),
  };
}

function parseMarkdownLink(line: string): { label: string; url: string } | null {
  const m = line.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
  if (m) return { label: m[1].trim(), url: m[2].trim() };
  if (/^https?:\/\/\S+$/.test(line.trim())) {
    return { label: line.trim(), url: line.trim() };
  }
  return null;
}

function extractInlineLink(text: string): { cleanText: string; linkUrl?: string } {
  const matches = [...text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g)];
  if (matches.length === 0) return { cleanText: text };
  if (matches.length === 1) {
    const m = matches[0];
    return { cleanText: text.replace(m[0], m[1]).trim(), linkUrl: m[2].trim() };
  }
  // Multiple inline links: keep markdown [label](url) so renderFormattedText renders each as clickable link
  return { cleanText: text };
}

export function parseAppleNotesMarkdown(rawMarkdown: string, sortOrder = 0): Trip {
  // Normalize Apple Notes U+2028 line separators and CRLF
  const lines = rawMarkdown
    .replace(/\u2028/g, '\n')
    .replace(/\r\n/g, '\n')
    .split('\n');

  let title = '匯入旅程';
  let datesLabel = '';
  const sections: Section[] = [];
  const checklistItems: ChecklistItem[] = [];
  const days: Day[] = [];
  const notes: NoteItem[] = [];
  const packingGroups: PackingGroup[] = [];

  type Mode = 'none' | 'itinerary' | 'checklist' | 'notes';
  let mode: Mode = 'none';
  let activeSectionKey = '';
  let currentDay: Day | null = null;
  let lastEntry: Entry | null = null;
  let lastChecklistParentId: string | null = null;
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];

  const ensureSection = (key: string, type: Section['type'], secTitle: string) => {
    if (!sections.some((s) => s.key === key)) {
      sections.push({
        id: uid(),
        key,
        type,
        title: secTitle,
        sortOrder: sections.length,
      });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Handle code block notes (``` ... ```)
    if (trimmed.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeBlockLines = [];
      } else {
        inCodeBlock = false;
        const noteContent = codeBlockLines.join('\n').trim();
        if (noteContent && lastEntry) {
          lastEntry.noteText = lastEntry.noteText
            ? `${lastEntry.noteText}\n${noteContent}`
            : noteContent;
        }
        codeBlockLines = [];
      }
      continue;
    }
    if (inCodeBlock) {
      codeBlockLines.push(rawLine.trimEnd());
      continue;
    }

    if (!trimmed) continue;

    // Trip Title: # 《...》
    if (i < 3 && trimmed.startsWith('#') && trimmed.includes('《')) {
      const cleanedTitle = trimmed.replace(/^#+\s*/, '').replace(/[《》]/g, '').trim();
      const parts = cleanedTitle.split(/[｜|]/);
      if (parts.length >= 2) {
        title = parts[0].trim();
        datesLabel = parts.slice(1).join(' ').trim();
      } else {
        const dateMatch = cleanedTitle.match(/(\d{1,2}\/\d{1,2}\s*[～~–-]\s*\d{1,2}\/\d{1,2})/);
        if (dateMatch) {
          datesLabel = dateMatch[1].replace(/\s+/g, '');
          title = cleanedTitle.replace(dateMatch[0], '').trim();
        } else {
          title = cleanedTitle;
        }
      }
      continue;
    }

    // Section headers: # [ TODOs ] / [ **注意事項** ] / # [ 行程 ] / # [ 購物清單 ] / # [ 行李 ]
    const secMatch = trimmed.match(/^(?:#+\s*)?\[\s*\*{0,2}([^\]]+?)\*{0,2}\s*\]$/);
    if (secMatch) {
      const secName = secMatch[1].trim();
      if (/行程/.test(secName)) {
        mode = 'itinerary';
        activeSectionKey = 'itinerary';
        ensureSection('itinerary', 'itinerary', '行程');
      } else if (/注意/.test(secName)) {
        mode = 'notes';
        activeSectionKey = 'notes';
        ensureSection('notes', 'notes', '注意');
      } else if (/行李/.test(secName)) {
        mode = 'checklist';
        activeSectionKey = 'packing';
        ensureSection('packing', 'checklist', '行李');
        lastChecklistParentId = null;
      } else {
        mode = 'checklist';
        const key = /todo/i.test(secName)
          ? 'todos'
          : /購物/.test(secName)
            ? 'shopping'
            : /想去/.test(secName)
              ? 'wishlist'
              : `sec-${sections.length + 1}`;
        const label = /todo/i.test(secName) ? '待辦' : secName;
        activeSectionKey = key;
        ensureSection(key, 'checklist', label);
        lastChecklistParentId = null;
      }
      continue;
    }

    // Itinerary Mode
    if (mode === 'itinerary') {
      // Day header: ## 📌 2/8 (一) ... or 📌 **12/13（日）...**
      if (trimmed.includes('📌')) {
        const cleanDay = trimmed.replace(/^#+\s*/, '').replace(/📌/g, '').replace(/\*\*/g, '').trim();
        const dayMatch = cleanDay.match(/^(\d{1,2}\/\d{1,2}\s*[（(][^)）]+[)）])\s*(.*)$/);
        currentDay = {
          id: uid(),
          label: dayMatch ? dayMatch[1].trim() : cleanDay,
          title: dayMatch ? dayMatch[2].trim() : '',
          sortOrder: days.length,
          entries: [],
        };
        days.push(currentDay);
        lastEntry = null;
        continue;
      }

      if (!currentDay) {
        currentDay = { id: uid(), label: 'Day 1', title: '', sortOrder: 0, entries: [] };
        days.push(currentDay);
      }

      // Blockquote note attached to lastEntry
      if (trimmed.startsWith('>') && lastEntry) {
        const q = trimmed.replace(/^>\s*/, '').trim();
        lastEntry.noteText = lastEntry.noteText ? `${lastEntry.noteText}\n${q}` : q;
        continue;
      }

      // Standalone link / place card attached to lastEntry
      const linkObj = parseMarkdownLink(trimmed);
      if (linkObj && lastEntry && !lastEntry.placeUrl) {
        lastEntry.placeName = linkObj.label === linkObj.url ? '地點連結' : linkObj.label;
        lastEntry.placeUrl = linkObj.url;
        continue;
      }

      // Normal itinerary entry
      const { kind, rest } = detectKind(trimmed);
      const { startTime, endTime, rest: contentText } = parseTimePrefix(rest);

      // Handle post-midnight late-night entry (e.g. 0200 appearing after 1700 on same day)
      let finalStartTime = startTime;
      let finalText = contentText || rest;
      if (
        startTime &&
        Number(startTime) < 500 &&
        currentDay.entries.some((e) => e.startTime && Number(e.startTime) >= 1200)
      ) {
        finalStartTime = '';
        finalText = `凌晨 ${startTime}（次日）${finalText}`;
      }

      const entry: Entry = {
        id: uid(),
        startTime: finalStartTime,
        endTime,
        kind,
        text: finalText,
        noteText: '',
        placeName: '',
        placeUrl: '',
        placeThumb: null,
        highlight: 'none',
        sortOrder: currentDay.entries.length,
      };
      currentDay.entries.push(entry);
      lastEntry = entry;
      continue;
    }

    // Notes Mode
    if (mode === 'notes') {
      const noteText = trimmed.replace(/^[*•-]\s+/, '').trim();
      if (noteText) {
        notes.push({
          id: uid(),
          text: noteText,
          highlight: 'none',
          sortOrder: notes.length,
        });
      }
      continue;
    }

    // Checklist Mode (TODOs, 行李, 購物清單, 想去還沒排)
    if (mode === 'checklist') {
      const isIndented = /^\s{2,}/.test(rawLine);
      const cbMatch = trimmed.match(/^-\s*\[([ xX])\]\s*(.+)$/);
      if (cbMatch) {
        const done = cbMatch[1].toLowerCase() === 'x';
        const { cleanText, linkUrl } = extractInlineLink(cbMatch[2].trim());
        const item: ChecklistItem = {
          id: uid(),
          sectionKey: activeSectionKey,
          parentId: isIndented ? lastChecklistParentId : null,
          depth: isIndented && lastChecklistParentId ? 1 : 0,
          text: cleanText,
          linkUrl,
          done,
          highlight: 'none',
          sortOrder: checklistItems.length,
        };
        checklistItems.push(item);
        if (!isIndented) {
          lastChecklistParentId = item.id;
        }
      } else if (!trimmed.startsWith('[')) {
        // Plain group heading like "預訂露營裝備" in 東京 gogo
        const { cleanText, linkUrl } = extractInlineLink(trimmed);
        const groupItem: ChecklistItem = {
          id: uid(),
          sectionKey: activeSectionKey,
          parentId: null,
          depth: 0,
          text: cleanText,
          linkUrl,
          done: false,
          isHeading: true,
          highlight: 'none',
          sortOrder: checklistItems.length,
        };
        checklistItems.push(groupItem);
        lastChecklistParentId = groupItem.id;
      }
    }
  }

  // Ensure itinerary & todos sections exist in standard order
  if (!sections.some((s) => s.type === 'itinerary')) {
    sections.unshift({ id: uid(), key: 'itinerary', type: 'itinerary', title: '行程', sortOrder: 0 });
  }
  // Put itinerary first
  sections.sort((a, b) => {
    if (a.type === 'itinerary' && b.type !== 'itinerary') return -1;
    if (b.type === 'itinerary' && a.type !== 'itinerary') return 1;
    return a.sortOrder - b.sortOrder;
  });

  return {
    id: uid(),
    title,
    datesLabel,
    sortOrder,
    updatedAt: new Date().toISOString(),
    sections,
    checklistItems,
    days,
    notes,
    packingGroups,
  };
}
