import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ClipboardList,
  Clover,
  Crown,
  FileSearch,
  Layers,
  LogOut,
  Menu,
  MessageSquarePlus,
  ShieldCheck,
  Ticket,
  Trophy,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { BillingPublicPlansResponse } from '../types';
import { getUserDisplayName } from '../utils/format';
import { LotteryNewsSection } from './LotteryNewsSection';
import { ThemeToggle } from './ThemeToggle';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const isAuditor = Boolean(user?.isAuditor || user?.role === 'AUDITOR');
  const isAdmin = user?.role === 'ADMIN';
  const isOrganizer = user?.role === 'ORGANIZER';
  const canOrganize = isAdmin || isOrganizer;

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [monetizationEnabled, setMonetizationEnabled] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    api
      .get<BillingPublicPlansResponse>('/billing/plans')
      .then((res) => {
        if (active) setMonetizationEnabled(Boolean(res.data?.monetizationEnabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleLabel = (() => {
    if (isAdmin && isAuditor) return 'Admin • Auditor';
    if (isAdmin) return 'Administrador';
    if (isAuditor) return 'Auditor';
    return null;
  })();

  const displayName = getUserDisplayName(user);
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';

  const isActive = (path: string) =>
    path === '/'
      ? location.pathname === '/' || location.pathname.startsWith('/boloes')
      : location.pathname.startsWith(path);

  const navPillClass = (
    active: boolean,
    tone: 'brand' | 'amber' | 'indigo' = 'brand',
  ) => {
    if (!active) {
      return 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white';
    }
    if (tone === 'amber') {
      return 'bg-white text-amber-700 shadow-sm ring-1 ring-amber-200/80 dark:bg-gold-500/20 dark:text-gold-300 dark:ring-gold-500/30';
    }
    if (tone === 'indigo') {
      return 'bg-white text-indigo-700 shadow-sm ring-1 ring-indigo-200/80 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30';
    }
    return 'bg-white text-brand-700 shadow-sm ring-1 ring-brand-200/80 dark:bg-brand-500/20 dark:text-brand-300 dark:ring-brand-500/30';
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/85 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Marca */}
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-md shadow-brand-500/25 transition-transform group-hover:scale-105 dark:from-brand-400 dark:to-brand-600 dark:text-slate-950">
              <Clover className="h-5 w-5 stroke-[2.4]" />
            </div>
            <div className="leading-tight">
              <span className="block whitespace-nowrap font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                Quase{' '}
                <span className="text-brand-600 dark:text-brand-400">
                  Milionários
                </span>
              </span>
              <span className="block whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Bolões entre Amigos
              </span>
            </div>
          </Link>

          {/* Navegação Desktop em Pílula */}
          <nav className="hidden items-center gap-1 rounded-2xl border border-slate-200/90 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900/90 lg:flex">
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/'), 'brand')}`}
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>Bolões</span>
            </Link>

            <Link
              to="/series"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/series'), 'indigo')}`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Séries</span>
            </Link>

            <Link
              to="/resultados"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/resultados'), 'brand')}`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Resultados</span>
            </Link>

            {user?.role !== 'AUDITOR' && (
              <Link
                to="/carteira"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/carteira'), 'brand')}`}
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Carteira</span>
              </Link>
            )}

            {(canOrganize || isAuditor) && (
              <span
                aria-hidden="true"
                className="mx-0.5 h-4 w-px bg-slate-300/80 dark:bg-slate-700"
              />
            )}

            {canOrganize && (
              <Link
                to="/organizacao"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/organizacao'), 'amber')}`}
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>Organização</span>
              </Link>
            )}

            {isAdmin && (
              <Link
                to="/admin"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/admin'), 'amber')}`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin</span>
              </Link>
            )}

            {isAuditor && (
              <Link
                to="/auditoria"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/auditoria'), 'indigo')}`}
              >
                <FileSearch className="h-3.5 w-3.5" />
                <span>Auditoria</span>
              </Link>
            )}

            <span
              aria-hidden="true"
              className="mx-0.5 h-4 w-px bg-slate-300/80 dark:bg-slate-700"
            />

            <Link
              to="/feedback"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${navPillClass(isActive('/feedback'), 'brand')}`}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>Feedback</span>
            </Link>
          </nav>

          {/* Ações à Direita */}
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />

            {/* Dropdown da Conta do Usuário */}
            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-colors ${
                  userMenuOpen || isActive('/perfil')
                    ? 'border-brand-300 bg-brand-50/70 dark:border-brand-500/40 dark:bg-brand-500/10'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-600 text-[11px] font-extrabold text-white shadow-sm dark:from-brand-400 dark:to-brand-600 dark:text-slate-950">
                  {initials}
                </span>
                <div className="hidden leading-tight sm:block">
                  <p className="max-w-[120px] truncate whitespace-nowrap text-xs font-bold text-slate-900 dark:text-white">
                    {displayName}
                  </p>
                  {roleLabel && (
                    <p className="whitespace-nowrap text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {roleLabel}
                    </p>
                  )}
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 origin-top-right rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
                  <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {displayName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {user?.email}
                    </p>
                    {roleLabel && (
                      <span className="mt-1.5 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-gold-500/15 dark:text-gold-300">
                        {roleLabel}
                      </span>
                    )}
                  </div>

                  <div className="py-1">
                    <Link
                      to="/perfil"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <UserCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                      Meu Perfil
                    </Link>
                    {user?.role !== 'AUDITOR' && (
                      <Link
                        to="/carteira"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Wallet className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                        Minha Carteira
                      </Link>
                    )}
                    {monetizationEnabled && (
                      <Link
                        to="/planos"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Crown className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                        Planos & Assinatura
                      </Link>
                    )}
                    <Link
                      to="/feedback"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <MessageSquarePlus className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      Feedback & Suporte
                    </Link>
                  </div>

                  <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      Sair da conta
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Botão Menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Abrir menu de navegação"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Menu Mobile */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950 lg:hidden">
            <nav className="grid grid-cols-2 gap-1.5">
              <Link
                to="/"
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/'), 'brand')}`}
              >
                <Ticket className="h-4 w-4" />
                <span>Bolões</span>
              </Link>
              <Link
                to="/series"
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/series'), 'indigo')}`}
              >
                <Layers className="h-4 w-4" />
                <span>Séries</span>
              </Link>
              <Link
                to="/resultados"
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/resultados'), 'brand')}`}
              >
                <Trophy className="h-4 w-4" />
                <span>Resultados</span>
              </Link>
              {user?.role !== 'AUDITOR' && (
                <Link
                  to="/carteira"
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/carteira'), 'brand')}`}
                >
                  <Wallet className="h-4 w-4" />
                  <span>Carteira</span>
                </Link>
              )}
              {canOrganize && (
                <Link
                  to="/organizacao"
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/organizacao'), 'amber')}`}
                >
                  <ClipboardList className="h-4 w-4" />
                  <span>Organização</span>
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/admin'), 'amber')}`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin</span>
                </Link>
              )}
              {isAuditor && (
                <Link
                  to="/auditoria"
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/auditoria'), 'indigo')}`}
                >
                  <FileSearch className="h-4 w-4" />
                  <span>Auditoria</span>
                </Link>
              )}
              <Link
                to="/feedback"
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/feedback'), 'brand')}`}
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>Feedback</span>
              </Link>
              <Link
                to="/perfil"
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold ${navPillClass(isActive('/perfil'), 'brand')}`}
              >
                <UserCircle2 className="h-4 w-4" />
                <span>Perfil</span>
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      {(location.pathname === '/' || location.pathname === '/series') && (
        <div className="mx-auto w-full max-w-6xl px-4 pb-4 pt-2 sm:px-6">
          <LotteryNewsSection compact />
        </div>
      )}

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
