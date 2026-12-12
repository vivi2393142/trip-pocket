import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  CheckSquare,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Link2,
  List,
  ListOrdered,
  MessageSquarePlus,
  Quote,
  Strikethrough,
} from 'lucide-react';
import type { TripComment } from '../types/travel';
import { markdownToTiptapHtml, PAGE_TEMPLATES } from '../utils/pageMarkdown';
import { CommentThreadModal } from './CommentThreadModal';

export interface PageCopySource {
  id: string;
  label: string;
  content: string;
}

interface PageEditorViewProps {
  sectionKey: string;
  content: string;
  editMode: boolean;
  readOnly?: boolean;
  copySources?: PageCopySource[];
  comments?: TripComment[];
  showComments?: boolean;
  commentMode?: boolean;
  canComment?: boolean;
  canDeleteComments?: boolean;
  onChangeContent: (nextContent: string) => void;
  onAddComment?: (targetType: 'section', targetId: string, author: string, text: string) => void;
  onDeleteComment?: (commentId: string) => void;
}

async function compressImageToDataUrl(file: File, maxWidth = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.68));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

export const PageEditorView: React.FC<PageEditorViewProps> = ({
  sectionKey,
  content,
  editMode,
  readOnly = false,
  copySources = [],
  comments = [],
  showComments = true,
  commentMode = false,
  canComment = false,
  canDeleteComments = false,
  onChangeContent,
  onAddComment,
  onDeleteComment,
}) => {
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [linkModal, setLinkModal] = useState<{ label: string; url: string } | null>(null);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const latestSectionKeyRef = useRef(sectionKey);
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const onChangeContentRef = useRef(onChangeContent);
  onChangeContentRef.current = onChangeContent;
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);
  const [vvOffsetTop, setVvOffsetTop] = useState(0);

  useEffect(() => {
    if (!editMode || typeof window === 'undefined' || !window.visualViewport) {
      setVvOffsetTop(0);
      return;
    }
    const vv = window.visualViewport;
    const update = () => {
      const top = Math.max(0, Math.round(vv.offsetTop));
      setVvOffsetTop(top > 24 ? top : 0);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [editMode]);

  const htmlContent = markdownToTiptapHtml(content);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
        onReadOnlyChecked: (node, checked) => {
          if (readOnlyRef.current) return false;
          const ed = editorRef.current;
          if (!ed) return false;
          let targetPos: number | null = null;
          ed.state.doc.descendants((n, pos) => {
            if (n === node) {
              targetPos = pos;
              return false;
            }
            return true;
          });
          if (targetPos === null) return false;
          const tr = ed.state.tr.setNodeMarkup(targetPos, undefined, {
            ...node.attrs,
            checked,
          });
          ed.view.dispatch(tr);
          const html = ed.getHTML();
          const textOnly = ed.getText().trim();
          const hasImg = html.includes('<img');
          onChangeContentRef.current(textOnly || hasImg ? html : '');
          return true;
        },
      }),
      Highlight,
      Link.configure({
        openOnClick: true,
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      Image.configure({
        allowBase64: true,
      }),
    ],
    content: htmlContent,
    editable: editMode,
    editorProps: {
      attributes: {
        class: 'tiptap-doc',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      const textOnly = ed.getText().trim();
      const hasImg = html.includes('<img');
      onChangeContentRef.current(textOnly || hasImg ? html : '');
    },
  });
  editorRef.current = editor;

  // Sync editable state when toggling Browse <-> Edit
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editMode);
  }, [editor, editMode]);

  // Sync content when switching tabs or applying templates
  useEffect(() => {
    if (!editor) return;
    const isTabSwitch = latestSectionKeyRef.current !== sectionKey;
    latestSectionKeyRef.current = sectionKey;

    if (isTabSwitch || (!editor.isFocused && editor.getHTML() !== htmlContent)) {
      editor.commands.setContent(htmlContent || '', { emitUpdate: false });
    }
  }, [editor, sectionKey, htmlContent]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      editor.chain().focus().setImage({ src: dataUrl }).run();
    } catch {
      // ignore invalid image
    }
  };

  const openLinkDialog = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, ' ');
    const currentHref = (editor.getAttributes('link').href as string) || '';
    setLinkModal({ label: selectedText || '', url: currentHref || 'https://' });
  };

  const applyLink = () => {
    if (!editor || !linkModal) return;
    const url = linkModal.url.trim();
    if (!url || url === 'https://') {
      editor.chain().focus().unsetLink().run();
      setLinkModal(null);
      return;
    }
    const label = linkModal.label.trim();
    if (label) {
      editor
        .chain()
        .focus()
        .insertContent(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a> `)
        .run();
    } else {
      editor.chain().focus().setLink({ href: url }).run();
    }
    setLinkModal(null);
  };

  const toolbarBtn = (
    active: boolean,
    title: string,
    onClick: () => void,
    children: React.ReactNode,
  ) => (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      className={`flex h-7 w-7 items-center justify-center rounded-md text-[11px] transition-colors ${
        active
          ? 'bg-[#8a2233] text-white'
          : 'text-[#17161a] hover:bg-black/5'
      }`}
    >
      {children}
    </button>
  );

  const isEmpty = !content.trim();
  const sectionComments = comments.filter(
    (c) => c.targetType === 'section' && c.targetId === sectionKey,
  );

  return (
    <div
      className={`mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-3.5 pt-2.5 ${
        editMode ? 'overflow-hidden pb-3' : 'safe-bottom overflow-y-auto pb-20'
      }`}
    >
      {!editMode && showComments && (commentMode || sectionComments.length > 0) && (
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={() => setCommentModalOpen(true)}
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              commentMode
                ? sectionComments.length > 0
                  ? 'bg-[#8a2233] text-white'
                  : 'border border-[#8a2233]/40 bg-[#8a2233]/10 text-[#8a2233]'
                : 'border border-[#e3e1dd] bg-[#f9f8f6] text-[#6b6a72] hover:text-[#8a2233]'
            }`}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>{sectionComments.length > 0 ? `留言 (${sectionComments.length})` : '在此頁留言'}</span>
          </button>
        </div>
      )}
      {editMode ? (
        <div className="shadow-embedded flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white">
          {/* WYSIWYG Toolbar — frozen at top, and pinned via visualViewport when iOS keyboard pushes page */}
          {editor && vvOffsetTop > 0 && <div className="h-[76px] shrink-0" />}
          {editor && (
            <div
              style={
                vvOffsetTop > 0
                  ? {
                      position: 'fixed',
                      top: vvOffsetTop,
                      left: 0,
                      right: 0,
                      zIndex: 45,
                      paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
                    }
                  : undefined
              }
              className={`flex shrink-0 flex-wrap items-center gap-2 border-b border-[#e3e1dd] bg-white px-3 py-2.5 ${
                vvOffsetTop > 0 ? 'mx-auto max-w-2xl shadow-sm' : ''
              }`}
            >
              {/* Group 1: Headings */}
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#f5f4f2] p-0.5">
                {toolbarBtn(
                  editor.isActive('heading', { level: 1 }),
                  '大標題',
                  () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
                  <span className="font-semibold">H1</span>,
                )}
                {toolbarBtn(
                  editor.isActive('heading', { level: 2 }),
                  '中標題',
                  () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
                  <span className="font-semibold">H2</span>,
                )}
                {toolbarBtn(
                  editor.isActive('heading', { level: 3 }),
                  '小標題',
                  () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
                  <span className="font-semibold">H3</span>,
                )}
              </div>

              {/* Group 2: Text emphasis */}
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#f5f4f2] p-0.5">
                {toolbarBtn(
                  editor.isActive('bold'),
                  '粗體',
                  () => editor.chain().focus().toggleBold().run(),
                  <Bold className="h-3.5 w-3.5" />,
                )}
                {toolbarBtn(
                  editor.isActive('strike'),
                  '刪除線',
                  () => editor.chain().focus().toggleStrike().run(),
                  <Strikethrough className="h-3.5 w-3.5" />,
                )}
                {toolbarBtn(
                  editor.isActive('highlight'),
                  '標亮重點',
                  () => editor.chain().focus().toggleHighlight().run(),
                  <Highlighter className="h-3.5 w-3.5" />,
                )}
              </div>

              {/* Group 3: Task checklist & indent */}
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#f5f4f2] p-0.5">
                {toolbarBtn(
                  editor.isActive('taskList'),
                  '勾選清單',
                  () => editor.chain().focus().toggleTaskList().run(),
                  <CheckSquare className="h-3.5 w-3.5" />,
                )}
                {toolbarBtn(
                  false,
                  '縮排',
                  () => {
                    if (editor.isActive('taskItem')) {
                      editor.chain().focus().sinkListItem('taskItem').run();
                    } else {
                      editor.chain().focus().sinkListItem('listItem').run();
                    }
                  },
                  <IndentIncrease className="h-3.5 w-3.5" />,
                )}
                {toolbarBtn(
                  false,
                  '移回上層',
                  () => {
                    if (editor.isActive('taskItem')) {
                      editor.chain().focus().liftListItem('taskItem').run();
                    } else {
                      editor.chain().focus().liftListItem('listItem').run();
                    }
                  },
                  <IndentDecrease className="h-3.5 w-3.5" />,
                )}
              </div>

              {/* Group 4: Lists & Quote */}
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#f5f4f2] p-0.5">
                {toolbarBtn(
                  editor.isActive('bulletList'),
                  '項目符號列表',
                  () => editor.chain().focus().toggleBulletList().run(),
                  <List className="h-3.5 w-3.5" />,
                )}
                {toolbarBtn(
                  editor.isActive('orderedList'),
                  '編號列表',
                  () => editor.chain().focus().toggleOrderedList().run(),
                  <ListOrdered className="h-3.5 w-3.5" />,
                )}
                {toolbarBtn(
                  editor.isActive('blockquote'),
                  '區塊引言',
                  () => editor.chain().focus().toggleBlockquote().run(),
                  <Quote className="h-3.5 w-3.5" />,
                )}
              </div>

              {/* Group 5: Attachments */}
              <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#f5f4f2] p-0.5">
                {toolbarBtn(
                  editor.isActive('link'),
                  '插入連結',
                  openLinkDialog,
                  <Link2 className="h-3.5 w-3.5" />,
                )}
                {toolbarBtn(
                  false,
                  '插入圖片',
                  () => imageInputRef.current?.click(),
                  <ImagePlus className="h-3.5 w-3.5" />,
                )}
              </div>
            </div>
          )}

          <div
            className="safe-bottom min-h-0 flex-1 overflow-y-auto px-3 pb-24 pt-2.5"
            onClick={() => editor?.chain().focus().run()}
          >
            <EditorContent editor={editor} />
          </div>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImagePick}
          />

          {isEmpty && (
            <div className="mt-3 space-y-2.5 border-t border-[#e3e1dd] pt-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#6b6a72]">快速範本：</span>
                {PAGE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const tplHtml = markdownToTiptapHtml(tpl.content);
                      editor?.commands.setContent(tplHtml);
                      onChangeContent(tplHtml);
                    }}
                    className="rounded-md bg-[#f5f4f2] px-2.5 py-1 text-xs text-[#17161a] hover:bg-[#e3e1dd]"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              {copySources.length > 0 && (
                <select
                  value={selectedSourceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedSourceId(id);
                    const src = copySources.find((s) => s.id === id);
                    if (src) {
                      const resetHtml = markdownToTiptapHtml(src.content).replace(
                        /data-checked="true"/g,
                        'data-checked="false"',
                      );
                      editor?.commands.setContent(resetHtml);
                      onChangeContent(resetHtml);
                    }
                    setSelectedSourceId('');
                  }}
                  className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-2.5 py-1.5 text-xs text-[#17161a] focus:border-[#8a2233] focus:outline-none"
                >
                  <option value="">或從其他旅程複製內容...</option>
                  {copySources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
      ) : isEmpty ? (
        readOnly ? (
          <div className="rounded-xl border border-dashed border-[#e3e1dd] px-4 py-10 text-center text-sm text-[#6b6a72]">
            此分頁尚無內容
          </div>
        ) : (
        <div className="rounded-xl border border-dashed border-[#e3e1dd] px-4 py-7 text-center">
          <div className="flex flex-wrap justify-center gap-2">
            {PAGE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onChangeContent(markdownToTiptapHtml(tpl.content))}
                className="shadow-embedded rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-[#17161a]"
              >
                套用{tpl.label}
              </button>
            ))}
          </div>
          {copySources.length > 0 && (
            <div className="mx-auto mt-3 max-w-xs">
              <select
                value={selectedSourceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedSourceId(id);
                  const src = copySources.find((s) => s.id === id);
                  if (src) {
                    const resetHtml = markdownToTiptapHtml(src.content).replace(
                      /data-checked="true"/g,
                      'data-checked="false"',
                    );
                    onChangeContent(resetHtml);
                  }
                  setSelectedSourceId('');
                }}
                className="w-full rounded-lg border border-[#e3e1dd] bg-white px-2.5 py-1.5 text-xs text-[#17161a] focus:border-[#8a2233] focus:outline-none"
              >
                <option value="">或從其他旅程複製分頁...</option>
                {copySources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        )
      ) : (
        <div className={readOnly ? 'px-0.5 py-1 [&_input[type=checkbox]]:pointer-events-none' : 'px-0.5 py-1'}>
          <EditorContent editor={editor} />
        </div>
      )}

      {/* Quiet-Luxury Link Modal */}
      {linkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="shadow-embedded w-full max-w-xs rounded-xl bg-white p-5">
            <h3 className="font-serif-display text-lg font-medium text-[#17161a]">插入連結</h3>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">顯示文字（選填）</label>
                <input
                  type="text"
                  value={linkModal.label}
                  onChange={(e) => setLinkModal({ ...linkModal, label: e.target.value })}
                  placeholder="例如：官網時刻表"
                  className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-1.5 text-sm focus:border-[#8a2233] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">網址</label>
                <input
                  type="url"
                  value={linkModal.url}
                  onChange={(e) => setLinkModal({ ...linkModal, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-1.5 text-sm focus:border-[#8a2233] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkModal(null)}
                className="rounded-lg px-3 py-1.5 text-xs text-[#6b6a72] hover:bg-[#f5f4f2]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={applyLink}
                className="rounded-lg bg-[#8a2233] px-4 py-1.5 text-xs font-medium text-white"
              >
                確定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section Comment Thread Modal */}
      <CommentThreadModal
        open={commentModalOpen}
        targetType="section"
        targetId={sectionKey}
        targetLabel="此分頁"
        comments={comments}
        commentMode={commentMode}
        canReply={canComment}
        canDeleteComments={canDeleteComments}
        onClose={() => setCommentModalOpen(false)}
        onAddComment={onAddComment}
        onDeleteComment={onDeleteComment}
      />
    </div>
  );
};
