import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";

export const CONTRACT = "RealityGeneratorRenderField/v1";
export const digest = value => createHash("sha256").update(value).digest("hex");
const same = (a, b) => assert.deepEqual(a, b);
const uniq = values => assert.equal(new Set(values).size, values.length, "duplicate identity");
const sorted = values => [...values].sort();
const key = edge => JSON.stringify([edge.from, edge.to, edge.kind]);

async function read(root, path) {
  assert.equal(typeof path, "string");
  const file = resolve(root, path);
  const rel = relative(root, file);
  assert(rel && !rel.startsWith("..") && !isAbsolute(rel), "unsafe pack path");
  const actual = await realpath(file);
  const actualRel = relative(await realpath(root), actual);
  assert(actualRel && !actualRel.startsWith("..") && !isAbsolute(actualRel), "unsafe real pack path");
  const info = await stat(actual);
  assert(info.isFile() && info.size <= 1024*1024, "invalid pack file size/type");
  const bytes = await readFile(actual);
  return { value: JSON.parse(bytes), sha256: digest(bytes) };
}

/** Derive a bounded, reversible test visualization. No authored world mutation. */
export async function prepare(root) {
  const { value: manifest, sha256: manifestHash } = await read(root, "manifest.json");
  const { value: pack, sha256: packHash } = await read(root, manifest.files.pack);
  const { value: index, sha256: indexHash } = await read(root, manifest.files.facetIndex);
  const { value: graph, sha256: graphHash } = await read(root, manifest.files.facetDependencyGraph);
  same(pack.contract, "XianxiaRenderPack/v1");
  same(pack.standing, "derived_projection");
  same(pack.renderPolicy.rendererMayMutateCanon, false);
  same(pack.renderPolicy.canonSource, "RealityGraph");
  same(manifest.worldId, pack.worldId);
  same(manifest.eventCount, pack.eventCount);
  same(manifest.sourceEventIds, pack.sourceEventIds);
  same(manifest.renderPolicy, pack.renderPolicy);
  same(pack.eventCount, pack.sourceEventIds.length);
  uniq(pack.sourceEventIds);
  same(index.contract, "XianxiaRenderFacetIndex/v1");
  same(graph.contract, "XianxiaRenderDependencyGraph/v1");
  same(index.facetCount, 100);
  same(manifest.counts.facets, index.facetCount);
  same(manifest.counts.entities, pack.entities.length);
  same(manifest.counts.totalJsonFiles, 6 + pack.entities.length + index.facetCount);
  same((await read(root, manifest.files.world)).value, pack.world);
  same((await read(root, manifest.files.scene)).value, pack.scene);
  const entities = await Promise.all(manifest.files.entities.map(path => read(root,path)));
  same(entities.map(e => e.value), pack.entities);
  uniq(pack.entities.map(e=>e.id));
  same(index.facets.length, index.facetCount);
  same(graph.nodes.length, index.facetCount);
  uniq(graph.nodes.map(n => n.id));
  uniq(index.facets.map(f => f.facetId));
  uniq(index.facets.map(f => f.path));
  same(sorted(manifest.files.facets), sorted(index.facets.map(f => f.path)));
  const subjects = new Map([[pack.world.id, pack.world.sourceVersion], [pack.scene.id, null], ["system:render", null],
    ...pack.entities.map(e => [e.id, e.sourceVersion])]);
  const roots = new Set(["render-pack:" + pack.contract, "scene:" + pack.scene.id, ...pack.entities.map(e => "subject:" + e.id)]);
  const facets = [];
  const edges = [];
  for (const row of [...index.facets].sort((a,b) => a.facetId < b.facetId ? -1 : a.facetId > b.facetId ? 1 : 0)) {
    const { value: facet, sha256 } = await read(root, row.path);
    same(facet.contract, "XianxiaRenderFacet/v1");
    same(facet.standing, "derived_projection");
    for (const field of ["facetId","subjectId","subjectVersion","domain","role","priority","dependencies"]) same(facet[field], row[field]);
    same(facet.worldId, pack.worldId);
    same(facet.sourceEventIds, pack.sourceEventIds);
    same(facet.eventCount, pack.eventCount);
    assert(subjects.has(facet.subjectId), "unknown subject");
    same(facet.subjectVersion, subjects.get(facet.subjectId));
    same(facet.invalidation.eventCount, pack.eventCount);
    same(facet.invalidation.subjectVersion, facet.subjectVersion);
    same(graph.nodes.find(n => n.id === row.facetId), {id: row.facetId, subjectId: row.subjectId, domain: row.domain});
    uniq(facet.dependencies);
    for (const from of facet.dependencies) {
      assert(roots.has(from), "undeclared dependency root");
      edges.push({ from, to: row.facetId, kind: "depends_on" });
    }
    facets.push({ id: row.facetId, domain: row.domain, priority: row.priority, sha256 });
  }
  uniq(graph.edges.map(key));
  same(sorted(graph.edges.map(key)), sorted(edges.map(key)));
  // 100 stable tiles, one per real facet; extra clipped/overlapping rectangles test compositing.
  const width = 160, height = 128;
  const rects = [[0,0,width,height,16,22,32]];
  for (const [i, facet] of facets.entries()) {
    const c = Buffer.from(facet.sha256, "hex");
    rects.push([5+(i%10)*15, 5+Math.floor(i/10)*11, 12, 8, 32+c[0]%192, 32+c[1]%192, 32+c[2]%192]);
  }
  rects.push([-3,116,12,12,54,220,170], [8,119,20,8,255,183,66], [20,119,14,8,90,124,255], [156,118,12,15,255,88,100]);
  return { schema: CONTRACT, width, height, rects, lineage: {
    packHash, manifestHash, indexHash, graphHash, worldId: pack.worldId,
    sceneId: pack.scene.id, eventCount: pack.eventCount, sourceEventIds: pack.sourceEventIds,
    facets, edgeCount: edges.length, externalRoots: sorted(roots)
  }};
}

