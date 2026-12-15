import React, { useEffect, useState } from 'react';
import { MessageSquarePlus, Send, X } from 'lucide-react';
import type { TripComment } from '../types/travel';
import { useVisualViewportModal } from '../hooks/useVisualViewportModal';

interface CommentThreadModalProps<T extends 'day' | 'entry' | 'section' = 'day' | 'entry' | 'section'> {
  open: boolean;
  targetType: T;
  targetId: string;
  targetLabel: string;
  comments: TripComment[];
  commentMode?: boolean;
  canReply?: boolean;
  canDeleteComments?: boolean;
  onClose: () => void;
  onAddComment?: (
    targetType: T,
    targetId: string,
    author: string,
    text: string,
  ) => void;
  onDeleteComment?: (commentId: string) => void;
}

function formatCommentTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${min}`;
}

export function CommentThreadModal<T extends 'day' | 'entry' | 'section'>({
  open,
  targetType,
  targetId,
  targetLabel,
  comments,
  commentMode = false,
  canReply = false,
  canDeleteComments = false,
  onClose,
  onAddComment,
  onDeleteComment,
}: CommentThreadModalProps<T>) {
  const [author, setAuthor] = useState('');
  const [text, setText] = useState('');
  const [composing, setComposing] = useState(false);
  const modalVp = useVisualViewportModal(open);

  const threadComments = comments.filter(
    (c) => c.targetType === targetType && c.targetId === targetId,
  );

  useEffect(() => {
    if (!open) return;
    try {
      setAuthor(localStorage.getItem('tp_comment_author') || '');
    } catch {
      // ignore
    }
    setText('');
    setComposing(commentMode || threadComments.length === 0);
  }, [open, targetType, targetId, commentMode, threadComments.length]);

  if (!open) return null;

  const canSend = Boolean(author.trim() && text.trim());
  const showComposer = Boolean(canReply && onAddComment && composing);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend || !onAddComment) return;
    const cleanAuthor = author.trim();
    const cleanText = text.trim();
    try {
      localStorage.setItem('tp_comment_author', cleanAuthor);
    } catch {
      // ignore
    }
    onAddComment(targetType, targetId, cleanAuthor, cleanText);
    setText('');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/35 sm:items-center sm:p-4"
      style={modalVp.overlayStyle}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onFocusCapture={modalVp.onFocusCapture}
        className={`shadow-embedded flex max-h-[82dvh] w-full max-w-sm flex-col rounded-t-2xl bg-white sm:rounded-2xl ${
          modalVp.keyboardOpen ? '' : 'safe-bottom'
        }`}
        style={modalVp.sheetStyle}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[#e3e1dd] px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="font-serif-display text-base font-medium text-[#17161a]">
              {threadComments.length > 0 ? `留言 (${threadComments.length})` : '新增留言'}
            </h3>
            <p className="mt-0.5 truncate text-xs text-[#6b6a72]">針對：{targetLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="shrink-0 rounded-lg p-1 text-[#6b6a72] hover:bg-[#f5f4f2] hover:text-[#17161a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Thread List */}
        {threadComments.length > 0 && (
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-3.5">
            {threadComments.map((c) => (
              <div
                key={c.id}
                className="flex items-start justify-between gap-2 rounded-xl bg-[#f9f8f6] px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#8a2233]">{c.author}</span>
                    {c.createdAt && (
                      <span className="font-mono-tech text-[10px] text-[#6b6a72]">
                        {formatCommentTime(c.createdAt)}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#17161a]">
                    {c.text}
                  </p>
                </div>
                {canDeleteComments && onDeleteComment && (
                  <button
                    type="button"
                    title="移除留言"
                    onClick={() => onDeleteComment(c.id)}
                    className="shrink-0 rounded p-1 text-[#6b6a72] hover:bg-[#fcebf1] hover:text-[#8a2233]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Footer: Reading Mode Action OR Reply Composer */}
        {showComposer ? (
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#e3e1dd] px-5 py-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <label className="shrink-0 text-xs text-[#6b6a72]">暱{'\u200C'}稱</label>
              <input
                type="text"
                name="tp_cmt_alias"
                autoComplete="none"
                data-form-type="other"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="例如：阿明"
                className="min-w-0 flex-1 rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-2.5 py-1 text-xs focus:border-[#8a2233] focus:outline-none"
              />
            </div>
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                name="tp_cmt_msg"
                autoComplete="none"
                data-form-type="other"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  threadComments.length > 0 ? '加入討論...' : '寫下想說的話...'
                }
                className="min-w-0 flex-1 resize-none rounded-lg border border-[#e3e1dd] bg-[#f9f8f6] px-3 py-2 text-sm focus:border-[#8a2233] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!canSend}
                aria-label="送出留言"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  canSend
                    ? 'bg-[#8a2233] text-white'
                    : 'bg-[#efefec] text-[#6b6a72]/50'
                }`}
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        ) : (
          canReply &&
          onAddComment && (
            <div className="flex items-center justify-end border-t border-[#e3e1dd] px-5 py-3">
              <button
                type="button"
                onClick={() => setComposing(true)}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#8a2233] hover:bg-[#8a2233]/10"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                回覆留言
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};
