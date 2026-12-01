import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/pages.css';

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <main className="not-found-page">
      <div className="not-found-code">404</div>
      <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Page not found</h1>
      <p style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: 380 }}>
        The page you requested does not exist or may have moved.
      </p>
      <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
        <Link to={isAuthenticated ? '/chat' : '/'} className="btn btn-primary">
          {isAuthenticated ? 'Back to Chats' : 'Go to Home'}
        </Link>
        {!isAuthenticated && (
          <Link to="/login" className="btn btn-secondary">
            Sign in
          </Link>
        )}
      </div>
    </main>
  );
}
