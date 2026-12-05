import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AdminPage } from './pages/AdminPage';
import { AuditPage } from './pages/AuditPage';
import { AuthPage } from './pages/AuthPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { ForceChangePasswordPage } from './pages/ForceChangePasswordPage';
import { HomeEasterPage } from './pages/HomeEasterPage';
import { HomeIndependencePage } from './pages/HomeIndependencePage';
import { HomePage } from './pages/HomePage';
import { HomeRouterPage } from './pages/HomeRouterPage';
import { HomeSaoJoaoPage } from './pages/HomeSaoJoaoPage';
import { HomeYearEndPage } from './pages/HomeYearEndPage';
import { OrganizationPage } from './pages/OrganizationPage';
import { PendingApprovalPage } from './pages/PendingApprovalPage';
import { PlansPage } from './pages/PlansPage';
import { PoolDetailPage } from './pages/PoolDetailPage';
import { PoolsPage } from './pages/PoolsPage';
import { PrivacyTermsPage } from './pages/PrivacyTermsPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ResultsCenterPage } from './pages/ResultsCenterPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { WalletPage } from './pages/WalletPage';

function AppRoutes() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (location.pathname === '/confirmar-email') {
    return <VerifyEmailPage />;
  }

  if (location.pathname === '/redefinir-senha') {
    return <ResetPasswordPage />;
  }

  if (
    location.pathname === '/privacidade' ||
    location.pathname === '/termos'
  ) {
    return <PrivacyTermsPage />;
  }

  if (location.pathname === '/preview/home/classic') {
    return <HomePage />;
  }

  if (location.pathname === '/preview/home/year-end') {
    return <HomeYearEndPage previewMode />;
  }

  if (location.pathname === '/preview/home/sao-joao') {
    return <HomeSaoJoaoPage previewMode />;
  }

  if (location.pathname === '/preview/home/independence') {
    return <HomeIndependencePage previewMode />;
  }

  if (location.pathname === '/preview/home/easter') {
    return <HomeEasterPage previewMode />;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500/20 border-t-brand-500 dark:border-t-brand-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<HomeRouterPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/planos" element={<PlansPage publicStandalone />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (user.mustChangePassword) {
    return <ForceChangePasswordPage />;
  }

  if (user.approvalStatus !== 'APPROVED') {
    return <PendingApprovalPage />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<PoolsPage mode="single" />} />
        <Route path="/series" element={<PoolsPage mode="series" />} />
        <Route path="/boloes/:id" element={<PoolDetailPage />} />
        <Route path="/resultados" element={<ResultsCenterPage />} />
        <Route path="/carteira" element={<WalletPage />} />
        <Route path="/planos" element={<PlansPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/perfil" element={<ProfilePage />} />
        <Route
          path="/organizacao"
          element={
            user.role === 'ADMIN' || user.role === 'ORGANIZER' ? (
              <OrganizationPage />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route
          path="/admin"
          element={
            user.role === 'ADMIN' ? <AdminPage /> : <Navigate to="/" replace />
          }
        />
        <Route
          path="/auditoria"
          element={
            user.isAuditor || user.role === 'AUDITOR' ? (
              <AuditPage />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <AppRoutes />
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
