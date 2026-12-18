import { useMemo, useState } from "react";
import { Button } from "react-aria-components";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { loadSource, useRequest } from "./api.ts";
import { excerpt, fileName, lineName, sourceText, type Declaration, type SourceFile } from "./code.ts";
import { EvidenceList, EvidenceRow } from "./EvidenceList.tsx";
import { revisionName } from "./reading.ts";
import { FileLink, Files, Fold, Section } from "./ui.tsx";

function useSource(file:SourceFile) {
  const request = useMemo(() => loadSource(file.path),[file.path]);
  const {data, error, loading, refresh} = useRequest(request);
  const parsed = useMemo(() => data && sourceText(data.rows,file),[data,file]);
  return {parsed, pin:data?.pin, error, loading, refresh};
}

function Window({file,source}: {file:SourceFile;source:ReturnType<typeof useSource>}) {
  const {parsed,pin,error,loading,refresh} = source;
  const [rangeId,selectRange] = useState(0);
  const [line,seek] = useState<number>();
  const [context,expand] = useState(false);
  if (loading) return <p role="status" className="muted">Loading source…</p>;
  if (error || !parsed) return <div className="source-missing"><p>Source unavailable · <code>{file.path}</code></p>
    <span>{error?.message}</span> <Button onPress={refresh}>Retry</Button></div>;
  const {tokens,declarations} = parsed;
  const ranges = file.ranges.length ? file.ranges : [{first:1,last:tokens.length}];
  const range = ranges[rangeId] ?? ranges[0];
  const first = line ?? range.first;
  const part = excerpt(tokens.length,range,first,context);
  const target = file.path + (line ? "#L" + line : file.ranges.length ? "#L" + range.first + "-L" + range.last : "");
  const choose = (value:string) => {
    const [id,l] = value.split(":").map(Number);
    selectRange(id);
    seek(l || undefined);
  };
  return <div className="code-window">
    <div className="code-controls">
      <code title={pin?.repository}>{file.path}</code>
      {pin && <code className="code-pin" title={pin.commit}>{revisionName(pin.commit)}</code>}
      <FileLink path={target}>Full file</FileLink>
    </div>
    <div className="code-jump">
      {ranges.length > 1 || declarations.length > 0 ?
        <select aria-label={"Lines in " + fileName(file.path)} value={line ? rangeId + ":" + line : String(rangeId)} onChange={e => choose(e.target.value)}>
          {ranges.map((r,i) => <option key={i} value={i}>{lineName(r)}{file.ranges.length ? " · Cited lines" : " · Whole file"}</option>)}
          {declarations.length > 0 && <optgroup label="Declarations">{declarations.map(({name,line:l},i) =>
            <option key={i} value={ranges.findIndex(r => r.first <= l && l <= r.last) + ":" + l}>{name} · L{l}</option>)}</optgroup>}
          {line && !declarations.some(d => d.line === line) && <option value={rangeId + ":" + line}>{lineName(range)} · From L{line}</option>}
        </select> : <code>{lineName(range)}</code>}
      {part && (range.first > 1 || range.last < tokens.length) &&
        <Button aria-pressed={context} onPress={() => expand(!context)}>{context ? "Hide context" : "Show context"}</Button>}
      {part && range.last-range.first >= 14 && <div className="code-paging">
        <span>{first}–{Math.min(range.last,part.last)} of {lineName(range)}</span>
        <Button isDisabled={first <= range.first} onPress={() => seek(Math.max(range.first,first-14))} aria-label="Previous lines"><ChevronLeft size={14}/></Button>
        <Button isDisabled={part.last >= range.last} onPress={() => seek(first+14)} aria-label="Next lines"><ChevronRight size={14}/></Button>
      </div>}
    </div>
    {!part ? <p className="source-missing">The cited lines are outside this file. Review the source reference.</p> :
      <pre className="code-lines" tabIndex={0} aria-label={fileName(file.path) + " " + lineName(part)} key={part.first}>
        {tokens.slice(part.first-1,part.last).map((parts,i) => {
          const n = part.first+i;
          return <span className={n < range.first || n > range.last ? "outside-line" : "inside-line"} key={n}>
            <span className="code-number" aria-hidden="true">{n}</span>
            <code>{parts.map(({text,kind},k) => kind ? <span key={k} className={"syntax-" + kind}>{text}</span> : text)}{"\n"}</code>
          </span>;
        })}
      </pre>}
  </div>;
}

function LoadedWindow({file}: {file:SourceFile}) {
  return <Window file={file} source={useSource(file)}/>;
}

function declarationsText(list:Declaration[]) {
  const names = [...new Set(list.map(d => d.name))];
  return names.slice(0,12).join(", ") + (names.length > 12 ? " +" + (names.length - 12) : "");
}

function InventoryRow({file,unique}: {file:SourceFile;unique:boolean}) {
  const source = useSource(file);
  const names = declarationsText(source.parsed?.declarations ?? []);
  return <EvidenceRow title={unique ? fileName(file.path) : file.path}
    column={<code>{names || (file.ranges.length ? file.ranges.map(lineName).join(", ") : "Whole file")}</code>}
    result={source.pin ? <code title={source.pin.commit}>{revisionName(source.pin.commit)}</code> :
      source.loading ? "…" : source.error ? <span className="warn">Unavailable</span> : file.path.startsWith("@") ? "Unknown" : "Workspace"}>
    <Window source={source} file={file}/>
  </EvidenceRow>;
}

function BehaviorSource({files}: {files:SourceFile[]}) {
  const [index,choose] = useState(0);
  const file = files[index] ?? files[0];
  return <>
    {files.length > 1 && <select className="code-file" aria-label="Behavior source file" value={index} onChange={e => choose(Number(e.target.value))}>
      {files.map(({path},i) => <option key={path} value={i}>{path}</option>)}
    </select>}
    <LoadedWindow key={file.path} file={file}/>
  </>;
}

export function CodeSource({files,records,behavior,focused}: {
  files:SourceFile[];records:string[];behavior:boolean;focused:boolean;
}) {
  if (!files.length && !records.length) return null;
  const names = files.map(f => fileName(f.path));
  // Each source request is checked against the active workspace. In large
  // inventories keep those reads on demand, even for a local server.
  const lazy = files.length > 8;
  return <Section title={focused ? "Behavior source" : "Source"} count={files.length > 1 ? files.length : undefined}>
    {files.length > 0 && (behavior ? <BehaviorSource files={files}/> :
      <div className="source-index">
        <EvidenceList label="Source file" column={lazy ? undefined : "Declarations or lines"} last={lazy ? "Citations" : "Revision"}>
          {files.map((file,i) => lazy ?
            <EvidenceRow key={file.path} title={file.path} result={file.ranges.length || "Whole file"}><LoadedWindow file={file}/></EvidenceRow> :
            <InventoryRow key={file.path} file={file} unique={names.indexOf(names[i]) === names.lastIndexOf(names[i])}/>)}
        </EvidenceList>
      </div>)}
    {!!records.length && <Fold title={"Supporting citations · " + records.length} open={!files.length}><Files paths={records}/></Fold>}
  </Section>;
}
