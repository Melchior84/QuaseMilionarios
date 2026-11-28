import { useState } from 'react';
import { Info } from 'lucide-react';

interface CostSharingTooltipProps {
  align?: 'center' | 'left' | 'right';
}

export function CostSharingTooltip({
  align = 'center',
}: CostSharingTooltipProps) {
  const [open, setOpen] = useState(false);

  const positionClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const arrowClass =
    align === 'left'
      ? 'left-2.5'
      : align === 'right'
        ? 'right-2.5'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label="Para que serve o Rateio de Custos"
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-brand-600 focus:outline-none dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-brand-400"
      >
        <Info className="h-3.5 w-3.5" />
      </button>

      {open && (
        <span
          role="tooltip"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className={`pointer-events-none absolute bottom-full z-50 mb-2 w-72 rounded-xl border border-slate-200 bg-slate-900 p-3 text-left text-[11px] font-normal normal-case leading-relaxed text-slate-100 shadow-xl dark:border-slate-700 dark:bg-slate-950 ${positionClass}`}
        >
          <span className="mb-1.5 block font-display text-xs font-bold text-brand-400">
            Rateio de Custos Operacionais
          </span>
          <span className="mb-1.5 block text-[11px] text-slate-300">
            Contribuição sem fins lucrativos destinada exclusivamente a cobrir:
          </span>
          <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-200">
            <li>
              Hospedagem do servidor, domínio e manutenção técnica do sistema;
            </li>
            <li>
              Deslocamento até a casa lotérica para registro presencial das
              apostas;
            </li>
            <li>
              Eventuais custos de comunicação ou taxas bancárias de
              movimentação.
            </li>
          </ul>
          <span
            className={`absolute top-full h-2 w-2 -translate-y-1 rotate-45 border-b border-r border-slate-200 bg-slate-900 dark:border-slate-700 dark:bg-slate-950 ${arrowClass}`}
          />
        </span>
      )}
    </span>
  );
}
