import { mkdir, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir, platform, arch, release } from "node:os";
import { resolve, dirname } from "node:path";
import { parseArgs } from "node:util";
import { execFileSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { prepare, raster, commandText, compare, digest } from "./field.mjs";
import { createBrowser } from "./browser.mjs";
import { native } from "./native.mjs";

const {values} = parseArgs({options:{
  pack:{type:"string"},out:{type:"string"},
  backends:{type:"string",default:"cpu,canvas,css,webgl,java"},
}});
if(!values.pack || !values.out) throw Error("Usage: run.mjs --pack PATH --out PATH [--backends cpu,canvas,css,webgl,java,vhdl,metal,tpu]");
const requested=values.backends.split(",");
const known=["cpu","canvas","css","webgl","java","vhdl","metal","tpu"];
if(new Set(requested).size!==requested.length || requested.some(b=>!known.includes(b)) || !requested.includes("cpu"))
  throw Error("Unique known backends and cpu required");
const out=resolve(values.out), field=await prepare(resolve(values.pack));
await mkdir(dirname(out),{recursive:true});
await mkdir(out); // Refuse stale outputs instead of mixing receipts from multiple runs.
const tmp=await mkdtemp(resolve(tmpdir(),"render-field-"));
const input=resolve(tmp,"commands.txt");
const expected=raster(field);
const commands=commandText(field);
await writeFile(input,commands);
await writeFile(resolve(out,"field.json"),JSON.stringify(field,null,2)+"\n");
await writeFile(resolve(out,"reference.rgba"),expected);
const rows=[];
let browser=null;
let head=null;
try{head=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim()}catch{}
try {
  for (const backend of known) {
    if (!requested.includes(backend)) {rows.push({backend,status:"not-requested"});continue;}
    try {
      const browserBackend=["canvas","css","webgl"].includes(backend);
      if(browserBackend && !browser) browser=await createBrowser(field);
      const run=async()=>backend==="cpu"?{bytes:raster(field),detail:{runtime:process.version}}:
        browserBackend?browser.render(backend):native(backend,field,tmp,input);
      const shots=[];
      let result;
      const iterations=backend==="cpu"?20:browserBackend?3:1;
      // CPU/browser warmup, each measured sample includes rendering and readback.
      if(iterations>1) {const warm=await run();if(!compare(expected,warm.bytes).matching)throw Error("warmup parity failure");}
      for(let i=0;i<iterations;i++){
        const start=performance.now();
        result=await run();
        shots.push(performance.now()-start);
        const parity=compare(expected,result.bytes);
        if(!parity.matching) throw Error("frame parity failure: "+parity.differentBytes+" bytes differ");
      }
      shots.sort((a,b)=>a-b);
      const parity=compare(expected,result.bytes);
      await writeFile(resolve(out,backend+".rgba"),result.bytes);
      if(result.screenshot) await writeFile(resolve(out,backend+".png"),result.screenshot);
      rows.push({backend,status:"passed",...parity,detail:result.detail,samples:iterations,
        timingMs:{min:shots[0],median:shots[Math.floor(shots.length/2)],max:shots.at(-1)},
        measurement:iterations===1?"cold process start/build/render/readback":"warm render/readback incl transport"});
      console.log(backend,"passed",parity.sha256);
    }catch(error){
      rows.push({backend,status:"failed",detail:String(error.message).split("\n")[0].slice(0,1000)});
      console.error(backend,"failed",error.message);
    }
  }
}finally{
  if(browser)await browser.close();
  await rm(tmp,{recursive:true,force:true});
}
const receipt={schema:"RenderFieldWitness/v1",observedAt:new Date().toISOString(),sourceHead:head,
  host:{platform:platform(),arch:arch(),release:release(),orchestrator:process.version},
  scope:"derived synthetic rectangular render workload; no world mutation or third-party benchmark claim",
  lineage:field.lineage,commandSha256:digest(commands),referenceSha256:digest(expected),
  width:field.width,height:field.height,rectCount:field.rects.length,backends:rows,
  passed:rows.filter(r=>requested.includes(r.backend)).every(r=>r.status==="passed")};
await writeFile(resolve(out,"witness.json"),JSON.stringify(receipt,null,2)+"\n");
console.log(JSON.stringify({passed:receipt.passed,results:rows.map(r=>[r.backend,r.status]),referenceSha256:receipt.referenceSha256}));
if(!receipt.passed)process.exitCode=1;
