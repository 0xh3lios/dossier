import * as Effect from "effect/Effect";
import {
  ArrowUpRight, BookOpen, ChevronDown, CircleQuestionMark, CornerDownLeft, FileCode, FileText, Folder, ListTree,
  ScanSearch, Search, SquareCheck, Workflow, X,
} from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Button, Dialog, Heading, Input, Modal, ModalOverlay } from "react-aria-components";
import { kinds, type SearchHit } from "../src/records.ts";
import type { Catalog } from "../src/types.ts";
import { type Filter, loadSource, participantMatches, searchPage, sourceUrl, useRequest } from "./api.ts";
import { helpFor } from "./help.ts";
import { hitLabel, hitPath, recordGroup, type Page } from "./reader.ts";

const icons = {
  component: ListTree, operation: FileCode, environment: Workflow,
  certora: FileCode, proposition: BookOpen, relationship: ArrowUpRight,
  theorem: FileText, execution: SquareCheck, calculation: FileCode,
  dossier: Folder, section: ListTree, behavior: Workflow, check: SquareCheck, investigation: ScanSearch, guidance: BookOpen,
};
const filters = {
  component: "Model components", operation: "Modeled operations", environment: "Execution environments",
  certora: "Certora rules and invariants", proposition: "Propositions", relationship: "Relationships",
  theorem: "Theorems", calculation: "Calculations", execution: "Executions",
  dossier: "Dossiers", section: "Modules", behavior: "Behaviors", check: "Spock checks",
  investigation: "Investigations", guidance: "Guidance",
};

function Close({ label }: { label: string }) {
  return <Button slot="close" aria-label={label} className="lookup-close">Close</Button>;
}

export function HelpDialog({page, view, recent, onClose}: {page?: Page; view: string | null; recent: boolean; onClose: () => void}) {
  const {title, topics} = helpFor(page, recent, view);
  return <ModalOverlay className="lookup-overlay help-overlay" isOpen isDismissable onOpenChange={open => !open && onClose()}>
    <Modal className="lookup-modal help-modal">
      <Dialog className="lookup-dialog">
        <header className="lookup-bar">
          <CircleQuestionMark size={16}/>
          <Heading slot="title"><span>Help · </span>{title}</Heading>
          <Button slot="close" className="icon" aria-label="Close help"><X size={16}/></Button>
        </header>
        <dl className="help-topics" tabIndex={0}>
          {topics.map(([heading, detail]) => <div key={heading}><dt>{heading}</dt><dd>{detail}</dd></div>)}
        </dl>
        <footer className="lookup-hints">
          <span><kbd>/</kbd> Search</span>
          <span><kbd>?</kbd> Page help</span>
          <span><kbd>Esc</kbd> Close</span>
        </footer>
      </Dialog>
    </Modal>
  </ModalOverlay>;
}

