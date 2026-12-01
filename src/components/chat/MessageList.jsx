import { useEffect, useMemo, useRef } from 'react';
import { MessageSquare } from 'lucide-react';
import { MessageBubble } from './MessageBubble';
import { MessageListSkeleton } from '../common/Skeleton';
import { EmptyState } from '../common/EmptyState';
import { formatDateSeparator, getDateKey } from '../../utils/formatters';

export function MessageList({
  conversation,
  messages,
  currentUid,
  canModerate,
  loading,
  loadingOlder,
  hasMore,
  error,
  searchQuery,
  onLoadOlder,
  onReply,
  onEdit,
  onDelete,
  onToggleReaction,
  onCopy,
  onReport,
}) {
  const containerRef = useRef(null);
  const bottomRef = useRef(null);
  const prevCountRef = useRef(0);
  const prevConvIdRef = useRef(null);

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (msg) =>
        !msg.isDeleted &&
        ((msg.text || '').toLowerCase().includes(q) ||
          (msg.senderName || '').toLowerCase().includes(q) ||
          (msg.attachment?.name || '').toLowerCase().includes(q))
    );
  }, [messages, searchQuery]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const convChanged = prevConvIdRef.current !== conversation?.id;
    const isNearBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 140;
    const latestMsg = messages[messages.length - 1];
    const sentByMe = latestMsg?.senderId === currentUid;

    if (convChanged || (messages.length > prevCountRef.current && (isNearBottom || sentByMe))) {
      bottomRef.current?.scrollIntoView({ behavior: convChanged ? 'auto' : 'smooth' });
    }

    prevConvIdRef.current = conversation?.id;
    prevCountRef.current = messages.length;
  }, [conversation?.id, messages, currentUid]);

  const otherReadSeqs = useMemo(() => {
    if (!conversation?.readSeq) return [];
    return Object.entries(conversation.readSeq)
      .filter(([uid]) => uid !== currentUid)
      .map(([, seq]) => seq || 0);
  }, [conversation, currentUid]);

  if (loading) {
    return (
      <div className="message-list-container">
        <MessageListSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="message-list-container">
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      </div>
    );
  }

  let lastDateKey = null;

  return (
    <div className="message-list-container" ref={containerRef} aria-label="Message history">
      {hasMore && !searchQuery && (
        <div className="load-older-wrap">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onLoadOlder}
            disabled={loadingOlder}
          >
            {loadingOlder ? 'Loading older messages...' : 'Load older messages'}
          </button>
        </div>
      )}

      {searchQuery.trim() && (
        <div className="alert alert-info" style={{ marginBottom: 8 }}>
          Showing {visibleMessages.length} matching message(s) from loaded history.
        </div>
      )}

      {visibleMessages.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={searchQuery.trim() ? 'No matching messages' : 'No messages yet'}
          description={
            searchQuery.trim()
              ? 'Try another search term or load older messages first.'
              : 'Send the first message to kick off the conversation.'
          }
        />
      ) : (
        visibleMessages.map((msg) => {
          const dateKey = getDateKey(msg.createdAt);
          const showDateSeparator = dateKey !== lastDateKey;
          lastDateKey = dateKey;

          const isOwn = msg.senderId === currentUid;
          const isReadByOther =
            isOwn &&
            typeof msg.seq === 'number' &&
            otherReadSeqs.some((seq) => seq >= msg.seq);

          return (
            <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {showDateSeparator && (
                <div className="date-separator">
                  <span>{formatDateSeparator(msg.createdAt)}</span>
                </div>
              )}

              <MessageBubble
                message={{ ...msg, _viewerUid: currentUid }}
                isOwn={isOwn}
                showSenderName={conversation?.type !== 'direct'}
                canModerate={canModerate}
                isReadByOther={isReadByOther}
                onReply={onReply}
                onEdit={onEdit}
                onDelete={onDelete}
                onToggleReaction={onToggleReaction}
                onCopy={onCopy}
                onReport={onReport}
              />
            </div>
          );
        })
      )}

      <div ref={bottomRef} />
    </div>
  );
}
