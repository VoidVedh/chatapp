import { QUICK_EMOJIS } from '../../utils/constants';

export function EmojiPicker({ onSelect }) {
  return (
    <div className="emoji-popover" role="group" aria-label="Emoji picker">
      {QUICK_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          className="emoji-btn"
          onClick={() => onSelect(emoji)}
          aria-label={`Insert emoji ${emoji}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
