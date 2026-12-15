import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button, Dialog, Modal, ModalOverlay } from "react-aria-components";
import { BookOpen, ChevronRight, CircleQuestionMark, Files, GitCompareArrows, History, Menu, Monitor, Moon, PanelLeft, PanelRight,
  RefreshCw, Search, Sun, X } from "lucide-react";
import { emptyFilters, filterTree, recordCount, visibleCollection, type Filters } from "./navigation.ts";
import { Sidebar } from "./Sidebar.tsx";
import { readActivity, type Activity } from "./activity.ts";
import { useCatalog } from "./api.ts";
import { HelpDialog, SearchDialog, SourceDialog } from "./Lookup.tsx";
import { addressOf, organize, type Page } from "./reader.ts";
import { Choice, CopyText, Reader } from "./ui.tsx";
import { Article, Inspector } from "./Pages.tsx";

const symbols = [Files, GitCompareArrows, BookOpen, History];

function Theme() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("dossier-theme") || "System"; } catch { return "System"; }
  });
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => document.documentElement.dataset.theme =
      theme === "System" ? (media.matches ? "dark" : "light") : theme.toLowerCase();
    update();
    media.addEventListener("change", update);
    try { localStorage.setItem("dossier-theme", theme); } catch { /* Session-only preference. */ }
    return () => media.removeEventListener("change", update);
  }, [theme]);
  return <Choice label="Theme" value={theme} onChange={setTheme}
    options={[["System", <Monitor size={14}/>], ["Light", <Sun size={14}/>], ["Dark", <Moon size={14}/>]]}/>;
}

function Crumbs({page}: {page: Page}) {
  const links = [];
  for (let p: Page | undefined = page; p; p = p.parent) {
    const name = p.kind === "collection" ? p.title : addressOf(p).split("/").at(-1);
    links.unshift(<a href={p.path} title={p.title} key={p.path}>{name}</a>);
    if (p.parent) links.unshift(<ChevronRight key={p.path + "-sep"} size={12}/>);
  }
  return <nav aria-label="Breadcrumb" className="crumbs">
    {links}
    {page.kind !== "collection" && <CopyText label="Copy record address" text={addressOf(page)}/>}
  </nav>;
}

type Overlay = {kind: "search"; participant?: string} | {kind: "source"; path: string} | {kind: "menu"} | {kind: "help"};

