// Atlas Education owns this versioned curriculum. World Weaver consumes a pinned
// derived copy; no philosophical claim is promoted into a scientific law.
export const CURRICULUM = "AtlasEducationMappings/v1" as const;
const dao = "https://plato.stanford.edu/entries/daoism/index.html";
const change = "https://plato.stanford.edu/entries/change/";
const potential = "https://plato.stanford.edu/entries/aristotle-metaphysics/";
const energy = "https://openstax.org/books/college-physics-2e/pages/7-6-conservation-of-energy";
const gravity =
  "https://openstax.org/books/college-physics-2e/pages/6-5-newtons-universal-law-of-gravitation";
const oscillator =
  "https://openstax.org/books/college-physics-2e/pages/16-5-energy-and-the-simple-harmonic-oscillator";
const ecology =
  "https://openstax.org/books/biology-2e/pages/45-4-population-dynamics-and-regulation";
const learning = "https://openstax.org/books/psychology/pages/6-summary";

export interface Lesson {
  id: string;
  philosophy: string;
  science: string;
  atlas: string;
  lore: string;
  question: string;
  variable: string;
  min: number;
  max: number;
  initial: number;
  explanation: string;
  boundary: string;
  philosophySource: string;
  scienceSource: string;
}
export const LESSONS: readonly Lesson[] = [
  {
    id: "identity",
    philosophy: "Identity",
    science: "System differentiation",
    atlas: "Identity registry",
    lore: "The twin seals",
    question:
      "Two objects have distinct IDs. One changes appearance. How many identities remain after changing that object's appearance n times?",
    variable: "Appearance changes",
    min: 0,
    max: 10,
    initial: 3,
    explanation: "Changing an attribute preserves two distinct identifiers.",
    boundary: "An identity model, not a proof about personal identity.",
    philosophySource: change,
    scienceSource:
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set",
  },
  {
    id: "becoming",
    philosophy: "Becoming",
    science: "State transitions and conservation",
    atlas: "Event spine",
    lore: "The water altar",
    question:
      "A closed two-vessel model contains 12 units. Move n units from the first to the second; what remains in the first?",
    variable: "Transferred units",
    min: 0,
    max: 12,
    initial: 5,
    explanation: "12 − n; the second vessel gains exactly what the first loses.",
    boundary: "Ideal closed model; no evaporation, inflows or loss.",
    philosophySource: change,
    scienceSource: energy,
  },
  {
    id: "continuity",
    philosophy: "Continuity",
    science: "Temporal order and displacement",
    atlas: "Memory and ancestry",
    lore: "The timekeeper's road",
    question:
      "Start at position 2. Move three units each tick. After n ticks what is the position?",
    variable: "Ticks",
    min: 0,
    max: 10,
    initial: 4,
    explanation: "2 + 3n. Replay of ordered equal increments yields the same position.",
    boundary: "Discrete constant-velocity model, not time travel or relativity.",
    philosophySource: change,
    scienceSource:
      "https://openstax.org/books/college-physics-2e/pages/2-5-motion-equations-for-constant-acceleration-in-one-dimension",
  },
  {
    id: "affinity",
    philosophy: "Affinity",
    science: "Inverse-square gravitational interaction",
    atlas: "Semantic gravity",
    lore: "The distant stars",
    question:
      "A normalized gravitational force is 36 at unit separation. At distance n, what is the force (rounded to 2 decimals)?",
    variable: "Separation",
    min: 1,
    max: 6,
    initial: 3,
    explanation: "36 / n², holding masses fixed.",
    boundary: "Newtonian normalized model; semantic affinity is not physical gravity.",
    philosophySource: dao,
    scienceSource: gravity,
  },
  {
    id: "emergence",
    philosophy: "Emergence",
    science: "Local interactions and population dynamics",
    atlas: "Agent ecology",
    lore: "The three seedlings",
    question:
      "Three cells in a ring have the binary activation pattern encoded by n (0–7). Each cell becomes active next tick only if both its neighbors are active. How many cells are active next tick?",
    variable: "Initial bit pattern (0–7)",
    min: 0,
    max: 7,
    initial: 3,
    explanation:
      "The three neighbor pairs are evaluated simultaneously; count pairs where both are active.",
    boundary: "Toy cellular rule, not a predictive biological model.",
    philosophySource: dao,
    scienceSource: ecology,
  },
  {
    id: "cycles",
    philosophy: "Cycles",
    science: "Periodicity and oscillation",
    atlas: "Heartbeat",
    lore: "The bell of four phases",
    question:
      "A toy oscillator's positions repeat 0, 1, 0, −1. At tick n what position is recorded?",
    variable: "Tick",
    min: 0,
    max: 12,
    initial: 5,
    explanation: "Index the four-sample cycle by n modulo 4.",
    boundary: "Sampled ideal oscillation, not a complete pendulum model.",
    philosophySource: dao,
    scienceSource: oscillator,
  },
  {
    id: "cultivation",
    philosophy: "Cultivation",
    science: "Learning from experience",
    atlas: "Skills Foundry",
    lore: "The apprentice's ledger",
    question:
      "An apprentice completes n distinct observed trials. Each produces one evidence record. How many evidence records exist?",
    variable: "Distinct trials",
    min: 0,
    max: 10,
    initial: 4,
    explanation: "n observations are n evidence records; mastery still needs assessment.",
    boundary: "Trial count does not measure wisdom or guarantee learning.",
    philosophySource: dao,
    scienceSource: learning,
  },
  {
    id: "potentiality",
    philosophy: "Potentiality",
    science: "Possible states and conservation",
    atlas: "Reality Generator",
    lore: "The branching garden",
    question:
      "A hypothetical branch allocates n of 10 available units to a garden. What remains available in that branch?",
    variable: "Proposed allocation",
    min: 0,
    max: 10,
    initial: 6,
    explanation: "10 − n; the original state remains 10 until a separate commit.",
    boundary: "Counterfactual ledger model, not a claim about physical multiverses.",
    philosophySource: potential,
    scienceSource: energy,
  },
  {
    id: "stewardship",
    philosophy: "Stewardship",
    science: "Resource budgets and ecological limits",
    atlas: "Steward core",
    lore: "The village cistern",
    question:
      "A cistern starts at 8 units, replenishes 3 units and has capacity 10. The village consumes n units after replenishment. How many remain?",
    variable: "Consumption",
    min: 0,
    max: 10,
    initial: 4,
    explanation: "min(10, 8 + 3) − n; 1 unit overflow is not available.",
    boundary: "Simplified stock-flow model, not real-world water planning.",
    philosophySource: dao,
    scienceSource: ecology,
  },
];
export interface Result {
  contract: typeof CURRICULUM;
  lessonId: string;
  input: number;
  prediction: number;
  outcome: number;
  passed: boolean;
}
export function evaluateLesson(id: string, input: number, prediction: number): Result {
  const lesson = LESSONS.find((l) => l.id === id);
  if (
    !lesson ||
    !Number.isSafeInteger(input) ||
    input < lesson.min ||
    input > lesson.max ||
    !Number.isFinite(prediction) ||
    Math.abs(prediction) > 1_000_000
  )
    throw new Error("Invalid learning trial");
  let outcome: number;
  switch (id) {
    case "identity": {
      const objects = new Map([
        ["seal-a", 0],
        ["seal-b", 0],
      ]);
      for (let i = 0; i < input; i++) objects.set("seal-a", i + 1);
      outcome = objects.size;
      break;
    }
    case "becoming":
      outcome = 12 - input;
      break;
    case "continuity":
      outcome = Array.from({ length: input }, () => 3).reduce((a, b) => a + b, 2);
      break;
    case "affinity":
      outcome = Math.round(3600 / (input * input)) / 100;
      break;
    case "emergence": {
      const a = [0, 1, 2].map((i) => (input >> i) & 1);
      outcome = [
        (a[1] ?? 0) * (a[2] ?? 0),
        (a[0] ?? 0) * (a[2] ?? 0),
        (a[0] ?? 0) * (a[1] ?? 0),
      ].reduce((x, y) => x + y, 0);
      break;
    }
    case "cycles":
      outcome = [0, 1, 0, -1][input % 4]!;
      break;
    case "cultivation":
      outcome = new Set(Array.from({ length: input }, (_, i) => i)).size;
      break;
    case "potentiality":
      outcome = 10 - input;
      break;
    case "stewardship":
      outcome = Math.min(10, 8 + 3) - input;
      break;
    default:
      throw new Error("Unsupported lesson");
  }
  return {
    contract: CURRICULUM,
    lessonId: id,
    input,
    prediction,
    outcome,
    passed: Math.abs(outcome - prediction) < 1e-9,
  };
}
