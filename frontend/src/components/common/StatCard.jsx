import React from 'react';

const TONE_CONTAINER_STYLES = {
  rose: 'border-rose-200 bg-rose-50/70 text-rose-900',
  amber: 'border-amber-200 bg-amber-50/70 text-amber-900',
  indigo: 'border-indigo-200 bg-indigo-50/70 text-indigo-900',
  sky: 'border-sky-200 bg-sky-50/70 text-sky-900',
  violet: 'border-violet-200 bg-violet-50/70 text-violet-900',
  emerald: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
  slate: 'border-slate-200 bg-slate-50/80 text-slate-900',
};

const TONE_HOVER_STYLES = {
  rose: 'hover:bg-rose-100/80',
  amber: 'hover:bg-amber-100/80',
  indigo: 'hover:bg-indigo-100/80',
  sky: 'hover:bg-sky-100/80',
  violet: 'hover:bg-violet-100/80',
  emerald: 'hover:bg-emerald-100/80',
  slate: 'hover:bg-slate-100/80',
};

const TONE_VALUE_STYLES = {
  rose: 'text-rose-700',
  amber: 'text-amber-700',
  indigo: 'text-indigo-700',
  sky: 'text-sky-700',
  violet: 'text-violet-700',
  emerald: 'text-emerald-700',
  slate: 'text-[#0B1F4D]',
};

export const StatCard = ({
  value,
  label,
  hint,
  tone = 'slate',
  onClick,
  icon: Icon,
  className = '',
  ...rest
}) => {
  const safeTone = TONE_CONTAINER_STYLES[tone] ? tone : 'slate';
  const isInteractive = typeof onClick === 'function';
  const Component = isInteractive ? 'button' : 'div';
  const valueStr = String(value ?? '');
  const valueSizeClass =
    valueStr.length >= 12
      ? 'text-base sm:text-lg xl:text-xl'
      : valueStr.length >= 8
        ? 'text-lg sm:text-xl xl:text-2xl'
        : 'text-xl sm:text-2xl';

  return (
    <Component
      {...(isInteractive ? { type: 'button', onClick } : {})}
      className={`text-left p-4 rounded-2xl border transition-all shadow-2xs flex flex-col justify-between min-h-[104px] w-full min-w-0 overflow-hidden ${
        TONE_CONTAINER_STYLES[safeTone]
      } ${isInteractive ? `${TONE_HOVER_STYLES[safeTone]} cursor-pointer` : ''} ${className}`}
      {...rest}
    >
      <div className="flex items-start justify-between gap-2 w-full min-w-0">
        <div
          className={`${valueSizeClass} font-black tabular-nums leading-tight min-w-0 break-words ${TONE_VALUE_STYLES[safeTone]}`}
        >
          {value}
        </div>
        {Icon && <Icon className="w-4 h-4 opacity-70 shrink-0 mt-0.5" />}
      </div>
      <div className="mt-2 min-w-0">
        <div className="text-xs font-bold leading-snug">{label}</div>
        {hint && <div className="text-[10px] opacity-80 leading-tight mt-1">{hint}</div>}
      </div>
    </Component>
  );
};