function Explorer() {
  const {catalog, error, loading, refresh} = useCatalog();
  const book = useMemo(() => catalog && organize(catalog), [catalog]);
  const [activity, setActivity] = useState<Activity>();
  useLayoutEffect(() => {
    if (!book) return;
    const at = Date.now();
    setActivity(previous => readActivity(book, at, previous));
  }, [book]);
  const [hash, route] = useState(location.hash);
  const path = hash.split("?")[0];
  const params = useMemo(() => new URLSearchParams(hash.slice(path.length)), [hash, path]);
  const [details, toggleDetails] = useState(true);
  const [overlay, show] = useState<Overlay>();
  const [collapsed, collapse] = useState(false);
  const main = useRef<HTMLElement>(null);
  const page = book?.resolve(path);
  const close = () => show(undefined);
  const find = (participant?: string) => show({kind: "search", participant});
  useEffect(() => {
    const navigate = () => { route(location.hash); show(undefined); };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (overlay || !book || event.defaultPrevented || event.altKey || event.isComposing ||
          event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input, textarea, select"))) return;
      if (event.key === "?" && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        show({kind: "help"});
      } else if (event.key === "/" || (event.key === "k" && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        show({kind: "search"});
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [overlay, book]);
  useLayoutEffect(() => {
    if (page && path !== page.path && path !== "#/changes/recent") {
      const canonical = page.path + hash.slice(path.length);
      history.replaceState(null, "", canonical);
      route(canonical);
    }
    document.title = page ? page.title + " · Dossier Explorer" : "Dossier Explorer";
    if (path === hash || !main.current?.contains(document.activeElement) || document.activeElement instanceof HTMLAnchorElement) {
      main.current?.focus({preventScroll: true});
      main.current?.scrollTo(0, 0);
    }
  }, [page, hash, path]);
  const selected = page?.path ?? path;
  const [byTab, setFilters] = useState<Record<string,Filters>>({});
  const root = book?.roots.find(tab => tab.path === selected.split("/").slice(0,2).join("/")) ?? book?.roots[0];
  const changes = root?.path === "#/changes";
  const recent = path === "#/changes/recent";
  const filters = root && byTab[root.path] || emptyFilters;
  const filtered = useMemo(() => book && root && filterTree(book, root, filters), [book, root, filters]);
  const view = filtered && page ? visibleCollection(filtered, page) : page;
  const tree = root && filtered && !changes && <Sidebar key={root.path} root={filtered} active={page} total={recordCount(root)}
    issues={root.path === "#/dossiers" ? catalog?.navigation?.issues : undefined}
    filters={filters} onChange={next => setFilters(prev => ({...prev,[root.path]:next}))}/>;
  return <div className={"app" + (collapsed || changes ? " collapsed" : "")}>
    <header className="top">
      {!changes && <Button className="icon mobile" aria-label="Browse workspace" onPress={() => show({kind: "menu"})}><Menu size={17}/></Button>}
      <a className="brand" href="#/dossiers" aria-label="Dossier Explorer home">
        <svg viewBox="0 0 32 32" aria-hidden="true" width="20" height="20" fill="currentColor">
          <path d="M2 2h13a14 14 0 1 1 0 28H2v-5h13a9 9 0 1 0 0-18H2z"/><path d="M2 10h13a6 6 0 1 1 0 12H2v-4h13a2 2 0 1 0 0-4H2z"/>
        </svg>
        Dossier <span>Explorer</span>
      </a>
      <nav className="tabs" aria-label="Collections">
        {book?.roots.map((root,i) => {
          const Icon = symbols[i];
          return <a key={root.path} href={root.path}
            aria-current={selected.split("/")[1] === root.path.slice(2) ? "page" : undefined}>
            <Icon size={15}/>{root.title}{i === 3 && book.alerts > 0 && <b>{book.alerts}</b>}
          </a>;
        })}
      </nav>
      <Button className="find" aria-label="Search workspace" aria-keyshortcuts="/ Control+k Meta+k"
        onPress={() => find()} isDisabled={!book}><Search size={14}/><span>Search workspace</span><kbd>/</kbd></Button>
      <Button className="icon refresh" aria-label="Refresh catalog" isDisabled={loading} onPress={refresh}><RefreshCw size={15}/></Button>
      <Theme/>
      <Button className="icon" aria-label="Page help" aria-keyshortcuts="?" aria-haspopup="dialog"
        isDisabled={!book} onPress={() => show({kind: "help"})}><CircleQuestionMark size={16}/></Button>
    </header>
    {error && <div className="load-error" role="alert">{error.message}
      <Button onPress={refresh}>Try again</Button></div>}
    {!book || !catalog || !activity ? <main className="empty" role="status">{!error && "Loading workspace…"}</main> :
      <Reader.Provider value={{params, book, activity, recent, showSource: path => show({kind:"source", path}), find}}>
        <div className="frame">
          {!changes && <div className="rail">{tree}</div>}
          <div className="reader">
            {!changes && <div className="path">
              <Button className="icon toggle" aria-label={collapsed ? "Show navigation" : "Hide navigation"}
                aria-expanded={!collapsed} onPress={() => collapse(!collapsed)}><PanelLeft size={15}/></Button>
              {page && <Crumbs page={page}/>}
              {page && <Button className="icon toggle details-toggle" aria-label={details ? "Hide details" : "Show details"}
                aria-expanded={details} onPress={() => toggleDetails(!details)}><PanelRight size={15}/></Button>}
            </div>}
            <main ref={main} tabIndex={-1} aria-busy={loading}>
              {view ? <div className={changes ? "sheet feed-sheet" : details ? "sheet" : "sheet wide"} key={view.path}>
                <article><Article page={view}/></article>
                {!changes && <aside aria-label="Record details"><Inspector page={view}/></aside>}
              </div> : <article><h1>Record unavailable</h1><a href={root?.path ?? "#/dossiers"}>Browse {root?.title.toLowerCase() ?? "dossiers"}</a></article>}
            </main>
          </div>
        </div>
        {overlay?.kind === "help" && <HelpDialog page={page} view={params.get("view")} recent={recent} onClose={close}/>}
        {overlay?.kind === "search" && <SearchDialog catalog={catalog} participant={overlay.participant}
          onClose={close} onNavigate={next => { close(); location.hash = next; refresh(); }}/>}
        {overlay?.kind === "source" && <SourceDialog path={overlay.path} onClose={close}/>}
        {!changes && overlay?.kind === "menu" && <ModalOverlay className="drawer-shade" isOpen isDismissable onOpenChange={b => { if (!b) close(); }}>
          <Modal className="drawer"><Dialog aria-label="Browse workspace">
            <Button className="icon" aria-label="Close navigation" onPress={close}><X size={17}/></Button>
            <div onClick={e => { if ((e.target as Element).closest("a")) close(); }}>{tree}</div>
          </Dialog></Modal>
        </ModalOverlay>}
      </Reader.Provider>}
  </div>;
}

createRoot(document.getElementById("root")!).render(<Explorer/>);
