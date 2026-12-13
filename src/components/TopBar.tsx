import { Menu, Plus } from 'lucide-react';

interface TopBarProps {
  breadcrumbs: Array<{ label: string; onClick?: () => void }>;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
  onOpenMobileNav: () => void;
}

export function TopBar({
  breadcrumbs,
  primaryActionLabel,
  onPrimaryAction,
  onOpenMobileNav,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={`${crumb.label}-${idx}`} className="flex items-center gap-2 min-w-0">
                {idx > 0 && (
                  <span className="text-slate-400 select-none" aria-hidden="true">
                    /
                  </span>
                )}
                {crumb.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="text-slate-500 hover:text-slate-900 transition-colors truncate whitespace-nowrap"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span
                    className={`truncate whitespace-nowrap ${
                      isLast ? 'font-semibold text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {crumb.label}
                  </span>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        onClick={onPrimaryAction}
        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{primaryActionLabel}</span>
      </button>
    </header>
  );
}
