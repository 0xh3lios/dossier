import type { Support } from "../src/types.ts";
import { supportRows } from "./evidence.ts";
import { Fold, Items, Status, useReader } from "./ui.tsx";

export function SupportLinks({links, compact = false}: {links: Support[]; compact?: boolean}) {
  const {book} = useReader();
  return supportRows(book, links).map((s, i) =>
    <div key={s.record + i} className="support-row">
      {s.path ? <a href={s.path}>{compact && s.declaration || s.title}</a> : <code>{s.record}</code>}
      <div className="support-meta">
        <Status value={s.status}/>
        <strong className={s.relation === "assumed" ? "warn" : undefined}>{s.relation}</strong>
        {!compact && s.declaration && <code>{s.declaration}</code>}
      </div>
      {compact ? <Fold title={s.assumptions?.length ? "Basis and assumptions" : "Basis"}>
        <p>{s.basis}</p>
        {!!s.assumptions?.length && <><h3>Assumptions</h3><Items list={s.assumptions}/></>}
      </Fold> : <p>{s.basis}</p>}
    </div>);
}
