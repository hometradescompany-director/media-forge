import assert from "node:assert/strict";
import test from "node:test";

import {
  ModelIntentInterpreter,
  frameOpenIntent,
  recordEndeavourEvidence,
  commitXianxiaOpenIntent,
  commitXianxiaTurn,
  createXianxiaAgencySession,
  proposeXianxiaTurn,
  renderCommittedXianxiaTurn,
  type IntentSemanticModel,
} from "../src/index.js";

test("complex author language can become a rich semantic frame without a verb whitelist", async () => {
  const session = createXianxiaAgencySession();

  const model: IntentSemanticModel = {
    interpret: async ({ request }) => ({
      id: "intent:jaded-bell:dantian",
      scope: "action",
      confidence: 0.97,
      targets: [
        { id: session.ids.rivalId, role: "opponent" },
        { id: session.ids.locationId, role: "location" },
      ],
      goals: [
        {
          id: "goal:cripple",
          predicate: "cripple_cultivation",
          priority: "required",
          objectId: session.ids.rivalId,
          arguments: {},
        },
        {
          id: "goal:life",
          predicate: "preserve_life",
          priority: "required",
          objectId: session.ids.rivalId,
          arguments: {},
        },
        {
          id: "goal:exit",
          predicate: "exit_scene",
          priority: "preferred",
          subjectId: request.actorId,
          arguments: {},
        },
      ],
      methods: [
        {
          id: "method:hilt",
          predicate: "cultivation_strike",
          subjectId: request.actorId,
          objectId: session.ids.rivalId,
          arguments: {
            bodyTarget: "dantian",
            potency: 3,
            visibility: "covert",
          },
        },
      ],
      constraints: [
        {
          id: "constraint:not-kill",
          predicate: "preserve_life",
          mode: "must",
          objectId: session.ids.rivalId,
          arguments: {},
        },
        {
          id: "constraint:hidden",
          predicate: "avoid_detection",
          mode: "must",
          arguments: {},
        },
      ],
      timing: [
        {
          id: "timing:elders-look-away",
          predicate: "attention_shift",
          arguments: { source: "elders" },
        },
      ],
      directives: [
        {
          id: "directive:tone",
          predicate: "prose_tone",
          arguments: { value: "cold and economical" },
        },
      ],
      continuation: { mode: "advance" },
    }),
  };

  const interpreter = new ModelIntentInterpreter(
    session.graph,
    model,
    "test-model"
  );

  const frame = await interpreter.interpret({
    worldId: session.worldId,
    sceneId: "scene:jade-bell",
    actorId: session.ids.protagonistId,
    sourceText:
      "Wait until the elders look away, shatter his dantian with the hilt, leave him alive, and walk out before anyone realizes.",
    visibleNodeIds: [
      session.ids.protagonistId,
      session.ids.rivalId,
      session.ids.locationId,
    ],
    recentEventIds: session.graph.events().map(event => event.id),
  });

  assert.equal(frame.goals.length, 3);
  assert.equal(frame.methods[0]?.predicate, "cultivation_strike");
  assert.equal(frame.constraints[1]?.predicate, "avoid_detection");

  const proposal = proposeXianxiaTurn(session, frame);
  assert.equal(proposal.resolution.status, "resolved");
  assert.ok(
    proposal.resolution.achievedGoalIds.includes("goal:cripple")
  );

  const before = session.graph.node(session.ids.rivalId);
  assert.equal(before?.attributes.cultivationState, "intact");

  const committed = commitXianxiaTurn(
    session,
    proposal,
    "author:fixture-operator"
  );

  const after = session.graph.node(session.ids.rivalId);
  assert.equal(after?.attributes.cultivationState, "crippled");
  assert.equal(after?.attributes.lifeState, "alive");
  assert.equal(committed.packet.continuation.mode, "advance");

  const prose = await renderCommittedXianxiaTurn(committed, {
    render: async packet =>
      "Rendered from facts: " + packet.immutableFacts.join(" | "),
  });

  assert.match(prose, /cultivationState=crippled/);
});

