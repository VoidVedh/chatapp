import { useCallback, useEffect, useRef, useState } from 'react';
import { setTypingStatus, subscribeToTyping } from '../services/presenceService';

export function useTyping(conversationId, uid, displayName) {
  const [typingState, setTypingState] = useState({ convId: null, users: [] });
  const timeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    if (!conversationId || !uid) return undefined;

    const unsubscribe = subscribeToTyping(conversationId, uid, (users) => {
      setTypingState({ convId: conversationId, users });
    });
    return () => {
      unsubscribe();
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (isTypingRef.current) {
        isTypingRef.current = false;
        setTypingStatus(conversationId, uid, displayName, false);
      }
    };
  }, [conversationId, uid, displayName]);

  const stopTyping = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (isTypingRef.current && conversationId && uid) {
      isTypingRef.current = false;
      setTypingStatus(conversationId, uid, displayName, false);
    }
  }, [conversationId, uid, displayName]);

  const notifyTyping = useCallback(() => {
    if (!conversationId || !uid) return;
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      setTypingStatus(conversationId, uid, displayName, true);
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 2800);
  }, [conversationId, uid, displayName, stopTyping]);

  const typingUsers =
    conversationId && typingState.convId === conversationId ? typingState.users : [];

  return { typingUsers, notifyTyping, stopTyping };
}
