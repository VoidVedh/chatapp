import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, MessageSquare, Plus, Users } from 'lucide-react';
import { AppSidebar } from '../components/layout/AppSidebar';
import { Avatar } from '../components/common/Avatar';
import { EmptyState } from '../components/common/EmptyState';
import { NewConversationModal } from '../components/chat/NewConversationModal';
import { GroupInfoModal } from '../components/chat/GroupInfoModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useConversations } from '../hooks/useConversations';
import { subscribeToMembers } from '../services/chatService';
import '../styles/pages.css';

export function GroupsPage() {
  const { user, userProfile } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const { conversations, loading } = useConversations(user?.uid);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [membersState, setMembersState] = useState({ groupId: null, list: [] });

  const groups = conversations.filter((c) => c.type === 'group' || c.type === 'public');

  useEffect(() => {
    if (!selectedGroup?.id) {
      return undefined;
    }
    const targetId = selectedGroup.id;
    return subscribeToMembers(
      targetId,
      (list) => setMembersState({ groupId: targetId, list }),
      () => {}
    );
  }, [selectedGroup?.id]);

  const selectedMembers =
    selectedGroup?.id && membersState.groupId === selectedGroup.id ? membersState.list : [];

  // Keep selected group synced with real-time conversation updates
  const liveSelectedGroup = selectedGroup
    ? groups.find((g) => g.id === selectedGroup.id) || null
    : null;

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="page-scroll">
        <div className="page-container">
          <header className="page-header">
            <div>
              <h1>Groups & Rooms</h1>
              <p>Create private groups, manage roles and members, or jump into shared rooms.</p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCreateModalOpen(true)}
            >
              <Plus size={16} aria-hidden="true" />
              Create Group
            </button>
          </header>

          <section className="card">
            {loading ? (
              <div className="form-hint">Loading your groups...</div>
            ) : groups.length === 0 ? (
              <EmptyState
                icon={Users}
                title="You are not in any groups yet"
                description="Create a private group for friends or teammates, or join a public room from Discover."
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setCreateModalOpen(true)}
                  >
                    Create your first group
                  </button>
                }
              />
            ) : (
              <ul className="user-list">
                {groups.map((group) => (
                  <li key={group.id} className="user-list-item">
                    <div className="user-list-left">
                      <Avatar src={group.photoURL} name={group.name} size="md" />
                      <div>
                        <div className="user-list-name">
                          {group.type === 'public' ? `# ${group.name}` : group.name}
                        </div>
                        <div className="user-list-sub">
                          {group.type === 'public' ? 'Public room' : 'Private group'} ·{' '}
                          {group.participantIds?.length || 0} members
                          {group.description ? ` · ${group.description}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="user-list-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => navigate(`/chat/${group.id}`)}
                      >
                        <MessageSquare size={14} aria-hidden="true" />
                        Open Chat
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedGroup(group)}
                      >
                        <Info size={14} aria-hidden="true" />
                        Manage
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      <NewConversationModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        currentProfile={userProfile}
        initialMode="group"
        onCreated={(id) => navigate(`/chat/${id}`)}
        onNotify={addToast}
      />

      <GroupInfoModal
        open={Boolean(liveSelectedGroup)}
        onClose={() => setSelectedGroup(null)}
        conversation={liveSelectedGroup}
        members={selectedMembers}
        currentUid={user?.uid}
        presenceMap={{}}
        onNotify={addToast}
        onLeftGroup={() => setSelectedGroup(null)}
      />
    </div>
  );
}
