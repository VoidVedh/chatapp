import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { APP_NAME } from '../../utils/constants';
import '../../styles/auth.css';

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link to="/" className="auth-brand">
          <span className="auth-brand-mark" aria-hidden="true">
            <MessageSquare size={18} />
          </span>
          <span>{APP_NAME}</span>
        </Link>

        <header className="auth-header">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </header>

        {children}

        {footer && <div className="auth-footer">{footer}</div>}
      </section>
    </main>
  );
}
