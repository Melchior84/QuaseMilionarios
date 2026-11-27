import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clover, LogOut, ShieldCheck, Ticket } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const isActive = (path: string) =>
    path === '/'
      ? location.pathname === '/' || location.pathname.startsWith('/boloes')
      : location.pathname.startsWith(path);

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-slate-950 shadow-lg shadow-brand-500/20 transition-transform group-hover:scale-105">
              <Clover className="h-6 w-6 stroke-[2.4]" />
            </div>
            <div>
              <span className="block font-display text-lg font-extrabold tracking-tight text-white">
                Quase <span className="text-brand-400">Milionários</span>
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Bolões entre Amigos
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1.5 sm:gap-2">
            <Link
              to="/"
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                isActive('/')
                  ? 'bg-brand-500/15 text-brand-300'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Ticket className="h-4 w-4" />
              <span>Bolões</span>
            </Link>

            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive('/admin')
                    ? 'bg-gold-500/15 text-gold-300'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-white">{user?.name}</p>
              <p className="text-xs text-slate-400">
                {user?.role === 'ADMIN' ? 'Administrador' : 'Participante'}
              </p>
            </div>
            <button
              onClick={logout}
              title="Sair"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white"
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

      <footer className="border-t border-slate-900 bg-slate-950/90 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
          <p>
            <span className="font-semibold text-slate-300">Quase Milionários</span>{' '}
            — Organização de bolões entre amigos.
          </p>
          <p>
            Desenvolvido por{' '}
            <span className="font-semibold text-brand-400">Studios Melk</span> •
            Autenticação via{' '}
            <span className="font-medium text-slate-300">Studios Melk Auth</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
