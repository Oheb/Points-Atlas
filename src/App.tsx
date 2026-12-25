import { useMemo, useState } from 'react';
import { Header, type AppView } from './components/Header';
import { DiscoverView } from './components/DiscoverView';
import { DirectRouteView } from './components/DirectRouteView';
import { PartnersView } from './components/PartnersView';
import { LoungesView } from './components/LoungesView';
import { DestinationDrawer } from './components/DestinationDrawer';
import { AIRPORTS } from './data/airports';
import { ROUTES } from './data/routes';
import { buildRouteGraph, discoverDestinations } from './utils/router';
import type { AmexCardId, DestinationSummary, LocationSelection, LoungeType } from './types';

function makeInitialOrigin(): LocationSelection | null {
  const nycCodes = ['JFK', 'LGA', 'EWR'].filter((c) => AIRPORTS[c]);
  if (nycCodes.length >= 2) {
    return {
      id: 'city:NYC',
      label: 'New York City — All Airports (NYC)',
      sublabel: `${nycCodes.join(', ')} · United States`,
      codes: nycCodes,
      isCity: true,
    };
  }
  const first = Object.values(AIRPORTS)[0];
  if (!first) return null;
  return {
    id: first.code,
    label: `${first.city} (${first.code})`,
    sublabel: `${first.name} · ${first.country}`,
    codes: [first.code],
    isCity: false,
  };
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('discover');
  const [discoverOrigin, setDiscoverOrigin] = useState<LocationSelection | null>(() => makeInitialOrigin());
  const [directOrigin, setDirectOrigin] = useState<LocationSelection | null>(() => makeInitialOrigin());
  const [directDest, setDirectDest] = useState<LocationSelection | null>(() => {
    const lonCodes = ['LHR', 'LGW', 'LCY', 'STN'].filter((c) => AIRPORTS[c]);
    if (lonCodes.length === 0) return null;
    return {
      id: lonCodes.length > 1 ? 'city:LON' : lonCodes[0],
      label: lonCodes.length > 1 ? 'London — All Airports (LON)' : `London (${lonCodes[0]})`,
      sublabel: `${lonCodes.join(', ')} · United Kingdom`,
      codes: lonCodes,
      isCity: lonCodes.length > 1,
    };
  });

  const [selectedAirlineFilter, setSelectedAirlineFilter] = useState<string[]>([]);
  const [amexCardFilter, setAmexCardFilter] = useState<AmexCardId | 'all'>('all');
  const [loungeTypeFilter, setLoungeTypeFilter] = useState<LoungeType[]>([]);
  const [focusLoungeType, setFocusLoungeType] = useState<LoungeType | null>(null);
  const [focusLoungeToken, setFocusLoungeToken] = useState(0);
  const [includeOneStop, setIncludeOneStop] = useState(true);
  const [includeTwoStop, setIncludeTwoStop] = useState(false);
  const [directShowLounges, setDirectShowLounges] = useState(false);
  const [distanceUnit, setDistanceUnit] = useState<'mi' | 'km'>('mi');
  const [drawerDest, setDrawerDest] = useState<DestinationSummary | null>(null);

  const graph = useMemo(() => buildRouteGraph(ROUTES, AIRPORTS), []);

  // Outbound route count per airport (for ranking search results & Partners table)
  const routeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of ROUTES) {
      counts[r.from] = (counts[r.from] ?? 0) + 1;
    }
    return counts;
  }, []);

  const routeCountByAirline = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of ROUTES) {
      counts[r.airline] = (counts[r.airline] ?? 0) + 1;
    }
    return counts;
  }, []);

  const discoverDestinationsList = useMemo(() => {
    if (!discoverOrigin) return [];
    return discoverDestinations(graph, discoverOrigin.codes, {
      airlineFilter: selectedAirlineFilter.length > 0 ? selectedAirlineFilter : undefined,
      includeOneStop,
      includeTwoStop,
    });
  }, [graph, discoverOrigin, selectedAirlineFilter, includeOneStop, includeTwoStop]);

  const handleOpenDirectBuilder = (origCode: string, destCode: string) => {
    const o = AIRPORTS[origCode];
    const d = AIRPORTS[destCode];
    if (o) {
      setDirectOrigin({
        id: o.code,
        label: `${o.city} (${o.code})`,
        sublabel: `${o.name} · ${o.country}`,
        codes: [o.code],
        isCity: false,
      });
    }
    if (d) {
      setDirectDest({
        id: d.code,
        label: `${d.city} (${d.code})`,
        sublabel: `${d.name} · ${d.country}`,
        codes: [d.code],
        isCity: false,
      });
    }
    setActiveView('direct');
  };

  const handleExploreAirline = (code: string) => {
    setSelectedAirlineFilter([code]);
    setActiveView('discover');
  };

  const handleJumpToLoungeType = (type: LoungeType) => {
    setFocusLoungeType(type);
    setFocusLoungeToken((n) => n + 1);
    setActiveView('lounges');
  };

  const handleChangeView = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#141C24] flex flex-col">
      <Header
        activeView={activeView}
        onChangeView={handleChangeView}
        totalRoutes={ROUTES.length}
        totalAirports={Object.keys(AIRPORTS).length}
      />

      <main className="flex-1 pb-12">
        {activeView === 'discover' && (
          <DiscoverView
            origin={discoverOrigin}
            onChangeOrigin={setDiscoverOrigin}
            destinations={discoverDestinationsList}
            airports={AIRPORTS}
            routeCounts={routeCounts}
            selectedAirlineFilter={selectedAirlineFilter}
            onChangeAirlineFilter={setSelectedAirlineFilter}
            includeOneStop={includeOneStop}
            onToggleOneStop={setIncludeOneStop}
            includeTwoStop={includeTwoStop}
            onToggleTwoStop={setIncludeTwoStop}
            distanceUnit={distanceUnit}
            onToggleDistanceUnit={() => setDistanceUnit((u) => (u === 'mi' ? 'km' : 'mi'))}
            onSelectDestination={setDrawerDest}
            amexCardFilter={amexCardFilter}
            onChangeAmexCardFilter={setAmexCardFilter}
            loungeTypeFilter={loungeTypeFilter}
            onChangeLoungeTypeFilter={setLoungeTypeFilter}
            onJumpToLoungeType={handleJumpToLoungeType}
          />
        )}

        {activeView === 'direct' && (
          <DirectRouteView
            origin={directOrigin}
            destination={directDest}
            onChangeOrigin={setDirectOrigin}
            onChangeDestination={setDirectDest}
            graph={graph}
            airports={AIRPORTS}
            routeCounts={routeCounts}
            distanceUnit={distanceUnit}
            showLounges={directShowLounges}
            onToggleShowLounges={setDirectShowLounges}
            onJumpToLoungeType={handleJumpToLoungeType}
          />
        )}

        {activeView === 'partners' && (
          <PartnersView
            routeCountByAirline={routeCountByAirline}
            onExploreAirline={handleExploreAirline}
          />
        )}

        {activeView === 'lounges' && (
          <LoungesView
            focusLoungeType={focusLoungeType}
            focusLoungeToken={focusLoungeToken}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E5EA] bg-white/80 py-4 text-center text-[11px] text-[#64748B]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Points Atlas — Route discovery only. No fares, points pricing, or checkout.
          </span>
          <span>
            Live nonstop schedules via{' '}
            <a
              href="https://whatflieswhere.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#006FCF] hover:underline"
            >
              WhatFliesWhere
            </a>{' '}
            (Dec 20, 2026) · Airport metadata via OurAirports
          </span>
        </div>
      </footer>

      <DestinationDrawer
        destination={drawerDest}
        onClose={() => setDrawerDest(null)}
        airports={AIRPORTS}
        distanceUnit={distanceUnit}
        onOpenDirectBuilder={handleOpenDirectBuilder}
        amexCardFilter={amexCardFilter}
      />
    </div>
  );
}
