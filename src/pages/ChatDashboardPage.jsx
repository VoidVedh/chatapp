import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AppSidebar } from '../components/layout/AppSidebar';
import { ConversationList } from '../components/chat/ConversationList';
import { ChatHeader } from '../components/chat/ChatHeader';
import { MessageList } from '../components/chat/MessageList';
import { MessageInput } from '../components/chat/MessageInput';
import { GroupInfoModal } from '../components/chat/GroupInfoModal';
import { NewConversationModal } from '../components/chat/NewConversationModal';
import { ReportMessageModal } from '../components/chat/ReportMessageModal';
import { EmptyState } from '../components/common/EmptyState';
import { useConversations } from '../hooks/useConversations';
import { useMessages } from '../hooks/useMessages';
import { usePresence } from '../hooks/usePresence';
import { useTyping } from '../hooks/useTyping';
import {
  deleteMessage,
  editMessage,
  joinPublicRoom,
  markConversationRead,
  sendMessage,
  subscribeToConversation,
  subscribeToMembers,
  toggleMessageReaction,
} from '../services/chatService';
import { uploadConversationAttachment } from '../services/storageService';
import { blockUser, unblockUser } from '../services/userService';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import '../styles/chat.css';

export function ChatDashboardPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user, userProfile, blockedUidSet, isEmailVerified } = useAuth();
  const { addToast } = useToast();

  const [convState, setConvState] = useState({ id: null, data: null });
  const [membersState, setMembersState] = useState({ id: null, list: [] });
  const [replyState, setReplyState] = useState({ convId: null, message: null });
  const [searchState, setSearchState] = useState({ convId: null, open: false, query: '' });
  const [uploadProgress, setUploadProgress] = useState(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [joiningRoom, setJoiningRoom] = useState(false);

  const handleIncomingToast = useCallback(
    ({ title, body }) => {
      addToast({ message: `${title}: ${body.slice(0, 60)}`, type: 'info', duration: 3500 });
    },
    [addToast]
  );

  const {
    conversations,
    publicRooms,
    loading: loadingConversations,
    error: conversationsError,
  } = useConversations(user?.uid, {
    activeConversationId: conversationId,
    preferences: userProfile?.preferences,
    onIncomingMessage: handleIncomingToast,
  });

  useEffect(() => {
    if (!conversationId) {
      return undefined;
    }

    const unsubConv = subscribeToConversation(
      conversationId,
      (conv) => setConvState({ id: conversationId, data: conv }),
      (err) => addToast({ message: getFriendlyErrorMessage(err), type: 'error' })
    );
    const unsubMembers = subscribeToMembers(
      conversationId,
      (list) => setMembersState({ id: conversationId, list }),
      () => {}
    );

    return () => {
      unsubConv();
      unsubMembers();
    };
  }, [conversationId, addToast]);

  const activeConversation =
    conversationId && convState.id === conversationId ? convState.data : null;
  const members =
    conversationId && membersState.id === conversationId ? membersState.list : [];
  const replyTo =
    conversationId && replyState.convId === conversationId ? replyState.message : null;
  const searchOpen =
    conversationId && searchState.convId === conversationId ? searchState.open : false;
  const searchQuery =
    conversationId && searchState.convId === conversationId ? searchState.query : '';

  const {
    messages,
    loading: loadingMessages,
    loadingOlder,
    hasMore,
    error: messagesError,
    loadOlderMessages,
  } = useMessages(conversationId);

  const trackedUids = useMemo(() => {
    const ids = new Set();
    for (const conv of conversations) {
      if (conv.type === 'direct') {
        const other = conv.participantIds?.find((id) => id !== user?.uid);
        if (other) ids.add(other);
      }
    }
    if (activeConversation?.participantIds) {
      for (const id of activeConversation.participantIds) {
        if (id !== user?.uid) ids.add(id);
      }
    }
    return Array.from(ids);
  }, [conversations, activeConversation, user]);

  const presenceMap = usePresence(trackedUids);

  const { typingUsers, notifyTyping, stopTyping } = useTyping(
    conversationId,
    user?.uid,
    userProfile?.displayName || user?.displayName
  );

  const isMember = Boolean(activeConversation?.participantIds?.includes(user?.uid));

  useEffect(() => {
    if (!conversationId || !user?.uid || !activeConversation || !isMember) return;
    const latestSeq = activeConversation.messageSeq || 0;
    const myReadSeq = activeConversation.readSeq?.[user.uid] || 0;
    if (latestSeq > myReadSeq) {
      markConversationRead({
        conversationId,
        uid: user.uid,
        messageSeq: latestSeq,
      }).catch(() => {});
    }
  }, [conversationId, user, activeConversation, isMember]);

  const totalUnread = useMemo(() => {
    if (!user?.uid) return 0;
    return conversations.reduce((sum, conv) => {
      const diff = (conv.messageSeq || 0) - (conv.readSeq?.[user.uid] || 0);
      return sum + (diff > 0 ? diff : 0);
    }, 0);
  }, [conversations, user]);

  const otherDirectUid =
    activeConversation?.type === 'direct'
      ? activeConversation.participantIds?.find((id) => id !== user?.uid)
      : null;

  const isBlockedByMe = Boolean(otherDirectUid && blockedUidSet.has(otherDirectUid));

  const myMemberRole = members.find((m) => m.uid === user?.uid)?.role;
  const canModerate =
    activeConversation?.type !== 'direct' &&
    (myMemberRole === 'owner' || myMemberRole === 'admin');

  const handleSend = async ({ text, file }) => {
    if (!conversationId || !userProfile) return;
    try {
      let attachment = null;
      if (file) {
        setUploadProgress(0);
        attachment = await uploadConversationAttachment(
          conversationId,
          user.uid,
          file,
          setUploadProgress
        );
      }

      await sendMessage({
        conversationId,
        senderProfile: userProfile,
        text,
        attachment,
        replyTo,
      });
      setReplyState({ convId: conversationId, message: null });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
      throw error;
    } finally {
      setUploadProgress(null);
    }
  };

  const handleEdit = async (message, newText) => {
    try {
      const isLastMessage = activeConversation?.lastMessage?.id === message.id;
      await editMessage({
        conversationId,
        messageId: message.id,
        newText,
        isLastMessage,
      });
      addToast({ message: 'Message updated.', type: 'success' });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    }
  };

  const handleDelete = async (message) => {
    try {
      const isLastMessage = activeConversation?.lastMessage?.id === message.id;
      await deleteMessage({
        conversationId,
        messageId: message.id,
        actorUid: user.uid,
        isLastMessage,
      });
      addToast({ message: 'Message deleted.', type: 'info' });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    }
  };

  const handleToggleReaction = async (message, emoji) => {
    try {
      await toggleMessageReaction({
        conversationId,
        messageId: message.id,
        uid: user.uid,
        emoji,
        currentReactions: message.reactions || {},
      });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    }
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      addToast({ message: 'Message copied to clipboard.', type: 'success', duration: 2200 });
    } catch {
      addToast({ message: 'Could not copy message.', type: 'error' });
    }
  };

  const handleToggleBlock = async (targetUid, targetProfile) => {
    if (!targetUid) return;
    try {
      if (blockedUidSet.has(targetUid)) {
        await unblockUser(user.uid, targetUid);
        addToast({ message: 'User unblocked.', type: 'info' });
      } else {
        await blockUser(user.uid, {
          uid: targetUid,
          username: targetProfile?.username || '',
          displayName: targetProfile?.displayName || 'User',
        });
        addToast({ message: 'User blocked. Direct messaging is now disabled.', type: 'info' });
      }
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    }
  };

  const handleJoinPublicRoom = async () => {
    if (!activeConversation || !userProfile) return;
    setJoiningRoom(true);
    try {
      await joinPublicRoom(activeConversation.id, userProfile);
      addToast({ message: `Joined #${activeConversation.name}.`, type: 'success' });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setJoiningRoom(false);
    }
  };

  const typingLabel =
    typingUsers.length === 1
      ? `${typingUsers[0].displayName} is typing...`
      : typingUsers.length === 2
        ? `${typingUsers[0].displayName} and ${typingUsers[1].displayName} are typing...`
        : typingUsers.length > 2
          ? `${typingUsers.length} people are typing...`
          : '';

  return (
    <div className="app-shell">
      <AppSidebar totalUnread={totalUnread} />

      <div className="chat-workspace">
        {!isEmailVerified && (
          <div className="verify-banner" role="status">
            <span>Please verify your email address to secure your account.</span>
            <Link to="/verify-email" className="btn btn-secondary btn-sm">
              Verify email
            </Link>
          </div>
        )}

        <div className={`chat-columns${conversationId ? ' has-active' : ''}`}>
          <ConversationList
            conversations={conversations}
            publicRooms={publicRooms}
            currentUid={user?.uid}
            activeConversationId={conversationId}
            presenceMap={presenceMap}
            loading={loadingConversations}
            error={conversationsError}
            onSelectConversation={(id) => navigate(`/chat/${id}`)}
            onOpenNewModal={() => setNewModalOpen(true)}
          />

          <main className="chat-main">
            {conversationId && activeConversation ? (
              <>
                <ChatHeader
                  conversation={activeConversation}
                  currentUid={user?.uid}
                  otherUserPresence={otherDirectUid ? presenceMap[otherDirectUid] : null}
                  isBlocked={isBlockedByMe}
                  searchOpen={searchOpen}
                  searchQuery={searchQuery}
                  onToggleSearch={() =>
                    setSearchState((prev) => ({
                      convId: conversationId,
                      open: prev.convId === conversationId ? !prev.open : true,
                      query: '',
                    }))
                  }
                  onSearchChange={(query) =>
                    setSearchState({ convId: conversationId, open: true, query })
                  }
                  onBack={() => navigate('/chat')}
                  onOpenGroupInfo={() => setGroupInfoOpen(true)}
                  onToggleBlock={handleToggleBlock}
                />

                <MessageList
                  conversation={activeConversation}
                  messages={messages}
                  currentUid={user?.uid}
                  canModerate={canModerate}
                  loading={loadingMessages}
                  loadingOlder={loadingOlder}
                  hasMore={hasMore}
                  error={messagesError}
                  searchQuery={searchQuery}
                  onLoadOlder={loadOlderMessages}
                  onReply={(msg) => setReplyState({ convId: conversationId, message: msg })}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onToggleReaction={handleToggleReaction}
                  onCopy={handleCopy}
                  onReport={setReportTarget}
                />

                <div className="typing-indicator" aria-live="polite">
                  {typingLabel}
                </div>

                {activeConversation.type === 'public' && !isMember ? (
                  <div className="join-room-bar">
                    <span>Join this public room to send messages and react.</span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={joiningRoom}
                      onClick={handleJoinPublicRoom}
                    >
                      {joiningRoom ? 'Joining...' : 'Join Room'}
                    </button>
                  </div>
                ) : (
                  <MessageInput
                    disabled={isBlockedByMe}
                    disabledReason={
                      isBlockedByMe
                        ? 'You blocked this user. Unblock them to resume messaging.'
                        : ''
                    }
                    replyTo={replyTo}
                    uploadProgress={uploadProgress}
                    onClearReply={() => setReplyState({ convId: conversationId, message: null })}
                    onTyping={notifyTyping}
                    onStopTyping={stopTyping}
                    onSend={handleSend}
                    onValidationError={(msg) => addToast({ message: msg, type: 'error' })}
                  />
                )}
              </>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <EmptyState
                  icon={MessageSquare}
                  title="Select a conversation"
                  description="Choose an existing chat from the sidebar or start a new direct message, group, or public room."
                  action={
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setNewModalOpen(true)}
                    >
                      New conversation
                    </button>
                  }
                />
              </div>
            )}
          </main>
        </div>
      </div>

      <NewConversationModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        currentProfile={userProfile}
        onCreated={(id) => navigate(`/chat/${id}`)}
        onNotify={addToast}
      />

      <GroupInfoModal
        open={groupInfoOpen}
        onClose={() => setGroupInfoOpen(false)}
        conversation={activeConversation}
        members={members}
        currentUid={user?.uid}
        presenceMap={presenceMap}
        onNotify={addToast}
        onLeftGroup={() => navigate('/chat')}
      />

      <ReportMessageModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        message={reportTarget}
        conversationId={conversationId}
        reporterId={user?.uid}
        onNotify={addToast}
      />
    </div>
  );
}
