import { relationshipKinds } from "./types.ts";
import { skills } from "./methods.ts";
import { kinds } from "./records.ts";

// Keep parsing, discovery and command-specific help on the same vocabulary.
export const options = {
  help: { type: "boolean", short: "h", description: "Show help without running a command." },
  version: { type: "boolean", description: "Show the installed version." },
  json: { type: "boolean", description: "Emit JSON, including command errors on stdout." },
  text: { type: "boolean", description: "Print the human-readable view, including in pipes." },
  root: { type: "string", label: "directory", description: "Workspace directory. Defaults to the current directory." },
  check: { type:"boolean", description:"Require a curated outline with exactly one placement per discovered dossier. Exit 2 on gaps." },
  capture: {type:"boolean", description:"Lower each Spock selection in one dossier into results/models.json. Never runs a search."},
  structure: {type:"boolean", description:"Show reusable operations, environments and static calls with their consumers."},
  "no-search": { type:"boolean", description:"Limit Spock lint to static diagnostics. Skip coverage searches." },
  "dry-run": { type: "boolean", description: "Preview the selected writes without saving or running Spock." },
  "from-workspace": { type:"string", label:"workspace", description:"Restore missing verified pins from another local workspace." },
  from: { type: "string", label: "directory", description: "Read a local source checkout or a completed Certora run directory." },
  layer: { type: "string", label: "layer", choices: ["implementation", "operation", "reasoning"], description: "Limit review to one layer. Omit to replace all required layers." },
  title: { type: "string", label: "text", description: "Declarative title. Defaults to the expanded ID." },
  objective: { type: "string", label: "text", description: "Decision or comparison to investigate." },
  baseline: { type: "string", label: "check", description: "Exact standing check address." },
  with: { type: "string", label: "exact-check", description: "Second check address to compare." },
  question: { type: "string", label: "text", description: "Optional original wording for provenance." },
  basis: { type: "string", label: "text", description: "Independent evidence, correspondence and limits." },
  in: { type: "string", label: "parent", description: "Workspace-relative collection or subject folder." },
  status: { type: "boolean", description: "Inspect freshness without rebuilding the index." },
  kind: { type: "string", label: "kind", choices: kinds, description: "Limit results to one kind of record." },
  limit: { type: "string", label: "n", description: "Page size from 1 to 200. Defaults to 30." },
  offset: { type: "string", label: "n", description: "Number of results to skip. Defaults to 0." },
  direction: { type: "string", label: "in|out|both", choices: ["in","out","both"], description: "Follow the declared direction relative to an endpoint." },
  relation: { type: "string", label: "kind", choices: relationshipKinds, description: "Limit results to one meaning of a relationship." },
  skill: { type:"string", label:"skill", choices:skills, description:"Limit advisory reading to one skill." },
  topic: { type:"string", label:"topic", description:"Select an exact topic such as certora, ordering or rounding." },
  participant: { type: "string", label: "name", description: "Filter by exact, case-sensitive actor name." },
  out: { type: "string", label: "directory", description: "New directory under an existing parent." },
  port: { type: "string", label: "n", description: "Local port from 0 to 65535. Use 0 for any available port. Defaults to 3677." },
  failed: { type:"boolean", description:"Record an unsuccessful host exercise." },
  review: { type: "boolean", description: "Save a review of the selected entry and its sources. Requires an entry ID." },
} as const;

