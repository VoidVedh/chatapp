import {
  off,
  onDisconnect,
  onValue,
  ref,
  remove,
  serverTimestamp,
  set,
} from 'firebase/database';
import { isRealtimeDatabaseConfigured, rtdb } from './firebase';

const TYPING_STALE_MS = 8000;
const RTDB_WRITE_TIMEOUT_MS = 1500;

function withTimeout(promise, ms = RTDB_WRITE_TIMEOUT_MS) {
  return Promise.race([
    promise,
    new Promise((resolve) => {
      setTimeout(resolve, ms);
    }),
  ]);
}

export function startPresenceTracking(uid, availability = 'online') {
  if (!uid || !isRealtimeDatabaseConfigured) {
    return () => {};
  }

  const connectedRef = ref(rtdb, '.info/connected');
  const statusRef = ref(rtdb, `status/${uid}`);

  const unsubscribe = onValue(
    connectedRef,
    async (snapshot) => {
      if (snapshot.val() === false) return;

      const offlinePayload = {
        state: 'offline',
        availability,
        lastChanged: serverTimestamp(),
      };

      const activePayload = {
        state: availability === 'offline' ? 'offline' : availability,
        availability,
        lastChanged: serverTimestamp(),
      };

      try {
        await onDisconnect(statusRef).set(offlinePayload);
        await set(statusRef, activePayload);
      } catch {
        // Presence errors should not crash the messaging UI
      }
    },
    () => {
      // Ignore RTDB connection/permission errors if Realtime Database is not enabled yet
    }
  );

  return () => {
    unsubscribe();
  };
}

export async function setUserAvailability(uid, availability) {
  if (!uid || !isRealtimeDatabaseConfigured) return;

  const statusRef = ref(rtdb, `status/${uid}`);
  try {
    await withTimeout(
      Promise.all([
        onDisconnect(statusRef).set({
          state: 'offline',
          availability,
          lastChanged: serverTimestamp(),
        }),
        set(statusRef, {
          state: availability === 'offline' ? 'offline' : availability,
          availability,
          lastChanged: serverTimestamp(),
        }),
      ])
    );
  } catch {
    // Ignore transient RTDB errors
  }
}

export async function setUserOffline(uid, availability = 'online') {
  if (!uid || !isRealtimeDatabaseConfigured) return;

  const statusRef = ref(rtdb, `status/${uid}`);
  try {
    await withTimeout(
      set(statusRef, {
        state: 'offline',
        availability,
        lastChanged: serverTimestamp(),
      })
    );
  } catch {
    // Ignore if already signed out or offline
  }
}

export function subscribeToPresence(uids, onUpdate) {
  if (!isRealtimeDatabaseConfigured) {
    onUpdate({});
    return () => {};
  }

  const uniqueUids = [...new Set(uids.filter(Boolean))];
  if (uniqueUids.length === 0) {
    onUpdate({});
    return () => {};
  }

  const presenceMap = {};
  const listeners = uniqueUids.map((uid) => {
    const statusRef = ref(rtdb, `status/${uid}`);
    const callback = (snapshot) => {
      presenceMap[uid] = snapshot.val() || { state: 'offline', lastChanged: null };
      onUpdate({ ...presenceMap });
    };
    onValue(statusRef, callback, () => {
      presenceMap[uid] = { state: 'offline', lastChanged: null };
      onUpdate({ ...presenceMap });
    });
    return { statusRef, callback };
  });

  return () => {
    for (const { statusRef, callback } of listeners) {
      off(statusRef, 'value', callback);
    }
  };
}

export async function setTypingStatus(conversationId, uid, displayName, isTyping) {
  if (!conversationId || !uid || !isRealtimeDatabaseConfigured) return;

  const typingRef = ref(rtdb, `typing/${conversationId}/${uid}`);
  try {
    if (isTyping) {
      await withTimeout(onDisconnect(typingRef).remove());
      await withTimeout(
        set(typingRef, {
          displayName: (displayName || 'Someone').slice(0, 60),
          isTyping: true,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await withTimeout(remove(typingRef));
    }
  } catch {
    // Ignore ephemeral typing errors
  }
}

export function subscribeToTyping(conversationId, currentUid, onUpdate) {
  if (!conversationId || !isRealtimeDatabaseConfigured) {
    onUpdate([]);
    return () => {};
  }

  const typingRef = ref(rtdb, `typing/${conversationId}`);
  const callback = (snapshot) => {
    const data = snapshot.val() || {};
    const now = Date.now();
    const activeTypers = Object.entries(data)
      .filter(([uid, value]) => {
        if (uid === currentUid || !value?.isTyping) return false;
        if (typeof value.updatedAt === 'number' && now - value.updatedAt > TYPING_STALE_MS) {
          return false;
        }
        return true;
      })
      .map(([uid, value]) => ({
        uid,
        displayName: value.displayName || 'Someone',
      }));
    onUpdate(activeTypers);
  };

  onValue(typingRef, callback, () => {
    onUpdate([]);
  });
  return () => {
    off(typingRef, 'value', callback);
  };
}