test("requesting death does not guarantee death when world state cannot support it", async () => {
  const session = createXianxiaAgencySession();
  const actor = session.graph.node(session.ids.protagonistId);
  const rival = session.graph.node(session.ids.rivalId);

  assert.ok(actor);
  assert.ok(rival);

  session.graph.append({
    id: "event:test:weaken-actor",
    worldId: session.worldId,
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        ...actor,
        attributes: { ...actor.attributes, qi: 0 },
        version: actor.version + 1,
      },
    },
  });

  session.graph.append({
    id: "event:test:strengthen-rival",
    worldId: session.worldId,
    occurredAt: "2026-09-20T00:00:00Z",
    recordedAt: "2026-09-20T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "test" },
    mutation: {
      type: "upsert_node",
      node: {
        ...rival,
        attributes: {
          ...rival.attributes,
          qi: 30,
          realm: "Core Formation",
          awareness: 8,
        },
        version: rival.version + 1,
      },
    },
  });

  const frame = {
    id: "intent:impossible-kill",
    worldId: session.worldId,
    sceneId: "scene:boss",
    actorId: session.ids.protagonistId,
    scope: "action" as const,
    sourceText: "Kill him and move on.",
    targets: [{ id: session.ids.rivalId, role: "opponent" }],
    goals: [{
      id: "goal:kill",
      predicate: "kill",
      priority: "required" as const,
      objectId: session.ids.rivalId,
      arguments: {},
    }],
    methods: [{
      id: "method:strike",
      predicate: "martial_strike",
      subjectId: session.ids.protagonistId,
      objectId: session.ids.rivalId,
      arguments: { potency: 1 },
    }],
    constraints: [],
    timing: [],
    directives: [],
    continuation: { mode: "advance" as const },
    provenance: {
      sourceType: "human" as const,
      sourceId: "author:fixture-operator",
    },
  };

  const proposal = proposeXianxiaTurn(session, frame);
  assert.equal(proposal.resolution.status, "partial");
  assert.ok(
    proposal.resolution.failedGoalIds.includes("goal:kill")
  );

  commitXianxiaTurn(session, proposal, "author:fixture-operator");

  assert.equal(
    session.graph.node(session.ids.rivalId)?.attributes.lifeState,
    "alive"
  );
});

test("unknown semantic intent is preserved and blocked instead of guessed", () => {
  const session = createXianxiaAgencySession();

  const frame = {
    id: "intent:moon",
    worldId: session.worldId,
    sceneId: "scene:moon",
    actorId: session.ids.protagonistId,
    scope: "author" as const,
    sourceText: "Make the moon remember him.",
    targets: [],
    goals: [{
      id: "goal:moon-memory",
      predicate: "moon_remembers_character",
      priority: "required" as const,
      arguments: {},
    }],
    methods: [],
    constraints: [],
    timing: [],
    directives: [],
    continuation: { mode: "hold" as const },
    provenance: {
      sourceType: "human" as const,
      sourceId: "author:fixture-operator",
    },
  };

  const proposal = proposeXianxiaTurn(session, frame);
  assert.equal(proposal.resolution.status, "blocked");
  assert.equal(proposal.resolution.findings[0]?.code, "no_resolver_rule");

  const preserved = commitXianxiaOpenIntent(
    session,
    proposal,
    "author:jarrod"
  );

  const endeavour = session.graph.node(preserved.receipt.endeavourNodeId);
  assert.equal(endeavour?.kind, "endeavour");
  assert.equal(endeavour?.attributes.standing, "open");
  assert.equal(endeavour?.attributes.sourceIntentId, "intent:moon");
  assert.match(
    String(endeavour?.attributes.evidenceBoundary),
    /records a pursued programme only/
  );

  const pursuit = session.graph.edge(
    `edge:pursues:${session.ids.protagonistId}:${preserved.receipt.endeavourNodeId}`
  );
  assert.equal(pursuit?.kind, "pursues");

  assert.equal(
    session.graph.snapshot().nodes.some(node =>
      node.name === "Moon remembers Lin Jian" ||
      node.attributes.moonMemory === true
    ),
    false
  );
});