type Flag = keyof typeof options;
type Command = {
  name: string;
  summary: string;
  example: string;
  argument?: string;
  optional?: boolean;
  flags?: Flag[];
  required?: Flag[];
  writes?: string;
  keywords?: string;
};
const draft: Flag[] = ["title","in","dry-run"];
const runFlags: Flag[] = ["dry-run"];
const runs = "Replaces result files, including referenced checks. Leaves assessments untouched.";
const commands: Command[] = [
  { name:"cli search", argument:"task", summary:"Discover commands by task. Returns up to five matches.",
    example:'cli search "review changed inputs"', keywords:"discover commands help" },
  { name:"schema", argument:"command", summary:"Describe a command's arguments, flags, example and writes.",
    example:"schema new investigation", keywords:"syntax options inputs" },
  { name:"doctor", summary:"Check local Dossier, Node and Spock versions.", example:"doctor", keywords:"installation runtime" },
  { name:"init", summary:"Initialize a project workspace and shared library.", example:"init",
    writes:"Creates directories, workspace configuration and the scratch ignore rule if missing.", keywords:"setup repository start" },
  { name:"index", flags:["status"], summary:"Rebuild the SQLite index or inspect freshness with --status.", example:"index --status",
    writes:"Updates the scratch index and ignore rule unless --status is supplied.", keywords:"database cache" },
  { name:"search", argument:"words", optional:true, flags:["kind","limit","offset"],
    summary:"Find records by words, address, file, Certora rule, Lean declaration or Spock symbol.", example:'search "staged quote" --kind behavior', keywords:"lookup locate behavior predicate" },
  { name:"relationships", argument:"participant", optional:true, flags:["direction","relation","limit","offset"],
    summary:"Follow documented calls, permissions, accounting effects or other relationships for a participant key.",
    example:"relationships pool/vault --direction in", keywords:"actor endpoints dependency messages conditions caller reverse links" },
  { name:"related", argument:"address|file:path", flags:["limit","offset"],
    summary:"Follow incoming and outgoing links for a record or file.", example:"related file:src/osm.sol", keywords:"citations depends dependencies consumers references uses source linked" },
  { name:"navigation", flags:["check"], summary:"Read the dossier outline and diagnose missing or duplicate placements.",
    example:"navigation --check", keywords:"organize tree sidebar folders groups missing unfiled explorer" },
  { name:"catalog", argument:"address", optional:true, flags:["participant"],
    summary:"Read the inventory, a behavior, a saved investigation or its evidence.", example:"catalog osm/updates", keywords:"actor participant list dossier conditions inspect model find" },
  { name:"evidence", argument:"address", optional:true, summary:"Read saved Lean theorems, calculations and implementation exercises offline.",
    example:"evidence evidence/pool/capacity", keywords:"proof axioms assumptions consumers execution" },
  { name:"prove", argument:"evidence-address", summary:"Inspect a named theorem in a trusted local Lean project.",
    example:"prove evidence/pool/capacity", writes:"Builds declared project files in isolation and replaces the proof receipt, including on failure.", keywords:"lake axioms proof" },
  { name:"attest", argument:"evidence-address", flags:["basis","failed"], required:["basis"], summary:"Record the reviewed result of a host calculation or execution.",
    example:'attest evidence/pool/balance --basis "I checked the retained output against the host run."',
    writes:"Replaces the evidence receipt. Runs no host command.", keywords:"calculation replay execution" },
  { name:"certora", argument:"dossier/run", flags:["from","out","dry-run"],
    summary:"Inspect a dossier-owned Certora project, stage its inputs or retain a completed local run.",
    example:"certora osm/pause --out ./pause", keywords:"implementation CVL Prover verification project rule invariant",
    writes:"--out creates a new build directory. --from replaces the report, inputs and capture fields in certora/runs.json. --dry-run writes nothing." },
  { name:"models", argument:"address", optional:true, flags:["structure","capture","dry-run"],
    summary:"Read reusable Spock definitions, environments and the settings of individual checks.",
    writes:"Only --capture writes results/models.json for one dossier.", example:"models investigations/withdraw", keywords:"inventory reuse reusable model specification initializer variants" },
  { name:"compare", argument:"exact-check", flags:["with"], required:["with"],
    summary:"Compare two checks by starting conditions, actions, properties and evidence.",
    example:"compare osm/operations/stop/validity --with investigations/withdraw/clear", keywords:"differences diff inputs assumptions variants bindings" },
  { name:"impact", argument:"address", optional:true, summary:"Compare documented behaviors with check titles, bounds, inventory gaps and changed inputs.",
    example:"impact osm/updates", keywords:"progress missing stale change attention incomplete remaining left check review coverage" },
  { name:"lint", argument:"address", optional:true, flags:["no-search"],
    summary:"Run Spock lint on prepared models. Findings identify questions for review and never change verdicts.",
    example:"lint osm/updates/seed --no-search", keywords:"diagnostics modeling guards actions static unreachable lint" },
  { name:"replay", argument:"address", optional:true,
    summary:"Reproduce saved Spock outcomes and initial traces without replacing any receipts.",
    example:"replay osm/quotes/read", keywords:"compare rerun reproducibility unchanged witnesses CI native" },
  { name:"verify", argument:"address", optional:true, summary:"Inspect saved results, applicability and inventory gaps. Runs no models and cannot certify completeness.",
    example:"verify osm/quotes/read", keywords:"read existing evidence status freshness rerun" },
  { name:"methods", argument:"address", optional:true, flags:["skill","topic"],
    summary:"List relevant methods and tactics or read one by address. Advisory only.",
    example:"methods --skill review --topic certora", keywords:"technique playbook procedures skills tactics project methods learning" },
  { name:"guidance", argument:"id", optional:true, flags:["review"], summary:"Read shared guidance and its users or record a review.",
    example:"guidance authority-scope", writes:"Only --review replaces the entry review.", keywords:"conventions library" },
  { name:"sources", argument:"id", optional:true, flags:["from","from-workspace"], summary:"Inspect pinned source availability or import verified files.",
    example:"sources oracle", writes:"Only --from and --from-workspace update the source cache and scratch ignore rule.", keywords:"offline checkout missing" },
  { name:"new codebase", argument:"id", flags:draft, summary:"Create a dossier for one implementation.", example:"new codebase oracle --dry-run",
    writes:"Creates dossier.json in a new folder.", keywords:"start create code contract module" },
  { name:"new system", argument:"id", flags:draft, summary:"Create a system dossier for interactions across components.", example:"new system settlement --dry-run",
    writes:"Creates dossier.json in a new folder.", keywords:"start create multi contract" },
  { name:"new guidance", argument:"id", flags:draft, summary:"Create a draft guidance entry under foundations or another subject.",
    example:"new guidance rounding --dry-run", writes:"Creates entry.json in a new folder.", keywords:"add create convention" },
  { name:"new investigation", argument:"id", flags:[...draft,"objective","baseline","question"], required:["objective"],
    summary:"Create an investigation for a decision or comparison.", example:'new investigation delay --objective "Compare two release times." --dry-run',
    writes:"Creates investigation.json in a new folder.", keywords:"start create save counterfactual compare alternatives" },
  { name:"check", argument:"address", optional:true, flags:runFlags, summary:"Run Spock checks and save results. An omitted address selects the workspace.",
    example:"check osm/quotes/read --dry-run", writes:runs, keywords:"execute run model preview overwrite" },
  { name:"assess", argument:"exact-check", flags:["basis","layer"], required:["basis"],
    summary:"Assess implementation, operation or reasoning for an existing result.",
    example:'assess osm/quotes/read/access --layer implementation --basis "<independent evidence and limits>"',
    writes:"Replaces the selected assessment layers.", keywords:"review correspondence applicability" },
  { name:"trial", argument:"file.json|-", summary:"Run a temporary investigation from a file or stdin without saving results.",
    example:"trial -", keywords:"hypothesis unsaved experiment scratch counterfactual test" },
  { name:"investigate", argument:"id", flags:runFlags, summary:"Rerun a saved investigation and its referenced checks by bare ID.",
    example:"investigate withdraw --dry-run", writes:runs, keywords:"rerun refresh comparison preview overwrite investigation" },
  { name:"freeze", argument:"id", flags:["out"], required:["out"], summary:"Export a saved comparison as a portable workspace for independent replay.",
    example:"freeze withdraw --out ./withdraw-copy", writes:"Creates the output directory including whole cited files.", keywords:"copy archive preserve bundle share investigation decision" },
  { name:"mcp", required:["root"], summary:"Serve saved Dossier records, Lean theorems and their consumers over read-only MCP stdio.",
    example:"mcp --root /path/to/project", keywords:"model context protocol tools" },
  { name:"explore", argument:"dossier", optional:true, flags:["port"], summary:"Open the workspace or one dossier by ID, folder or manifest path in the read-only Explorer.", example:"explore --port 0", keywords:"open browse server ui browser" },
];

