// Memory Chips are recovered knowledge, never money: they cannot be bought, transferred or cashed.

import { TIMELINE, type TimelineItem } from "@/data/timeline";
import { STAGING, itemsForYear } from "@/data/archive";

export type FutureOutcome = "green" | "ai" | "energy" | "collapse";
export const OUTCOMES: FutureOutcome[] = ["green", "ai", "energy", "collapse"];
export type ChipAllocation = Record<FutureOutcome, number>;

export const OUTCOME_INFO: Record<FutureOutcome, { name: string; short: string; color: string; line: string }> = {
  green: { name: "Avenir vert", short: "Vert", color: "#477C66", line: "Préservation écologique, développement durable et coopération." },
  ai: { name: "Révolution de l’IA", short: "IA", color: "#557DAD", line: "L’intelligence artificielle transforme la civilisation en profondeur." },
  energy: { name: "Percée énergétique", short: "Énergie", color: "#C18D48", line: "Des progrès majeurs vers une énergie propre et abondante." },
  collapse: { name: "Effondrement", short: "Effondrement", color: "#984C4C", line: "Les défis environnementaux, sociaux et technologiques restent sans réponse." },
};

export const TABLE_STAKE = 3;

/** The wheel: 16 pockets, four per future, in a fixed order. Every future has the same chance. */
export const POCKETS: FutureOutcome[] = Array.from({ length: 16 }, (_, i) => OUTCOMES[i % 4]);

/** The draw: a uniformly random pocket from the browser's cryptographic generator. */
export function drawPocket(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % POCKETS.length;
}

// Memory Chips: earned by exploring

export const SPECIAL_ITEMS = new Set(["iphone-2007"]);

/** +1 per discovered exhibit, +2 per completed year, +1 bonus per special achievement. Each counted once. */
export function chipsFor(restored: readonly string[]) {
  const set = new Set(restored);
  const discovered = restored.length;
  const years = [...new Set(TIMELINE.filter((t) => set.has(t.id)).map((t) => t.year))];
  const completed = years.filter((y) => itemsForYear(y).every((i) => set.has(i.id)));
  const special = TIMELINE.filter((t) => set.has(t.id) && SPECIAL_ITEMS.has(t.id)).length;
  return { total: discovered + completed.length * 2 + special, discovered, completed: completed.length, special };
}

// What the Dealer knows about the visitor

export type VisitorContext = {
  currentYear: number | null;
  exploredYears: number[];
  discoveredIds: string[];
  allocation: ChipAllocation;
  outcome: FutureOutcome;
};

export type FutureCardData = {
  title: string;
  vision: string;
  evidence: string[];
  risks: string[];
  scenario2046: string;
  dealerMessage: string;
};

export function strongestPreference(a: ChipAllocation): FutureOutcome | "undecided" {
  const max = Math.max(...OUTCOMES.map((o) => a[o]));
  const top = OUTCOMES.filter((o) => a[o] === max);
  return max === 0 || top.length > 1 ? "undecided" : top[0];
}

/** Keep only well-formed data: known ids, real years, a stake within the house rules. */
export function sanitizeContext(raw: unknown): VisitorContext | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const ids = new Set(TIMELINE.map((t) => t.id));
  const outcome = r.outcome;
  if (typeof outcome !== "string" || !OUTCOMES.includes(outcome as FutureOutcome)) return null;
  const alloc = (r.allocation ?? {}) as Record<string, unknown>;
  const allocation = Object.fromEntries(
    OUTCOMES.map((o) => [o, Math.max(0, Math.min(TABLE_STAKE, Math.floor(Number(alloc[o]) || 0)))]),
  ) as ChipAllocation;
  if (OUTCOMES.reduce((s, o) => s + allocation[o], 0) > TABLE_STAKE) return null;
  const discoveredIds = Array.isArray(r.discoveredIds) ? [...new Set(r.discoveredIds.filter((x): x is string => typeof x === "string" && ids.has(x)))] : [];
  const years = new Set(TIMELINE.map((t) => t.year));
  const exploredYears = Array.isArray(r.exploredYears)
    ? [...new Set(r.exploredYears.map(Number).filter((y) => years.has(y)))].sort((a, b) => a - b)
    : [];
  const cy = Number(r.currentYear);
  return { currentYear: years.has(cy) ? cy : null, exploredYears, discoveredIds, allocation, outcome: outcome as FutureOutcome };
}

export const exhibitsOf = (ctx: VisitorContext): TimelineItem[] => {
  const set = new Set(ctx.discoveredIds);
  return TIMELINE.filter((t) => set.has(t.id));
};

export function museumBrief(ctx: VisitorContext) {
  const items = exhibitsOf(ctx);
  return items.map((t) => ({
    year: t.year,
    title: t.title,
    category: t.category,
    status: t.status,
    description: t.shortDescription,
    significance: STAGING[t.id]?.significance ?? "",
  }));
}

