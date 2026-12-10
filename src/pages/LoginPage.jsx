import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { loginWithEmail, loginWithGoogle } from '../services/authService';
import { isFirebaseConfigured } from '../services/firebase';
import { validateEmail } from '../utils/validators';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export function LoginPage() {
  const { isAuthenticated, userProfile } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/chat';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated && userProfile && !submitting) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
      addToast({ message: 'Signed in successfully.', type: 'success' });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      addToast({ message: 'Signed in with Google.', type: 'success' });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to your conversations."
      footer={
        <>
          New to ChatApp? <Link to="/register">Create an account</Link>
        </>
      }
    >
      {!isFirebaseConfigured && (
        <div className="alert alert-warning" role="alert">
          Firebase environment variables are not configured yet. Copy .env.example to .env
          or start with VITE_USE_FIREBASE_EMULATORS=true.
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label className="form-label" htmlFor="login-email">
            Email address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            className="input"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="form-field">
          <div className="auth-row">
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <div className="input-with-action">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="input"
              autoComplete="current-password"
              enterKeyHint="done"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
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

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={submitting || !isFirebaseConfigured}
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <div className="auth-divider">or</div>

      <button
        type="button"
        className="btn btn-secondary auth-submit"
        onClick={handleGoogleLogin}
        disabled={submitting || !isFirebaseConfigured}
      >
        Continue with Google
      </button>
    </AuthLayout>
  );
}
