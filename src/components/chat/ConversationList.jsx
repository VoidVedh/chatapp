import { useMemo, useState } from 'react';
import { Hash, MessageSquarePlus, Search, Users } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { ConversationListSkeleton } from '../common/Skeleton';
import { EmptyState } from '../common/EmptyState';
import { formatConversationTime } from '../../utils/formatters';

function getConversationDisplay(conversation, currentUid) {
  if (conversation.type === 'direct') {
    const otherUid = conversation.participantIds?.find((id) => id !== currentUid);
    const otherProfile = conversation.participantProfiles?.[otherUid] || {};
    return {
      title: otherProfile.displayName || otherProfile.username || 'Direct Chat',
      photoURL: otherProfile.photoURL || '',
      otherUid,
    };
  }
  return {
    title: conversation.name || (conversation.type === 'public' ? 'Public Room' : 'Group Chat'),
    photoURL: conversation.photoURL || '',
    otherUid: null,
  };
}

export function ConversationList({
  conversations,
  publicRooms,
  currentUid,
  activeConversationId,
  presenceMap,
  loading,
  error,
  onSelectConversation,
  onOpenNewModal,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('all');

  const combinedList = useMemo(() => {
    if (filter === 'public') {
      return publicRooms;
    }
    if (filter === 'direct') {
      return conversations.filter((c) => c.type === 'direct');
    }
    if (filter === 'group') {
      return conversations.filter((c) => c.type === 'group');
    }
    // In 'all', include user's conversations plus any unjoined public rooms clearly labeled
    const byId = new Map();
    for (const conv of conversations) {
      byId.set(conv.id, conv);
    }
    for (const room of publicRooms) {
      if (!byId.has(room.id)) {
        byId.set(room.id, room);
      }
    }
    return Array.from(byId.values());
  }, [conversations, publicRooms, filter]);

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return combinedList;
    return combinedList.filter((conv) => {
      const display = getConversationDisplay(conv, currentUid);
      const preview = conv.lastMessage?.text || '';
      return (
        display.title.toLowerCase().includes(q) ||
        preview.toLowerCase().includes(q)
      );
    });
  }, [combinedList, searchTerm, currentUid]);

  return (
    <section className="conversation-panel" aria-label="Conversations">
      <div className="panel-header">
        <h1>Messages</h1>
        <button
          type="button"
          className="btn-icon"
          onClick={onOpenNewModal}
          aria-label="New conversation"
          title="New conversation"
        >
          <MessageSquarePlus size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="panel-search">
        <div className="search-box">
          <Search size={15} className="search-box-icon" aria-hidden="true" />
          <label htmlFor="conversation-search" className="visually-hidden">
            Search conversations
          </label>
          <input
            id="conversation-search"
            type="search"
            className="input"
            placeholder="Search conversations..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="panel-tabs" role="tablist" aria-label="Conversation filters">
        {[
          { id: 'all', label: 'All' },
          { id: 'direct', label: 'Direct' },
          { id: 'group', label: 'Groups' },
          { id: 'public', label: 'Public' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            className={`panel-tab${filter === tab.id ? ' active' : ''}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div style={{ padding: '0 14px 10px' }}>
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        </div>
      )}

      {loading ? (
        <ConversationListSkeleton />
      ) : filteredList.length === 0 ? (
        <EmptyState
          icon={filter === 'group' ? Users : filter === 'public' ? Hash : MessageSquarePlus}
          title="No conversations yet"
          description="Start a private chat, create a group, or open a public room."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenNewModal}>
              Start a conversation
            </button>
          }
        />
      ) : (
        <ul className="conversation-list">
          {filteredList.map((conv) => {
            const { title, photoURL, otherUid } = getConversationDisplay(conv, currentUid);
            const isMember = conv.participantIds?.includes(currentUid);
            const unreadCount = isMember
              ? Math.max(0, (conv.messageSeq || 0) - (conv.readSeq?.[currentUid] || 0))
              : 0;
            const presenceState = otherUid ? presenceMap[otherUid]?.state || 'offline' : undefined;
            const lastPreview = conv.lastMessage
              ? conv.lastMessage.isDeleted
                ? 'Message deleted'
                : conv.type === 'direct'
                  ? conv.lastMessage.text
                  : `${conv.lastMessage.senderName}: ${conv.lastMessage.text}`
              : conv.type === 'public' && !isMember
                ? 'Public room — click to preview and join'
                : 'No messages yet';

            return (
              <li key={conv.id}>
                <button
                  type="button"
                  className={`conversation-item-btn${
                    conv.id === activeConversationId ? ' active' : ''
                  }`}
                  onClick={() => onSelectConversation(conv.id)}
                >
                  <Avatar
                    src={photoURL}
                    name={title}
                    size="md"
                    presence={presenceState}
                  />
                  <div className="conversation-meta">
                    <div className="conversation-row">
                      <span className="conversation-name">
                        {conv.type === 'public' ? `# ${title}` : title}
                      </span>
                      <span className="conversation-time">
                        {formatConversationTime(conv.lastMessage?.createdAt || conv.updatedAt)}
                      </span>
                    </div>
                    <div className="conversation-row">
                      <span className="conversation-preview">{lastPreview}</span>
                      {unreadCount > 0 && (
                        <span className="unread-pill" aria-label={`${unreadCount} unread`}>
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
