import { NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { logoutUser } from '../../services/authService';
import { Avatar } from '../common/Avatar';
import { APP_NAME } from '../../utils/constants';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';

export function AppSidebar({ totalUnread = 0 }) {
  const { user, userProfile } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    try {
      await logoutUser(user?.uid, userProfile?.availability || 'online');
      navigate('/login');
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    }
  };

  return (
    <aside className="app-sidebar">
      <div className="sidebar-top">
        <NavLink to="/chat" className="sidebar-logo" aria-label={APP_NAME}>
          <MessageSquare size={22} aria-hidden="true" />
        </NavLink>

        <nav className="sidebar-nav" aria-label="Primary">
          <NavLink
            to="/chat"
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            aria-label="Chats"
            title="Chats"
          >
            <MessageSquare size={20} aria-hidden="true" />
            {totalUnread > 0 && (
              <span className="sidebar-badge" aria-label={`${totalUnread} unread messages`}>
                {totalUnread > 99 ? '99+' : totalUnread}
              </span>
            )}
          </NavLink>

          <NavLink
            to="/groups"
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            aria-label="Groups"
            title="Groups"
          >
            <Users size={20} aria-hidden="true" />
          </NavLink>

          <NavLink
            to="/discover"
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            aria-label="Discover users and rooms"
            title="Discover"
          >
            <Compass size={20} aria-hidden="true" />
          </NavLink>

          <NavLink
            to="/settings"
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            aria-label="Settings"
            title="Settings"
          >
            <Settings size={20} aria-hidden="true" />
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            aria-label="My profile"
            title="Profile"
          >
            <Avatar
              src={userProfile?.photoURL || user?.photoURL}
              name={userProfile?.displayName || user?.displayName || user?.email}
              size="sm"
              presence={userProfile?.availability || 'online'}
            />
          </NavLink>
        </nav>
      </div>

      <div className="sidebar-bottom">
        <button
          type="button"
          className="sidebar-link"
          onClick={toggleTheme}
          aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title="Toggle theme"
        >
          {resolvedTheme === 'dark' ? (
            <Sun size={19} aria-hidden="true" />
          ) : (
            <Moon size={19} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className="sidebar-link"
          onClick={handleSignOut}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={19} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
