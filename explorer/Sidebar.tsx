import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { BookOpen, ChevronDown, ChevronRight, Circle, Folder, FolderOpen, GitCompareArrows, Layers } from "lucide-react";
import { disposition, passageGroup, passages, stateOf, subjectLink } from "./reading.ts";
import { byFolder, modelStatus, type Page } from "./reader.ts";
import { emptyFilters, navigationRows, recordCount, within, type Filters } from "./navigation.ts";
import { FilterField, Status, useReader } from "./ui.tsx";

type Tree = { active?: Page; compact: boolean; expand: boolean; search: string; filtered: boolean };
type Rows = Tree & { items: Page[]; depth?: number };

function Directory({name, items, depth = 0, ...tree}: Rows & {name: string}) {
  const selected = items.some(p => within(tree.active, p));
  const evidence = items[0].kind === "evidence";
  const expand = evidence ? tree.expand : tree.filtered;
  const [open, toggle] = useState(selected || expand);
  useLayoutEffect(() => {
    if (selected || expand) toggle(true);
  }, [tree.active, selected, expand, tree.search]);
  const Icon = open ? FolderOpen : Folder;
  const Chevron = open ? ChevronDown : ChevronRight;
  return <li>
    <Button className={"folder-toggle" + (evidence ? " evidence" : "")}
      aria-expanded={open} aria-label={(open ? "Collapse " : "Expand ") + name}
      onPress={() => toggle(!open)}>
      <Chevron size={13}/><Icon size={14}/><span>{name}</span><small>{items.length}</small>
    </Button>
    {open && <TreeRows {...tree} items={items} depth={depth + 1}/>}
  </li>;
}

function TreeRows({items, depth = 0, ...tree}: Rows) {
  const {records, folders} = navigationRows(items, depth);
  return <ul>
    {records.map(item => {
      // A group-name search opens its folders without unfolding every proposition.
      const matched = item.kind === "dossier" && tree.search &&
        tree.search.toLowerCase().split(/\s+/).every(w => item.folders.join(" ").toLowerCase().includes(w));
      return <Branch {...tree} key={item.path} item={item} expand={tree.expand && !matched}/>;
    })}
    {[...folders].map(([name, children]) =>
      <Directory {...tree} key={"folder:" + name} name={name} items={children} depth={depth}/>)}
  </ul>;
}

function Branch({item, ...tree}: Tree & {item: Page}) {
  const {active, compact, expand} = tree;
  const {params,book} = useReader();
  const proposition = params.get("proposition");
  const current = active?.path === item.path;
  const selected = within(active, item);
  const folder = item.kind === "collection";
  const claims = item.kind === "behavior" ? passages(item.behavior) : undefined;
  const reveal = claims ? current && !!proposition || expand : selected || expand;
  const [open, toggle] = useState(reveal || compact && (folder || item.kind === "section"));
  useLayoutEffect(() => {
    if (reveal) toggle(true);
  }, [active, reveal, tree.search]);
  const group = (claims ?? item.children).length > 0;
  const Chevron = open ? ChevronDown : ChevronRight;
  const Icon = folder ? open ? FolderOpen : Folder
    : item.kind === "section" ? Layers : item.kind === "investigation" ? GitCompareArrows : BookOpen;
  const child = item.kind === "behavior" || item.kind === "check";
  return <li>
    <div className={"node " + item.kind + (current ? " active" : "")}>
      {group ? <Button aria-label={(open ? "Collapse " : "Expand ") + item.title} aria-expanded={open}
        onPress={() => toggle(!open)}><Chevron size={13}/></Button> : <span className="tree-space"/>}
      <a href={subjectLink(item,params,book.catalog.evidence ?? [])} aria-current={current ? "page" : undefined} title={item.title}>
        {!child && <Icon size={14}/>}
        {item.kind === "behavior" && <Circle size={7} className={claims?.length ? "filled" : ""}/>}
        <span className="node-name">{item.kind === "check" ? item.check.id : item.title}</span>
        {item.kind === "evidence" && <Status value={item.fact.status}/>}
        {item.kind === "check" && <Status value={modelStatus(item.check)}/>}
        {item.kind === "section" && <small>{item.children.length}</small>}
        {folder && <small>{recordCount(item)}</small>}
      </a>
    </div>
    {group && open && (claims && item.kind === "behavior" ?
      <ul className="subtopics" aria-label={passageGroup(item.behavior)}>
        <li className="subtopic-kind" aria-hidden="true">{passageGroup(item.behavior)}</li>
        {claims.map(p => {
        const state = stateOf(item.dossier,item.behavior,book.catalog.evidence ?? [],p);
        return <li key={p.id}>
          <a aria-current={current && proposition === p.id ? "location" : undefined} href={subjectLink(item,params,book.catalog.evidence ?? [],p.id)}>
            {disposition(state) && <small className={"disposition " + state}>{disposition(state)} · </small>}{p.statement}
          </a>
        </li>;
      })}</ul> : <TreeRows {...tree} items={item.children}/> )}
  </li>;
}

