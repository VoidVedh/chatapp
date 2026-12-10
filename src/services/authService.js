import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import { setUserOffline } from './presenceService';
import { normalizeUsername } from '../utils/validators';

const DEFAULT_PREFERENCES = {
  theme: 'light',
  notifications: true,
  sound: true,
};

function buildBaseUsername(seed) {
  const cleaned = String(seed || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (cleaned.length >= 3) {
    return cleaned.slice(0, 18);
  }
  return `user_${cleaned || 'chat'}`.slice(0, 18);
}

function sanitizePhotoURL(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000 || !/^https?:\/\//.test(trimmed)) {
    return '';
  }
  return trimmed;
}

function sanitizeDisplayName(name) {
  const trimmed = String(name || '').trim().slice(0, 60);
  return trimmed || 'Chat User';
}

async function createUserDocumentsAtomically(user, { displayName, username }) {
  const normalized = normalizeUsername(username);
  const trimmedName = sanitizeDisplayName(displayName);
  const safePhotoURL = sanitizePhotoURL(user.photoURL);
  const userRef = doc(db, 'users', user.uid);
  const publicRef = doc(db, 'publicProfiles', user.uid);
  const usernameRef = doc(db, 'usernames', normalized);

  await runTransaction(db, async (transaction) => {
    const existingUsername = await transaction.get(usernameRef);
    if (existingUsername.exists()) {
      const error = new Error('USERNAME_TAKEN');
      error.code = 'USERNAME_TAKEN';
      throw error;
    }

    const now = serverTimestamp();

    transaction.set(usernameRef, {
      uid: user.uid,
      username: normalized,
      createdAt: now,
    });

    transaction.set(userRef, {
      uid: user.uid,
      email: user.email || '',
      username: normalized,
      displayName: trimmedName,
      photoURL: safePhotoURL,
      bio: '',
      availability: 'online',
      preferences: DEFAULT_PREFERENCES,
      createdAt: now,
      updatedAt: now,
    });

    transaction.set(publicRef, {
      uid: user.uid,
      username: normalized,
      usernameLower: normalized,
      displayName: trimmedName,
      displayNameLower: trimmedName.toLowerCase(),
      photoURL: safePhotoURL,
      bio: '',
      availability: 'online',
      createdAt: now,
      updatedAt: now,
    });
  });
}

async function ensureUserProfileExists(user) {
  const userSnap = await getDoc(doc(db, 'users', user.uid));
  if (userSnap.exists()) {
    return userSnap.data();
  }

  const displayName = sanitizeDisplayName(user.displayName || user.email?.split('@')[0]);
  const base = buildBaseUsername(user.email?.split('@')[0] || displayName);

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const suffix = attempt === 0 ? '' : `_${Math.floor(1000 + Math.random() * 9000)}`;
    const candidate = `${base}${suffix}`.slice(0, 24);
    try {
      await createUserDocumentsAtomically(user, { displayName, username: candidate });
      const created = await getDoc(doc(db, 'users', user.uid));
      return created.data();
    } catch (error) {
      if (error.code !== 'USERNAME_TAKEN') {
        throw error;
      }
    }
  }

  const cleanUidSuffix = user.uid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'member';
  const fallbackUsername = `u_${cleanUidSuffix}`;
  await createUserDocumentsAtomically(user, { displayName, username: fallbackUsername });
  const created = await getDoc(doc(db, 'users', user.uid));
  return created.data();
}

export async function registerWithEmail({ fullName, username, email, password }) {
  const trimmedEmail = email.trim();
  const trimmedName = fullName.trim();
  const normalized = normalizeUsername(username);

  const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
  const { user } = credential;

  try {
    await updateProfile(user, { displayName: trimmedName });
    await createUserDocumentsAtomically(user, {
      displayName: trimmedName,
      username: normalized,
    });
  } catch (error) {
    // Roll back Auth user so duplicate username attempts leave no orphan account
    try {
      await deleteUser(user);
    } catch {
      await signOut(auth);
    }
    throw error;
  }

  try {
    await sendEmailVerification(user);
  } catch {
    // Do not fail registration if email verification dispatch is throttled
  }

  return user;
}

export async function loginWithEmail(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  try {
    await ensureUserProfileExists(credential.user);
  } catch (error) {
    try {
      await signOut(auth);
    } catch {
      // Ignore cleanup signOut error
    }
    throw error;
  }
  return credential.user;
}

export async function loginWithGoogle() {
  const credential = await signInWithPopup(auth, googleProvider);
  try {
    await ensureUserProfileExists(credential.user);
  } catch (error) {
    try {
      await signOut(auth);
    } catch {
      // Ignore cleanup signOut error
    }
    throw error;
  }
  return credential.user;
}

export async function logoutUser(uid, availability = 'online') {
  if (uid) {
    await setUserOffline(uid, availability);
  }
  await signOut(auth);
}

export async function requestPasswordReset(email) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) {
    throw new Error('You must be signed in to verify your email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function refreshAuthUser() {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
}

export async function changeUserPassword(currentPassword, newPassword) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('No authenticated email/password account found.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export function isPasswordProviderUser(user) {
  return Boolean(user?.providerData?.some((provider) => provider.providerId === 'password'));
}
