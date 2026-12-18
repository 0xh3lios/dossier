import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { load } from "../src/workspace.ts";
import type { Structure } from "../src/structure.ts";
import { hitPath, organize } from "../explorer/reader.ts";
import { areaSelection, localAreas, subjectSelection } from "../explorer/reading.ts";
import { componentTree, definitionFocus, interpretation, modelScope, modelTerms, propertyReading, scenario, selectedEnvironment } from "../explorer/modelReading.ts";

const read=()=>load(join(import.meta.dirname,"../examples/pool"));
const short="pool/claims/payment/short";
const base="pool/models/spock/";

test("a definition, its callers and its direct mathematical support have independent scopes",()=>{
  const {catalog}=read();
  const book=organize(catalog);
  const home=book.resolve("#/dossiers/pool");
  assert(home?.kind==="dossier");
  for(const [suffix,kind] of [["components/pool","component"],["components/pool/pay","operation"],["environments/ordinary","environment"]]){
    const address=base+suffix;
    const query=new URLSearchParams(hitPath({address}).split("?")[1]);
    for(const view of ["models","connections"]){
      query.set("view",view);
      const focus=subjectSelection(home,query);
      assert.equal(focus?.address,address);
      assert.equal(focus?.kind,kind);
    }
  }
  const guide=home.dossier.models!;
  const pay=definitionFocus(guide,"pool","pool","pay");
  assert.deepEqual([...pay.keys],["claims/payment/short"]);
  assert.deepEqual([...pay.proofs],["evidence/pool/capacity"]);
  assert.equal(definitionFocus(guide,"pool","pool","release").proofs.size,0);
  assert.equal(definitionFocus(guide,"pool","absent").keys.size,0);
  assert.equal(definitionFocus(guide,"pool","pool","missing").title,undefined);
  const selection=areaSelection(home,new URLSearchParams(),catalog.evidence!);
  assert.equal(modelScope(selection,"missing"),undefined);
  assert.equal(modelScope(selection,"ordinary")?.environments[0].title,"Payments from existing funds");
});

test("a claim about a concrete refusal does not borrow a sibling’s model or theorem",()=>{
  const {catalog}=read();
  const page=organize(catalog).resolve("#/dossiers/pool/claims/payment");
  assert(page?.kind==="behavior");
  const query=new URLSearchParams({proposition:"refusal"});
  const focus=areaSelection(page,query,catalog.evidence!);
  assert.deepEqual(focus.facts.map(f=>f.id),["exercise"]);
  assert.equal(modelScope(focus)?.environments.length,0);
  assert.deepEqual(localAreas(page,query,catalog.evidence!).map(([key])=>key),["","implementation"]);
  query.set("proposition","full");
  const full=areaSelection(page,query,catalog.evidence!);
  assert.equal(modelScope(full)?.environments.length,1);
  assert(full.facts.some(f=>f.id==="capacity"));
});

test("a named reachability path is evidence only on a current matching temporal result",()=>{
  const ws=read();
  const c=ws.views.get("investigations/funding/funded")!;
  assert.equal(propertyReading(c).witness,true);
  const original=structuredClone(c.result!);
  const property=c.result!.native!.properties[0];
  for(const mode of ["trace","prove"] as const)assert.equal(propertyReading({...c,mode}).witness,false);
  c.result!.native!.properties.push({...property,name:"Extra::property"});
  assert.equal(propertyReading(c).witness,false);
  c.result=structuredClone(original);
  c.result.report.witnesses=[{kind:"reachability",name:property.name,trace:[]}];
  assert.equal(propertyReading(c).witness,false);
  c.result.report.witnesses=[{kind:"reachability",name:property.name,trace:[null]}];
  assert.equal(propertyReading(c).witness,false);
  c.result=structuredClone(original);
  c.result.native!.truncated=true;
  assert.equal(propertyReading(c).witness,false);
  c.result=original;
  c.freshness="stale";
  assert.equal(propertyReading(c).witness,false);
  assert.equal(propertyReading(ws.views.get(short)!).status,"violated");
  assert.equal(propertyReading(ws.views.get(short)!).witness,false);
});

test("branches retain common steps, search terms and only the choices in scope",()=>{
  const ws=read();
  const guide=ws.catalog.dossiers[0].models!;
  const e=guide.environments[0];
  const c=ws.views.get(short)!;
  const key="claims/payment/short";
  e.steps=[{title:"Set up"},{title:"Release",branch:"Free",checks:[key]},
    {title:"Pay",branch:"Free"},{title:"Delay",branch:"Wait",checks:["other"]}];
  const selected=selectedEnvironment(e,new Set([key]));
  const {shared,paths}=scenario(selected);
  assert.deepEqual(shared.map(s=>s.title),["Set up"]);
  assert.deepEqual(paths.map(([k,v])=>[k,v.map(s=>s.title)]),[["Free",["Release","Pay"]]]);
  assert(modelTerms(guide,c).includes("Pay"));
  assert(!modelTerms(guide,c).includes("Delay"));
  guide.issues={[key]:"Changed start"};
  assert.equal(interpretation(guide,c).reading,undefined);
  assert(!modelTerms(guide,c).includes("Pay"));
});

function tree(edges:number[][]):Structure {
  const components=edges.map((_,i)=>({id:"c"+i,title:"Component "+i,source:"file.spock",purpose:"An entry",
    operations:[{name:"op"+i,title:"Operation "+i,effect:"A call"}]}));
  const definitions=edges.map((calls,i)=>({file:"file.spock",first:i+1,last:i+1,name:"op"+i,kind:"action" as const,parameters:[],calls}));
  return {components,program:{definitions,uses:{}},environments:[]};
}
test("a tree is available only for a small complete hierarchy of recorded calls",()=>{
  const root=componentTree(tree([[1,2],[3],[],[]]));
  assert.equal(root?.component.id,"c0");
  assert.deepEqual(root?.children[0].children[0].callers,["Operation 1"]);
  for (const edges of [[[1],[0]],[[1,2],[3],[3],[]],[[1],[],[]],[[1],[],[3],[2]],[[1],[2],[3],[]],
    [[1,2,3,4,5,6,7,8,9],[],[],[],[],[],[],[],[],[]]])assert.equal(componentTree(tree(edges)),undefined);
  const incomplete=tree([[1],[]]);
  incomplete.components[0].operations.push({name:"omitted",title:"Omitted",effect:"Unknown"});
  assert.equal(componentTree(incomplete),undefined);
});
