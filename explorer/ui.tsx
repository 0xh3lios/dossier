import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Button, Disclosure, DisclosurePanel, Heading, Input, SearchField, ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { Check, ChevronRight, CircleAlert, CircleCheck, CircleDashed, CircleX, Copy, FileCode2, Minus, Search, X } from "lucide-react";
import { sourceUrl } from "./api.ts";
import { statusName, type Book } from "./reader.ts";
import type { Activity } from "./activity.ts";

type Workspace = { references:boolean; params: URLSearchParams; book: Book; activity: Activity; recent: boolean; showSource: (path: string) => void; find: (participant?: string) => void };
export const Reader = createContext<Workspace | null>(null);
export function useReader() {
  const value = useContext(Reader);
  if (!value) throw Error("Missing workspace");
  return value;
}

export function FileLink({path, children}: {path: string; children?: ReactNode}) {
  const {showSource} = useReader();
  return <a className="file-link" href={sourceUrl(path)} aria-label={"Open " + path} onClick={event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    showSource(path);
  }}>
    <FileCode2 size={13}/><span>{children ?? path}</span>
  </a>;
}

export function Files({paths}: {paths?: string[]}) {
  const all = [...new Set(paths)];
  if (all.length <= 6) return all.map(path => <FileLink path={path} key={path}/>);
  const groups = new Map<string,string[]>();
  for (const path of all) {
    const file = path.split("#")[0];
    const group = groups.get(file) ?? [];
    group.push(path);
    groups.set(file, group);
  }
  return [...groups].map(([file, refs]) => refs.length === 1 ? <FileLink path={refs[0]} key={file}/> :
    <Fold key={file} title={file + " · " + refs.length}>
      {refs.map(path => <FileLink path={path} key={path}>{path.split("#")[1] ?? file}</FileLink>)}
    </Fold>);
}

export function Status({value}: {value: string}) {
  const [tone, Icon] = ["holds", "matches", "proved", "verified", "calculated", "executed", "ready", "linked"].includes(value) ? ["good", CircleCheck] as const
    : ["violated", "failed", "error", "diverges", "challenged"].includes(value) ? ["bad", CircleX] as const
    : ["review", "open", "unavailable", "stale", "missing", "inconclusive", "withdrawn"].includes(value) ? ["warn", CircleAlert] as const
    : ["model-only", "unassessed"].includes(value) ? ["neutral", Minus] as const : ["neutral", CircleDashed] as const;
  return <span className={"status " + tone}><Icon size={13} aria-hidden="true"/>{statusName(value)}</span>;
}

export function Section({title, count, children}: {title: string; count?: number; children: ReactNode}) {
  return <section className="section">
    <h2>{title}{count !== undefined && <> <span className="count">{count}</span></>}</h2>
    {children}
  </section>;
}

export function Fold({title, children, open = false}: {title: string; children: ReactNode; open?: boolean}) {
  return <Disclosure className="fold" defaultExpanded={open}>
    {({isExpanded}) => <>
      <Heading level={3}><Button slot="trigger"><ChevronRight size={14}/>{title}</Button></Heading>
      <DisclosurePanel>{isExpanded && children}</DisclosurePanel>
    </>}
  </Disclosure>;
}

export function Facts({rows}: {rows: [string, ReactNode][]}) {
  const items = rows.filter(([,v]) => v != null && v !== "" && v !== false);
  return items.length ? <dl className="facts">{items.map(([key,value]) =>
    <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl> : null;
}

export function Items({list}: {list?: string[]}) {
  if (!list?.length) return null;
  return list.length === 1 ? <p>{list[0]}</p> : <ul>{list.map((value,n) => <li key={n}>{value}</li>)}</ul>;
}

export function ListSection({title, list}: {title: string; list?: string[]}) {
  return list?.length ? <Section title={title}><Items list={list}/></Section> : null;
}

export function FilterField({label, value, change}: {label: string; value: string; change: (text: string) => void}) {
  return <SearchField aria-label={label} className="nav-search" value={value} onChange={change}>
    <Search size={13}/><Input placeholder={label}/><Button aria-label="Clear filter"><X size={13}/></Button>
  </SearchField>;
}

export function Choice({label, value, options, onChange}: {
  label: string; value: string; options: [string, ReactNode][]; onChange: (key: string) => void;
}) {
  return <ToggleButtonGroup className="choice" aria-label={label} selectionMode="single" disallowEmptySelection
    selectedKeys={[value]} onSelectionChange={keys => onChange(String([...keys][0]))}>
    {options.map(([key, content]) => <ToggleButton key={key} id={key} aria-label={key}>{content}</ToggleButton>)}
  </ToggleButtonGroup>;
}

export function CopyText({text, label}: {text: string; label: string}) {
  const [state, set] = useState("");
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => set(""), 1800);
    return () => clearTimeout(timer);
  }, [state]);
  return <Button className="icon copy" aria-label={state || label} onPress={() => {
    void navigator.clipboard.writeText(text).then(() => set("Copied"), () => set("Copy failed"));
  }}>{state === "Copied" ? <Check size={13}/> : <Copy size={13}/>}<span role="status">{state}</span></Button>;
}