// The house reading: deterministic, used when the Dealer cannot be reached

const HOUSE: Record<FutureOutcome, Omit<FutureCardData, "evidence" | "title"> & { title: string }> = {
  green: {
    title: "Votre avenir — Avenir vert",
    vision: "Cet avenir suggère que la plus grande réussite de l’humanité n’est pas ce qu’elle sait inventer, mais ce qu’elle choisit de préserver.",
    risks: ["Un progrès sans responsabilité partagée peut accélérer les problèmes mêmes qu’il devait résoudre.", "Protéger la nature ne fonctionne que si le coût est partagé équitablement."],
    scenario2046: "Imaginez un 2046 où les écosystèmes restaurés, l’énergie propre et la coopération sont le socle de la vie quotidienne plutôt que l’exception.",
    dealerMessage: "La plus grande innovation sera peut-être d’apprendre quand protéger ce que nous avons déjà.",
  },
  ai: {
    title: "Votre avenir — Révolution de l’IA",
    vision: "Dans cet avenir, les outils que l’humanité construit pour penser changent ce que signifie être humain.",
    risks: ["Un pouvoir concentré dans quelques systèmes, et entre les mains des quelques-uns qui les contrôlent.", "Des machines qui répondent à toutes les questions peuvent nous faire cesser de poser les nôtres."],
    scenario2046: "Imaginez un 2046 où des systèmes intelligents conçoivent des médicaments, gèrent les réseaux et instruisent les enfants, et où la question la plus difficile est de savoir ce que nous voulons encore décider nous-mêmes.",
    dealerMessage: "Chaque intelligence que vous construisez héritera de vos valeurs. Choisissez-les avec soin.",
  },
  energy: {
    title: "Votre avenir — Percée énergétique",
    vision: "Dans cet avenir, le prochain bond de l’humanité commence par l’énergie : propre, bon marché et partout.",
    risks: ["Une énergie abondante peut nourrir un gaspillage abondant si rien d’autre ne change.", "Une percée en laboratoire met des décennies à atteindre un village."],
    scenario2046: "Imaginez un 2046 où l’électricité est propre et presque gratuite, et où la question n’est plus combien nous pouvons en consommer, mais à quoi il vaut la peine de l’employer.",
    dealerMessage: "L’énergie ne change l’avenir que si nous changeons aussi ce que nous en faisons.",
  },
  collapse: {
    title: "Votre avenir — Effondrement",
    vision: "C’est l’avenir sur lequel personne ne veut parier. Le regarder en face n’est pas du pessimisme : c’est de l’attention.",
    risks: ["Les problèmes compris mais repoussés ont tendance à arriver tous en même temps.", "Chaque alerte ignorée rend la suivante plus facile à ignorer."],
    scenario2046: "Imaginez un 2046 où le savoir existait à temps, mais pas la décision de s’en servir. C’est une possibilité, pas une prophétie.",
    dealerMessage: "La maison se souvient toujours. Reste à savoir si vous, vous vous souviendrez.",
  },
};

export function houseReading(ctx: VisitorContext): FutureCardData {
  const base = HOUSE[ctx.outcome];
  const items = exhibitsOf(ctx).filter((t) => t.status === "historical");
  const picks = items.slice(-3);
  const evidence = picks.length
    ? picks.map((t) => `${t.year} : ${t.title}. ${t.shortDescription}`)
    : ["Vous arrivez à la table avec peu de souvenirs retrouvés : l’archive, en dessous, conserve encore quarante ans de preuves."];
  const pref = strongestPreference(ctx.allocation);
  const bet =
    pref === "undecided"
      ? "Vous avez réparti vos jetons : vous n’avez pas voulu choisir un seul avenir."
      : pref === ctx.outcome
        ? `Vous avez misé l’essentiel de vos jetons sur « ${OUTCOME_INFO[pref].name} », et la roue vous a donné raison.`
        : `Vous avez soutenu « ${OUTCOME_INFO[pref].name} », mais la roue s’est arrêtée sur « ${OUTCOME_INFO[ctx.outcome].name} ».`;
  return { ...base, vision: `${bet} ${base.vision}`, evidence };
}

export function isCard(x: unknown): x is FutureCardData {
  if (!x || typeof x !== "object") return false;
  const c = x as Record<string, unknown>;
  const str = (v: unknown, max: number) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
  const list = (v: unknown) => Array.isArray(v) && v.length >= 1 && v.length <= 4 && v.every((s) => str(s, 480));
  return str(c.title, 140) && str(c.vision, 640) && list(c.evidence) && list(c.risks) && str(c.scenario2046, 720) && str(c.dealerMessage, 360);
}
