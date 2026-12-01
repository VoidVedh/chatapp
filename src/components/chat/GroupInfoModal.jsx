import { useEffect, useState } from 'react';
import { Shield, Trash2, UserPlus } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Avatar } from '../common/Avatar';
import {
  addGroupMember,
  leaveConversation,
  removeGroupMember,
  updateGroupDetails,
  updateMemberRole,
} from '../../services/chatService';
import { searchUsers } from '../../services/userService';
import { useDebounce } from '../../hooks/useDebounce';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import { validateGroupName } from '../../utils/validators';

function GroupInfoContent({
  conversation,
  members,
  currentUid,
  presenceMap,
  onNotify,
  onClose,
  onLeftGroup,
}) {
  const [name, setName] = useState(conversation.name || '');
  const [description, setDescription] = useState(conversation.description || '');
  const [savingInfo, setSavingInfo] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 250);
  const [candidates, setCandidates] = useState([]);
  const [busyUid, setBusyUid] = useState('');

  const myMember = members.find((m) => m.uid === currentUid);
  const isOwner = myMember?.role === 'owner';
  const isAdminOrOwner = isOwner || myMember?.role === 'admin';

  useEffect(() => {
    if (!isAdminOrOwner) return undefined;
    let active = true;
    searchUsers(debouncedSearch, currentUid)
      .then((results) => {
        if (!active) return;
        const existingIds = new Set(conversation.participantIds || []);
        setCandidates(results.filter((user) => !existingIds.has(user.uid)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdminOrOwner, debouncedSearch, currentUid, conversation.participantIds]);

  const handleSaveDetails = async (event) => {
    event.preventDefault();
    const err = validateGroupName(name);
    if (err) {
      onNotify({ message: err, type: 'error' });
      return;
    }
    setSavingInfo(true);
    try {
      await updateGroupDetails(conversation.id, {
        name,
        description,
        photoURL: conversation.photoURL || '',
      });
      onNotify({ message: 'Group details updated.', type: 'success' });
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setSavingInfo(false);
    }
  };

  const handleAddMember = async (profile) => {
    setBusyUid(profile.uid);
    try {
      await addGroupMember(conversation.id, profile, currentUid);
      onNotify({ message: `${profile.displayName} added to group.`, type: 'success' });
      setSearchTerm('');
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyUid('');
    }
  };

  const handleRemoveMember = async (targetUid) => {
    setBusyUid(targetUid);
    try {
      await removeGroupMember(conversation.id, targetUid);
      onNotify({ message: 'Member removed.', type: 'info' });
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyUid('');
    }
  };

  const handleToggleRole = async (member) => {
    const nextRole = member.role === 'admin' ? 'member' : 'admin';
    setBusyUid(member.uid);
    try {
      await updateMemberRole(conversation.id, member.uid, nextRole);
      onNotify({ message: `Role updated to ${nextRole}.`, type: 'success' });
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyUid('');
    }
  };

  const handleLeave = async () => {
    setBusyUid(currentUid);
    try {
      await leaveConversation(conversation.id, currentUid);
      onNotify({ message: 'You left the conversation.', type: 'info' });
      onClose();
      onLeftGroup?.();
    } catch (error) {
      onNotify({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyUid('');
    }
  };

  return (
    <>
      {isAdminOrOwner ? (
        <form className="auth-form" onSubmit={handleSaveDetails}>
          <div className="form-field">
            <label className="form-label" htmlFor="group-edit-name">
              Name
            </label>
            <input
              id="group-edit-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="group-edit-desc">
              Description
            </label>
            <textarea
              id="group-edit-desc"
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={300}
              placeholder="What is this group about?"
            />
          </div>

          <button type="submit" className="btn btn-primary btn-sm" disabled={savingInfo}>
            {savingInfo ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      ) : (
        <div>
          <div style={{ fontWeight: 600, fontSize: '1.02rem' }}>{conversation.name}</div>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            {conversation.description || 'No description provided.'}
          </p>
        </div>
      )}

      {isAdminOrOwner && (
        <div className="form-field">
          <label className="form-label" htmlFor="add-member-search">
            Add members
          </label>
          <input
            id="add-member-search"
            type="search"
            className="input"
            placeholder="Search users by name or username..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {candidates.length > 0 && (
            <ul className="user-list" style={{ marginTop: 6 }}>
              {candidates.slice(0, 5).map((candidate) => (
                <li key={candidate.uid} className="user-list-item">
                  <div className="user-list-left">
                    <Avatar src={candidate.photoURL} name={candidate.displayName} size="sm" />
                    <div>
                      <div className="user-list-name">{candidate.displayName}</div>
                      <div className="user-list-sub">@{candidate.username}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyUid === candidate.uid}
                    onClick={() => handleAddMember(candidate)}
                  >
                    <UserPlus size={14} aria-hidden="true" />
                    Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div>
        <div className="form-label" style={{ marginBottom: 8 }}>
          Members ({members.length})
        </div>
        <ul className="user-list">
          {members.map((member) => {
            const profile = conversation.participantProfiles?.[member.uid] || {};
            const canRemove =
              (isOwner && member.role !== 'owner') ||
              (myMember?.role === 'admin' && member.role === 'member');
            const canPromote = isOwner && member.role !== 'owner';

            return (
              <li key={member.uid} className="user-list-item">
                <div className="user-list-left">
                  <Avatar
                    src={profile.photoURL}
                    name={profile.displayName || member.uid}
                    size="sm"
                    presence={presenceMap?.[member.uid]?.state || 'offline'}
                  />
                  <div>
                    <div className="user-list-name">
                      {profile.displayName || 'Member'}
                      {member.uid === currentUid ? ' (You)' : ''}
                    </div>
                    <div className="user-list-sub">
                      {profile.username ? `@${profile.username} · ` : ''}
                      <span style={{ textTransform: 'capitalize' }}>{member.role}</span>
                    </div>
                  </div>
                </div>

                <div className="user-list-actions">
                  {canPromote && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyUid === member.uid}
                      onClick={() => handleToggleRole(member)}
                    >
                      <Shield size={13} aria-hidden="true" />
                      {member.role === 'admin' ? 'Demote' : 'Make Admin'}
                    </button>
                  )}

                  {canRemove && (
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      disabled={busyUid === member.uid}
                      onClick={() => handleRemoveMember(member.uid)}
                      aria-label={`Remove ${profile.displayName || 'member'}`}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {myMember && !isOwner && (
        <button
          type="button"
          className="btn btn-danger-soft"
          disabled={busyUid === currentUid}
          onClick={handleLeave}
        >
          Leave {conversation.type === 'public' ? 'room' : 'group'}
        </button>
      )}
    </>
  );
}

export function GroupInfoModal({
  open,
  onClose,
  conversation,
  members,
  currentUid,
  presenceMap,
  onNotify,
  onLeftGroup,
}) {
  if (!conversation) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={conversation.type === 'public' ? 'Public Room Info' : 'Group Info & Members'}
    >
      {open && (
        <GroupInfoContent
          key={conversation.id}
          conversation={conversation}
          members={members}
          currentUid={currentUid}
          presenceMap={presenceMap}
          onNotify={onNotify}
          onClose={onClose}
          onLeftGroup={onLeftGroup}
        />
      )}
    </Modal>
  );
}
