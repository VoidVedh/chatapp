import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Avatar } from '../../src/components/common/Avatar';
import { MessageInput } from '../../src/components/chat/MessageInput';
import { MessageBubble } from '../../src/components/chat/MessageBubble';
import { ThemeProvider, useTheme } from '../../src/context/ThemeContext';
import { ToastProvider } from '../../src/context/ToastContext';
import { ProtectedRoute } from '../../src/components/auth/ProtectedRoute';
import { LoginPage } from '../../src/pages/LoginPage';
import { RegisterPage } from '../../src/pages/RegisterPage';
import { ForgotPasswordPage } from '../../src/pages/ForgotPasswordPage';

const mockAuthState = {
  user: null,
  userProfile: null,
  blockedUsers: [],
  blockedUidSet: new Set(),
  loading: false,
  isAuthenticated: false,
  isEmailVerified: false,
  setUser: vi.fn(),
};

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../../src/services/firebase', () => ({
  isFirebaseConfigured: true,
  isStorageEnabled: true,
  isRealtimeDatabaseConfigured: true,
  auth: {},
  db: {},
  rtdb: {},
  storage: {},
  googleProvider: {},
}));

vi.mock('../../src/services/authService', () => ({
  loginWithEmail: vi.fn(),
  loginWithGoogle: vi.fn(),
  registerWithEmail: vi.fn(),
  requestPasswordReset: vi.fn().mockResolvedValue(undefined),
}));

function ThemeHarness() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme-mode">{theme}</span>
      <span data-testid="resolved-theme">{resolvedTheme}</span>
      <button type="button" onClick={() => setTheme('light')}>
        Light
      </button>
      <button type="button" onClick={() => setTheme('dark')}>
        Dark
      </button>
    </div>
  );
}

describe('Core UI components and flows', () => {
  it('renders initials when no avatar image is provided and displays presence dot', () => {
    const { container } = render(<Avatar name="Priya Nair" presence="online" />);
    expect(screen.getByText('PN')).toBeInTheDocument();
    expect(container.querySelector('.presence-dot.online')).toBeInTheDocument();
  });

  it('redirects unauthenticated users away from protected routes', () => {
    mockAuthState.isAuthenticated = false;
    mockAuthState.loading = false;

    render(
      <MemoryRouter initialEntries={['/chat']}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <div>Private Chat</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(screen.queryByText('Private Chat')).not.toBeInTheDocument();
  });

  it('switches dark and light themes and persists choice to localStorage', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Light' }));
    expect(screen.getByTestId('theme-mode')).toHaveTextContent('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('color-scheme')).toBe('light');

    await user.click(screen.getByRole('button', { name: 'Dark' }));
    expect(screen.getByTestId('theme-mode')).toHaveTextContent('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('color-scheme')).toBe('dark');
  });

  it('validates login fields and supports show/hide password toggle', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ThemeProvider>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.type(screen.getByLabelText('Email address'), 'bad-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert')).toHaveTextContent('valid email');
  });

  it('validates confirm password mismatch on registration page', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ThemeProvider>
          <ToastProvider>
            <RegisterPage />
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText('Full name'), 'Sam Lee');
    await user.type(screen.getByLabelText('Username'), 'sam_lee');
    await user.type(screen.getByLabelText('Email address'), 'sam@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.type(screen.getByLabelText('Confirm password'), 'password999');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match');
  });

  it('submits password reset request and shows confirmation', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ThemeProvider>
          <ForgotPasswordPage />
        </ThemeProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText('Email address'), 'sam@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Password reset link sent');
  });

  it('disables send button when message composer is empty and sends trimmed text', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(undefined);

    render(<MessageInput onSend={onSend} />);
    const sendButton = screen.getByRole('button', { name: 'Send message' });
    expect(sendButton).toBeDisabled();

    const input = screen.getByLabelText('Message input');
    await user.type(input, '  Hello world!  ');
    expect(sendButton).toBeEnabled();

    await user.click(sendButton);
    expect(onSend).toHaveBeenCalledWith({ text: 'Hello world!', file: null });
  });

  it('renders message reactions, read receipt, and edit/delete controls for own message', async () => {
    const user = userEvent.setup();
    const onToggleReaction = vi.fn();
    const onDelete = vi.fn();

    render(
      <MessageBubble
        message={{
          id: 'm1',
          text: 'Shipped the release!',
          senderId: 'u1',
          senderName: 'Alice',
          createdAt: new Date(),
          isDeleted: false,
          seq: 1,
          reactions: { u2: ['👍'] },
          _viewerUid: 'u1',
        }}
        isOwn
        showSenderName={false}
        canModerate={false}
        isReadByOther
        onReply={vi.fn()}
        onEdit={vi.fn()}
        onDelete={onDelete}
        onToggleReaction={onToggleReaction}
        onCopy={vi.fn()}
        onReport={vi.fn()}
      />
    );

    expect(screen.getByText('Shipped the release!')).toBeInTheDocument();
    expect(screen.getByLabelText('Read')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit message' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /React with 👍/ }));
    expect(onToggleReaction).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Delete message' }));
    expect(onDelete).toHaveBeenCalled();
  });
});
