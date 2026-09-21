import assert from "node:assert/strict";
import test from "node:test";
import type { RealityEvent } from "../src/contracts.js";
import { RealityGraph } from "../src/reality-graph.js";
import { projectEventSourceDistribution } from "../src/runtime/sprint-100/event-source-distribution.js";

const a:RealityEvent={id:"e:a",worldId:"w",occurredAt:"2026-09-21T00:00:00Z",recordedAt:"2026-09-21T00:00:01Z",provenance:{sourceType:"human",sourceId:"fixture",actorId:"human:a"},mutation:{type:"upsert_node",node:{id:"w",kind:"world",name:"W",status:"canonical",attributes:{},version:1}}};
const b:RealityEvent={id:"e:b",worldId:"w",occurredAt:"2026-09-21T00:00:02Z",recordedAt:"2026-09-21T00:00:02Z",provenance:{sourceType:"system",sourceId:"rule",actorId:"human:a"},mutation:{type:"upsert_node",node:{id:"scene:1",kind:"scene",name:"S",status:"candidate",attributes:{},version:1}}};

function fixture(){const g=new RealityGraph();g.append(a);g.append(b);return g;}

test("Event source distribution is deterministic",()=>{const g=fixture();assert.deepEqual(projectEventSourceDistribution(g),projectEventSourceDistribution(g));});
test("Event source distribution handles empty graph",()=>{const r=projectEventSourceDistribution(new RealityGraph());assert.equal(r.total,0);assert.equal(r.feature,"event-source-distribution");});
test("Event source distribution preserves source graph",()=>{const g=fixture();const before=g.snapshot();projectEventSourceDistribution(g);assert.deepEqual(g.snapshot(),before);});
