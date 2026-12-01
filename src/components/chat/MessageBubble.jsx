import { useState } from 'react';
import {
  Check,
  CheckCheck,
  Copy,
  Download,
  FileText,
  Flag,
  Pencil,
  Reply,
  SmilePlus,
  Trash2,
} from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { REACTION_EMOJIS } from '../../utils/constants';
import { formatFileSize, formatTime } from '../../utils/formatters';

function aggregateReactions(reactionsMap = {}, currentUid) {
  const counts = {};
  for (const [uid, emojis] of Object.entries(reactionsMap)) {
    if (!Array.isArray(emojis)) continue;
    for (const emoji of emojis) {
      if (!counts[emoji]) {
        counts[emoji] = { emoji, count: 0, reactedByMe: false };
      }
      counts[emoji].count += 1;
      if (uid === currentUid) {
        counts[emoji].reactedByMe = true;
      }
    }
  }
  return Object.values(counts);
}

export function MessageBubble({
  message,
  isOwn,
  showSenderName,
  canModerate,
  isReadByOther,
  onReply,
  onEdit,
  onDelete,
  onToggleReaction,
  onCopy,
  onReport,
}) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.text || '');
  const [savingEdit, setSavingEdit] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const reactionList = aggregateReactions(message.reactions, message._viewerUid);

  const canDelete = !message.isDeleted && (isOwn || canModerate);
  const canEdit = !message.isDeleted && isOwn && Boolean(message.text);

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    const trimmed = editText.trim();
    if (!trimmed || trimmed === message.text) {
      setEditing(false);
      return;
    }
    setSavingEdit(true);
    try {
      await onEdit(message, trimmed);
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className={`message-row ${isOwn ? 'own' : 'other'}`} data-message-id={message.id}>
      {!isOwn && (
        <Avatar
          src={message.senderPhotoURL}
          name={message.senderName}
          size="sm"
        />
      )}

      <div className="message-stack">
        {showSenderName && !isOwn && (
          <span className="message-sender">{message.senderName}</span>
        )}

        <div className={`message-bubble${message.isDeleted ? ' deleted' : ''}`}>
          {message.replyTo && !message.isDeleted && (
            <div className="message-reply-quote">
              <span className="message-reply-author">{message.replyTo.senderName}</span>
              <span className="message-reply-text">{message.replyTo.text}</span>
            </div>
          )}

          {message.isDeleted ? (
            <span>This message was deleted</span>
          ) : editing ? (
            <form className="message-edit-form" onSubmit={handleSaveEdit}>
              <label htmlFor={`edit-${message.id}`} className="visually-hidden">
                Edit message
              </label>
              <input
                id={`edit-${message.id}`}
                type="text"
                className="input"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                maxLength={2000}
                autoFocus
              />
              <div className="message-edit-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setEditText(message.text || '');
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingEdit || !editText.trim()}
                >
                  {savingEdit ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          ) : (
            <>
              {message.attachment && (
                <div className="message-attachment">
                  {message.attachment.contentType?.startsWith('image/') ? (
                    <a
                      href={message.attachment.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open image ${message.attachment.name}`}
                    >
                      <img
                        src={message.attachment.url}
                        alt={message.attachment.name || 'Shared image'}
                        className="message-image"
                        loading="lazy"
                      />
                    </a>
                  ) : (
                    <a
                      href={message.attachment.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={message.attachment.name}
                      className="message-file-card"
                    >
                      <FileText size={20} aria-hidden="true" />
                      <div style={{ minWidth: 0 }}>
                        <div className="message-file-name">{message.attachment.name}</div>
                        <div className="message-file-size">
                          {formatFileSize(message.attachment.size)}
                        </div>
                      </div>
                      <Download size={16} aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              {message.text && <div style={{ whiteSpace: 'pre-wrap' }}>{message.text}</div>}
            </>
          )}

          <div className="message-meta">
            {message.editedAt && !message.isDeleted && <span>(edited)</span>}
            <span>{formatTime(message.createdAt)}</span>
            {isOwn && !message.isDeleted && (
              <span
                title={isReadByOther ? 'Read' : 'Sent'}
                aria-label={isReadByOther ? 'Read' : 'Sent'}
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                {isReadByOther ? (
                  <CheckCheck size={14} aria-hidden="true" />
                ) : (
                  <Check size={14} aria-hidden="true" />
                )}
              </span>
            )}
          </div>
        </div>

        {reactionList.length > 0 && !message.isDeleted && (
          <div className="message-reactions">
            {reactionList.map((item) => (
              <button
                key={item.emoji}
                type="button"
                className={`reaction-chip${item.reactedByMe ? ' reacted' : ''}`}
                onClick={() => onToggleReaction(message, item.emoji)}
                aria-label={`React with ${item.emoji}, ${item.count}`}
                aria-pressed={item.reactedByMe}
              >
                <span>{item.emoji}</span>
                <span>{item.count}</span>
              </button>
            ))}
          </div>
        )}

        {showReactionPicker && !message.isDeleted && (
          <div className="reaction-picker-popover" role="group" aria-label="Choose reaction">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="reaction-picker-btn"
                onClick={() => {
                  onToggleReaction(message, emoji);
                  setShowReactionPicker(false);
                }}
                aria-label={`React ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {!message.isDeleted && !editing && (
        <div className="message-actions">
          <button
            type="button"
            className="message-action-btn"
            onClick={() => setShowReactionPicker((prev) => !prev)}
            aria-label="Add reaction"
            title="React"
          >
            <SmilePlus size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="message-action-btn"
            onClick={() => onReply(message)}
            aria-label="Reply to message"
            title="Reply"
          >
            <Reply size={14} aria-hidden="true" />
          </button>

          {message.text && (
            <button
              type="button"
              className="message-action-btn"
              onClick={() => onCopy(message.text)}
              aria-label="Copy message"
              title="Copy"
            >
              <Copy size={14} aria-hidden="true" />
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              className="message-action-btn"
              onClick={() => {
                setEditText(message.text || '');
                setEditing(true);
              }}
              aria-label="Edit message"
              title="Edit"
            >
              <Pencil size={14} aria-hidden="true" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              className="message-action-btn"
              onClick={() => onDelete(message)}
              aria-label="Delete message"
              title="Delete"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          )}

          {!isOwn && (
            <button
              type="button"
              className="message-action-btn"
              onClick={() => onReport(message)}
              aria-label="Report message"
              title="Report"
            >
              <Flag size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