function Failure({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert" className="lookup-failure">
    <span>{message}</span>
    <Button className="lookup-action" onPress={retry}>Try again</Button>
  </div>;
}

type SearchProps = {
  catalog: Catalog & {focus?:string};
  participant?: string;
  onClose: () => void;
  onNavigate: (path: string) => void;
};

type Query = { text: string; kind: Filter; exact?: boolean; delay?: boolean; previous: SearchHit[] };

export function SearchDialog({ catalog, participant, onClose, onNavigate }: SearchProps) {
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const openFirst = useRef(false);
  const [query, setQuery] = useState<Query>({
    text: participant ?? "", kind: "", exact: Boolean(participant), previous: [],
  });
  const { text, kind, exact, previous } = query;
  const offset = previous.length;
  const request = useMemo(() => {
    if (exact) return Effect.succeed(participantMatches(catalog, text));
    const page = searchPage(text, kind, offset);
    return query.delay ? Effect.delay(page, 120) : page;
  }, [catalog, exact, text, kind, offset, query.delay]);
  const { data, error, loading, refresh } = useRequest(request);
  const hits = data ? previous.concat(data.rows) : previous;

  function search(text: string, kind: Filter, delay = false) {
    openFirst.current = false;
    setQuery({ text, kind, delay, previous: [] });
    results.current?.scrollTo(0, 0);
  }

  // Enter can precede the first response. It only applies to that query.
  useLayoutEffect(() => {
    if (loading || !openFirst.current) return;
    openFirst.current = false;
    if (data?.rows[0]) onNavigate(hitPath(data.rows[0]));
  }, [data, loading, onNavigate]);
  useLayoutEffect(() => {
    if (data && offset) (results.current?.querySelectorAll("a")[offset] ?? input.current)?.focus();
  }, [data, offset]);

  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target;
    if (event.nativeEvent.isComposing || !(target instanceof HTMLElement) || !results.current) return;
    if (target !== input.current && !results.current.contains(target)) return;
    if (target === input.current && event.key === "Enter") {
      event.preventDefault();
      if (hits.length) onNavigate(hitPath(hits[0]));
      else openFirst.current = loading;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const options = Array.from(results.current.querySelectorAll<HTMLElement>("a, button"));
      const index = options.indexOf(target) + (event.key === "ArrowDown" ? 1 : -1);
      (options[index] ?? input.current)?.focus();
    }
  }

  const count = hits.length + (hits.length === 1 ? " record" : " records");
  const status = loading ? "Searching…" : error ? "Search failed" : exact ? count + " involving " + text
    : hits.length ? count + " shown" : "No matching records.";

  return <ModalOverlay className="lookup-overlay" isOpen isDismissable onOpenChange={open => !open && onClose()}>
    <Modal className="lookup-modal lookup-search">
      <Dialog id="search" className="lookup-dialog" aria-label={catalog.focus ? "Search dossier" : "Search workspace"}>
        <div className="lookup-panel" onKeyDownCapture={keys}>
          <div className="lookup-bar">
            <Search size={17} />
            <Input id="query" ref={input} className="lookup-query" autoFocus type="search" autoComplete="off"
              aria-label="Search all records" aria-controls="matches" placeholder="Search titles, participants, paths…"
              value={text} onChange={event => search(event.target.value, kind, true)} />
            <Close label="Close search" />
          </div>
          <div className="lookup-filter">
            <select id="kind" value={kind} aria-label="Filter by record type" aria-controls="matches"
              onChange={event => search(text, event.target.value as Filter)}>
              <option value="">All records</option>
              {kinds.filter(k => !catalog.focus || k !== "investigation").map(k => <option key={k} value={k}>{filters[k]}</option>)}
            </select>
            <span id="search-status" role="status">{status}</span>
          </div>
          <div ref={results} id="matches" className="lookup-results" role="region" aria-label="Search results" aria-busy={loading}>
            {hits.map(hit => {
              const Icon = icons[hit.kind];
              const path = hitPath(hit);
              return <a key={path} href={path} className="lookup-hit" onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onNavigate(path);
              }}>
                <Icon size={15} />
                <span className="lookup-detail">
                  <span className="lookup-title">{hit.title}</span>
                  <span className="lookup-type" data-status={hit.status}>{hitLabel(hit)}</span>
                  <span className="lookup-location">
                    <code>{hit.address}</code>
                    {hit.manifest && <span className="lookup-file"><FileText size={11} /><code>{hit.manifest}</code></span>}
                  </span>
                </span>
                <CornerDownLeft className="lookup-open" size={14} />
              </a>;
            })}
            {error && <Failure message={"Cannot search workspace. " + error.message} retry={refresh} />}
            {data && !hits.length && text && <div className="lookup-empty">
              {exact ? "Edit the name to search all available records." : "Try fewer words or a shorter prefix."}
            </div>}
            {(data?.more || (loading && offset > 0)) &&
              <Button className="lookup-action" isPending={loading}
                onPress={() => setQuery({ text, kind, previous: hits })}>
                {loading ? "Loading…" : "Show more"} <ChevronDown size={14} />
              </Button>}
          </div>
          <div className="lookup-hints" aria-hidden="true">
            <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
            <span><kbd>Enter</kbd> Open</span>
            <span><kbd>Esc</kbd> Close</span>
          </div>
        </div>
      </Dialog>
    </Modal>
  </ModalOverlay>;
}

export function SourceDialog({ path, onClose }: { path: string; onClose: () => void }) {
  const request = useMemo(() => loadSource(path), [path]);
  const { data, loading, error, refresh } = useRequest(request);
  const pin = data?.pin;
  const first = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    first.current?.scrollIntoView({ block: "center", inline: "nearest" });
  }, [data]);

  return <ModalOverlay className="lookup-overlay" isOpen isDismissable onOpenChange={open => !open && onClose()}>
    <Modal className="lookup-modal lookup-source">
      <Dialog id="source" className="lookup-dialog" aria-label={path}>
        <div className="lookup-bar">
          <FileCode size={16} />
          <strong id="filename">{path}</strong>
          {data && <a id="plain" href={sourceUrl(path)} target="_blank" rel="noopener">Raw <ArrowUpRight size={13} /></a>}
          <Close label="Close source" />
        </div>
        {loading && <div className="lookup-loading" role="status">Loading source…</div>}
        {error && <Failure message={"File unavailable. " + error.message} retry={refresh} />}
        {pin && <dl id="source-pin" className="lookup-pin">
          <dt>Repository</dt><dd>{pin.repository}</dd>
          <dt>Commit</dt><dd>{pin.commit}</dd>
          <dt>SHA-256</dt><dd>{pin.hash}</dd>
        </dl>}
        {data?.missing && <div role="alert" className="lookup-missing">
          The cited range is incomplete. The current file ends at line {data.rows.length}.
        </div>}
        {data && <pre id="lines" className="lookup-lines" tabIndex={0} aria-label="Source lines">
          <code>{data.rows.map((line, index) => {
            const n = index + 1;
            const selected = data.highlight && n >= data.highlight.first && n <= data.highlight.last;
            return <span key={n} data-line={n} className={selected ? "highlight" : undefined}
              ref={n === data.highlight?.first ? first : undefined}>{line}{"\n"}</span>;
          })}</code>
        </pre>}
      </Dialog>
    </Modal>
  </ModalOverlay>;
}
