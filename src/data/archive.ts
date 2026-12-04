import { TIMELINE, type Category, type TimelineItem } from "./timeline";

export type Decade = { id: string; label: string; from: number; to: number };

export const DECADES: Decade[] = [
  { id: "d2006", label: "2006–2009", from: 2006, to: 2009 },
  { id: "d2010", label: "2010–2019", from: 2010, to: 2019 },
  { id: "d2020", label: "2020–2029", from: 2020, to: 2029 },
  { id: "d2030", label: "2030–2039", from: 2030, to: 2039 },
  { id: "d2040", label: "2040–2046", from: 2040, to: 2046 },
];

export const ARCHIVE_YEARS: number[] = [...new Set(TIMELINE.map((t) => t.year))].sort((a, b) => a - b);

export const itemsForYear = (year: number) => TIMELINE.filter((t) => t.year === year);
export const yearsOfDecade = (d: Decade) => ARCHIVE_YEARS.filter((y) => y >= d.from && y <= d.to);
export const decadeOfYear = (year: number) => DECADES.find((d) => year >= d.from && year <= d.to)!;
export const isSpeculativeYear = (year: number) => itemsForYear(year).every((i) => i.status === "speculative");

export const FIRST_EXHIBIT_YEAR = 2007;

export const MEMORY_ITEM_IDS = new Set(TIMELINE.map((t) => t.id));

export type Composition =
  | "signal"
  | "orbit"
  | "phone"
  | "collider"
  | "transit"
  | "helix"
  | "crowd"
  | "burst"
  | "comet"
  | "pillars"
  | "globe"
  | "spacetime"
  | "goboard"
  | "blackhole"
  | "capsule"
  | "protein"
  | "mirror"
  | "network"
  | "fusion"
  | "moon"
  | "portal"
  | "hoverboard"
  | "organ"
  | "whale"
  | "clone"
  | "bionic"
  | "elevator"
  | "dream"
  | "wormhole"
  | "leaf"
  | "arches";

type Staging = { composition: Composition; significance: string };

