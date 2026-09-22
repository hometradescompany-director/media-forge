import assert from "node:assert/strict";
import test from "node:test";

import {
  FORGE_PROVIDER_ARTIFACT_RECEIPT,
  createProviderArtifactReceipt,
  manifestFromProviderArtifactReceipt,
} from "../src/media/provider-artifact-receipt.js";

test("preserves remote execution as evidence and projects the artifact into the existing media manifest", () => {
  const receipt = createProviderArtifactReceipt({
    requestId: "request:1",
    providerRef: "compute-provider:gpu-east",
    vendor: "example-cloud",
    modelRef: "model:image",
    providerExecutionRef: "remote:job:123",
    artifact: {
      artifactId: "asset:rendered:1",
      mediaKind: "image",
      locator: "artifact://rendered/1",
    },
    parentArtifacts: [{
      artifactId: "asset:reference",
      mediaKind: "image",
    }],
    sourceEventIds: ["event:scene", "event:hero"],
    evidenceReceiptIds: ["evidence:remote:123"],
    observedAt: "2026-09-22T05:05:00Z",
  });

  assert.equal(receipt.contract, FORGE_PROVIDER_ARTIFACT_RECEIPT);
  assert.equal(receipt.standing, "source_record");
  assert.equal(receipt.grantsAuthority, false);
  assert.equal(receipt.canonImplication, "none");

  const manifest = manifestFromProviderArtifactReceipt(receipt);
  assert.equal(manifest.standing, "derived_projection");
  assert.deepEqual(manifest.sourceEventIds, ["event:scene", "event:hero"]);
  assert.equal(manifest.generation.state, "known");
  if (manifest.generation.state === "known") {
    assert.equal(manifest.generation.value.providerId, "compute-provider:gpu-east");
    assert.equal(manifest.generation.value.executed, true);
  }
});

test("refuses a provider artifact with no execution evidence", () => {
  assert.throws(
    () =>
      createProviderArtifactReceipt({
        requestId: "request:1",
        providerRef: "compute-provider:gpu-east",
        vendor: "example-cloud",
        modelRef: "model:image",
        providerExecutionRef: "remote:job:123",
        artifact: {
          artifactId: "asset:rendered:1",
          mediaKind: "image",
        },
        sourceEventIds: ["event:scene"],
        evidenceReceiptIds: [],
        observedAt: "2026-09-22T05:05:00Z",
      }),
    /requires execution evidence/
  );
});
