import { updateProfile } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { setUserAvailability } from './presenceService';

export function subscribeToPrivateUser(uid, onUpdate, onError) {
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snapshot) => {
      onUpdate(snapshot.exists() ? snapshot.data() : null);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function getPublicProfile(uid) {
  const snap = await getDoc(doc(db, 'publicProfiles', uid));
  return snap.exists() ? snap.data() : null;
}

export async function getPublicProfilesByIds(uids) {
  const uniqueIds = [...new Set(uids.filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const entries = await Promise.all(
    uniqueIds.map(async (uid) => {
      const profile = await getPublicProfile(uid);
      return [uid, profile];
    })
  );

  return Object.fromEntries(entries.filter(([, profile]) => Boolean(profile)));
}

export async function updateUserProfile(uid, updates) {
  const trimmedName = updates.displayName.trim();
  const trimmedBio = (updates.bio || '').trim();
  const photoURL = updates.photoURL ?? '';
  const availability = updates.availability || 'online';

  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.update(doc(db, 'users', uid), {
    displayName: trimmedName,
    bio: trimmedBio,
    photoURL,
    availability,
    updatedAt: now,
  });

  batch.update(doc(db, 'publicProfiles', uid), {
    displayName: trimmedName,
    displayNameLower: trimmedName.toLowerCase(),
    bio: trimmedBio,
    photoURL,
    availability,
    updatedAt: now,
  });

  await batch.commit();

  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, {
      displayName: trimmedName,
      photoURL: photoURL || null,
    });
  }

  await setUserAvailability(uid, availability);
}

export async function updateUserPreferences(uid, preferences) {
  await updateDoc(doc(db, 'users', uid), {
    preferences,
    updatedAt: serverTimestamp(),
  });
}

export async function searchUsers(searchTerm, currentUid) {
  const normalized = searchTerm.trim().toLowerCase();
  if (!normalized) {
    return listSuggestedUsers(currentUid);
  }

  const end = `${normalized}\uf8ff`;
  const profilesRef = collection(db, 'publicProfiles');

  const [byUsername, byName] = await Promise.all([
    getDocs(
      query(
        profilesRef,
        where('usernameLower', '>=', normalized),
        where('usernameLower', '<=', end),
        limit(15)
      )
    ),
    getDocs(
      query(
        profilesRef,
        where('displayNameLower', '>=', normalized),
        where('displayNameLower', '<=', end),
        limit(15)
      )
    ),
  ]);

  const merged = new Map();
  for (const snap of [...byUsername.docs, ...byName.docs]) {
    const data = snap.data();
    if (data.uid !== currentUid) {
      merged.set(data.uid, data);
    }
  }
  return Array.from(merged.values());
}

export async function listSuggestedUsers(currentUid, maxResults = 20) {
  const profilesRef = collection(db, 'publicProfiles');
  const snapshot = await getDocs(
    query(profilesRef, orderBy('displayNameLower', 'asc'), limit(maxResults + 1))
  );
  return snapshot.docs
    .map((docSnap) => docSnap.data())
    .filter((profile) => profile.uid !== currentUid)
    .slice(0, maxResults);
}

export function subscribeToBlockedUsers(uid, onUpdate, onError) {
  const blockedRef = collection(db, 'users', uid, 'blockedUsers');
  return onSnapshot(
    blockedRef,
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

export async function blockUser(currentUid, targetProfile) {
  const blockRef = doc(db, 'users', currentUid, 'blockedUsers', targetProfile.uid);
  await setDoc(blockRef, {
    blockedUid: targetProfile.uid,
    username: targetProfile.username || '',
    displayName: targetProfile.displayName || 'Unknown User',
    createdAt: serverTimestamp(),
  });
}

export async function unblockUser(currentUid, targetUid) {
  await deleteDoc(doc(db, 'users', currentUid, 'blockedUsers', targetUid));
}

export async function reportMessage({
  reporterId,
  reportedUserId,
  conversationId,
  messageId,
  messagePreview,
  reason,
}) {
  await addDoc(collection(db, 'reports'), {
    reporterId,
    reportedUserId,
    conversationId,
    messageId,
    messagePreview: String(messagePreview || '').slice(0, 500),
    reason: reason.trim().slice(0, 500),
    status: 'open',
    createdAt: serverTimestamp(),
  });
}
