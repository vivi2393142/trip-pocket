import React, { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import StarterKit from '@tiptap/starter-kit';
import { Highlighter, Link2 } from 'lucide-react';
import { useVisualViewportModal } from '../hooks/useVisualViewportModal';
import { markdownToTiptapHtml } from '../utils/pageMarkdown';

interface NoteMiniEditorProps {
  entryId: string;
  value: string;
  onChange: (nextValue: string) => void;
}

export const NoteMiniEditor: React.FC<NoteMiniEditorProps> = ({
  entryId,
  value,
  onChange,
}) => {
  const [linkModal, setLinkModal] = useState<{ label: string; url: string } | null>(null);
  const linkModalVp = useVisualViewportModal(Boolean(linkModal));
  const htmlValue = markdownToTiptapHtml(value);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
      }),
      Highlight,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
    ],
    content: htmlValue,
    editorProps: {
      attributes: {
        class: 'tiptap-doc min-h-[68px] text-[13px] leading-relaxed focus:outline-none',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText().trim();
      onChange(text ? ed.getHTML() : '');
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (!editor.isFocused && editor.getHTML() !== htmlValue) {
      editor.commands.setContent(htmlValue || '', { emitUpdate: false });
    }
  }, [editor, entryId, htmlValue]);

  const openLinkDialog = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, ' ');
    const currentHref = (editor.getAttributes('link').href as string) || '';
    setLinkModal({ label: selectedText || '', url: currentHref });
  };

  const applyLink = () => {
    if (!editor || !linkModal) return;
    const url = linkModal.url.trim();
    if (!url) {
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

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="block text-xs text-[#6b6a72]">備註（選填）</label>
        {editor && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                editor.chain().focus().toggleHighlight().run();
              }}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] transition-colors ${
                editor.isActive('highlight')
                  ? 'bg-[#8a2233] text-white'
                  : 'bg-[#f5f4f2] text-[#17161a] hover:bg-[#e3e1dd]'
              }`}
            >
              <Highlighter className="h-3 w-3" />
              標亮
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                openLinkDialog();
              }}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] transition-colors ${
                editor.isActive('link')
                  ? 'bg-[#8a2233] text-white'
                  : 'bg-[#f5f4f2] text-[#17161a] hover:bg-[#e3e1dd]'
              }`}
            >
              <Link2 className="h-3 w-3" />
              連結
            </button>
          </div>
        )}
      </div>

      <div
        onClick={() => editor?.chain().focus().run()}
        className="rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2"
      >
        <EditorContent editor={editor} />
      </div>

      {linkModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4"
          style={linkModalVp.overlayStyle}
          onClick={() => setLinkModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onFocusCapture={linkModalVp.onFocusCapture}
            className="shadow-embedded flex max-h-[85dvh] w-full max-w-xs flex-col overflow-y-auto overscroll-contain rounded-xl bg-white p-5"
            style={linkModalVp.sheetStyle}
          >
            <h3 className="font-serif-display text-base font-medium text-[#17161a]">插入連結</h3>
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">顯{'\u200C'}示{'\u200C'}文{'\u200C'}字（選填）</label>
                <input
                  type="text"
                  name="tp_link_lbl_1"
                  autoComplete="none"
                  data-form-type="other"
                  value={linkModal.label}
                  onChange={(e) => setLinkModal({ ...linkModal, label: e.target.value })}
                  placeholder="例如：官方指南"
                  className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-1.5 text-sm focus:border-[#8a2233] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#6b6a72]">網{'\u200C'}址</label>
                <input
                  type="url"
                  name="tp_link_href_1"
                  autoComplete="none"
                  data-form-type="other"
                  value={linkModal.url}
                  onChange={(e) => setLinkModal({ ...linkModal, url: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-1.5 text-sm focus:border-[#8a2233] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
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
    </div>
  );
};
