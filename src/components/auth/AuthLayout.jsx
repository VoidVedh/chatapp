import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { APP_NAME } from '../../utils/constants';
import '../../styles/auth.css';

function formatEditionDate() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function AuthLayout({ title, subtitle, children, footer }) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="newspaper-masthead">
          <div className="newspaper-dateline">
            <span>Vol. I · Live Edition</span>
            <span>{formatEditionDate()}</span>
          </div>
          <Link to="/" className="newspaper-title-link">
            The {APP_NAME} Dispatch
          </Link>
          <span className="newspaper-tagline">Real-Time Correspondence &amp; Group Wire</span>
        </div>

        <header className="auth-header">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </header>

        {children}

        <div className="auth-footer">
          {footer && <div>{footer}</div>}
          <div className="auth-footer-meta">
            <Link to="/privacy">Privacy &amp; Security</Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === 'dark'
                  ? 'Switch to classic newsprint theme'
                  : 'Switch to night press theme'
              }
            >
              {resolvedTheme === 'dark' ? (
                <>
                  <Sun size={13} aria-hidden="true" /> Newsprint
                </>
              ) : (
                <>
                  <Moon size={13} aria-hidden="true" /> Night Edition
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
