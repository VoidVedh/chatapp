import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ToastContainer } from './components/common/ToastContainer';
import { APP_NAME } from './utils/constants';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const VerifyEmailPage = lazy(() =>
  import('./pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);
const ChatDashboardPage = lazy(() =>
  import('./pages/ChatDashboardPage').then((m) => ({ default: m.ChatDashboardPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const DiscoverPage = lazy(() =>
  import('./pages/DiscoverPage').then((m) => ({ default: m.DiscoverPage }))
);
const GroupsPage = lazy(() =>
  import('./pages/GroupsPage').then((m) => ({ default: m.GroupsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const ROUTE_TITLES = [
  { prefix: '/login', title: `Sign In | ${APP_NAME}` },
  { prefix: '/register', title: `Create Account | ${APP_NAME}` },
  { prefix: '/forgot-password', title: `Reset Password | ${APP_NAME}` },
  { prefix: '/verify-email', title: `Verify Email | ${APP_NAME}` },
  { prefix: '/chat', title: `Messages | ${APP_NAME}` },
  { prefix: '/profile', title: `Profile | ${APP_NAME}` },
  { prefix: '/discover', title: `Discover | ${APP_NAME}` },
  { prefix: '/groups', title: `Groups | ${APP_NAME}` },
  { prefix: '/settings', title: `Settings | ${APP_NAME}` },
  { prefix: '/privacy', title: `Privacy & Security | ${APP_NAME}` },
];

function DocumentTitleUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    const match = ROUTE_TITLES.find((item) => pathname.startsWith(item.prefix));
    document.title = match
      ? match.title
      : pathname === '/'
        ? `${APP_NAME} — Real-Time Messaging`
        : `Page Not Found | ${APP_NAME}`;
  }, [pathname]);

  return null;
}

function PageFallback() {
  return (
    <div className="full-page-loader" role="status" aria-label="Loading page">
      <div className="spinner" aria-hidden="true" />
      <span>Loading...</span>
    </div>
  );
}

export function AppRoutes() {
  return (
    <>
      <DocumentTitleUpdater />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />

          <Route
            path="/verify-email"
            element={
              <ProtectedRoute>
                <VerifyEmailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat/:conversationId"
            element={
              <ProtectedRoute>
                <ChatDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/discover"
            element={
              <ProtectedRoute>
                <DiscoverPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/groups"
            element={
              <ProtectedRoute>
                <GroupsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
            <ToastContainer />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