export function validate(field) {
  assert.equal(field.schema, CONTRACT);
  const {width:w,height:h,rects} = field;
  assert(Number.isInteger(w) && w > 0 && w <= 512 && Number.isInteger(h) && h > 0 && h <= 512);
  assert(Array.isArray(rects) && rects.length > 0 && rects.length <= 512);
  assert(w*h*rects.length<=5_000_000, "field work budget exceeded");
  for (const r of rects) {
    assert(Array.isArray(r) && r.length === 7 && r.every(Number.isInteger));
    assert(r[0]>=-512 && r[0]<=512 && r[1]>=-512 && r[1]<=512 && r[2]>0 && r[2]<=512 && r[3]>0 && r[3]<=512);
    assert(r.slice(4).every(n=>n>=0&&n<=255));
  }
  assert.deepEqual(rects[0].slice(0,4), [0,0,w,h], "opaque background required");
  return field;
}

export function raster(field) {
  const {width:w,height:h,rects} = validate(field);
  const image = Buffer.alloc(w*h*4);
  for (const [x,y,rw,rh,r,g,b] of rects) {
    for (let yy=Math.max(0,y); yy<Math.min(h,y+rh); yy++) {
      for (let xx=Math.max(0,x); xx<Math.min(w,x+rw); xx++) {
        const p=(yy*w+xx)*4;
        image[p]=r; image[p+1]=g; image[p+2]=b; image[p+3]=255;
      }
    }
  }
  return image;
}

export const commandText = field => {
  const {width,height,rects} = validate(field);
  return [`${width} ${height} ${rects.length}`,...rects.map(r=>r.join(" "))].join("\n")+"\n";
};
export function compare(expected, actual) {
  assert.equal(actual.length, expected.length, "frame length mismatch");
  let different = 0;
  for (let i=0;i<expected.length;i++) if (actual[i]!==expected[i]) different++;
  return { matching: different===0, differentBytes: different, sha256: digest(actual) };
}
