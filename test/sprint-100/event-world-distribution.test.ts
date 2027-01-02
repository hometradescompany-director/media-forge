import assert from "node:assert/strict";
import test from "node:test";
import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { projectEventWorldDistribution } from "../src/runtime/sprint-100/event-world-distribution.js";

const a:RealityEvent={id:"e:a",worldId:"w",occurredAt:"2026-09-21T00:00:00Z",recordedAt:"2026-09-21T00:00:01Z",provenance:{sourceType:"human",sourceId:"fixture",actorId:"human:a"},mutation:{type:"upsert_node",node:{id:"w",kind:"world",name:"W",status:"canonical",attributes:{},version:1}}};
const b:RealityEvent={id:"e:b",worldId:"w",occurredAt:"2026-09-21T00:00:02Z",recordedAt:"2026-09-21T00:00:02Z",provenance:{sourceType:"system",sourceId:"rule",actorId:"human:a"},mutation:{type:"upsert_node",node:{id:"scene:1",kind:"scene",name:"S",status:"candidate",attributes:{},version:1}}};

function fixture(){const g=new RealityGraph();g.append(a);g.append(b);return g;}

test("Event world distribution is deterministic",()=>{const g=fixture();assert.deepEqual(projectEventWorldDistribution(g),projectEventWorldDistribution(g));});
test("Event world distribution handles empty graph",()=>{const r=projectEventWorldDistribution(new RealityGraph());assert.equal(r.total,0);assert.equal(r.feature,"event-world-distribution");});
test("Event world distribution preserves source graph",()=>{const g=fixture();const before=g.snapshot();projectEventWorldDistribution(g);assert.deepEqual(g.snapshot(),before);});
