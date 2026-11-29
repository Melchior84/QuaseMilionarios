import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ClipboardList,
  Clover,
  FileSearch,
  LogOut,
  MessageSquarePlus,
  ShieldCheck,
  Ticket,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getUserDisplayName } from '../utils/format';
import { ThemeToggle } from './ThemeToggle';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const isAuditor = Boolean(user?.isAuditor || user?.role === 'AUDITOR');

  const roleLabel = (() => {
    if (user?.role === 'ADMIN' && isAuditor) return 'Admin • Auditor';
    if (user?.role === 'ADMIN') return 'Administrador';
    if (isAuditor) return 'Auditor';
    return null;
  })();

  const isActive = (path: string) =>
    path === '/'
      ? location.pathname === '/' || location.pathname.startsWith('/boloes')
      : location.pathname.startsWith(path);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-lg shadow-brand-500/25 transition-transform group-hover:scale-105 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950">
              <Clover className="h-6 w-6 stroke-[2.4]" />
            </div>
            <div>
              <span className="block font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                Quase{' '}
                <span className="text-brand-600 dark:text-brand-400">
                  Milionários
                </span>
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Bolões entre Amigos
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1.5 sm:gap-2">
            <Link
              to="/"
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                isActive('/')
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              <Ticket className="h-4 w-4" />
              <span>Bolões</span>
            </Link>

            {user?.role !== 'AUDITOR' && (
              <Link
                to="/carteira"
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive('/carteira')
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                }`}
              >
                <Wallet className="h-4 w-4" />
                <span>Carteira</span>
              </Link>
            )}

            {user?.role === 'ADMIN' && (
              <>
                <Link
                  to="/organizacao"
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive('/organizacao')
                      ? 'bg-amber-50 text-amber-700 dark:bg-gold-500/15 dark:text-gold-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                  }`}
                >
                  <ClipboardList className="h-4 w-4" />
                  <span>Organização</span>
                </Link>
                <Link
                  to="/admin"
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive('/admin')
                      ? 'bg-amber-50 text-amber-700 dark:bg-gold-500/15 dark:text-gold-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin</span>
                </Link>
              </>
            )}

            {isAuditor && (
              <Link
                to="/auditoria"
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive('/auditoria')
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                }`}
              >
                <FileSearch className="h-4 w-4" />
                <span>Auditoria</span>
              </Link>
            )}

            <Link
              to="/feedback"
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                isActive('/feedback')
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span className="hidden md:inline">Feedback</span>
            </Link>

            <Link
              to="/perfil"
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                isActive('/perfil')
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
              }`}
            >
              <UserCircle2 className="h-4 w-4" />
              <span className="hidden sm:inline">Perfil</span>
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/perfil"
              className="hidden text-right transition-opacity hover:opacity-80 sm:block"
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {getUserDisplayName(user)}
              </p>
              {roleLabel && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {roleLabel}
                </p>
              )}
            </Link>
            <ThemeToggle />
            <button
              onClick={logout}
              title="Sair"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-100 hover:text-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:shadow-none dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white/80 py-6 dark:border-slate-900 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <p className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="inline-flex items-center rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
              18+
            </span>
            <span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Quase Milionários
              </span>{' '}
              — Somente maiores de 18 anos.
            </span>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:justify-end">
            <Link
              to="/privacidade"
              className="font-medium text-slate-600 hover:text-brand-600 hover:underline dark:text-slate-400 dark:hover:text-brand-400"
            >
              Privacidade e Termos (LGPD)
            </Link>
            <p>
              Desenvolvido por{' '}
              <span className="font-semibold text-brand-600 dark:text-brand-400">
                Studios Melk
              </span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
