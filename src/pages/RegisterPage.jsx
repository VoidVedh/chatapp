import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { loginWithGoogle, registerWithEmail } from '../services/authService';
import { isFirebaseConfigured } from '../services/firebase';
import {
  validateConfirmPassword,
  validateDisplayName,
  validateEmail,
  validatePassword,
  validateUsername,
} from '../utils/validators';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export function RegisterPage() {
  const { isAuthenticated, userProfile } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated && userProfile && !submitting) {
    return <Navigate to="/chat" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const validationError =
      validateDisplayName(fullName) ||
      validateUsername(username) ||
      validateEmail(email) ||
      validatePassword(password) ||
      validateConfirmPassword(password, confirmPassword);

    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail({ fullName, username, email, password });
      addToast({
        message: 'Account created! A verification email has been sent.',
        type: 'success',
      });
      navigate('/verify-email', { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      addToast({ message: 'Signed in with Google.', type: 'success' });
      navigate('/chat', { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join ChatApp with a unique username and start messaging in real time."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      {!isFirebaseConfigured && (
        <div className="alert alert-warning" role="alert">
          Firebase environment variables are not configured yet. Add your VITE_FIREBASE_*
          variables in .env (locally) or in Vercel Project Settings &gt; Environment Variables.
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label className="form-label" htmlFor="register-fullname">
            Full name
          </label>
          <input
            id="register-fullname"
            name="full-name"
            type="text"
            className="input"
            autoComplete="name"
            enterKeyHint="next"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Rivera"
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="register-username">
            Username
          </label>
          <span id="username-hint" className="form-hint">
            3 to 24 characters: letters, numbers, and underscores only.
          </span>
          <input
            id="register-username"
            name="username"
            type="text"
            className="input"
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            aria-describedby="username-hint"
            enterKeyHint="next"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="alex_rivera"
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="register-email">
            Email address
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            spellCheck={false}
            enterKeyHint="next"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            required
          />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="register-password">
            Password
          </label>
          <span id="password-hint" className="form-hint">
            Use at least 8 characters.
          </span>
          <div className="input-with-action">
            <input
              id="register-password"
              name="new-password"
              type={showPassword ? 'text' : 'password'}
              className="input"
              autoComplete="new-password"
              aria-describedby="password-hint"
              enterKeyHint="next"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              required
            />
            <button
              type="button"
              className="input-action-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="register-confirm-password">
            Confirm password
          </label>
          <div className="input-with-action">
            <input
              id="register-confirm-password"
              name="confirm-password"
              type={showConfirm ? 'text' : 'password'}
              className="input"
              autoComplete="new-password"
              enterKeyHint="done"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              required
            />
            <button
              type="button"
              className="input-action-btn"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              aria-pressed={showConfirm}
            >
              {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={submitting || !isFirebaseConfigured}
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <div className="auth-divider">or</div>

      <button
        type="button"
        className="btn btn-secondary auth-submit"
        onClick={handleGoogleSignUp}
        disabled={submitting || !isFirebaseConfigured}
      >
        Continue with Google
      </button>
    </AuthLayout>
  );
}
