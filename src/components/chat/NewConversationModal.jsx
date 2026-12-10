import { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Avatar } from '../common/Avatar';
import { searchUsers } from '../../services/userService';
import {
  createGroupConversation,
  getOrCreateDirectConversation,
} from '../../services/chatService';
import { useDebounce } from '../../hooks/useDebounce';
import { validateGroupName } from '../../utils/validators';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';

function NewConversationContent({
  initialMode,
  currentProfile,
  onClose,
  onCreated,
  onNotify,
}) {
  const [mode, setMode] = useState(initialMode);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 250);
  const [searchResult, setSearchResult] = useState({ query: null, users: [] });

  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [selectedProfiles, setSelectedProfiles] = useState(() => new Map());
  const [submitting, setSubmitting] = useState(false);

  const needsUsers = mode !== 'public' && Boolean(currentProfile?.uid);

  useEffect(() => {
    if (!needsUsers) return undefined;
    let active = true;
    searchUsers(debouncedSearch, currentProfile.uid)
      .then((results) => {
        if (active) setSearchResult({ query: debouncedSearch, users: results });
      })
      .catch(() => {
        if (active) setSearchResult({ query: debouncedSearch, users: [] });
      });
    return () => {
      active = false;
    };
  }, [needsUsers, debouncedSearch, currentProfile?.uid]);

  const loadingUsers = needsUsers && searchResult.query !== debouncedSearch;
  const users = searchResult.users;

  const handleStartDirect = async (targetProfile) => {
    if (!currentProfile?.uid) {
      onNotify({
        message: 'Your profile is still loading. Please try again in a moment.',
        type: 'error',
      });
      return;
    }
    setSubmitting(true);
    try {
      const convId = await getOrCreateDirectConversation(currentProfile, targetProfile);
      onClose();
      onCreated(convId);
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSelectUser = (profile) => {
    setSelectedProfiles((prev) => {
      const next = new Map(prev);
      if (next.has(profile.uid)) next.delete(profile.uid);
      else next.set(profile.uid, profile);
      return next;
    });
  };

  const handleCreateGroupOrRoom = async (event) => {
    event.preventDefault();
    if (!currentProfile?.uid) {
      onNotify({
        message: 'Your profile is still loading. Please try again in a moment.',
        type: 'error',
      });
      return;
    }
    const err = validateGroupName(groupName);
    if (err) {
      onNotify({ message: err, type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const memberProfiles = mode === 'group' ? Array.from(selectedProfiles.values()) : [];
      const convId = await createGroupConversation({
        type: mode === 'public' ? 'public' : 'group',
        name: groupName,
        description: groupDescription,
        currentProfile,
        memberProfiles,
      });
      onNotify({
        message: mode === 'public' ? 'Public chatroom created.' : 'Group created.',
        type: 'success',
      });
      onClose();
      onCreated(convId);
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="segmented-control" role="tablist" aria-label="Conversation type">
        {[
          { id: 'direct', label: 'Direct Chat' },
          { id: 'group', label: 'Private Group' },
          { id: 'public', label: 'Public Room' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            className={`segmented-btn${mode === tab.id ? ' active' : ''}`}
            onClick={() => setMode(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {mode === 'direct' ? (
        <div className="auth-form">
          <div className="form-field">
            <label className="form-label" htmlFor="new-dm-search">
              Find a user
            </label>
            <input
              id="new-dm-search"
              type="search"
              className="input"
              placeholder="Search by username or display name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {loadingUsers ? (
            <div className="form-hint">Searching users...</div>
          ) : users.length === 0 ? (
            <div className="form-hint">No matching users found.</div>
          ) : (
            <ul className="user-list">
              {users.map((profile) => (
                <li key={profile.uid} className="user-list-item">
                  <div className="user-list-left">
                    <Avatar src={profile.photoURL} name={profile.displayName} size="sm" />
                    <div>
                      <div className="user-list-name">{profile.displayName}</div>
                      <div className="user-list-sub">@{profile.username}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={submitting}
                    onClick={() => handleStartDirect(profile)}
                  >
                    Message
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleCreateGroupOrRoom}>
          <div className="form-field">
            <label className="form-label" htmlFor="new-group-name">
              {mode === 'public' ? 'Room name' : 'Group name'}
            </label>
            <input
              id="new-group-name"
              type="text"
              className="input"
              placeholder={mode === 'public' ? 'General Discussion' : 'Study Group'}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              maxLength={80}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="new-group-desc">
              Description (optional)
            </label>
            <textarea
              id="new-group-desc"
              className="textarea"
              placeholder="Briefly describe the purpose of this conversation..."
              value={groupDescription}
              onChange={(e) => setGroupDescription(e.target.value)}
              maxLength={300}
            />
          </div>

          {mode === 'group' && (
            <div className="form-field">
              <label className="form-label" htmlFor="group-member-filter">
                Add initial members ({selectedProfiles.size} selected)
              </label>
              <input
                id="group-member-filter"
                type="search"
                className="input"
                placeholder="Filter users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <div className="checkbox-list">
                {users.map((profile) => (
                  <label key={profile.uid} className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={selectedProfiles.has(profile.uid)}
                      onChange={() => toggleSelectUser(profile)}
                    />
                    <Avatar src={profile.photoURL} name={profile.displayName} size="sm" />
                    <div>
                      <div className="user-list-name">{profile.displayName}</div>
                      <div className="user-list-sub">@{profile.username}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Creating...'
              : mode === 'public'
                ? 'Create Public Room'
                : 'Create Private Group'}
          </button>
        </form>
      )}
    </>
  );
}

export function NewConversationModal({
  open,
  onClose,
  currentProfile,
  onCreated,
  onNotify,
  initialMode = 'direct',
}) {
  return (
    <Modal open={open} onClose={onClose} title="Start a conversation">
      {open && (
        <NewConversationContent
          key={initialMode}
          initialMode={initialMode}
          currentProfile={currentProfile}
          onClose={onClose}
          onCreated={onCreated}
          onNotify={onNotify}
        />
      )}
    </Modal>
  );
}
