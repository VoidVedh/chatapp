import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, Eye, EyeOff, LogOut } from 'lucide-react';
import { AppSidebar } from '../components/layout/AppSidebar';
import { Avatar } from '../components/common/Avatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  changeUserPassword,
  isPasswordProviderUser,
  logoutUser,
} from '../services/authService';
import { isStorageEnabled } from '../services/firebase';
import { uploadAvatar } from '../services/storageService';
import { updateUserProfile } from '../services/userService';
import { AVAILABILITY_OPTIONS } from '../utils/constants';
import {
  validateBio,
  validateConfirmPassword,
  validateDisplayName,
  validatePassword,
  validateUploadFile,
} from '../utils/validators';
import { getFriendlyErrorMessage } from '../utils/errorMessages';
import '../styles/pages.css';

export function ProfilePage() {
  const { user, userProfile, isEmailVerified } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [draft, setDraft] = useState({});
  const [uploadProgress, setUploadProgress] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const displayName = draft.displayName ?? userProfile?.displayName ?? '';
  const bio = draft.bio ?? userProfile?.bio ?? '';
  const availability = draft.availability ?? userProfile?.availability ?? 'online';
  const photoURL = draft.photoURL ?? userProfile?.photoURL ?? '';

  const setDisplayName = (value) => setDraft((prev) => ({ ...prev, displayName: value }));
  const setBio = (value) => setDraft((prev) => ({ ...prev, bio: value }));
  const setAvailability = (value) => setDraft((prev) => ({ ...prev, availability: value }));
  const setPhotoURL = (value) => setDraft((prev) => ({ ...prev, photoURL: value }));

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    const validationError = validateUploadFile(file, { imagesOnly: true });
    if (validationError) {
      addToast({ message: validationError, type: 'error' });
      event.target.value = '';
      return;
    }

    setUploadProgress(0);
    try {
      const uploaded = await uploadAvatar(user.uid, file, setUploadProgress);
      setPhotoURL(uploaded.url);
      await updateUserProfile(user.uid, {
        displayName: displayName || userProfile?.displayName || 'User',
        bio,
        availability,
        photoURL: uploaded.url,
      });
      addToast({ message: 'Profile picture updated.', type: 'success' });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setUploadProgress(null);
      event.target.value = '';
    }
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    const err = validateDisplayName(displayName) || validateBio(bio);
    if (err) {
      addToast({ message: err, type: 'error' });
      return;
    }

    setSavingProfile(true);
    try {
      await updateUserProfile(user.uid, {
        displayName,
        bio,
        availability,
        photoURL,
      });
      setDraft({});
      addToast({ message: 'Profile saved.', type: 'success' });
    } catch (error) {
      addToast({ message: getFriendlyErrorMessage(error), type: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Current password is required.');
      return;
    }
    const err =
      validatePassword(newPassword) ||
      validateConfirmPassword(newPassword, confirmNewPassword);
    if (err) {
      setPasswordError(err);
      return;
    }

    setSavingPassword(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      addToast({ message: 'Password updated successfully.', type: 'success' });
    } catch (error) {
      setPasswordError(getFriendlyErrorMessage(error));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = async () => {
    await logoutUser(user?.uid, availability);
    navigate('/login', { replace: true });
  };

  const hasPasswordProvider = isPasswordProviderUser(user);

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="page-scroll">
        <div className="page-container">
          <header className="page-header">
            <div>
              <h1>Your Profile</h1>
              <p>Manage your public identity, availability status, and account security.</p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={handleSignOut}>
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </header>

          <section className="card">
            <div className="profile-hero">
              <Avatar
                src={photoURL}
                name={displayName || user?.email}
                size="xl"
                presence={availability}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: '1.15rem', fontWeight: 650 }}>
                  {userProfile?.displayName || user?.displayName || 'Chat User'}
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  @{userProfile?.username || 'username'}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="visually-hidden"
                    onChange={handleAvatarChange}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={!isStorageEnabled || uploadProgress !== null}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera size={15} aria-hidden="true" />
                    {uploadProgress !== null
                      ? `Uploading ${uploadProgress}%`
                      : 'Change picture'}
                  </button>
                  {photoURL && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setPhotoURL('')}
                    >
                      Remove picture
                    </button>
                  )}
                </div>
                {!isStorageEnabled && (
                  <span className="form-hint">
                    Avatar uploads are disabled because Firebase Storage is turned off.
                  </span>
                )}
              </div>
            </div>

            <form className="auth-form" onSubmit={handleSaveProfile}>
              <div className="form-field">
                <label className="form-label" htmlFor="profile-display-name">
                  Display name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  className="input"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={60}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="profile-bio">
                  Bio
                </label>
                <textarea
                  id="profile-bio"
                  className="textarea"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={240}
                  placeholder="Tell others a bit about yourself..."
                />
                <span className="form-hint">{bio.length} / 240 characters</span>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="profile-availability">
                  Availability status
                </label>
                <select
                  id="profile-availability"
                  className="select"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  {AVAILABILITY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <span className="form-label">Private email address</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span>{user?.email || 'No email linked'}</span>
                  <span className={`badge ${isEmailVerified ? 'badge-soft' : ''}`}>
                    {isEmailVerified ? 'Verified' : 'Unverified'}
                  </span>
                  {!isEmailVerified && (
                    <Link to="/verify-email" style={{ fontSize: '0.84rem' }}>
                      Verify now
                    </Link>
                  )}
                </div>
                <span className="form-hint">
                  Your email is stored privately and never appears in public search results.
                </span>
              </div>

              <div>
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save profile'}
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Change Password</h2>
                <p className="card-subtitle">
                  Confirm your current password before setting a new one.
                </p>
              </div>
            </div>

            {!hasPasswordProvider ? (
              <p className="form-hint" style={{ margin: 0 }}>
                Your account signs in through Google. Manage your password in your Google
                Account security settings.
              </p>
            ) : (
              <form className="auth-form" onSubmit={handleChangePassword} noValidate>
                {passwordError && (
                  <div className="alert alert-error" role="alert">
                    {passwordError}
                  </div>
                )}

                <div className="form-field">
                  <label className="form-label" htmlFor="current-password">
                    Current password
                  </label>
                  <div className="input-with-action">
                    <input
                      id="current-password"
                      type={showPasswords ? 'text' : 'password'}
                      className="input"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="input-action-btn"
                      onClick={() => setShowPasswords((prev) => !prev)}
                      aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                      aria-pressed={showPasswords}
                    >
                      {showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="new-password">
                    New password
                  </label>
                  <input
                    id="new-password"
                    type={showPasswords ? 'text' : 'password'}
                    className="input"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="confirm-new-password">
                    Confirm new password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showPasswords ? 'text' : 'password'}
                    className="input"
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                    {savingPassword ? 'Updating password...' : 'Update password'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
