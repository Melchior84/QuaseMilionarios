import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { PendingApprovalPage } from './pages/PendingApprovalPage';
import { PoolDetailPage } from './pages/PoolDetailPage';
import { PoolsPage } from './pages/PoolsPage';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500/20 border-t-brand-400" />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  if (user.approvalStatus !== 'APPROVED') {
    return <PendingApprovalPage />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<PoolsPage />} />
        <Route path="/boloes/:id" element={<PoolDetailPage />} />
        <Route
          path="/admin"
          element={
            user.role === 'ADMIN' ? <AdminPage /> : <Navigate to="/" replace />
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
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
