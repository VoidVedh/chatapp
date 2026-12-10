import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import { subscribeToBlockedUsers, subscribeToPrivateUser } from '../services/userService';
import { startPresenceTracking } from '../services/presenceService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      return undefined;
    }

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setEmailVerified(Boolean(firebaseUser?.emailVerified));
      if (!firebaseUser) {
        setUserProfile(null);
        setBlockedUsers([]);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!user) return undefined;

    let profileLoaded = false;
    const unsubscribeProfile = subscribeToPrivateUser(
      user.uid,
      (profile) => {
        setUserProfile(profile);
        if (!profileLoaded) {
          profileLoaded = true;
          setLoading(false);
        }
      },
      () => {
        setLoading(false);
      }
    );

    const unsubscribeBlocked = subscribeToBlockedUsers(
      user.uid,
      (items) => setBlockedUsers(items),
      () => {}
    );

    return () => {
      unsubscribeProfile();
      unsubscribeBlocked();
    };
  }, [user]);

  const availability = userProfile?.availability || 'online';

  useEffect(() => {
    if (!user) return undefined;
    return startPresenceTracking(user.uid, availability);
  }, [user, availability]);

  const blockedUidSet = new Set(blockedUsers.map((item) => item.blockedUid || item.id));

  const value = {
    user,
    userProfile,
    blockedUsers,
    blockedUidSet,
    loading,
    isAuthenticated: Boolean(user),
    isEmailVerified: emailVerified,
    setUser,
    setEmailVerified,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
