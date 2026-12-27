import React, { useEffect, useState } from 'react';
import SwaggerUIComponent from './swagger';
import './App.css';

const THEME_STORAGE_KEY = 'swagger-ui-theme';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

function normalizeSpecEntry(entry) {
  if (typeof entry === 'string') {
    return { url: entry };
  }
  if (entry && typeof entry === 'object' && typeof entry.url === 'string') {
    return entry;
  }
  return null;
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function App() {
  const [availableDocs, setAvailableDocs] = useState({});
  const [selectedKey, setSelectedKey] = useState(null);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  useEffect(() => {
    const config = window.apiConfig || {};
    const rawDocs = config.swaggerJson || { Default: 'apidoc/swagger.yaml' };
    const normalizedDocs = Object.fromEntries(
      Object.entries(rawDocs)
        .map(([label, entry]) => [label, normalizeSpecEntry(entry)])
        .filter(([, entry]) => entry !== null)
    );

    setAvailableDocs(normalizedDocs);

    const params = new URLSearchParams(window.location.search);
    const specFromUrl = params.get('spec');
    const initialKey =
      specFromUrl && Object.prototype.hasOwnProperty.call(normalizedDocs, specFromUrl)
        ? specFromUrl
        : Object.keys(normalizedDocs)[0] || null;

    setSelectedKey(initialKey);
    setConfigLoaded(true);
    document.title = config.title || 'API Documentation | Swagger UI';
  }, []);

  const handleSelectChange = (e) => {
    const nextKey = e.target.value;
    setSelectedKey(nextKey);

    const url = new URL(window.location.href);
    url.searchParams.set('spec', nextKey);
    window.history.replaceState({}, '', url);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const docEntries = Object.entries(availableDocs);
  const headerTitle = window.apiConfig?.swaggerHeader || 'API Documentation';
  const logoSrc = window.apiConfig?.logo || '/favicon.svg';
  const activeSpec = selectedKey ? availableDocs[selectedKey] : null;
  const showSpecInfo = Boolean(
    activeSpec?.showInfo ?? window.apiConfig?.showInfo ?? false
  );

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-brand">
            <img src={logoSrc} alt="" className="app-logo" />
            <h1 className="app-title">{headerTitle}</h1>
          </div>

          <div className="app-controls">
            {docEntries.length > 0 && selectedKey && (
              <div className="spec-select-wrapper">
                <select
                  aria-label="Select API specification"
                  className="spec-select"
                  value={selectedKey}
                  onChange={handleSelectChange}
                >
                  {docEntries.map(([label]) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
                <span className="spec-select-arrow" aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </div>
            )}

            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        {!configLoaded ? (
          <div className="app-state-container" role="status">
            <div className="app-spinner" />
            <p className="app-state-text">Loading API documentation…</p>
          </div>
        ) : !activeSpec ? (
          <div className="app-state-container" role="alert">
            <p className="app-state-text">
              No API specifications configured in <code>public/config.js</code>.
            </p>
          </div>
        ) : (
          <SwaggerUIComponent
            key={selectedKey}
            url={activeSpec.url}
            specName={selectedKey}
            specMeta={activeSpec}
            showInfo={showSpecInfo}
          />
        )}
      </main>
    </div>
  );
}

export default App;
