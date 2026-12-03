/**
 * Application shell: header (with the "not authoritative" note), settings summary, theme control, module tabs and
 * the settings drawer.
 *
 * Module contract: each tab is the default export of src/ui/modules/<name>/index.tsx, a React component with no
 * props. Modules read global settings with `useSettings()` (src/ui/settings) and reuse charts from src/ui/charts and
 * controls from src/ui/components. Each tab is lazy-loaded and wrapped in its own error boundary, and stays mounted
 * after its first visit so its inputs survive tab switches.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type KeyboardEvent, type LazyExoticComponent } from 'react';
import { ErrorBoundary } from './components';
import { formatNumber } from './lib/format';
import { readStored, writeStored } from './lib/storage';
import { SettingsProvider, useSettings } from './settings/SettingsContext';
import { SettingsDrawer } from './settings/SettingsDrawer';
import './styles/app.css';

interface TabDef {
  id: string;
  label: string;
  Component: LazyExoticComponent<ComponentType>;
}

const TABS: TabDef[] = [
  { id: 'carbonate', label: 'Carbonate system', Component: lazy(() => import('./modules/carbonate')) },
  { id: 'process-lab', label: 'Process lab', Component: lazy(() => import('./modules/processLab')) },
  { id: 'time-exchange', label: 'Time & exchange', Component: lazy(() => import('./modules/timeExchange')) },
  { id: 'reef', label: 'Reef model', Component: lazy(() => import('./modules/reef')) },
  { id: 'validation', label: 'Validation', Component: lazy(() => import('./modules/validation')) },
  { id: 'science', label: 'Science & references', Component: lazy(() => import('./modules/science')) },
];

const UI_KEY = 'wcs.ui.v1';
const THEME_KEY = 'wcs.theme.v1';
type Theme = 'auto' | 'light' | 'dark';

function initialTab(): string {
  const fromHash = window.location.hash.replace(/^#/, '');
  if (TABS.some((t) => t.id === fromHash)) return fromHash;
  const stored = readStored(UI_KEY);
  const fromStore = stored && typeof stored === 'object' ? (stored as { tab?: unknown }).tab : undefined;
  if (typeof fromStore === 'string' && TABS.some((t) => t.id === fromStore)) return fromStore;
  return TABS[0].id;
}

function initialTheme(): Theme {
  const t = readStored(THEME_KEY);
  return t === 'light' || t === 'dark' ? t : 'auto';
}

function ThemeSelect() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = theme;
    writeStored(THEME_KEY, theme);
  }, [theme]);
  return (
    <label className="theme-select">
      <span className="theme-select__label">Theme</span>
      <select className="select select--small" value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
        <option value="auto">Match system</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}

function SettingsSummary() {
  const { activePreset, atmosphere, openSettings } = useSettings();
  return (
    <button type="button" className="settings-summary" onClick={openSettings} aria-haspopup="dialog" title="Open constants and atmosphere">
      <span className="settings-summary__row">
        <span className="settings-summary__k">Constants</span>
        <span className="settings-summary__v">{activePreset ? activePreset.label : 'Custom set'}</span>
      </span>
      <span className="settings-summary__row">
        <span className="settings-summary__k">Atmosphere</span>
        <span className="settings-summary__v">
          {formatNumber(atmosphere.xCO2, { sig: 6 })} ppm, {formatNumber(atmosphere.pressureAtm, { sig: 6 })} atm
        </span>
      </span>
    </button>
  );
}

function Shell() {
  const [active, setActive] = useState<string>(initialTab);
  const [visited, setVisited] = useState<Set<string>>(() => new Set([active]));
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (id: string, focus = false) => {
    setActive(id);
    setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
    if (focus) tabRefs.current[id]?.focus();
  };

  useEffect(() => {
    writeStored(UI_KEY, { tab: active });
    if (window.location.hash !== `#${active}`) window.history.replaceState(null, '', `#${active}`);
  }, [active]);

  useEffect(() => {
    const onHash = () => {
      const id = window.location.hash.replace(/^#/, '');
      if (TABS.some((t) => t.id === id)) select(id);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = TABS.findIndex((t) => t.id === active);
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    select(TABS[next].id, true);
  };

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <div className="app-header__brand">
          <img
            className="app-logo"
            src={`${import.meta.env.BASE_URL}cv-carbon-logo.png`}
            alt="CV Carbon"
            width={873}
            height={282}
          />
          <div className="app-header__id">
            <h1 className="app-title">Water Chemistry Simulator</h1>
            <p className="app-note">
              Research and teaching tool – not authoritative; confirm publication numbers with PyCO2SYS or seacarb
            </p>
          </div>
        </div>
        <div className="app-header__tools">
          <SettingsSummary />
          <ThemeSelect />
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Modules" onKeyDown={onTabKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[t.id] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            className="tab"
            aria-selected={active === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={active === t.id ? 0 : -1}
            onClick={() => select(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <main id="main" className="app-main">
        {TABS.filter((t) => visited.has(t.id)).map(({ id, label, Component }) => (
          <section
            key={id}
            id={`panel-${id}`}
            role="tabpanel"
            aria-labelledby={`tab-${id}`}
            hidden={active !== id}
            className="tabpanel"
          >
            <ErrorBoundary label={label}>
              <Suspense fallback={<p className="loading">Loading {label.toLowerCase()}…</p>}>
                <Component />
              </Suspense>
            </ErrorBoundary>
          </section>
        ))}
      </main>

      <SettingsDrawer />
    </div>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <Shell />
    </SettingsProvider>
  );
}
