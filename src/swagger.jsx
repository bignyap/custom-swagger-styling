import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import SwaggerUI from "swagger-ui-react";
import "swagger-ui-react/swagger-ui.css";
import "./custom-swagger-styles.css";
import {
  SDK_LANGUAGES,
  extractRequestContext,
  generateSdkSnippet,
  swaggerRequestSnippetFns,
} from "./sdkSnippets";

const FocusedOpContext = createContext({
  activeTag: null,
  activeSectionId: null,
  serverUrl: "",
  sections: [],
  activeLang: "curl",
  setActiveLang: () => {},
});

function getSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    // Invalid URL
  }
  return null;
}

function getOperationMeta(op, tag) {
  const method = (op.get("method") || "").toLowerCase();
  const path = op.get("path") || "";
  const opId =
    op.get("id") ||
    op.getIn(["operation", "operationId"]) ||
    `${method}-${path}`;
  const summary = op.getIn(["operation", "summary"]) || path;
  const operation = op.get("operation");
  return { tag, method, path, opId, summary, operation };
}

function getOverviewSections(specMeta) {
  if (!specMeta) return [];
  const sections = [];

  const hasIntro = Boolean(
    specMeta.version ||
      specMeta.description ||
      specMeta.notes ||
      getSafeExternalUrl(specMeta.docsUrl)
  );

  if (hasIntro) {
    sections.push({
      id: "introduction",
      title: "Introduction",
      isIntro: true,
    });
  }

  if (Array.isArray(specMeta.sections)) {
    specMeta.sections.forEach((sec, index) => {
      if (sec && typeof sec.title === "string" && sec.title.trim()) {
        sections.push({
          id: sec.id || `section-${index}`,
          title: sec.title,
          body: sec.body || "",
          notes: sec.notes || "",
        });
      }
    });
  }

  return sections;
}

