import { useState } from 'react';
import { Clock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../contexts/AuthContext';

export function PendingApprovalPage() {
  const { user, logout, refreshUser } = useAuth();
  const [checking, setChecking] = useState(false);

  const isRejected = user?.approvalStatus === 'REJECTED';

  const handleRefresh = async () => {
    setChecking(true);
    try {
      await refreshUser();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 transition-colors duration-200 dark:bg-slate-950">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-2xl">
        <div
          className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl ${
            isRejected
              ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
              : 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
          }`}
        >
          {isRejected ? (
            <ShieldAlert className="h-8 w-8" />
          ) : (
            <Clock className="h-8 w-8" />
          )}
        </div>

        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {isRejected ? 'Acesso não aprovado' : 'Aguardando aprovação'}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {isRejected ? (
            <>
              O cadastro vinculado ao e-mail{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-200">
                {user?.email}
              </span>{' '}
              foi recusado por um administrador. Entre em contato com o
              organizador do bolão caso acredite que houve engano.
            </>
          ) : (
            <>
              Olá,{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {user?.name}
              </span>
              ! O domínio do e-mail{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-200">
                {user?.email}
              </span>{' '}
              não está na lista de domínios de confiança. Assim que um
              administrador aprovar seu cadastro, você terá acesso completo aos
              bolões.
            </>
          )}
        </p>

        <div className="mt-7 flex flex-col gap-3">
          {!isRejected && (
            <button
              onClick={handleRefresh}
              disabled={checking}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-500 disabled:opacity-60 dark:bg-brand-500 dark:text-slate-950 dark:hover:bg-brand-400"
            >
              <RefreshCw
                className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`}
              />
              <span>{checking ? 'Verificando...' : 'Verificar aprovação'}</span>
            </button>
          )}
          <button
            onClick={logout}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair da conta</span>
          </button>
        </div>

        <p className="mt-6 text-xs text-slate-500">
          Quase Milionários •{' '}
          <span className="font-semibold text-brand-600 dark:text-brand-400">
            Studios Melk
          </span>
        </p>
      </div>
    </div>
  );
}
