import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme, saving } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      disabled={saving}
      title={isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
      aria-label={
        isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'
      }
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-100 hover:text-slate-950 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:shadow-none dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-gold-400" />
      ) : (
        <Moon className="h-4 w-4 text-brand-600" />
      )}
      {!compact && (
        <span className="hidden md:inline">
          {isDark ? 'Claro' : 'Escuro'}
        </span>
      )}
    </button>
  );
}
