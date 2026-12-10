import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  logoutUser,
  refreshAuthUser,
  resendVerificationEmail,
} from '../services/authService';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

export function VerifyEmailPage() {
  const { user, userProfile, isEmailVerified, setEmailVerified } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');

  const handleResend = async () => {
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      await resendVerificationEmail();
      setStatusMessage('A fresh verification link has been sent to your email.');
      addToast({ message: 'Verification email sent.', type: 'success' });
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await refreshAuthUser();
      const verified = Boolean(updated?.emailVerified);
      setEmailVerified?.(verified);
      if (verified) {
        addToast({ message: 'Email verified!', type: 'success' });
        navigate('/chat', { replace: true });
      } else {
        setStatusMessage('Email is not marked verified yet. Click the link in your inbox, then check again.');
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await logoutUser(user?.uid, userProfile?.availability || 'online');
    navigate('/login', { replace: true });
  };

  return (
    <AuthLayout
      title="Verify your email"
      subtitle={`We sent a verification link to ${user?.email || 'your email address'}.`}
    >
      {isEmailVerified && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>Your email address is verified.</span>
        </div>
      )}

      {statusMessage && (
        <div className="alert alert-info" role="status">
          {statusMessage}
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          type="button"
          className="btn btn-primary auth-submit"
          onClick={handleRefresh}
          disabled={busy}
        >
          <RefreshCw size={16} aria-hidden="true" />
          I have verified my email
        </button>

        <button
          type="button"
          className="btn btn-secondary auth-submit"
          onClick={handleResend}
          disabled={busy}
        >
          <MailCheck size={16} aria-hidden="true" />
          Resend verification email
        </button>

        <button
          type="button"
          className="btn btn-ghost auth-submit"
          onClick={() => navigate('/chat')}
        >
          Continue to ChatApp
        </button>

        <button
          type="button"
          className="btn btn-ghost auth-submit"
          onClick={handleSignOut}
        >
          Sign out
        </button>
      </div>
    </AuthLayout>
  );
}
