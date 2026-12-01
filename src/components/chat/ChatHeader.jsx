import {
  ArrowLeft,
  Info,
  Search,
  ShieldBan,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { formatLastSeen } from '../../utils/formatters';

function getPresenceSubtitle(presence) {
  if (!presence) return 'Offline';
  if (presence.state === 'online') return 'Online';
  if (presence.state === 'away') return 'Away';
  if (presence.state === 'dnd') return 'Do Not Disturb';
  return formatLastSeen(presence.lastChanged);
}

export function ChatHeader({
  conversation,
  currentUid,
  otherUserPresence,
  isBlocked,
  searchOpen,
  searchQuery,
  onToggleSearch,
  onSearchChange,
  onBack,
  onOpenGroupInfo,
  onToggleBlock,
}) {
  if (!conversation) return null;

  const isDirect = conversation.type === 'direct';
  const otherUid = isDirect
    ? conversation.participantIds?.find((id) => id !== currentUid)
    : null;
  const otherProfile = otherUid ? conversation.participantProfiles?.[otherUid] || {} : null;

  const title = isDirect
    ? otherProfile?.displayName || otherProfile?.username || 'Direct Chat'
    : conversation.type === 'public'
      ? `# ${conversation.name}`
      : conversation.name;

  const subtitle = isDirect
    ? getPresenceSubtitle(otherUserPresence)
    : `${conversation.participantIds?.length || 0} members${
        conversation.type === 'public' ? ' · Public room' : ' · Private group'
      }`;

  return (
    <>
      <header className="chat-header">
        <div className="chat-header-left">
          <button
            type="button"
            className="btn-icon mobile-back-btn"
            onClick={onBack}
            aria-label="Back to conversations"
          >
            <ArrowLeft size={19} aria-hidden="true" />
          </button>

          <Avatar
            src={isDirect ? otherProfile?.photoURL : conversation.photoURL}
            name={title}
            size="md"
            presence={isDirect ? otherUserPresence?.state || 'offline' : undefined}
          />

          <div className="chat-header-info">
            <h2 className="chat-header-title">{title}</h2>
            <div className="chat-header-subtitle">{subtitle}</div>
          </div>
        </div>

        <div className="chat-header-actions">
          <button
            type="button"
            className={`btn-icon${searchOpen ? ' active' : ''}`}
            onClick={onToggleSearch}
            aria-label="Search in conversation"
            title="Search messages"
          >
            <Search size={18} aria-hidden="true" />
          </button>

          {isDirect ? (
            <button
              type="button"
              className="btn-icon"
              onClick={() => onToggleBlock(otherUid, otherProfile)}
              aria-label={isBlocked ? 'Unblock user' : 'Block user'}
              title={isBlocked ? 'Unblock user' : 'Block user'}
            >
              {isBlocked ? (
                <ShieldCheck size={18} aria-hidden="true" />
              ) : (
                <ShieldBan size={18} aria-hidden="true" />
              )}
            </button>
          ) : (
            <button
              type="button"
              className="btn-icon"
              onClick={onOpenGroupInfo}
              aria-label="Conversation info and members"
              title="Group info"
            >
              <Info size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {searchOpen && (
        <div className="chat-search-bar">
          <label htmlFor="in-chat-search" className="visually-hidden">
            Search messages in this conversation
          </label>
          <input
            id="in-chat-search"
            type="search"
            className="input"
            placeholder="Filter loaded messages..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            autoFocus
          />
          <span className="chat-search-note">Searches loaded messages</span>
          <button
            type="button"
            className="btn-icon"
            onClick={onToggleSearch}
            aria-label="Close message search"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
