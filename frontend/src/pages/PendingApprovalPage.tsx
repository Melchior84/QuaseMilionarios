import { useState } from 'react';
import { Clock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl">
        <div
          className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl ${
            isRejected
              ? 'bg-rose-500/15 text-rose-400'
              : 'bg-amber-500/15 text-amber-400'
          }`}
        >
          {isRejected ? (
            <ShieldAlert className="h-8 w-8" />
          ) : (
            <Clock className="h-8 w-8" />
          )}
        </div>

        <h1 className="font-display text-2xl font-bold text-white">
          {isRejected ? 'Acesso não aprovado' : 'Aguardando aprovação'}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          {isRejected ? (
            <>
              O cadastro vinculado ao e-mail{' '}
              <span className="font-semibold text-slate-200">
                {user?.email}
              </span>{' '}
              foi recusado por um administrador. Entre em contato com o
              organizador do bolão caso acredite que houve engano.
            </>
          ) : (
            <>
              Olá, <span className="font-semibold text-white">{user?.name}</span>
              ! O domínio do e-mail{' '}
              <span className="font-semibold text-slate-200">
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
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-brand-400 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`}
              />
              <span>{checking ? 'Verificando...' : 'Verificar aprovação'}</span>
            </button>
          )}
          <button
            onClick={logout}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair da conta</span>
          </button>
        </div>

        <p className="mt-6 text-xs text-slate-500">
          Quase Milionários •{' '}
          <span className="font-semibold text-brand-400">Studios Melk</span>
        </p>
      </div>
    </div>
  );
}
