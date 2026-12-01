import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppSidebar } from '../components/layout/AppSidebar';
import '../styles/pages.css';

export function PrivacyPage() {
  const { isAuthenticated } = useAuth();

  const content = (
    <main className="page-scroll">
      <div className="page-container">
        <header className="page-header">
          <div>
            <h1>Privacy & Security Information</h1>
            <p>Transparent overview of how ChatApp stores, secures, and accesses your data.</p>
          </div>
          <Link to={isAuthenticated ? '/settings' : '/login'} className="btn btn-secondary btn-sm">
            <ArrowLeft size={15} aria-hidden="true" />
            {isAuthenticated ? 'Back to Settings' : 'Back to Sign in'}
          </Link>
        </header>

        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={20} style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <h2 className="card-title">How Your Data Is Separated</h2>
          </div>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Private account fields such as your email address and personal notification
            preferences live inside <code>users/{'{uid}'}</code>, which Firestore Security Rules
            restrict exclusively to your own authenticated user ID. Public discovery uses a
            separate <code>publicProfiles/{'{uid}'}</code> collection that only exposes your
            display name, username, bio, avatar URL, and availability status.
          </p>
        </section>

        <section className="card">
          <h2 className="card-title">Encryption & Honest Limitations</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            All communication between your browser and Firebase is encrypted in transit over
            HTTPS/TLS, and Firebase encrypts stored data at rest on Google Cloud servers.
            ChatApp does <strong>not</strong> implement client-side end-to-end encryption
            (E2EE), meaning authorized project administrators with backend console access
            could inspect stored records, and server-side security rules evaluate document
            fields in plaintext.
          </p>
        </section>

        <section className="card">
          <h2 className="card-title">Access Control, Blocking & Reporting</h2>
          <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li>
              Private direct messages and private groups are readable and writable only by
              explicitly listed participants validated in Firestore Security Rules.
            </li>
            <li>
              Blocking a user creates a record in your private <code>blockedUsers</code>{' '}
              subcollection that Firestore rules check to prevent new direct chats, messages,
              or group invitations between you and the blocked user.
            </li>
            <li>
              File attachments are capped at 5 MB, checked for safe MIME types, and guarded
              by Firebase Storage rules that verify conversation membership.
            </li>
            <li>
              Because ChatApp uses a serverless Firebase architecture without a custom API
              gateway, fine-grained per-second rate limiting and automated moderation queues
              would require adding Cloud Functions or Firebase App Check in production.
            </li>
          </ul>
        </section>
      </div>
    </main>
  );

  if (!isAuthenticated) {
    return <div style={{ minHeight: '100%' }}>{content}</div>;
  }

  return (
    <div className="app-shell">
      <AppSidebar />
      {content}
    </div>
  );
}
