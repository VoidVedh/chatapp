import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  MessageSquare,
  Moon,
  Paperclip,
  ShieldCheck,
  Sun,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { APP_NAME } from '../utils/constants';
import '../styles/landing.css';

const FEATURES = [
  {
    icon: Zap,
    title: 'Instant Real-Time Sync',
    description:
      'Live Firestore listeners deliver messages, reactions, replies, edits, and read receipts immediately without page refreshes.',
  },
  {
    icon: Users,
    title: 'Direct, Group & Public Chats',
    description:
      'Start duplicate-safe 1-to-1 conversations, create managed private groups with owner and admin roles, or join public rooms.',
  },
  {
    icon: ShieldCheck,
    title: 'Rule-Enforced Security',
    description:
      'Deny-by-default Firestore, Realtime Database, and Storage rules protect private conversations, blocks, and personal email data.',
  },
  {
    icon: Paperclip,
    title: 'Validated Media Sharing',
    description:
      'Share images and PDF attachments with 5 MB validation, upload progress tracking, and participant-only access checks.',
  },
  {
    icon: Lock,
    title: 'Complete Auth Flow',
    description:
      'Email/password and Google Sign-In with atomic unique usernames, email verification, password reset, and protected routes.',
  },
  {
    icon: MessageSquare,
    title: 'Live Presence & Typing',
    description:
      'Firebase Realtime Database powers accurate online, away, Do Not Disturb, last-seen status, and real-time typing indicators.',
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-mark" aria-hidden="true">
            <MessageSquare size={18} />
          </span>
          <span>{APP_NAME}</span>
        </Link>

        <nav className="landing-nav-actions" aria-label="Landing navigation">
          <button
            type="button"
            className="btn-icon"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link to="/privacy" className="btn btn-ghost">
            Privacy
          </Link>
          {isAuthenticated ? (
            <Link to="/chat" className="btn btn-primary">
              Open Chat
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Create account
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div>
            <div className="landing-eyebrow">
              <Zap size={14} aria-hidden="true" />
              <span>Real-time React + Firebase messaging</span>
            </div>
            <h1>Fast, focused team and group messaging built with clean architecture.</h1>
            <p>
              ChatApp brings direct messages, role-managed groups, public chatrooms,
              live presence, typing indicators, and security-rule-enforced privacy into
              one responsive workspace.
            </p>
            <div className="landing-cta">
              {isAuthenticated ? (
                <Link to="/chat" className="btn btn-primary">
                  Go to Dashboard
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary">
                    Get started free
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link to="/login" className="btn btn-secondary">
                    Sign in to existing account
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="landing-preview" aria-label="Chat interface preview">
            <div className="landing-preview-header">
              <div className="landing-preview-user">
                <span className="avatar avatar-sm" aria-hidden="true">
                  PR
                  <span className="presence-dot online" />
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Product Engineering</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    4 members · 3 online
                  </div>
                </div>
              </div>
              <span className="badge badge-soft">Live sync</span>
            </div>

            <div className="landing-preview-messages">
              <div className="preview-bubble in">
                Did the Firestore security rules pass the emulator suite?
                <span className="preview-meta">Maya · 10:14 AM</span>
              </div>
              <div className="preview-bubble out">
                Yes — private chats, group roles, and block checks are all verified.
                <span className="preview-meta">You · 10:15 AM · Read</span>
              </div>
              <div className="preview-bubble in">
                Awesome, pushing the staging build to Firebase Hosting next.
                <span className="preview-meta">Alex · 10:16 AM · 👍 2</span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-features">
          <h2>Built for clarity, security, and real-time responsiveness</h2>
          <div className="feature-grid">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="feature-card">
                  <div className="feature-icon" aria-hidden="true">
                    <Icon size={18} />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <span>{APP_NAME} — Built with React, Vite, and Firebase.</span>
          <div style={{ display: 'flex', gap: 16 }}>
            <Link to="/privacy">Privacy & Security</Link>
            <Link to="/login">Sign in</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