export function describe(command: Command) {
  const flags: Flag[] = command.name === "mcp" ? ["root","help"] : [...command.flags ?? [], "root","json","text","help"];
  const parameters = flags.map(key => {
    const option = options[key];
    return { name:"--" + key, type:"label" in option && option.label === "n" ? "integer" : option.type,
      required:command.required?.includes(key) ?? false, description:command.name === "mcp" && key === "root" ? "Project exposed to this local client. Required." : option.description,
      ...("choices" in option ? {choices:option.choices} : {}) };
  });
  const argument = command.argument;
  const usage = ["dossier", command.name];
  if (command.name === "mcp") usage.push("--root <directory>");
  if (argument) usage.push(command.optional ? "[" + argument + "]" : "<" + argument + ">");
  for (const key of command.flags ?? []) {
    const option = options[key];
    const syntax = "--" + key + ("label" in option ? " <" + option.label + ">" : "");
    usage.push(command.required?.includes(key) ? syntax : "[" + syntax + "]");
  }
  return { command:"dossier " + command.name, summary:command.summary, usage:usage.join(" "),
    arguments:argument ? [{name:argument, type:"string", required:!command.optional}] : [],
    options:parameters, writes:command.writes ?? null, example:"dossier " + command.example };
}

function words(text: string) {
  return text.toLowerCase().match(/[a-z0-9]+/g)?.map(w => w.length > 4 ? w.replace(/s$/, "") : w) ?? [];
}

