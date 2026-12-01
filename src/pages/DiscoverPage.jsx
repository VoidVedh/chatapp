import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Hash, MessageSquare, Plus, Search, ShieldBan, ShieldCheck, Users } from 'lucide-react';
import { AppSidebar } from '../components/layout/AppSidebar';
import { Avatar } from '../components/common/Avatar';
import { EmptyState } from '../components/common/EmptyState';
import { NewConversationModal } from '../components/chat/NewConversationModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { usePresence } from '../hooks/usePresence';
import {
  getOrCreateDirectConversation,
  joinPublicRoom,
  subscribeToPublicRooms,
} from '../services/chatService';
import { blockUser, searchUsers, unblockUser } from '../services/userService';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import '../styles/pages.css';

export function DiscoverPage() {
  const { user, userProfile, blockedUidSet } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [queryText, setQueryText] = useState('');
  const debouncedQuery = useDebounce(queryText, 300);
  const [searchResult, setSearchResult] = useState({ query: null, users: [] });
  const [publicRooms, setPublicRooms] = useState([]);
  const [busyId, setBusyId] = useState('');
  const [roomModalOpen, setRoomModalOpen] = useState(false);

  useEffect(() => {
    if (!user?.uid) return undefined;
    let active = true;
    searchUsers(debouncedQuery, user.uid)
      .then((results) => {
        if (active) setSearchResult({ query: debouncedQuery, users: results });
      })
      .catch((error) => {
        if (active) {
          setSearchResult({ query: debouncedQuery, users: [] });
          addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
        }
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, user?.uid, addToast]);

  const users = searchResult.users;
  const loadingUsers = Boolean(user?.uid) && searchResult.query !== debouncedQuery;

  useEffect(() => {
    if (!user?.uid) return undefined;
    return subscribeToPublicRooms(setPublicRooms, () => {});
  }, [user?.uid]);

  const userIds = useMemo(() => users.map((item) => item.uid), [users]);
  const presenceMap = usePresence(userIds);

  const handleStartDirect = async (targetProfile) => {
    if (!userProfile) return;
    setBusyId(targetProfile.uid);
    try {
      const convId = await getOrCreateDirectConversation(userProfile, targetProfile);
      navigate(`/chat/${convId}`);
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyId('');
    }
  };

  const handleToggleBlock = async (profile) => {
    setBusyId(profile.uid);
    try {
      if (blockedUidSet.has(profile.uid)) {
        await unblockUser(user.uid, profile.uid);
        addToast({ message: `Unblocked ${profile.displayName}.`, type: 'info' });
      } else {
        await blockUser(user.uid, profile);
        addToast({ message: `Blocked ${profile.displayName}.`, type: 'info' });
      }
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyId('');
    }
  };

  const handleOpenRoom = async (room) => {
    if (!userProfile) return;
    const isAlreadyMember = room.participantIds?.includes(user.uid);
    if (isAlreadyMember) {
      navigate(`/chat/${room.id}`);
      return;
    }

    setBusyId(room.id);
    try {
      await joinPublicRoom(room.id, userProfile);
      addToast({ message: `Joined #${room.name}.`, type: 'success' });
      navigate(`/chat/${room.id}`);
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="page-scroll">
        <div className="page-container">
          <header className="page-header">
            <div>
              <h1>Discover</h1>
              <p>Find people by username or display name, or join open public chatrooms.</p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setRoomModalOpen(true)}
            >
              <Plus size={16} aria-hidden="true" />
              New Public Room
            </button>
          </header>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">People</h2>
                <p className="card-subtitle">
                  Only public display names, usernames, and bios are visible here.
                </p>
              </div>
            </div>

            <div className="search-box">
              <Search size={16} className="search-box-icon" aria-hidden="true" />
              <label htmlFor="discover-user-search" className="visually-hidden">
                Search users by username or display name
              </label>
              <input
                id="discover-user-search"
                type="search"
                className="input"
                placeholder="Search by username or display name..."
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
              />
            </div>

            {loadingUsers ? (
              <div className="form-hint">Searching users...</div>
            ) : users.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No users found"
                description="Try another name or username prefix."
              />
            ) : (
              <ul className="user-list">
                {users.map((profile) => {
                  const isBlocked = blockedUidSet.has(profile.uid);
                  const state = presenceMap[profile.uid]?.state || 'offline';
                  return (
                    <li key={profile.uid} className="user-list-item">
                      <div className="user-list-left">
                        <Avatar
                          src={profile.photoURL}
                          name={profile.displayName}
                          size="md"
                          presence={state}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="user-list-name">{profile.displayName}</div>
                          <div className="user-list-sub">
                            @{profile.username}
                            {profile.bio ? ` · ${profile.bio}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="user-list-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busyId === profile.uid || isBlocked}
                          onClick={() => handleStartDirect(profile)}
                        >
                          <MessageSquare size={14} aria-hidden="true" />
                          Message
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === profile.uid}
                          onClick={() => handleToggleBlock(profile)}
                        >
                          {isBlocked ? (
                            <>
                              <ShieldCheck size={14} aria-hidden="true" />
                              Unblock
                            </>
                          ) : (
                            <>
                              <ShieldBan size={14} aria-hidden="true" />
                              Block
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Public Chatrooms</h2>
                <p className="card-subtitle">
                  Open rooms anyone signed into ChatApp can discover and join.
                </p>
              </div>
            </div>

            {publicRooms.length === 0 ? (
              <EmptyState
                icon={Hash}
                title="No public rooms yet"
                description="Create the first public room for open group discussion."
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setRoomModalOpen(true)}
                  >
                    Create Public Room
                  </button>
                }
              />
            ) : (
              <ul className="user-list">
                {publicRooms.map((room) => {
                  const joined = room.participantIds?.includes(user?.uid);
                  return (
                    <li key={room.id} className="user-list-item">
                      <div className="user-list-left">
                        <Avatar src={room.photoURL} name={room.name} size="md" />
                        <div>
                          <div className="user-list-name"># {room.name}</div>
                          <div className="user-list-sub">
                            {room.participantIds?.length || 0} members
                            {room.description ? ` · ${room.description}` : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${joined ? 'btn-secondary' : 'btn-primary'}`}
                        disabled={busyId === room.id}
                        onClick={() => handleOpenRoom(room)}
                      >
                        {joined ? 'Open Room' : 'Join Room'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      <NewConversationModal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        currentProfile={userProfile}
        initialMode="public"
        onCreated={(id) => navigate(`/chat/${id}`)}
        onNotify={addToast}
      />
    </div>
  );
}
