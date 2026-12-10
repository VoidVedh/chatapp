import { useEffect, useRef, useState } from 'react';
import {
  subscribeToPublicRooms,
  subscribeToUserConversations,
} from '../services/chatService';
import { playMessageSound, showBrowserNotification } from '../utils/notifications';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export function useConversations(
  uid,
  { activeConversationId, preferences, onIncomingMessage } = {}
) {
  const [state, setState] = useState({
    loadedUid: null,
    conversations: [],
    publicRooms: [],
    error: '',
  });

  const prevLastMessageIds = useRef(new Map());
  const initializedUidRef = useRef(null);

  useEffect(() => {
    if (!uid) {
      initializedUidRef.current = null;
      prevLastMessageIds.current.clear();
      return undefined;
    }

    const unsubscribeConversations = subscribeToUserConversations(
      uid,
      (items) => {
        if (initializedUidRef.current === uid) {
          for (const conv of items) {
            const lastMsg = conv.lastMessage;
            const prevId = prevLastMessageIds.current.get(conv.id);
            if (
              lastMsg?.id &&
              lastMsg.id !== prevId &&
              lastMsg.senderId !== uid &&
              conv.id !== activeConversationId
            ) {
              if (preferences?.sound !== false) {
                playMessageSound();
              }
              if (preferences?.notifications !== false) {
                const title =
                  conv.type === 'direct'
                    ? lastMsg.senderName || 'New message'
                    : `${lastMsg.senderName} in ${conv.name}`;
                showBrowserNotification(title, lastMsg.text || 'Sent an attachment');
                if (onIncomingMessage) {
                  onIncomingMessage({
                    conversationId: conv.id,
                    title,
                    body: lastMsg.text || 'Sent an attachment',
                  });
                }
              }
            }
          }
        }

        const nextMap = new Map();
        for (const conv of items) {
          if (conv.lastMessage?.id) {
            nextMap.set(conv.id, conv.lastMessage.id);
          }
        }
        prevLastMessageIds.current = nextMap;
        initializedUidRef.current = uid;

        setState((prev) => ({
          ...prev,
          loadedUid: uid,
          conversations: items,
          error: '',
        }));
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          loadedUid: uid,
          error: getFriendlyErrorMessage(err, 'Failed to load conversations.'),
        }));
      }
    );

    const unsubscribePublic = subscribeToPublicRooms(
      (rooms) => {
        setState((prev) => ({ ...prev, publicRooms: rooms }));
      },
      () => {}
    );

    return () => {
      unsubscribeConversations();
      unsubscribePublic();
    };
  }, [uid, activeConversationId, preferences?.notifications, preferences?.sound, onIncomingMessage]);

  if (!uid) {
    return { conversations: [], publicRooms: [], loading: false, error: '' };
  }

  return {
    conversations: state.loadedUid === uid ? state.conversations : [],
    publicRooms: state.publicRooms,
    loading: state.loadedUid !== uid,
    error: state.loadedUid === uid ? state.error : '',
  };
}