type Props = {
  root: Page; active?: Page; total: number; issues?: string[];
  filters: Filters; onChange: (next: Filters) => void;
};

function Controls({root, filters, onChange}: Props) {
  const guidance = root.path === "#/guidance";
  const focused = !!useReader().book.catalog.focus && root.path === "#/dossiers";
  const label = focused ? "Filter behaviors" : "Filter " + root.title.toLowerCase();
  const types = guidance ? ["authority","convention","evidence","modeling","term","time","unit"] :
    root.path === "#/dossiers" ? ["codebase","system"] : [];
  const statuses = guidance ? {ready:"Ready", draft:"Draft", review:"Needs review"} :
    root.path === "#/dossiers" ? {
      model:"Model inputs", recorded:"Recorded", illustrative:"Illustrative", unavailable:"Missing snapshot",
      trace:"Trace checks", open:"Open or challenged", unchecked:"No Spock checks", review:"Changed",
    } :
    {retained:"Retained", withdrawn:"Withdrawn", open:"Open"};
  return <div className="nav-controls">
    <FilterField label={label} value={filters.text} change={text => onChange({...filters, text})}/>
    <div className="nav-filters">
      {!!types.length && !focused && <select aria-label={guidance ? "Guidance kind" : "Dossier type"} value={filters.type}
        onChange={e => onChange({...filters,type:e.target.value})}>
        <option value="">{guidance ? "All kinds" : "All types"}</option>
        {types.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
      </select>}
      <select aria-label={guidance ? "Review status" : types.length ? "Behavior coverage" : "Finding status"} value={filters.status}
        onChange={e => onChange({...filters,status:e.target.value})}>
        <option value="">{guidance ? "All reviews" : types.length ? "All behaviors" : "All findings"}</option>
        {Object.entries(statuses).map(([key,name]) => <option value={key} key={key}>{name}</option>)}
      </select>
    </div>
  </div>;
}

export function Sidebar(props: Props) {
  const {root, active, total, filters, onChange} = props;
  const selected = useReader().params.get("proposition");
  const ref = useRef<HTMLElement>(null);
  const filtered = !!(filters.text || filters.type || filters.status);
  const count = recordCount(root);
  const guidance = root.path === "#/guidance";
  const groups = root.path === "#/investigations" ? [...byFolder(root.children)] : [[undefined, root.children] as const];
  useEffect(() => {
    if (filtered) ref.current?.closest(".rail, .drawer")?.scrollTo(0,0);
  }, [filters, filtered]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const current = ref.current?.querySelector("[aria-current=location]") ?? ref.current?.querySelector("[aria-current=page]");
      current?.scrollIntoView({block:"nearest"});
    });
    return () => cancelAnimationFrame(id);
  }, [active,selected]);
  return <nav ref={ref} className="tree" aria-label={root.title}>
    <Controls {...props}/>
    <div className="tree-head">
      <a className="tree-heading" href={root.path} aria-current={active?.path === root.path ? "page" : undefined}>
        {root.title}<span aria-live="polite">{filtered ? count + " / " : ""}{total}</span>
      </a>
      {filtered && <Button className="nav-reset" onPress={() => onChange(emptyFilters)}>Reset</Button>}
    </div>
    {!!props.issues?.length && <details className="nav-issues">
      <summary>Review dossier placement</summary>
      {props.issues.map((issue,i) => <p key={i}>{issue}</p>)}
    </details>}
    {!count && <p className="tree-empty">{filtered ? "No matching records." : "No entries yet."}</p>}
    {groups.map(([folder, records]) => <div key={folder ?? ""}>
      {folder && folder !== root.path.slice(2) && folder !== "dossiers/" + root.path.slice(2) &&
        <div className="directory"><Folder size={13}/>{folder}</div>}
      <TreeRows key={filtered ? "filtered" : "full"} items={records} active={active}
        search={filters.text.trim()} filtered={filtered}
        expand={!!filters.text.trim() || root.path === "#/dossiers" && !!filters.status || guidance && filtered}
        compact={guidance ? total <= 12 : total === 1 && records[0]?.children.length <= 5}/>
    </div>)}
  </nav>;
}
