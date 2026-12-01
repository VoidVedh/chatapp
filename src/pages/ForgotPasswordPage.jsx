import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { requestPasswordReset } from '../services/authService';
import { isFirebaseConfigured } from '../services/firebase';
import { validateEmail } from '../utils/validators';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSent(false);

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your account email and we will send you a password reset link."
      footer={
        <>
          Remembered your password? <Link to="/login">Back to sign in</Link>
        </>
      }
    >
      {!isFirebaseConfigured && (
        <div className="alert alert-warning" role="alert">
          Firebase environment variables are not configured yet. Add your VITE_FIREBASE_*
          variables in .env or Vercel Project Settings.
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {sent && (
        <div className="alert alert-success" role="status">
          Password reset link sent to <strong>{email}</strong>. Check your inbox and spam
          folder to complete the reset.
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label className="form-label" htmlFor="reset-email">
            Email address
          </label>
          <input
            id="reset-email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={submitting || !isFirebaseConfigured}
        >
          {submitting ? 'Sending link...' : 'Send reset link'}
        </button>
      </form>
    </AuthLayout>
  );
}
