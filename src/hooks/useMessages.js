import { useCallback, useEffect, useState } from 'react';
import {
  fetchOlderMessages,
  subscribeToLatestMessages,
} from '../services/chatService';
import { MESSAGES_PAGE_SIZE } from '../utils/constants';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

const EMPTY_STATE = {
  convId: null,
  liveMessages: [],
  olderMessages: [],
  oldestDoc: null,
  hasMore: false,
  error: '',
};

export function useMessages(conversationId) {
  const [state, setState] = useState(EMPTY_STATE);
  const [loadingOlder, setLoadingOlder] = useState(false);

  useEffect(() => {
    if (!conversationId) {
      return undefined;
    }

    let initialCursorCaptured = false;

    const unsubscribe = subscribeToLatestMessages(
      conversationId,
      MESSAGES_PAGE_SIZE,
      ({ messages, oldestDoc: cursor, hasMore: moreAvailable }) => {
        setState((prev) => {
          const isSameConv = prev.convId === conversationId;
          const base = isSameConv ? prev : { ...EMPTY_STATE, convId: conversationId };
          if (!initialCursorCaptured) {
            initialCursorCaptured = true;
            return {
              ...base,
              convId: conversationId,
              liveMessages: messages,
              oldestDoc: cursor,
              hasMore: moreAvailable,
              error: '',
            };
          }
          return {
            ...base,
            convId: conversationId,
            liveMessages: messages,
            error: '',
          };
        });
      },
      (err) => {
        setState({
          ...EMPTY_STATE,
          convId: conversationId,
          error: getFriendlyErrorMessage(err, 'Failed to load messages.'),
        });
      }
    );

    return () => unsubscribe();
  }, [conversationId]);

  const activeState = state.convId === conversationId ? state : EMPTY_STATE;

  const loadOlderMessages = useCallback(async () => {
    if (!conversationId || !activeState.oldestDoc || loadingOlder || !activeState.hasMore) return;

    setLoadingOlder(true);
    try {
      const result = await fetchOlderMessages(
        conversationId,
        activeState.oldestDoc,
        MESSAGES_PAGE_SIZE
      );
      setState((prev) => {
        if (prev.convId !== conversationId) return prev;
        return {
          ...prev,
          olderMessages: [...result.messages, ...prev.olderMessages],
          oldestDoc: result.oldestDoc,
          hasMore: result.hasMore,
        };
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        error: getFriendlyErrorMessage(err, 'Failed to load older messages.'),
      }));
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, activeState.oldestDoc, activeState.hasMore, loadingOlder]);

  const mergedMap = new Map();
  for (const msg of activeState.olderMessages) {
    mergedMap.set(msg.id, msg);
  }
  for (const msg of activeState.liveMessages) {
    mergedMap.set(msg.id, msg);
  }

  return {
    messages: Array.from(mergedMap.values()),
    loading: Boolean(conversationId) && state.convId !== conversationId,
    loadingOlder,
    hasMore: activeState.hasMore,
    error: activeState.error,
    loadOlderMessages,
  };
}
