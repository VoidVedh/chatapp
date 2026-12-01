import { useRef, useState } from 'react';
import { Paperclip, Send, Smile, X } from 'lucide-react';
import { EmojiPicker } from './EmojiPicker';
import { isStorageEnabled } from '../../services/firebase';
import { MAX_MESSAGE_LENGTH } from '../../utils/constants';
import { formatFileSize } from '../../utils/formatters';
import { validateMessageText, validateUploadFile } from '../../utils/validators';

export function MessageInput({
  disabled,
  disabledReason,
  replyTo,
  uploadProgress,
  onClearReply,
  onTyping,
  onStopTyping,
  onSend,
  onValidationError,
}) {
  const [text, setText] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef(null);

  const clearAttachment = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPendingFile(null);
    setPreviewUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateUploadFile(file, { imagesOnly: false });
    if (validationError) {
      if (onValidationError) onValidationError(validationError);
      event.target.value = '';
      return;
    }

    clearAttachment();
    setPendingFile(file);
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (disabled || sending) return;

    const validationError = validateMessageText(text, Boolean(pendingFile));
    if (validationError) {
      if (onValidationError) onValidationError(validationError);
      return;
    }

    setSending(true);
    setShowEmojiPicker(false);
    onStopTyping?.();

    try {
      await onSend({ text: text.trim(), file: pendingFile });
      setText('');
      clearAttachment();
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  const handleTextChange = (event) => {
    const nextValue = event.target.value;
    setText(nextValue);
    if (nextValue.trim()) {
      onTyping?.();
    } else {
      onStopTyping?.();
    }
  };

  const canSubmit = !disabled && !sending && (text.trim().length > 0 || Boolean(pendingFile));

  return (
    <div className="composer-wrapper">
      {disabledReason && (
        <div className="alert alert-warning" style={{ marginBottom: 8 }}>
          {disabledReason}
        </div>
      )}

      {replyTo && (
        <div className="composer-context-bar">
          <div style={{ minWidth: 0 }}>
            <strong>Replying to {replyTo.senderName}</strong>
            <div className="conversation-preview">
              {replyTo.text || replyTo.attachment?.name || 'Attachment'}
            </div>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClearReply}
            aria-label="Cancel reply"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {pendingFile && (
        <div className="composer-context-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {previewUrl && (
              <img
                src={previewUrl}
                alt={pendingFile.name}
                style={{ width: 42, height: 42, borderRadius: 6, objectFit: 'cover' }}
              />
            )}
            <div style={{ minWidth: 0 }}>
              <div className="message-file-name">{pendingFile.name}</div>
              <div className="message-file-size">{formatFileSize(pendingFile.size)}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={clearAttachment}
            aria-label="Remove attachment"
            disabled={sending}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {uploadProgress !== null && uploadProgress !== undefined && (
        <div className="composer-upload-bar" role="status">
          <span>Uploading attachment... {uploadProgress}%</span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {showEmojiPicker && (
        <EmojiPicker
          onSelect={(emoji) => {
            setText((prev) => `${prev}${emoji}`);
            setShowEmojiPicker(false);
          }}
        />
      )}

      <form className="composer-form" onSubmit={handleSubmit}>
        <button
          type="button"
          className={`btn-icon${showEmojiPicker ? ' active' : ''}`}
          onClick={() => setShowEmojiPicker((prev) => !prev)}
          aria-label="Toggle emoji picker"
          aria-expanded={showEmojiPicker}
          disabled={disabled}
        >
          <Smile size={20} aria-hidden="true" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          className="visually-hidden"
          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.txt,.doc,.docx"
          onChange={handleFileChange}
          aria-label="Attach image or file"
        />

        <button
          type="button"
          className="btn-icon"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || sending || !isStorageEnabled}
          aria-label={
            isStorageEnabled
              ? 'Attach file (max 5 MB)'
              : 'File uploads are disabled in current configuration'
          }
          title={
            isStorageEnabled
              ? 'Attach image or document (max 5 MB)'
              : 'File uploads disabled'
          }
        >
          <Paperclip size={19} aria-hidden="true" />
        </button>

        <label htmlFor="message-composer-input" className="visually-hidden">
          Message input
        </label>
        <textarea
          id="message-composer-input"
          className="composer-textarea"
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder={disabled ? 'Messaging unavailable' : 'Write a message...'}
          value={text}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          onBlur={onStopTyping}
          disabled={disabled}
        />

        <button
          type="submit"
          className="btn btn-primary"
          disabled={!canSubmit}
          aria-label="Send message"
        >
          <Send size={17} aria-hidden="true" />
        </button>
      </form>

      {text.length > MAX_MESSAGE_LENGTH - 200 && (
        <div
          style={{
            textAlign: 'right',
            fontSize: '0.74rem',
            color: 'var(--text-muted)',
            marginTop: 4,
          }}
        >
          {text.length} / {MAX_MESSAGE_LENGTH}
        </div>
      )}
    </div>
  );
}
