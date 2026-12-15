import { useEffect, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { BookOpen, ChevronDown, ChevronRight, Circle, Folder, FolderOpen, GitCompareArrows, Layers } from "lucide-react";
import { byFolder, modelStatus, type Page } from "./reader.ts";
import { emptyFilters, recordCount, within, type Filters } from "./navigation.ts";
import { FilterField, Status } from "./ui.tsx";

function Branch({item, active, compact, expand}: {
  item: Page; active?: Page; compact: boolean; expand: boolean;
}) {
  const current = active?.path === item.path;
  const selected = within(active, item);
  const folder = item.kind === "collection";
  const [open, toggle] = useState(selected || expand || compact && (folder || item.kind === "section"));
  useEffect(() => {
    if (selected || expand) toggle(true);
  }, [active, selected, expand]);
  const group = item.children.length > 0;
  const Chevron = open ? ChevronDown : ChevronRight;
  const Icon = item.kind === "dossier" || folder ? open ? FolderOpen : Folder
    : item.kind === "section" ? Layers : item.kind === "investigation" ? GitCompareArrows : BookOpen;
  const child = item.kind === "behavior" || item.kind === "check";
  return <li>
    <div className={"node " + item.kind + (current ? " active" : "")}>
      {group ? <Button aria-label={(open ? "Collapse " : "Expand ") + item.title} aria-expanded={open}
        onPress={() => toggle(!open)}><Chevron size={13}/></Button> : <span className="tree-space"/>}
      <a href={item.path} aria-current={current ? "page" : undefined} title={item.title}>
        {!child && <Icon size={14}/>}
        {item.kind === "behavior" && <Circle size={7} className={item.behavior.checks.length ? "filled" : ""}/>}
        <span className="node-name">{item.kind === "check" ? item.check.id : item.title}</span>
        {item.kind === "evidence" && <Status value={item.fact.status}/>}
        {item.kind === "check" && <Status value={modelStatus(item.check)}/>}
        {item.kind === "section" && <small>{item.children.length}</small>}
        {folder && <small>{recordCount(item)}</small>}
      </a>
    </div>
    {group && open && <ul>{item.children.map(p =>
      <Branch key={p.path} item={p} active={active} compact={compact} expand={expand}/>)}</ul>}
  </li>;
}

type Props = {
  root: Page; active?: Page; total: number;
  filters: Filters; onChange: (next: Filters) => void;
};

function Controls({root, filters, onChange}: Props) {
  const guidance = root.path === "#/guidance";
  const label = "Filter " + root.title.toLowerCase();
  const types = guidance ? ["authority","convention","evidence","modeling","term","time","unit"] :
    root.path === "#/dossiers" ? ["codebase","system"] : [];
  const statuses = guidance ? {ready:"Ready", draft:"Draft", review:"Needs review"} :
    root.path === "#/dossiers" ? {
      model:"Model inputs", recorded:"Recorded", illustrative:"Illustrative", unavailable:"Missing snapshot",
      trace:"Trace checks", unchecked:"Unchecked", review:"Changed",
    } :
    {retained:"Retained", withdrawn:"Withdrawn", open:"Open"};
  return <div className="nav-controls">
    <FilterField label={label} value={filters.text} change={text => onChange({...filters, text})}/>
    <div className="nav-filters">
      {!!types.length && <select aria-label={guidance ? "Guidance kind" : "Dossier type"} value={filters.type}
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
  const ref = useRef<HTMLElement>(null);
  const filtered = !!(filters.text || filters.type || filters.status);
  const count = recordCount(root);
  const guidance = root.path === "#/guidance";
  const groups = guidance ? [[undefined, root.children] as const] : [...byFolder(root.children)];
  useEffect(() => {
    if (filtered) ref.current?.closest(".rail, .drawer")?.scrollTo(0,0);
  }, [filters, filtered]);
  useEffect(() => {
    const id = requestAnimationFrame(() => ref.current?.querySelector("[aria-current]")?.scrollIntoView({block: "nearest"}));
    return () => cancelAnimationFrame(id);
  }, [active]);
  return <nav ref={ref} className="tree" aria-label={root.title}>
    <Controls {...props}/>
    <div className="tree-head">
      <a className="tree-heading" href={root.path} aria-current={active?.path === root.path ? "page" : undefined}>
        {root.title}<span aria-live="polite">{filtered ? count + " / " : ""}{total}</span>
      </a>
      {filtered && <Button className="nav-reset" onPress={() => onChange(emptyFilters)}>Reset</Button>}
    </div>
    {!count && <p className="tree-empty">{filtered ? "No matching records." : "No entries yet."}</p>}
    {groups.map(([folder, records]) => <div key={folder ?? ""}>
      {folder && folder !== root.path.slice(2) && folder !== "dossiers/" + root.path.slice(2) &&
        <div className="directory"><Folder size={13}/>{folder}</div>}
      <ul key={filtered ? "filtered" : "full"}>{records.map(item => <Branch key={item.path} item={item} active={active}
        expand={!!filters.text.trim() || root.path === "#/dossiers" && !!filters.status || guidance && filtered}
        compact={guidance ? total <= 12 : total === 1 && item.children.length <= 5}/>)}</ul>
    </div>)}
  </nav>;
}
