import React, { useState } from 'react';
import { ChevronRight, MessageSquarePlus, X } from 'lucide-react';
import type { Trip, TripComment } from '../types/travel';
import { CommentThreadModal } from './CommentThreadModal';

interface CommentsBoardViewProps {
  trip: Trip;
  comments: TripComment[];
  canDeleteComments: boolean;
  onJumpToComment: (comment: TripComment) => void;
  onAddComment?: (
    targetType: 'day' | 'entry' | 'section',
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

export const CommentsBoardView: React.FC<CommentsBoardViewProps> = ({
  trip,
  comments,
  canDeleteComments,
  onJumpToComment,
  onAddComment,
  onDeleteComment,
}) => {
  const [replyTarget, setReplyTarget] = useState<{
    targetType: 'day' | 'entry' | 'section';
    targetId: string;
    targetLabel: string;
  } | null>(null);

  const resolveContextLabel = (c: TripComment): string => {
    if (c.targetType === 'section') {
      const sec = trip.sections.find((s) => s.key === c.targetId);
      return sec ? `分頁 · ${sec.title}` : '分頁留言';
    }
    if (c.targetType === 'day') {
      const day = trip.days.find((d) => d.id === c.targetId);
      return day ? `${day.label}${day.title ? ` · ${day.title}` : ''}` : '單日留言';
    }
    if (c.targetType === 'entry') {
      for (const d of trip.days) {
        const entry = d.entries.find((e) => e.id === c.targetId);
        if (entry) return `${d.label} · ${entry.text}`;
      }
      return '行程項目';
    }
    return '留言';
  };

  // Group comments into threads by (targetType, targetId)
  const threads: Array<{ key: string; anchor: TripComment; items: TripComment[] }> = [];
  const threadMap = new Map<string, { key: string; anchor: TripComment; items: TripComment[] }>();
  for (const c of comments) {
    const key = `${c.targetType}:${c.targetId}`;
    let group = threadMap.get(key);
    if (!group) {
      group = { key, anchor: c, items: [] };
      threadMap.set(key, group);
      threads.push(group);
    }
    group.items.push(c);
  }

  return (
    <div className="safe-bottom mx-auto min-h-0 w-full max-w-2xl flex-1 overflow-y-auto px-3.5 pb-20 pt-3">
      {threads.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#e3e1dd] px-4 py-10 text-center text-sm text-[#6b6a72]">
          {canDeleteComments
            ? '目前沒有留言'
            : '目前沒有留言，點擊右上角「留言」即可在各項目旁討論'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {threads.map((thread) => {
            const label = resolveContextLabel(thread.anchor);
            const tType = thread.anchor.targetType;
            const canOpenReply =
              Boolean(onAddComment) &&
              (tType === 'day' || tType === 'entry' || tType === 'section');

            return (
              <div
                key={thread.key}
                onClick={() => onJumpToComment(thread.anchor)}
                className="shadow-embedded cursor-pointer rounded-xl bg-white p-3.5 transition-transform active:scale-[0.99]"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate rounded bg-[#f5f4f2] px-2 py-0.5 text-[11px] font-medium text-[#6b6a72]">
                      {label}
                    </span>
                    {thread.items.length > 1 && (
                      <span className="font-mono-tech shrink-0 text-[10px] text-[#8a2233]">
                        {thread.items.length} 則討論
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {canOpenReply && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (tType === 'day' || tType === 'entry' || tType === 'section') {
                            setReplyTarget({
                              targetType: tType,
                              targetId: thread.anchor.targetId,
                              targetLabel: label,
                            });
                          }
                        }}
                        className="flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[#8a2233] hover:bg-[#8a2233]/10"
                      >
                        <MessageSquarePlus className="h-3 w-3" />
                        回覆
                      </button>
                    )}
                    <ChevronRight className="h-4 w-4 text-[#6b6a72]/60" />
                  </div>
                </div>

                <div className="space-y-2 border-l-2 border-[#e3e1dd] pl-2.5">
                  {thread.items.map((c) => (
                    <div key={c.id} className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#8a2233]">{c.author}</span>
                          {c.createdAt && (
                            <span className="font-mono-tech text-[10px] text-[#6b6a72]">
                              {formatCommentTime(c.createdAt)}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#17161a]">
                          {c.text}
                        </p>
                      </div>
                      {canDeleteComments && onDeleteComment && (
                        <button
                          type="button"
                          title="移除留言"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteComment(c.id);
                          }}
                          className="shrink-0 rounded-lg p-1 text-[#6b6a72] hover:bg-[#fcebf1] hover:text-[#8a2233]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {replyTarget && (
        <CommentThreadModal
          open={true}
          targetType={replyTarget.targetType}
          targetId={replyTarget.targetId}
          targetLabel={replyTarget.targetLabel}
          comments={comments}
          commentMode={true}
          canReply={Boolean(onAddComment)}
          canDeleteComments={canDeleteComments}
          onClose={() => setReplyTarget(null)}
          onAddComment={onAddComment}
          onDeleteComment={onDeleteComment}
        />
      )}
    </div>
  );
};
