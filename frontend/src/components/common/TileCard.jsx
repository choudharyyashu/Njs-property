import React from 'react';
import { useNavigate } from 'react-router-dom';

export const TileCard = ({
  icon: Icon,
  label,
  count,
  hint,
  onClick,
  to,
  className = '',
  ...rest
}) => {
  const navigate = useNavigate();

  const handleClick = (e) => {
    if (typeof onClick === 'function') {
      onClick(e);
      return;
    }
    if (to) {
      navigate(to);
    }
  };

  const displayHint = hint !== undefined ? hint : `Open ${String(label || '').toLowerCase()} →`;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`p-5 rounded-2xl bg-white border border-slate-200 hover:border-[#2563EB] hover:shadow-md transition-all text-left cursor-pointer group flex flex-col justify-between min-h-[130px] w-full min-w-0 ${className}`}
      {...rest}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center group-hover:bg-[#0B1F4D] group-hover:text-white transition-colors shrink-0">
          {Icon && <Icon className="w-5 h-5" />}
        </div>
        {count !== undefined && count !== null && count !== '' && (
          <span className="text-lg font-extrabold text-slate-400 tabular-nums">{count}</span>
        )}
      </div>
      <div className="mt-4 min-w-0">
        <div className="text-base font-extrabold text-[#0B1F4D] leading-snug break-words" title={label}>{label}</div>
        {displayHint && <div className="text-xs text-slate-500 mt-0.5 leading-snug break-words">{displayHint}</div>}
      </div>
    </button>
  );
};