export const STAGING: Record<string, Staging> = {
  "twitter-2006": {
    composition: "signal",
    significance:
      "Retweets, hashtags et fils publics en direct ont ensuite façonné la circulation en ligne de l’information, des mobilisations et de la politique.",
  },
  "pluto-2006": {
    composition: "orbit",
    significance:
      "Le vote a suivi la découverte d’Éris, un monde lointain de la taille de Pluton : la science révisait ses propres catégories.",
  },
  "iphone-2007": {
    composition: "phone",
    significance:
      "Ce n’était pas le premier smartphone, mais il a fait du grand écran tactile, utilisé directement avec les doigts, la manière standard d’utiliser un téléphone.",
  },
  "lhc-2008": {
    composition: "collider",
    significance:
      "Neuf jours plus tard, une panne d’aimant a arrêté la machine pendant plus d’un an. Elle a redémarré en novembre 2009 et a ensuite découvert le boson de Higgs.",
  },
  "kepler-2009": {
    composition: "transit",
    significance:
      "Il a observé environ 150 000 étoiles, guettant les minuscules baisses de lumière causées par le passage de planètes, et a montré que les planètes sont courantes dans notre galaxie.",
  },
  "synthetic-cell-2010": {
    composition: "helix",
    significance:
      "Le génome, environ 1,08 million de paires de bases copiées de Mycoplasma mycoides, a été assemblé à partir d’ADN fabriqué chimiquement puis placé dans la cellule d’une autre espèce.",
  },
  "tunisia-2011": {
    composition: "crowd",
    significance:
      "Les manifestations ont commencé après l’immolation de Mohamed Bouazizi en décembre 2010. Elles ont inspiré des soulèvements dans toute la région, appelés plus tard le Printemps arabe.",
  },
  "crispr-2012": {
    composition: "helix",
    significance:
      "Modifier les gènes est devenu plus rapide, moins cher et plus précis. En 2023, la première thérapie fondée sur CRISPR a été approuvée, contre la drépanocytose.",
  },
  "higgs-2012": {
    composition: "burst",
    significance:
      "Elle a confirmé la façon dont les particules fondamentales acquièrent leur masse. François Englert et Peter Higgs ont reçu le prix Nobel de physique 2013.",
  },
  "philae-2014": {
    composition: "comet",
    significance:
      "L’atterrisseur a rebondi deux fois avant de s’immobiliser dans l’ombre. Avec Rosetta, il a détecté des molécules organiques à la surface de la comète.",
  },
  "quartet-2015": {
    composition: "pillars",
    significance:
      "L’UGTT (syndicat), l’UTICA (patronat), la Ligue tunisienne des droits de l’homme et l’Ordre des avocats ont mené un dialogue qui a permis l’adoption d’une nouvelle constitution en 2014.",
  },
  "paris-2015": {
    composition: "globe",
    significance:
      "Presque tous les pays l’ont rejoint. Chacun fixe son propre plan climat, à actualiser et à renforcer tous les cinq ans.",
  },
  "gravitational-waves-2016": {
    composition: "spacetime",
    significance:
      "Le signal, enregistré le 14 septembre 2015, a confirmé une prédiction faite par Einstein un siècle plus tôt. Il a valu le prix Nobel de physique 2017.",
  },
  "alphago-2016": {
    composition: "goboard",
    significance:
      "AlphaGo a appris de parties humaines, puis en jouant contre lui-même. Son 37ᵉ coup de la deuxième partie a surpris les joueurs professionnels.",
  },
  "black-hole-2019": {
    composition: "blackhole",
    significance:
      "Des radiotélescopes répartis sur toute la planète ont été reliés en un seul télescope de la taille de la Terre. Le trou noir pèse environ 6,5 milliards de fois la masse du Soleil.",
  },
  "mrna-2020": {
    composition: "capsule",
    significance:
      "La méthode repose sur des décennies de travaux de Katalin Karikó et Drew Weissman, lauréats du prix Nobel de physiologie ou médecine 2023.",
  },
  "alphafold-2021": {
    composition: "protein",
    significance:
      "En 2022, DeepMind et l’EMBL-EBI ont publié les structures prédites de plus de 200 millions de protéines : presque toutes celles connues de la science.",
  },
  "jwst-2021": {
    composition: "mirror",
    significance:
      "Son miroir doré de 6,5 mètres s’est déployé dans l’espace. Webb travaille à environ 1,5 million de kilomètres de la Terre, près du point appelé L2.",
  },
  "chatgpt-2022": {
    composition: "network",
    significance:
      "Il aurait atteint environ 100 millions d’utilisateurs en deux mois, l’une des adoptions les plus rapides de toute technologie grand public.",
  },
  "fusion-2022": {
    composition: "fusion",
    significance:
      "Les lasers ont apporté 2,05 mégajoules et la cible en a libéré environ 3,15 : une étape scientifique, pas encore une centrale électrique.",
  },
  "chandrayaan-2023": {
    composition: "moon",
    significance:
      "Son rover, Pragyan, a confirmé la présence de soufre dans le sol près du pôle Sud. L’Inde est devenue le quatrième pays à se poser en douceur sur la Lune.",
  },
  "protein-nobel-2024": {
    composition: "protein",
    significance:
      "L’équipe de Baker conçoit des protéines qui n’existent pas dans la nature. Hassabis et Jumper ont été récompensés pour les prédictions de structure d’AlphaFold.",
  },
  "return-2026": {
    composition: "portal",
    significance: "Une part de notre récit, pas de l’histoire : l’archive que vous parcourez est ce qu’ils ont réussi à sauver.",
  },
  "hoverboard-2027": {
    composition: "hoverboard",
    significance: "Spéculatif : la rue redevient silencieuse, et traverser la ville ressemble à du patinage.",
  },
  "organs-2029": {
    composition: "organ",
    significance: "Spéculatif : un organe fait de vos propres cellules ne se rejette pas. On ne meurt plus en attendant un donneur.",
  },
  "whales-2031": {
    composition: "whale",
    significance: "Spéculatif : la première conversation avec une autre intelligence n’est pas venue des étoiles, mais de l’océan.",
  },
  "mammoth-2033": {
    composition: "clone",
    significance: "Spéculatif : ramener une espèce disparue oblige à se demander pourquoi nous l’avions laissée disparaître.",
  },
  "bionic-2035": {
    composition: "bionic",
    significance: "Spéculatif : la frontière entre le corps et l’outil s’efface quand l’outil apprend à sentir.",
  },
  "elevator-2037": {
    composition: "elevator",
    significance: "Spéculatif : quitter la Terre coûte enfin le prix d’un voyage, et non plus celui d’une fusée.",
  },
  "dreams-2039": {
    composition: "dream",
    significance: "Spéculatif : la mémoire la plus intime devient une image que l’on peut partager, et protéger.",
  },
  "wormhole-2042": {
    composition: "wormhole",
    significance: "Spéculatif : la distance, qui a façonné toute l’histoire humaine, commence à perdre son sens.",
  },
  "leaves-2044": {
    composition: "leaf",
    significance: "Spéculatif : l’arbre, inventé par la nature, réinventé par nous pour réparer l’air que nous avions abîmé.",
  },
  "museum-2046": {
    composition: "arches",
    significance: "Spéculatif : un musée qui n’est jamais terminé, parce que chacun continue d’y ajouter quelque chose.",
  },
};

export const stagingFor = (item: TimelineItem): Staging =>
  STAGING[item.id] ?? { composition: "orbit", significance: "" };

export const CATEGORY_LIGHT: Record<Category, { accent: string; fog: string }> = {
  "Révolution numérique": { accent: "#7fb4d6", fog: "#070b10" },
  "Science et médecine": { accent: "#6fd0c0", fog: "#06100f" },
  "Espace et exploration": { accent: "#9aa8ff", fog: "#07071a" },
  "Climat et durabilité": { accent: "#a8c97a", fog: "#080d06" },
  "Histoires humaines": { accent: "#d9a45b", fog: "#110b05" },
  "L’avenir": { accent: "#bfe6ff", fog: "#0a0d12" },
};
