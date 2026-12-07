import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

function buildPageList(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis-left');
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < total - 1) pages.push('ellipsis-right');
  pages.push(total);
  return pages;
}

export const PaginationControls = ({
  currentPage,
  totalPages,
  onPageChange,
}) => {
  if (!totalPages || totalPages <= 1) return null;

  const pageItems = buildPageList(currentPage, totalPages);

  return (
    <div className="flex items-center flex-wrap justify-center gap-1.5 self-center sm:self-auto">
      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage === 1}
        className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-700 font-semibold flex items-center gap-1 cursor-pointer text-xs"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        <span>Prev</span>
      </button>

      {/* Mobile compact page indicator */}
      <span className="sm:hidden px-2.5 py-1 text-xs font-bold text-slate-700">
        {currentPage} / {totalPages}
      </span>

      {/* Desktop compact ellipsis pills */}
      <div className="hidden sm:flex items-center gap-1">
        {pageItems.map((item) => {
          if (typeof item === 'string') {
            return (
              <span key={item} className="px-1.5 text-xs font-bold text-slate-400 select-none">
                ...
              </span>
            );
          }
          return (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={`min-w-[28px] h-7 px-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                item === currentPage
                  ? 'bg-[#0B1F4D] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
        disabled={currentPage === totalPages}
        className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-700 font-semibold flex items-center gap-1 cursor-pointer text-xs"
      >
        <span>Next</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
