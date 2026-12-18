import { useId, useRef, type ReactNode } from "react";
import { Button, Disclosure, DisclosurePanel, Heading } from "react-aria-components";
import { ChevronRight } from "lucide-react";
import { Choice, FilterField } from "./ui.tsx";

export function ListTools({label,options,choice,choose,query,search,placeholder}: {
  label:string; options:[string,ReactNode][]; choice:string; choose:(name:string)=>void;
  query:string; search:(text:string)=>void; placeholder:string;
}) {
  const bar = useRef<HTMLDivElement>(null);
  // With long lists the tools can be pinned above a later group. Show the
  // first match after filtering without taking focus out of the search field.
  function firstMatch() {
    const el = bar.current;
    const main = el?.closest("main");
    if (el && main && el.getBoundingClientRect().top <= main.getBoundingClientRect().top + 1)
      el.scrollIntoView({block:"start"});
  }
  return <div className="evidence-tools" ref={bar}>
    {options.length > 1 && <Choice label={label} options={options} value={choice} onChange={v => {firstMatch();choose(v);}}/>}
    <FilterField label={placeholder} value={query} change={v => {firstMatch();search(v);}}/>
  </div>;
}

export function NoMatches({clear}: {clear:()=>void}) {
  return <div className="no-matches" role="status">No matching records. <Button onPress={clear}>Clear filters</Button></div>;
}

// Each row opens directly below its summary. Keep detail controls and links
// outside the button, and mount native reports only when a reader needs them.
export function EvidenceList({label,column,metric,last,children}: {
  label:string; column?:string; metric?:string; last?:string; children:ReactNode;
}) {
  return <div className={"evidence-list" + (column ? " has-column" : "") + (metric ? " has-metric" : "")}>
    <div className="evidence-columns" aria-hidden="true">
      <span>{label}</span>{column && <span>{column}</span>}{metric && <span>{metric}</span>}<span>{last ?? "Result"}</span>
    </div>
    {children}
  </div>;
}

export function EvidenceRow({title,tag,column,metric,result,open,children,note}: {
  title:string; tag?:string; column?:ReactNode; metric?:ReactNode; result:ReactNode;
  open?:boolean; children:ReactNode; note?:ReactNode;
}) {
  const meta = useId();
  return <Disclosure className="evidence-row" defaultExpanded={!!open}>
    {({isExpanded}) => <>
      <Heading level={3}>
        <Button slot="trigger" aria-label={title} aria-describedby={meta}>
          <ChevronRight size={14} className="row-chevron"/>
          <span className="entry-title">
            {tag && <span className="entry-tag">{tag}</span>}{title}
            {note && <span className="entry-note">{note}</span>}
          </span>
          {column && <span className="entry-column">{column}</span>}
          {metric && <span className="entry-metric">{metric}</span>}
          <span id={meta} className="entry-result">{result}</span>
        </Button>
      </Heading>
      <DisclosurePanel className="evidence-panel">{isExpanded && children}</DisclosurePanel>
    </>}
  </Disclosure>;
}

export function Detail({label,children}: {label:string;children:ReactNode}) {
  return <div className="evidence-detail"><strong>{label}</strong><div>{children}</div></div>;
}
