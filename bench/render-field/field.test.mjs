import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, cp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { prepare, validate, raster, compare, commandText, CONTRACT } from "./field.mjs";

const fixture = {schema:CONTRACT,width:3,height:2,rects:[
  [0,0,3,2,10,20,30],[-1,0,3,1,255,0,0],[1,0,2,2,0,255,0]
]};
test("clip, topmost rectangle, exact RGBA byte order",()=>{
  assert.deepEqual([...raster(fixture)],[
    255,0,0,255,0,255,0,255,0,255,0,255,
    10,20,30,255,0,255,0,255,0,255,0,255
  ]);
});
test("bounds, incorrect contracts and transparent base fail closed",()=>{
  for(const f of [
    {...fixture,schema:"unexpected"},{...fixture,width:513},
    {...fixture,rects:[[0,0,2,2,1,2,3]]},
    {...fixture,rects:[[0,0,3,2,256,2,3]]},
    {...fixture,rects:[[0,0,3,2,0,0,0],[0,0,1.5,1,0,0,0]]}
  ]) assert.throws(()=>validate(f));
});
test("byte comparison catches altered byte and truncated frame",()=>{
  const expected=raster(fixture), altered=Buffer.from(expected);
  altered[7]=0;
  assert.equal(compare(expected,altered).differentBytes,1);
  assert.equal(compare(expected,altered).matching,false);
  assert.equal(compare(expected,raster(fixture)).matching,true);
  assert.throws(()=>compare(expected,expected.subarray(1)));
});
test("portable command stream is stable",()=>{
  assert.equal(commandText(fixture),"3 2 3\n0 0 3 2 10 20 30\n-1 0 3 1 255 0 0\n1 0 2 2 0 255 0\n");
});

const pack = process.env.RENDER_FIELD_PACK;
test("real export yields deterministic 100-facet workload",{skip:!pack},async()=>{
  const a=await prepare(pack), b=await prepare(pack);
  assert.deepEqual(a,b);
  assert.equal(a.lineage.facets.length,100);
  assert.equal(a.rects.length,105);
  assert.ok(a.lineage.edgeCount>=100);
  assert.equal(compare(raster(a),raster(b)).matching,true);
});
test("real export rejects wrong dependency topology",{skip:!pack},async()=>{
  const dir=await mkdtemp(resolve(tmpdir(),"render-field-test-"));
  try {
    await cp(pack,dir,{recursive:true});
    const p=resolve(dir,"facet-dependency-graph.json");
    const graph=JSON.parse(await readFile(p,"utf8"));
    graph.edges[0].from="unknown:root";
    await writeFile(p,JSON.stringify(graph));
    await assert.rejects(()=>prepare(dir));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test("real export rejects unsupported source authority",{skip:!pack},async()=>{
  const dir=await mkdtemp(resolve(tmpdir(),"render-field-test-"));
  try {
    await cp(pack,dir,{recursive:true});
    const p=resolve(dir,"pack.json");
    const body=JSON.parse(await readFile(p,"utf8"));
    body.renderPolicy.rendererMayMutateCanon=true;
    await writeFile(p,JSON.stringify(body));
    await assert.rejects(()=>prepare(dir));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test("real export rejects path escape and stale facet source version",{skip:!pack},async()=>{
  const dir=await mkdtemp(resolve(tmpdir(),"render-field-test-"));
  try {
    await cp(pack,dir,{recursive:true});
    const m=resolve(dir,"manifest.json");
    const manifest=JSON.parse(await readFile(m,"utf8"));
    const original=JSON.stringify(manifest);
    manifest.files.pack="../pack.json";
    await writeFile(m,JSON.stringify(manifest));
    await assert.rejects(()=>prepare(dir),/unsafe pack path/);
    await writeFile(m,original);
    const p=resolve(dir,"facet-index.json");
    const index=JSON.parse(await readFile(p,"utf8"));
    index.facets[0].subjectVersion=12345;
    await writeFile(p,JSON.stringify(index));
    await assert.rejects(()=>prepare(dir));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