export function findCommands(task: string) {
  const query = [...new Set(words(task).filter(w => !/^(a|an|of|to|the|i|my|for|and|how|do|what|can|in|on|is|with|this|which)$/.test(w)))];
  return commands.map(c => {
    const names = words(c.name);
    const summary = words(c.summary);
    const terms = words([c.keywords, ...c.flags ?? []].join(" "));
    let score = task.trim().toLowerCase() === c.name ? 100 : 0;
    for (const w of query) {
      if (names.includes(w)) score += 5;
      else if (terms.includes(w)) score += 4;
      else if (summary.includes(w)) score += 2;
    }
    if (query.length && summary.includes(query[0])) score++;
    return {score, command:"dossier " + c.name, summary:c.summary, writes:c.writes ?? null};
  }).filter(r => r.score).sort((a,b) => b.score - a.score).slice(0,5).map(({score, ...match}) => match);
}

// Suggest a nearby spelling without executing anything on a partial match.
function distance(input: string, name: string) {
  let row = [...Array(name.length + 1).keys()];
  for (const ch of input) {
    const next = [row[0]+1];
    for (let i = 0; i < name.length; i++) next.push(Math.min(row[i+1]+1, next[i]+1, row[i]+Number(ch !== name[i])));
    row = next;
  }
  return row[name.length];
}

export function commandFor(name: string) {
  const exact = commands.find(c => c.name === name);
  if (exact) return exact;
  const near = commands.filter(c => name.length < 40 && distance(name, c.name) <= 2);
  throw new Error("Unknown command: " + name + ". " + (near.length
    ? "Did you mean " + near.map(c => "dossier " + c.name).join(" or ") + "?"
    : 'Try dossier cli search "<task>".'));
}

export function helpText(version: string, name = "") {
  const group = commands.filter(c => !name || c.name.startsWith(name + " "));
  if (group.length) return ["Dossier " + version + "   ·   Behavioral documentation with Certora, Spock and Lean",
    'Find a command with dossier cli search "<task>". Search workspace records with dossier search "<words>".',
    "Use dossier <command> --help for examples or dossier schema <command> for JSON.", "",
    ...group.map(c => "  " + c.name.padEnd(20) + c.summary),
    "", "Options  --root <directory>  --json | --text  --help  --version",
    "Pipes receive compact JSON. Use --text to keep the terminal view. Help and version default to text.",
    "A violation or divergence exits 1. Incomplete scope or outstanding review exits 2."].join("\n");
  const info = describe(commandFor(name));
  return [info.usage, info.summary, "Writes  " + (info.writes ?? "None"), "",
    ...info.options.map(o => "  " + o.name.padEnd(17) + o.description + (o.choices ? " Choose " + o.choices.join(", ") + "." : "")),
    "", "Example  " + info.example].join("\n");
}
