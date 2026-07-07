import './App.css'
import { Suspense, useEffect } from 'react'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { setupIframeMessaging } from './lib/iframe-messaging';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth, getRoleDashboard } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import { canAccessPage } from '@/lib/roles';
import { CheckInSuccessProvider } from '@/components/shared/CheckInSuccessBanner';

const { Pages, Layout, mainPage } = pagesConfig;

// Public routes that don't require auth
const PUBLIC_ROUTES = new Set(['Login', 'MemberLookup']);

setupIframeMessaging();

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const Spinner = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

/** Wraps a page — redirects to /Login if not authenticated, or /forbidden if no role access */
const ProtectedRoute = ({ pageName, children }) => {
  const { isAuthenticated, isLoadingAuth, user } = useAuth();
  const location = useLocation();

  if (isLoadingAuth) return <Spinner />;

  if (!isAuthenticated) {
    return <Navigate to={`/Login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (pageName && !canAccessPage(user, pageName)) {
    return <Navigate to={getRoleDashboard(user?.role)} replace />;
  }

  return children;
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated, user,
          postLoginRedirect, clearPostLoginRedirect } = useAuth();
  const navigate = useNavigate();

  // Handle post-login navigation (covers Google OAuth redirect)
  useEffect(() => {
    if (postLoginRedirect && isAuthenticated) {
      clearPostLoginRedirect();
      navigate(postLoginRedirect, { replace: true });
    }
  }, [postLoginRedirect, isAuthenticated]);

  if (isLoadingPublicSettings || isLoadingAuth) return <Spinner />;

  if (authError?.type === 'user_not_registered') return <UserNotRegisteredError />;

  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        {/* Public: Login */}
        <Route path="/Login" element={<Pages.Login />} />

        {/* Public: MemberLookup (kiosk use) */}
        <Route path="/MemberLookup" element={<Pages.MemberLookup />} />

        {/* Root: redirect to role dashboard if logged in, else to Login */}
        <Route
          path="/"
          element={
            isAuthenticated
              ? <Navigate to={getRoleDashboard(user?.role)} replace />
              : <Navigate to="/Login" replace />
          }
        />

        {/* All named pages — protected by role */}
        {Object.entries(Pages)
          .filter(([name]) => !PUBLIC_ROUTES.has(name))
          .map(([name, Page]) => (
            <Route
              key={name}
              path={`/${name}`}
              element={
                <ProtectedRoute pageName={name}>
                  <LayoutWrapper currentPageName={name}>
                    <Page />
                  </LayoutWrapper>
                </ProtectedRoute>
              }
            />
          ))}

        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <CheckInSuccessProvider>
          <Router>
            <NavigationTracker />
            <AuthenticatedApp />
          </Router>
          <Toaster />
          <VisualEditAgent />
        </CheckInSuccessProvider>
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App
