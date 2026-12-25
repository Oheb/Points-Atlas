import { Compass, Route, CreditCard, Armchair } from 'lucide-react';

export type AppView = 'discover' | 'direct' | 'partners' | 'lounges';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  totalRoutes: number;
  totalAirports: number;
}

export function Header({ activeView, onChangeView, totalRoutes, totalAirports }: HeaderProps) {
  const tabs: { id: AppView; label: string; icon: typeof Compass; badge?: string }[] = [
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'direct', label: 'Direct Route', icon: Route },
    { id: 'partners', label: 'Amex Partners', icon: CreditCard, badge: '16' },
    { id: 'lounges', label: 'Lounges', icon: Armchair, badge: '6' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E5EA] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2.5 px-4 py-3 sm:px-6 md:flex-row md:items-center md:justify-between md:gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onChangeView('discover')}
          className="flex items-center gap-3 text-left transition-opacity hover:opacity-85 cursor-pointer"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#006FCF] text-white shadow-sm">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" strokeOpacity="0.45" />
              <path d="M4.5 14.5c4.5-6 10.5-6 15 0" strokeLinecap="round" />
              <circle cx="4.5" cy="14.5" r="1.5" fill="currentColor" />
              <circle cx="19.5" cy="14.5" r="1.5" fill="currentColor" />
              <path d="M11.5 6.8l2.3 1.4-2.3 1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-[22px] leading-none tracking-tight text-[#141C24]">
                Points Atlas
              </span>
              <span className="hidden rounded bg-[#006FCF]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0058A8] sm:inline">
                Amex MR
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#52606D] tabular-nums">
              {totalRoutes.toLocaleString()} live nonstop routes · {totalAirports.toLocaleString()} airports
            </p>
          </div>
        </button>

        {/* Primary View Tabs */}
        <nav className="grid w-full grid-cols-2 gap-1 rounded-xl border border-[#E2E5EA] bg-[#F6F5F1] p-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeView(tab.id)}
                className={`flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer sm:justify-start sm:px-3.5 sm:text-sm ${
                  active
                    ? 'bg-white text-[#141C24] shadow-sm ring-1 ring-[#141C24]/5'
                    : 'text-[#52606D] hover:text-[#141C24]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#006FCF]' : ''}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                      active ? 'bg-[#006FCF]/10 text-[#0058A8]' : 'bg-[#E2E5EA] text-[#52606D]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
