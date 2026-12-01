import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { buildDirectConversationId } from '../utils/formatters';
import { MESSAGES_PAGE_SIZE } from '../utils/constants';

function toProfileSummary(profile) {
  return {
    displayName: profile.displayName || 'User',
    username: profile.username || '',
    photoURL: profile.photoURL || '',
  };
}

export function subscribeToUserConversations(uid, onUpdate, onError) {
  const q = query(
    collection(db, 'conversations'),
    where('participantIds', 'array-contains', uid),
    orderBy('updatedAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToPublicRooms(onUpdate, onError) {
  const q = query(
    collection(db, 'conversations'),
    where('type', '==', 'public'),
    orderBy('updatedAt', 'desc'),
    limit(30)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToConversation(conversationId, onUpdate, onError) {
  const convRef = doc(db, 'conversations', conversationId);
  return onSnapshot(
    convRef,
    (snapshot) => {
      onUpdate(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToMembers(conversationId, onUpdate, onError) {
  const membersRef = collection(db, 'conversations', conversationId, 'members');
  return onSnapshot(
    membersRef,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function getOrCreateDirectConversation(currentProfile, targetProfile) {
  if (currentProfile.uid === targetProfile.uid) {
    throw new Error('You cannot start a direct conversation with yourself.');
  }

  const conversationId = buildDirectConversationId(currentProfile.uid, targetProfile.uid);
  const convRef = doc(db, 'conversations', conversationId);
  const existing = await getDoc(convRef);
  if (existing.exists()) {
    return conversationId;
  }

  const sortedIds = [currentProfile.uid, targetProfile.uid].sort();
  const now = serverTimestamp();
  const batch = writeBatch(db);

  batch.set(convRef, {
    type: 'direct',
    name: '',
    description: '',
    photoURL: '',
    participantIds: sortedIds,
    participantProfiles: {
      [currentProfile.uid]: toProfileSummary(currentProfile),
      [targetProfile.uid]: toProfileSummary(targetProfile),
    },
    createdBy: currentProfile.uid,
    createdAt: now,
    updatedAt: now,
    lastMessage: null,
    messageSeq: 0,
    readBy: {},
    readSeq: {
      [currentProfile.uid]: 0,
      [targetProfile.uid]: 0,
    },
  });

  for (const memberUid of sortedIds) {
    batch.set(doc(db, 'conversations', conversationId, 'members', memberUid), {
      uid: memberUid,
      role: 'member',
      joinedAt: now,
      addedBy: currentProfile.uid,
    });
  }

  await batch.commit();
  return conversationId;
}

export async function createGroupConversation({
  type = 'group',
  name,
  description = '',
  currentProfile,
  memberProfiles = [],
}) {
  const convRef = doc(collection(db, 'conversations'));
  const now = serverTimestamp();
  const uniqueMembers = new Map();
  uniqueMembers.set(currentProfile.uid, currentProfile);
  for (const profile of memberProfiles) {
    if (profile?.uid) {
      uniqueMembers.set(profile.uid, profile);
    }
  }

  const participantIds = Array.from(uniqueMembers.keys());
  const participantProfiles = {};
  const readSeq = {};
  for (const [uid, profile] of uniqueMembers.entries()) {
    participantProfiles[uid] = toProfileSummary(profile);
    readSeq[uid] = 0;
  }

  const batch = writeBatch(db);
  batch.set(convRef, {
    type,
    name: name.trim(),
    description: description.trim(),
    photoURL: '',
    participantIds,
    participantProfiles,
    createdBy: currentProfile.uid,
    createdAt: now,
    updatedAt: now,
    lastMessage: null,
    messageSeq: 0,
    readBy: {},
    readSeq,
  });

  for (const uid of participantIds) {
    batch.set(doc(db, 'conversations', convRef.id, 'members', uid), {
      uid,
      role: uid === currentProfile.uid ? 'owner' : 'member',
      joinedAt: now,
      addedBy: currentProfile.uid,
    });
  }

  await batch.commit();
  return convRef.id;
}

export async function joinPublicRoom(conversationId, currentProfile) {
  const convRef = doc(db, 'conversations', conversationId);
  const memberRef = doc(db, 'conversations', conversationId, 'members', currentProfile.uid);
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(convRef, {
    participantIds: arrayUnion(currentProfile.uid),
    [`participantProfiles.${currentProfile.uid}`]: toProfileSummary(currentProfile),
    updatedAt: now,
  });
  batch.set(memberRef, {
    uid: currentProfile.uid,
    role: 'member',
    joinedAt: now,
    addedBy: currentProfile.uid,
  });

  await batch.commit();
}

export async function updateGroupDetails(conversationId, { name, description, photoURL = '' }) {
  await updateDoc(doc(db, 'conversations', conversationId), {
    name: name.trim(),
    description: (description || '').trim(),
    photoURL,
    updatedAt: serverTimestamp(),
  });
}

export async function addGroupMember(conversationId, targetProfile, actorUid) {
  const convRef = doc(db, 'conversations', conversationId);
  const memberRef = doc(db, 'conversations', conversationId, 'members', targetProfile.uid);
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(convRef, {
    participantIds: arrayUnion(targetProfile.uid),
    [`participantProfiles.${targetProfile.uid}`]: toProfileSummary(targetProfile),
    updatedAt: now,
  });
  batch.set(memberRef, {
    uid: targetProfile.uid,
    role: 'member',
    joinedAt: now,
    addedBy: actorUid,
  });

  await batch.commit();
}

export async function removeGroupMember(conversationId, targetUid) {
  const convRef = doc(db, 'conversations', conversationId);
  const memberRef = doc(db, 'conversations', conversationId, 'members', targetUid);

  const batch = writeBatch(db);
  batch.update(convRef, {
    participantIds: arrayRemove(targetUid),
    updatedAt: serverTimestamp(),
  });
  batch.delete(memberRef);
  await batch.commit();
}

export async function leaveConversation(conversationId, uid) {
  return removeGroupMember(conversationId, uid);
}

export async function updateMemberRole(conversationId, targetUid, role) {
  await updateDoc(doc(db, 'conversations', conversationId, 'members', targetUid), {
    role,
  });
}

export function subscribeToLatestMessages(
  conversationId,
  pageSize = MESSAGES_PAGE_SIZE,
  onUpdate,
  onError
) {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const messages = snapshot.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .reverse();
      const oldestDoc = snapshot.docs[snapshot.docs.length - 1] || null;
      const hasMore = snapshot.docs.length === pageSize;
      onUpdate({ messages, oldestDoc, hasMore });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function fetchOlderMessages(
  conversationId,
  oldestDoc,
  pageSize = MESSAGES_PAGE_SIZE
) {
  if (!oldestDoc) {
    return { messages: [], oldestDoc: null, hasMore: false };
  }

  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'desc'),
    startAfter(oldestDoc),
    limit(pageSize)
  );

  const snapshot = await getDocs(q);
  const messages = snapshot.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    .reverse();

  return {
    messages,
    oldestDoc: snapshot.docs[snapshot.docs.length - 1] || null,
    hasMore: snapshot.docs.length === pageSize,
  };
}

export async function sendMessage({
  conversationId,
  senderProfile,
  text,
  attachment = null,
  replyTo = null,
}) {
  const trimmedText = String(text || '').trim();
  const messageType = attachment
    ? attachment.contentType?.startsWith('image/')
      ? 'image'
      : 'file'
    : 'text';

  const convRef = doc(db, 'conversations', conversationId);
  const msgRef = doc(collection(db, 'conversations', conversationId, 'messages'));
  const stateRef = doc(db, 'users', senderProfile.uid, 'conversationStates', conversationId);

  const previewText = trimmedText
    || (messageType === 'image' ? 'Sent an image' : `Sent a file: ${attachment.name}`);

  await runTransaction(db, async (transaction) => {
    const convSnap = await transaction.get(convRef);
    if (!convSnap.exists()) {
      throw new Error('Conversation not found.');
    }

    const convData = convSnap.data();
    const nextSeq = (convData.messageSeq || 0) + 1;
    const now = serverTimestamp();

    const replyPayload = replyTo
      ? {
          messageId: replyTo.id,
          senderId: replyTo.senderId,
          senderName: replyTo.senderName || 'User',
          text: String(replyTo.text || (replyTo.attachment?.name || 'Attachment')).slice(0, 300),
        }
      : null;

    transaction.set(msgRef, {
      text: trimmedText,
      type: messageType,
      senderId: senderProfile.uid,
      senderName: senderProfile.displayName || 'User',
      senderPhotoURL: senderProfile.photoURL || '',
      createdAt: now,
      editedAt: null,
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      seq: nextSeq,
      replyTo: replyPayload,
      attachment: attachment || null,
      reactions: {},
    });

    transaction.update(convRef, {
      lastMessage: {
        id: msgRef.id,
        text: previewText.slice(0, 200),
        senderId: senderProfile.uid,
        senderName: senderProfile.displayName || 'User',
        type: messageType,
        createdAt: now,
        isDeleted: false,
      },
      updatedAt: now,
      messageSeq: nextSeq,
      [`readBy.${senderProfile.uid}`]: now,
      [`readSeq.${senderProfile.uid}`]: nextSeq,
      [`participantProfiles.${senderProfile.uid}`]: toProfileSummary(senderProfile),
    });

    transaction.set(
      stateRef,
      {
        conversationId,
        lastReadAt: now,
        lastReadSeq: nextSeq,
        muted: false,
        updatedAt: now,
      },
      { merge: true }
    );
  });

  return msgRef.id;
}

export async function editMessage({ conversationId, messageId, newText, isLastMessage }) {
  const trimmed = newText.trim();
  const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(msgRef, {
    text: trimmed,
    editedAt: now,
  });

  if (isLastMessage) {
    const convRef = doc(db, 'conversations', conversationId);
    const convSnap = await getDoc(convRef);
    const currentLast = convSnap.data()?.lastMessage;
    if (currentLast && currentLast.id === messageId) {
      batch.update(convRef, {
        lastMessage: {
          ...currentLast,
          text: trimmed.slice(0, 200),
        },
        updatedAt: now,
      });
    }
  }

  await batch.commit();
}

export async function deleteMessage({ conversationId, messageId, actorUid, isLastMessage }) {
  const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(msgRef, {
    isDeleted: true,
    text: '',
    attachment: null,
    deletedAt: now,
    deletedBy: actorUid,
  });

  if (isLastMessage) {
    const convRef = doc(db, 'conversations', conversationId);
    const convSnap = await getDoc(convRef);
    const currentLast = convSnap.data()?.lastMessage;
    if (currentLast && currentLast.id === messageId) {
      batch.update(convRef, {
        lastMessage: {
          ...currentLast,
          text: 'This message was deleted',
          isDeleted: true,
        },
        updatedAt: now,
      });
    }
  }

  await batch.commit();
}

export async function toggleMessageReaction({
  conversationId,
  messageId,
  uid,
  emoji,
  currentReactions = {},
}) {
  const existing = Array.isArray(currentReactions[uid]) ? currentReactions[uid] : [];
  const hasEmoji = existing.includes(emoji);
  const updated = hasEmoji
    ? existing.filter((item) => item !== emoji)
    : [...existing, emoji];

  const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);
  await updateDoc(msgRef, {
    [`reactions.${uid}`]: updated.length > 0 ? updated : deleteField(),
  });
}

export async function markConversationRead({ conversationId, uid, messageSeq }) {
  if (!conversationId || !uid || typeof messageSeq !== 'number') return;

  const convRef = doc(db, 'conversations', conversationId);
  const stateRef = doc(db, 'users', uid, 'conversationStates', conversationId);
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.update(convRef, {
    [`readBy.${uid}`]: now,
    [`readSeq.${uid}`]: messageSeq,
  });
  batch.set(
    stateRef,
    {
      conversationId,
      lastReadAt: now,
      lastReadSeq: messageSeq,
      muted: false,
      updatedAt: now,
    },
    { merge: true }
  );

  await batch.commit();
}
