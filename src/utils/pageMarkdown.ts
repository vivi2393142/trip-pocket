import type { ChecklistItem, NoteItem, Trip } from '../types/travel';

export const PAGE_TEMPLATES: Array<{ id: string; label: string; content: string }> = [
  {
    id: 'todos',
    label: '待辦範本',
    content: [
      '### 行前預訂',
      '- [ ] 機票／車票',
      '- [ ] 住宿確認',
      '- [ ] 保險與網卡',
      '',
      '### 隨身確認',
      '- [ ] 護照／證件',
      '- [ ] 現金與信用卡',
    ].join('\n'),
  },
  {
    id: 'packing',
    label: '行李範本',
    content: [
      '### 證件與錢包',
      '- [ ] 護照／身分證',
      '- [ ] 信用卡／日幣／悠遊卡',
      '### 隨身用品',
      '- [ ] 手機／鑰匙／衛生紙',
      '- [ ] 行動電源／充電線',
      '### 衣物',
      '- [ ] 上衣／褲子／內衣褲／襪子',
      '- [ ] 外套／睡衣',
      '### 生活與藥品',
      '- [ ] 牙刷牙膏／保養品',
      '- [ ] 常備藥／OK繃',
    ].join('\n'),
  },
];

function formatChecklistLine(item: ChecklistItem, indent: string): string {
  const textWithLink = item.linkUrl ? `${item.text} ([連結](${item.linkUrl}))` : item.text;
  if (item.isHeading && indent === '') {
    return `### ${textWithLink}`;
  }
  const mark = item.done ? 'x' : ' ';
  return `${indent}- [${mark}] ${textWithLink}`;
}

export function sectionToMarkdown(trip: Trip, sectionKey: string): string {
  // Prefer unified note document if already saved for this sectionKey
  const sectionNotes = trip.notes.filter((n) => (n.sectionKey || 'notes') === sectionKey);
  const sectionChecklist = trip.checklistItems.filter((c) => c.sectionKey === sectionKey);

  if (sectionNotes.length > 0 && sectionChecklist.length === 0) {
    return sectionNotes.map((n) => n.text).join('\n');
  }

  if (sectionChecklist.length > 0) {
    const lines: string[] = [];
    const topItems = sectionChecklist.filter((c) => !c.parentId || c.depth === 0);
    for (const top of topItems) {
      lines.push(formatChecklistLine(top, ''));
      const children = sectionChecklist.filter((c) => c.parentId === top.id);
      for (const child of children) {
        lines.push(formatChecklistLine(child, '  '));
      }
    }
    return lines.join('\n');
  }

  // Fallback for legacy packingGroups
  if (sectionKey === 'packing' && trip.packingGroups.length > 0) {
    const lines: string[] = [];
    for (const g of trip.packingGroups) {
      lines.push(`### ${g.name}`);
      for (const item of g.items) {
        lines.push(`  - [${item.done ? 'x' : ' '}] ${item.text}`);
      }
    }
    return lines.join('\n');
  }

  return '';
}

export function getAllNoteTextForSection(notes: NoteItem[], sectionKey: string): string {
  return notes
    .filter((n) => (n.sectionKey || 'notes') === sectionKey)
    .map((n) => n.text)
    .join('\n');
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMdToHtml(raw: string): string {
  // Split out links, ==highlight==, ~~strike~~, **bold**
  const parts = raw.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\)|==[^=]+==|~~[^~]+~~|\*\*[^*]+\*\*)/g);
  return parts
    .map((part) => {
      const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        return `<a href="${escapeHtml(linkMatch[2])}" target="_blank" rel="noopener noreferrer">${escapeHtml(linkMatch[1])}</a>`;
      }
      if (part.startsWith('==') && part.endsWith('==') && part.length > 4) {
        return `<mark>${escapeHtml(part.slice(2, -2))}</mark>`;
      }
      if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
        return `<s>${escapeHtml(part.slice(2, -2))}</s>`;
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
      }
      // Also convert bare URLs inside plain segments
      return escapeHtml(part).replace(
        /(https?:\/\/[^\s<)]+)/g,
        '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>',
      );
    })
    .join('');
}

export function markdownToTiptapHtml(raw: string): string {
  const trimmedAll = raw.trim();
  if (!trimmedAll) return '';
  if (trimmedAll.startsWith('<')) return raw;

  const lines = raw.split('\n');
  const out: string[] = [];
  let inTaskList = false;
  let inNestedTaskList = false;
  let inBulletList = false;
  let inOrderedList = false;

  const closeLists = () => {
    if (inNestedTaskList) {
      out.push('</ul></li>');
      inNestedTaskList = false;
    }
    if (inTaskList) {
      out.push('</ul>');
      inTaskList = false;
    }
    if (inBulletList) {
      out.push('</ul>');
      inBulletList = false;
    }
    if (inOrderedList) {
      out.push('</ol>');
      inOrderedList = false;
    }
  };

  for (const line of lines) {
    const leadingSpaces = line.match(/^(\s*)/)?.[1].length || 0;
    const trimmed = line.trim();

    if (!trimmed) {
      closeLists();
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      closeLists();
      const level = hMatch[1].length;
      out.push(`<h${level}>${inlineMdToHtml(hMatch[2])}</h${level}>`);
      continue;
    }

    const cbMatch = trimmed.match(/^-\s*\[([ xX])\]\s*(.*)$/);
    if (cbMatch) {
      if (inBulletList) {
        out.push('</ul>');
        inBulletList = false;
      }
      if (inOrderedList) {
        out.push('</ol>');
        inOrderedList = false;
      }
      const checked = cbMatch[1].toLowerCase() === 'x';
      const isChild = leadingSpaces >= 2 && inTaskList;

      if (isChild) {
        if (!inNestedTaskList) {
          // Reopen previous </li> to nest child taskList inside it
          const last = out.pop();
          if (last && last.endsWith('</li>')) {
            out.push(last.slice(0, -5));
            out.push('<ul data-type="taskList">');
            inNestedTaskList = true;
          } else {
            if (last) out.push(last);
          }
        }
        out.push(
          `<li data-type="taskItem" data-checked="${checked}"><p>${inlineMdToHtml(cbMatch[2])}</p></li>`,
        );
      } else {
        if (inNestedTaskList) {
          out.push('</ul></li>');
          inNestedTaskList = false;
        }
        if (!inTaskList) {
          out.push('<ul data-type="taskList">');
          inTaskList = true;
        }
        out.push(
          `<li data-type="taskItem" data-checked="${checked}"><p>${inlineMdToHtml(cbMatch[2])}</p></li>`,
        );
      }
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (inTaskList || inNestedTaskList || inOrderedList) closeLists();
      if (!inBulletList) {
        out.push('<ul>');
        inBulletList = true;
      }
      out.push(`<li><p>${inlineMdToHtml(bulletMatch[1])}</p></li>`);
      continue;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      if (inTaskList || inNestedTaskList || inBulletList) closeLists();
      if (!inOrderedList) {
        out.push('<ol>');
        inOrderedList = true;
      }
      out.push(`<li><p>${inlineMdToHtml(orderedMatch[1])}</p></li>`);
      continue;
    }

    if (trimmed.startsWith('> ')) {
      closeLists();
      out.push(`<blockquote><p>${inlineMdToHtml(trimmed.slice(2))}</p></blockquote>`);
      continue;
    }

    closeLists();
    out.push(`<p>${inlineMdToHtml(trimmed)}</p>`);
  }

  closeLists();
  return out.join('');
}