const SpecOverview = ({ specName, specMeta, sections, activeSectionId }) => {
  if (!specMeta || !activeSectionId) return null;

  const currentSection = sections.find((s) => s.id === activeSectionId);
  if (!currentSection) return null;

  const safeDocsUrl = getSafeExternalUrl(specMeta.docsUrl);

  if (!currentSection.isIntro) {
    return (
      <section className="spec-overview" aria-label={currentSection.title}>
        <div className="spec-overview-card">
          <div className="spec-overview-top">
            <h2 className="spec-overview-title">{currentSection.title}</h2>
          </div>
          {currentSection.body && (
            <p className="spec-overview-description">{currentSection.body}</p>
          )}
          {currentSection.notes && (
            <div className="spec-overview-notes">
              <span className="spec-notes-label">Note</span>
              <p className="spec-notes-text">{currentSection.notes}</p>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="spec-overview" aria-label="Introduction">
      <div className="spec-overview-card">
        <div className="spec-overview-top">
          <div className="spec-overview-heading">
            <h2 className="spec-overview-title">{specName} — Introduction</h2>
            {specMeta.version && (
              <span className="spec-version-badge">{specMeta.version}</span>
            )}
          </div>
          {safeDocsUrl && (
            <a
              className="spec-docs-link"
              href={safeDocsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              External Docs ↗
            </a>
          )}
        </div>

        {specMeta.description && (
          <p className="spec-overview-description">{specMeta.description}</p>
        )}

        {specMeta.notes && (
          <div className="spec-overview-notes">
            <span className="spec-notes-label">Note</span>
            <p className="spec-notes-text">{specMeta.notes}</p>
          </div>
        )}
      </div>
    </section>
  );
};

const SidebarNav = ({
  sections,
  activeSectionId,
  onSelectSection,
  allTags,
  activeTag,
  activeOpIndex,
  onSelectTag,
  onSelectOp,
}) => {
  const [expandedTag, setExpandedTag] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  if ((!allTags || allTags.length === 0) && sections.length === 0) return null;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTags = allTags
    .map(([tag, tagObj]) => {
      const ops = tagObj?.get("operations")?.toArray?.() || [];
      if (!normalizedQuery) return [tag, ops];

      const tagMatches = tag.toLowerCase().includes(normalizedQuery);
      if (tagMatches) return [tag, ops];

      const matchingOps = ops.filter((op) => {
        const { path, method, summary } = getOperationMeta(op, tag);
        return (
          path.toLowerCase().includes(normalizedQuery) ||
          method.includes(normalizedQuery) ||
          summary.toLowerCase().includes(normalizedQuery)
        );
      });

      return matchingOps.length > 0 ? [tag, matchingOps] : null;
    })
    .filter(Boolean);

  const currentOpenTag = expandedTag ?? activeTag ?? null;

  const handleTagClick = (tag) => {
    setExpandedTag(tag);
    setMobileOpen(false);
    onSelectTag(tag);
  };

  return (
    <aside className="swagger-sidebar" aria-label="API endpoints navigation">
      <button
        type="button"
        className="sidebar-mobile-toggle"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-expanded={mobileOpen}
      >
        <span>API Reference</span>
        <span className="sidebar-chevron">{mobileOpen ? "▲" : "▼"}</span>
      </button>

      <nav className={`sidebar-nav${mobileOpen ? " is-open" : ""}`}>
        <div className="sidebar-search-wrapper">
          <svg
            className="sidebar-search-icon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            className="sidebar-search-input"
            placeholder="Find anything..."
            aria-label="Filter endpoints"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {sections.length > 0 && !normalizedQuery && (
          <div className="sidebar-section-group">
            <ul className="sidebar-tag-list">
              {sections.map((sec) => (
                <li key={sec.id}>
                  <button
                    type="button"
                    className={`sidebar-tag-btn${
                      activeSectionId === sec.id ? " is-active" : ""
                    }`}
                    onClick={() => {
                      setMobileOpen(false);
                      onSelectSection(sec.id);
                    }}
                  >
                    <span>{sec.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="sidebar-divider" />
          </div>
        )}

        <div className="sidebar-group-label">Endpoints</div>
        <ul className="sidebar-tag-list">
          {filteredTags.map(([tag, ops]) => {
            const isExpanded = Boolean(normalizedQuery) || currentOpenTag === tag;

            return (
              <li key={tag} className="sidebar-tag-group">
                <button
                  type="button"
                  className={`sidebar-tag-btn${
                    activeTag === tag ? " is-active" : ""
                  }`}
                  onClick={() => handleTagClick(tag)}
                  aria-expanded={isExpanded}
                >
                  <span className="sidebar-tag-name">{tag}</span>
                </button>

                {isExpanded && ops.length > 0 && (
                  <ul className="sidebar-op-list">
                    {ops.map((op, opIndex) => {
                      const meta = getOperationMeta(op, tag);
                      const isActive =
                        activeTag === tag && activeOpIndex === opIndex;

                      return (
                        <li key={`${meta.method}-${meta.path}-${meta.opId}`}>
                          <button
                            type="button"
                            className={`sidebar-op-btn${
                              isActive ? " is-active" : ""
                            }`}
                            onClick={() => {
                              setExpandedTag(tag);
                              setMobileOpen(false);
                              onSelectOp(tag, opIndex);
                            }}
                            title={`${meta.method.toUpperCase()} ${meta.path}`}
                          >
                            <span className="sidebar-op-label">{meta.summary}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
};

const AugmentingLayout = ({
  getComponent,
  specSelectors,
  layoutActions,
  specMeta,
}) => {
  const BaseLayout = getComponent("BaseLayout", true);
  const contentRef = useRef(null);
  const sections = getOverviewSections(specMeta);
  const [activeSectionId, setActiveSectionId] = useState(
    () => sections[0]?.id || null
  );
  const [activeTag, setActiveTag] = useState(null);
  const [activeOpIndex, setActiveOpIndex] = useState(0);
  const [activeLang, setActiveLang] = useState(() => {
    try {
      return localStorage.getItem("swagger-sdk-lang") || "curl";
    } catch {
      return "curl";
    }
  });

  const handleSetActiveLang = (langId) => {
    setActiveLang(langId);
    try {
      localStorage.setItem("swagger-sdk-lang", langId);
    } catch {
      // Ignore storage access errors
    }
  };

  const taggedOps = specSelectors?.taggedOperations?.();
  const allTags = taggedOps ? taggedOps.entrySeq().toArray() : [];
  const serverUrl =
    specSelectors?.servers?.()?.getIn?.([0, "url"]) || window.location.origin;

  useEffect(() => {
    if (activeSectionId || activeTag || allTags.length === 0) return;

    const [firstTag] = allTags[0];
    setActiveTag(firstTag);
    setActiveOpIndex(0);
  }, [allTags.length, activeSectionId, activeTag]);

  useEffect(() => {
    if (!activeTag) return;
    layoutActions?.show(["operations-tag", activeTag], true);
  }, [activeTag, layoutActions]);

  // Scroll-spy: highlight the visible endpoint in the sidebar as the user scrolls
  useEffect(() => {
    if (activeSectionId || !activeTag) return;
    const root = contentRef.current;
    if (!root) return;

    let ticking = false;

    const updateActiveFromScroll = () => {
      ticking = false;
      const opBlocks = Array.from(root.querySelectorAll(".opblock"));
      if (opBlocks.length === 0) return;

      let nextIndex = 0;
      for (let i = 0; i < opBlocks.length; i += 1) {
        if (opBlocks[i].getBoundingClientRect().top <= 140) {
          nextIndex = i;
        } else {
          break;
        }
      }

      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24
      ) {
        nextIndex = opBlocks.length - 1;
      }

      setActiveOpIndex(nextIndex);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateActiveFromScroll);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeTag, activeSectionId]);

  const handleSelectSection = (sectionId) => {
    setActiveTag(null);
    setActiveOpIndex(0);
    setActiveSectionId(sectionId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectTag = (tag) => {
    setActiveSectionId(null);
    setActiveTag(tag);
    setActiveOpIndex(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectOp = (tag, opIndex) => {
    setActiveSectionId(null);
    setActiveTag(tag);
    setActiveOpIndex(opIndex);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const opBlocks = contentRef.current?.querySelectorAll(".opblock");
        const target = opBlocks?.[opIndex];
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  };

  return (
    <FocusedOpContext.Provider
      value={{
        activeTag,
        activeSectionId,
        sections,
        serverUrl,
        activeLang,
        setActiveLang: handleSetActiveLang,
      }}
    >
      <div className="swagger-docs-shell">
        <SidebarNav
          sections={sections}
          activeSectionId={activeSectionId}
          onSelectSection={handleSelectSection}
          allTags={allTags}
          activeTag={activeTag}
          activeOpIndex={activeOpIndex}
          onSelectTag={handleSelectTag}
          onSelectOp={handleSelectOp}
        />
        <div
          ref={contentRef}
          className={`swagger-docs-content${
            activeTag ? " has-focused-op" : ""
          }${activeSectionId ? " has-active-section" : ""}`}
        >
          <BaseLayout />
        </div>
      </div>
    </FocusedOpContext.Provider>
  );
};

const FilteredOperations = ({
  Original,
  specSelectors,
  specName,
  specMeta,
  ...props
}) => {
  const { activeTag, activeSectionId, sections } =
    useContext(FocusedOpContext);

  if (activeSectionId && !activeTag) {
    return (
      <SpecOverview
        specName={specName}
        specMeta={specMeta}
        sections={sections}
        activeSectionId={activeSectionId}
      />
    );
  }

  let effectiveSpecSelectors = specSelectors;
  if (activeTag && specSelectors) {
    effectiveSpecSelectors = Object.assign(
      Object.create(Object.getPrototypeOf(specSelectors)),
      specSelectors,
      {
        taggedOperations: () => {
          const taggedOps = specSelectors.taggedOperations();
          if (!taggedOps) return taggedOps;
          return taggedOps.filter((_, tag) => tag === activeTag);
        },
      }
    );
  }

  return <Original {...props} specSelectors={effectiveSpecSelectors} />;
};

const SdkSnippetPanel = ({ path, method, specPath, specSelectors }) => {
  const { serverUrl, activeLang, setActiveLang } = useContext(FocusedOpContext);
  const [copied, setCopied] = useState(false);

  const resolvedPath = path || specPath?.get?.(1);
  const resolvedMethod = method || specPath?.get?.(2);

  if (!resolvedPath || !resolvedMethod) return null;

  const operation = specSelectors
    ?.specJson?.()
    ?.getIn?.(["paths", resolvedPath, resolvedMethod.toLowerCase()]);

  const ctx = extractRequestContext({
    method: resolvedMethod,
    path: resolvedPath,
    serverUrl,
    operation,
  });
  const code = generateSdkSnippet(activeLang, ctx);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="sdk-snippet-card">
      <div className="sdk-snippet-header">
        <div
          className="sdk-snippet-tabs"
          role="tablist"
          aria-label="SDK language"
        >
          {SDK_LANGUAGES.map((lang) => (
            <button
              key={lang.id}
              type="button"
              role="tab"
              aria-selected={activeLang === lang.id}
              className={`sdk-snippet-tab${
                activeLang === lang.id ? " is-active" : ""
              }`}
              onClick={() => setActiveLang(lang.id)}
            >
              {lang.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="sdk-snippet-copy"
          onClick={handleCopy}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="sdk-snippet-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const SwaggerUIComponent = ({ url, specName, specMeta, showInfo = false }) => {
  const AugmentingLayoutPlugin = () => ({
    components: {
      AugmentingLayout: (props) => (
        <AugmentingLayout {...props} specMeta={specMeta} />
      ),
    },
    wrapComponents: {
      Topbar: () => () => null,
      Models: () => () => null,
      responses: (Original) => (props) => (
        <div className="opblock-right-pane">
          <SdkSnippetPanel
            path={props.path}
            method={props.method}
            specPath={props.specPath}
            specSelectors={props.specSelectors}
          />
          <Original {...props} />
        </div>
      ),
      operations: (Original) => (props) => (
        <FilteredOperations
          Original={Original}
          specName={specName}
          specMeta={specMeta}
          {...props}
        />
      ),
    },
  });

  if (!url) {
    return (
      <div className="app-state-container" role="status">
        <div className="app-spinner" />
        <p className="app-state-text">Loading Swagger UI…</p>
      </div>
    );
  }

  return (
    <div className={`swagger-ui-container${showInfo ? " show-spec-info" : ""}`}>
      <SwaggerUI
        url={url}
        plugins={[AugmentingLayoutPlugin]}
        layout="AugmentingLayout"
        deepLinking
        persistAuthorization
        requestSnippetsEnabled
        requestSnippets={{
          generators: {
            curl_bash: { title: "cURL (bash)", syntax: "bash" },
            node_fetch: { title: "Node.js", syntax: "javascript" },
            python_requests: { title: "Python", syntax: "python" },
            go_http: { title: "Go", syntax: "go" },
          },
          defaultExpanded: true,
        }}
        fn={swaggerRequestSnippetFns}
        docExpansion="full"
        defaultModelsExpandDepth={-1}
        defaultModelExpandDepth={0}
      />
    </div>
  );
};

export default SwaggerUIComponent;
