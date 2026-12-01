import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Monitor, Moon, Shield, Sun, User } from 'lucide-react';
import { AppSidebar } from '../components/layout/AppSidebar';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { logoutUser } from '../services/authService';
import { unblockUser, updateUserPreferences } from '../services/userService';
import {
  isBrowserNotificationSupported,
  playMessageSound,
  requestBrowserNotificationPermission,
} from '../utils/notifications';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import '../styles/pages.css';

export function SettingsPage() {
  const { user, userProfile, blockedUsers } = useAuth();
  const { theme, systemTheme, setTheme } = useTheme();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [browserPermission, setBrowserPermission] = useState(
    isBrowserNotificationSupported() ? Notification.permission : 'unsupported'
  );
  const [busyUid, setBusyUid] = useState('');

  const prefs = userProfile?.preferences || {
    theme: 'dark',
    notifications: true,
    sound: true,
  };

  const persistPreference = async (patch) => {
    const nextPrefs = { ...prefs, ...patch };
    if (user?.uid) {
      try {
        await updateUserPreferences(user.uid, nextPrefs);
      } catch (error) {
        addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
      }
    }
  };

  const handleThemeChange = async (nextTheme) => {
    setTheme(nextTheme);
    await persistPreference({ theme: nextTheme });
    addToast({ message: `Theme set to ${nextTheme}.`, type: 'info', duration: 2200 });
  };

  const handleToggleInAppNotifications = async (checked) => {
    await persistPreference({ notifications: checked });
    addToast({
      message: checked ? 'In-app notifications enabled.' : 'In-app notifications muted.',
      type: 'info',
    });
  };

  const handleToggleSound = async (checked) => {
    await persistPreference({ sound: checked });
    if (checked) {
      playMessageSound();
    }
    addToast({
      message: checked ? 'Message sounds enabled.' : 'Message sounds muted.',
      type: 'info',
    });
  };

  const handleEnableBrowserNotifications = async () => {
    const result = await requestBrowserNotificationPermission();
    setBrowserPermission(result);
    if (result === 'granted') {
      addToast({ message: 'Browser notifications enabled.', type: 'success' });
    } else if (result === 'denied') {
      addToast({
        message: 'Browser notifications were blocked. Enable them in browser site settings.',
        type: 'error',
      });
    }
  };

  const handleUnblock = async (blockedUid) => {
    setBusyUid(blockedUid);
    try {
      await unblockUser(user.uid, blockedUid);
      addToast({ message: 'User unblocked.', type: 'info' });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setBusyUid('');
    }
  };

  const handleSignOut = async () => {
    await logoutUser(user?.uid, userProfile?.availability || 'online');
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="page-scroll">
        <div className="page-container">
          <header className="page-header">
            <div>
              <h1>Settings</h1>
              <p>Customize appearance, notifications, privacy, and blocked accounts.</p>
            </div>
          </header>

          <section className="card">
            <h2 className="card-title">Appearance</h2>
            <div className="setting-row">
              <div className="setting-info">
                <h3>Color theme</h3>
                <p>Choose dark mode, light mode, or follow your operating system.</p>
              </div>
              <div className="segmented-control" role="radiogroup" aria-label="Color theme">
                <button
                  type="button"
                  role="radio"
                  aria-checked={theme === 'dark'}
                  className={`segmented-btn${theme === 'dark' ? ' active' : ''}`}
                  onClick={() => handleThemeChange('dark')}
                >
                  <Moon size={14} aria-hidden="true" />
                  Dark
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={theme === 'light'}
                  className={`segmented-btn${theme === 'light' ? ' active' : ''}`}
                  onClick={() => handleThemeChange('light')}
                >
                  <Sun size={14} aria-hidden="true" />
                  Light
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={theme === 'system'}
                  className={`segmented-btn${theme === 'system' ? ' active' : ''}`}
                  onClick={() => handleThemeChange('system')}
                >
                  <Monitor size={14} aria-hidden="true" />
                  System ({systemTheme})
                </button>
              </div>
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">Notifications & Sound</h2>

            <div className="setting-row">
              <div className="setting-info">
                <h3>In-app message notifications</h3>
                <p>Show toast alerts when a new message arrives in another conversation.</p>
              </div>
              <label className="switch-toggle">
                <span className="visually-hidden">Enable in-app message notifications</span>
                <input
                  type="checkbox"
                  checked={prefs.notifications !== false}
                  onChange={(e) => handleToggleInAppNotifications(e.target.checked)}
                />
              </label>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <h3>Message sound</h3>
                <p>Play a subtle tone for incoming messages while the app is open.</p>
              </div>
              <label className="switch-toggle">
                <span className="visually-hidden">Enable message sounds</span>
                <input
                  type="checkbox"
                  checked={prefs.sound !== false}
                  onChange={(e) => handleToggleSound(e.target.checked)}
                />
              </label>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <h3>Browser tab notifications</h3>
                <p>
                  Show desktop alerts when ChatApp is open in a background tab. Background
                  push notifications while closed are not enabled.
                </p>
              </div>
              {browserPermission === 'granted' ? (
                <span className="badge badge-soft">Enabled</span>
              ) : browserPermission === 'unsupported' ? (
                <span className="badge">Unsupported</span>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleEnableBrowserNotifications}
                >
                  <Bell size={14} aria-hidden="true" />
                  Allow alerts
                </button>
              )}
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">Blocked Users</h2>
            <p className="card-subtitle" style={{ marginTop: -8 }}>
              Blocked users cannot start direct chats with you or send messages in existing
              direct chats (enforced by Firestore security rules).
            </p>
            {blockedUsers.length === 0 ? (
              <p className="form-hint" style={{ margin: 0 }}>
                You have not blocked any users.
              </p>
            ) : (
              <ul className="user-list">
                {blockedUsers.map((entry) => (
                  <li key={entry.id} className="user-list-item">
                    <div>
                      <div className="user-list-name">{entry.displayName}</div>
                      <div className="user-list-sub">
                        {entry.username ? `@${entry.username}` : entry.blockedUid}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyUid === entry.blockedUid}
                      onClick={() => handleUnblock(entry.blockedUid)}
                    >
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 className="card-title">Account & Privacy</h2>

            <div className="setting-row">
              <div className="setting-info">
                <h3>Profile & Password</h3>
                <p>Update your display name, bio, profile picture, or account password.</p>
              </div>
              <Link to="/profile" className="btn btn-secondary btn-sm">
                <User size={14} aria-hidden="true" />
                Manage profile
              </Link>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <h3>Privacy & Security Information</h3>
                <p>Read how your data, messages, and Firebase rules protect your account.</p>
              </div>
              <Link to="/privacy" className="btn btn-secondary btn-sm">
                <Shield size={14} aria-hidden="true" />
                View privacy info
              </Link>
            </div>

            <div className="setting-row">
              <div className="setting-info">
                <h3>Sign out</h3>
                <p>End your current session and mark your status offline.</p>
              </div>
              <button type="button" className="btn btn-danger-soft btn-sm" onClick={handleSignOut}>
                <LogOut size={14} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
