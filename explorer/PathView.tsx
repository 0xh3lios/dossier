import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button, ToggleButton } from "react-aria-components";
import { ChevronLeft, ChevronRight, ListFilter, Pin, Repeat2, RotateCcw } from "lucide-react";
import { fieldValue, stateDelta, stepName, traceRanges, type Path } from "./evidence.ts";
import { fieldHistory, pathFields, returnEdge } from "./PathFields.ts";
import { Fold, Section } from "./ui.tsx";

function RawStep({value}: {value: unknown}) {
  return <pre className="check-json">{JSON.stringify(value, null, 2)}</pre>;
}

function Delta({title, values}: {title: string; values: string[]}) {
  return <div className="trace-delta">
    <strong>{title}</strong>
    <div>{values.length ? values.map((value, i) => <code key={i}>{value}</code>) : "None"}</div>
  </div>;
}

function Step({path, index}: {path: Path; index: number}) {
  const {steps} = path;
  const {action, line} = stepName(steps[index], index);
  const {changes, same} = stateDelta(steps, index, "Absent");
  return <div className="trace-step">
    <div className="trace-caption" aria-live="polite">
      <strong>State {index}</strong><code>{action}</code>
      {path.reconstructed && <small className={steps[index].line === null ? "warn" : undefined}>
        Model reconstruction{line && " · " + line}
      </small>}
    </div>
    <Delta title={index ? "Changed" : "Starting values"} values={changes}/>
    {index > 0 && same.length > 0 && <Fold title={"Unchanged · " + same.length}>
      <div className="trace-unchanged">{same.map((value, i) => <code key={i}>{value}</code>)}</div>
    </Fold>}
    <Fold title="Full step"><RawStep value={steps[index]}/></Fold>
  </div>;
}