test("arbitrary player language becomes a canonical open endeavour without claiming success", () => {
  const session = createXianxiaAgencySession();
  const frame = frameOpenIntent({
    id: "intent:break-heaven",
    worldId: session.worldId,
    sceneId: "scene:long-horizon",
    actorId: session.ids.protagonistId,
    sourceText:
      "Spend a century engineering toward a breach through the boundary of this world.",
    sourceId: "player:test",
  });

  assert.equal(frame.scope, "arc");
  assert.equal(frame.goals[0]?.predicate, "realize_open_intent");

  const proposal = proposeXianxiaTurn(session, frame);
  assert.equal(proposal.resolution.status, "blocked");
  assert.equal(proposal.resolution.findings[0]?.code, "no_resolver_rule");

  const preserved = commitXianxiaOpenIntent(
    session,
    proposal,
    "player:test"
  );

  const endeavour = session.graph.node(preserved.receipt.endeavourNodeId);
  assert.equal(endeavour?.kind, "endeavour");
  assert.equal(endeavour?.attributes.standing, "open");
  assert.match(
    String(endeavour?.name),
    /engineering toward a breach/
  );

  assert.equal(
    session.graph.snapshot().nodes.some(node =>
      node.attributes.worldBoundaryBreached === true
    ),
    false
  );
});


test("research can turn an open endeavour into an evidenced capability", () => {
  const session = createXianxiaAgencySession();
  const frame = frameOpenIntent({
    id: "intent:world-boundary-research",
    worldId: session.worldId,
    sceneId: "scene:research",
    actorId: session.ids.protagonistId,
    sourceText:
      "Study the laws of this world until I can engineer toward crossing its boundary.",
    sourceId: "player:test",
  });

  const proposal = proposeXianxiaTurn(session, frame);
  const open = commitXianxiaOpenIntent(
    session,
    proposal,
    "player:test"
  );

  const sourceA = "event:test:experiment-a";
  const sourceB = "event:test:experiment-b";

  for (const [id, name] of [
    [sourceA, "Boundary resonance experiment"],
    [sourceB, "Repeatable discontinuity experiment"],
  ] as const) {
    session.graph.append({
      id,
      worldId: session.worldId,
      occurredAt: "2026-09-22T00:00:00Z",
      recordedAt: "2026-09-22T00:00:00Z",
      provenance: { sourceType: "human", sourceId: "player:test" },
      mutation: {
        type: "upsert_node",
        node: {
          id: "observation:" + id,
          kind: "event",
          name,
          status: "canonical",
          attributes: { reproducible: true },
          version: 1,
        },
      },
    });
  }

  const first = recordEndeavourEvidence(session.graph, {
    endeavourNodeId: open.receipt.endeavourNodeId,
    actorId: session.ids.protagonistId,
    sourceEventIds: [sourceA],
    evidenceStrength: 2,
    summary: "The boundary exhibits a repeatable resonance.",
    committedBy: "player:test",
    capability: {
      id: "capability:boundary-engineering",
      name: "Boundary Engineering",
      threshold: 5,
    },
  });

  assert.equal(first.capabilityNodeId, undefined);
  assert.equal(
    session.graph.node("capability:boundary-engineering"),
    undefined
  );

  const second = recordEndeavourEvidence(session.graph, {
    endeavourNodeId: open.receipt.endeavourNodeId,
    actorId: session.ids.protagonistId,
    sourceEventIds: [sourceB],
    evidenceStrength: 3,
    summary: "The discontinuity can be reproduced under controlled conditions.",
    committedBy: "player:test",
    capability: {
      id: "capability:boundary-engineering",
      name: "Boundary Engineering",
      threshold: 5,
      attributes: {
        description:
          "The actor now has enough evidenced understanding to attempt boundary-engineering actions.",
      },
    },
  });

  assert.equal(second.evidenceScore, 5);
  assert.equal(
    session.graph.node("capability:boundary-engineering")?.kind,
    "capability"
  );
  assert.equal(
    session.graph.node("capability:boundary-engineering")?.attributes.sourceEndeavourId,
    open.receipt.endeavourNodeId
  );
});


test("a formerly blocked action becomes resolvable after capability emergence", () => {
  const session = createXianxiaAgencySession();

  const action = {
    id: "intent:attempt-boundary-engineering",
    worldId: session.worldId,
    sceneId: "scene:boundary-attempt",
    actorId: session.ids.protagonistId,
    scope: "action" as const,
    sourceText: "Use boundary engineering to open a stable passage through the world boundary.",
    targets: [],
    goals: [{
      id: "goal:cross-boundary",
      predicate: "cross_world_boundary",
      priority: "required" as const,
      subjectId: session.ids.protagonistId,
      arguments: {},
    }],
    methods: [{
      id: "method:boundary-engineering",
      predicate: "use_capability",
      subjectId: session.ids.protagonistId,
      objectId: "capability:boundary-engineering",
      arguments: {
        capabilityId: "capability:boundary-engineering",
      },
    }],
    constraints: [],
    timing: [],
    directives: [],
    continuation: { mode: "advance" as const },
    provenance: {
      sourceType: "human" as const,
      sourceId: "player:test",
    },
  };

  const before = proposeXianxiaTurn(session, action);
  assert.equal(before.resolution.status, "blocked");
  assert.equal(
    before.resolution.findings[0]?.code,
    "required_capability_absent"
  );

  const researchFrame = frameOpenIntent({
    id: "intent:research-boundary-engineering",
    worldId: session.worldId,
    sceneId: "scene:research",
    actorId: session.ids.protagonistId,
    sourceText: "Research the boundary until I understand how to engineer it.",
    sourceId: "player:test",
  });
  const researchProposal = proposeXianxiaTurn(session, researchFrame);
  const research = commitXianxiaOpenIntent(
    session,
    researchProposal,
    "player:test"
  );

  const sourceEventId = "event:test:boundary-breakthrough";
  session.graph.append({
    id: sourceEventId,
    worldId: session.worldId,
    occurredAt: "2026-09-22T00:00:00Z",
    recordedAt: "2026-09-22T00:00:00Z",
    provenance: { sourceType: "human", sourceId: "player:test" },
    mutation: {
      type: "upsert_node",
      node: {
        id: "observation:boundary-breakthrough",
        kind: "event",
        name: "Boundary geometry becomes reproducible",
        status: "canonical",
        attributes: { reproducible: true },
        version: 1,
      },
    },
  });

  recordEndeavourEvidence(session.graph, {
    endeavourNodeId: research.receipt.endeavourNodeId,
    actorId: session.ids.protagonistId,
    sourceEventIds: [sourceEventId],
    evidenceStrength: 5,
    summary: "A reproducible geometry supports practical boundary manipulation.",
    committedBy: "player:test",
    capability: {
      id: "capability:boundary-engineering",
      name: "Boundary Engineering",
      threshold: 5,
      attributes: {
        enabledGoalPredicates: ["cross_world_boundary"],
        effectGoalPredicate: "cross_world_boundary",
        effectNodeId: "location:boundary-passage",
        effectNodeKind: "location",
        effectNodeName: "Stable Boundary Passage",
        effectAttributes: {
          reachable: true,
          destinationClass: "other-world",
        },
      },
    },
  });

  const after = proposeXianxiaTurn(session, action);
  assert.equal(after.resolution.status, "resolved");
  assert.ok(
    after.resolution.achievedGoalIds.includes("goal:cross-boundary")
  );
  assert.match(
    after.resolution.signals[0]?.text ?? "",
    /because Boundary Engineering exists/
  );

  commitXianxiaTurn(session, after, "player:test");

  const actor = session.graph.node(session.ids.protagonistId);
  assert.equal(
    actor?.attributes.lastCapabilityId,
    "capability:boundary-engineering"
  );

  const passage = session.graph.node("location:boundary-passage");
  assert.equal(passage?.kind, "location");
  assert.equal(passage?.attributes.reachable, true);
  assert.equal(
    passage?.attributes.createdByCapabilityId,
    "capability:boundary-engineering"
  );
  assert.equal(
    passage?.attributes.sourceIntentId,
    "intent:attempt-boundary-engineering"
  );
});