const fieldLimit = 12;
function Trace({path}: {path: Path}) {
  const {steps, backTo, loop} = path;
  const end = steps.length - 1;
  const [index, select] = useState(end);
  const [follow, pin] = useState<string>();
  const [offset, setOffset] = useState(0);
  const [changesOnly, filter] = useState(false);
  const table = useRef<HTMLDivElement>(null);
  const focusState = useRef(false);
  const ranges = useMemo(() => traceRanges(steps.length), [steps]);
  const {first, last} = ranges.find(r => r.first <= index && r.last >= index)!;
  const names = useMemo(() => pathFields(steps, first, last), [steps, first, last]);
  const start = offset < names.length ? offset : 0;
  const rows = useMemo(() => {
    const visible = names.slice(start, start + fieldLimit);
    if (follow !== undefined && !visible.includes(follow)) visible.unshift(follow);
    return visible.map(name => ({name, cells: fieldHistory(steps, first, last, name)}));
  }, [steps, first, last, names, start, follow]);
  const varying = rows.filter(row => row.cells.some(cell => cell.changed));
  // A path-wide filter only makes sense when the entire matrix is in view.
  const canFilter = !first && last === end && varying.length > 0 && varying.length < rows.length && names.length <= fieldLimit;
  const displayed = changesOnly && canFilter ? varying : rows;

  // Scroll just the matrix. A sticky field column can otherwise hide the
  // newly selected step even once the browser has moved keyboard focus.
  useLayoutEffect(() => {
    const box = table.current;
    const step = box?.querySelector<HTMLButtonElement>("[data-active=true] .trace-stop");
    if (!box || !step) return;
    if (focusState.current) step.focus({preventScroll: true});
    focusState.current = false;
    function reveal(box: HTMLDivElement, step: HTMLButtonElement) {
      const left = step.getBoundingClientRect().left - box.getBoundingClientRect().left;
      const edge = box.querySelector("th")?.clientWidth ?? 0;
      if (left < edge) box.scrollLeft += left - edge;
      else if (left + step.offsetWidth > box.clientWidth) box.scrollLeft += left + step.offsetWidth - box.clientWidth;
    }
    reveal(box, step);
    const observer = new ResizeObserver(() => reveal(box, step));
    observer.observe(box);
    return () => observer.disconnect();
  }, [index]);

  function move(next: number, focus = false) {
    if (next < 0 || next > end) return;
    if (next === index) {
      if (focus) table.current?.querySelector<HTMLButtonElement>("[data-active=true] .trace-stop")?.focus();
      return;
    }
    focusState.current = focus;
    select(next);
  }

  return <div className="trace">
    {(end > 0 || loop) && <>
      <div className="trace-controls">
        <span>{steps.length} {end ? "states" : "state"}</span>
        {ranges.length > 1 && <select aria-label="State range" value={first} onChange={e => move(Number(e.target.value))}>
          {ranges.map(r => <option key={r.first} value={r.first}>States {r.first}–{r.last}</option>)}
        </select>}
        {names.length > fieldLimit && <select aria-label="Field range" value={start} onChange={e => setOffset(Number(e.target.value))}>
          {Array.from({length: Math.ceil(names.length / fieldLimit)}, (_, i) => {
            const n = i * fieldLimit;
            return <option key={n} value={n}>Fields {n + 1}–{Math.min(n + fieldLimit,names.length)}</option>;
          })}
        </select>}
        {canFilter && <ToggleButton className="trace-filter" isSelected={changesOnly} onChange={active => {
          if (active && !varying.some(row => row.name === follow)) pin(undefined);
          filter(active);
        }}><ListFilter size={13}/>Changed fields</ToggleButton>}
        {loop && backTo !== undefined && <Button className="trace-loop" onPress={() => move(backTo, true)}>
          <Repeat2 size={13}/> {loop}
        </Button>}
        <div className="trace-buttons">
          <Button className="icon" aria-label="Previous state" isDisabled={!index}
            onPress={() => move(index - 1)}><ChevronLeft size={15}/></Button>
          <Button className="icon" aria-label="Next state" isDisabled={index === end}
            onPress={() => move(index + 1)}><ChevronRight size={15}/></Button>
        </div>
      </div>
      <div className="trace-window" ref={table}>
        <table className="trace-grid" aria-label={path.title + " · model states"}>
          <colgroup><col/>{steps.slice(first, last + 1).map((_, n) => <col key={n}/>)}</colgroup>
          <thead><tr>
            <th scope="col">State field</th>
            {steps.slice(first, last + 1).map((step, n) => {
              const i = first + n;
              const {action, line} = stepName(step, i);
              const label = ["State " + i, action, line].filter(Boolean).join(" · ");
              const edge = returnEdge(i, end, backTo);
              return <th scope="col" key={i} title={label} data-active={i === index}>
                <Button className="trace-stop" aria-label={label} aria-pressed={i === index}
                  excludeFromTabOrder={i !== index} onPress={() => move(i)}
                  onKeyDown={e => {
                    const target = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 :
                      e.key === "Home" ? 0 : e.key === "End" ? end : undefined;
                    if (target === undefined) return e.continuePropagation();
                    e.preventDefault();
                    move(target, true);
                  }}>
                  <span className="trace-track" aria-hidden="true" data-incoming={i > 0} data-outgoing={i < end}>
                    {loop && <span className="trace-arc" data-edge={edge}>{edge === "self" && <RotateCcw size={14}/>}</span>}
                    <span>{i}</span>
                  </span>
                  <code>{action.replace(/^\w+::/, "")}</code>
                  {line && <small className={step.line === null ? "warn" : undefined}>{line}</small>}
                </Button>
              </th>;
            })}
          </tr></thead>
          <tbody>{displayed.map(({name,cells}) =>
            <tr key={name} data-follow={follow === name}>
              <th scope="row" title={name}>
                <ToggleButton aria-label={"Follow " + name} isSelected={follow === name}
                  onChange={active => pin(active ? name : undefined)}>
                  <code>{name}</code><Pin size={11}/>
                </ToggleButton>
              </th>
              {cells.map(({index:i, value, changed}) =>
                <td key={i} data-active={i === index} data-changed={changed}
                  onClick={() => {move(i); pin(name);}}
                  title={name + " = " + (value === "∅" ? "Absent" : value)}>
                  <code>{value === "∅" ? "Absent" : follow === name ? fieldValue(steps[i], name, true) : value}</code>
                </td>)}
            </tr>
          )}</tbody>
        </table>
      </div>
    </>}
    <Step path={path} index={index}/>
    {path.backStep != null && loop && <Fold title="Return step"><RawStep value={path.backStep}/></Fold>}
  </div>;
}

export function PathView({paths}: {paths: Path[]}) {
  const [selected, select] = useState(0);
  if (!paths.length) return null;
  const path = paths[selected] ?? paths[0];
  return <Section title={paths.length === 1 ? path.title : "Execution paths"}>
    {paths.length > 1 && <select className="trace-picker" aria-label="Execution path" value={selected}
      onChange={e => select(Number(e.target.value))}>
      {paths.map((p, i) => <option value={i} key={i}>{p.title} · {p.steps.length} {p.steps.length === 1 ? "state" : "states"}</option>)}
    </select>}
    <Trace key={selected + "/" + path.steps.length} path={path}/>
  </Section>;
}
