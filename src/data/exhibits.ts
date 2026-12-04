import type { Category, HistoricalStatus } from "./timeline";

export type Hotspot = {
  id: string;
  label: string;
  /** Which side of the artifact the hotspot sits on. */
  side: "front" | "back";
  text: string;
};

export type Exhibit = {
  id: string;
  number: string;
  title: string;
  year: number;
  category: Category;
  status: HistoricalStatus;
  intro: string;
  summary: string;
  whyItMatters: string;
  facts: string[];
  hotspots: Hotspot[];
  image?: string;
  model?: string;
  sourceLabel?: string;
  sourceUrl?: string;
};

export const EXHIBITS: Exhibit[] = [
  {
    id: "original-iphone",
    number: "01",
    title: "Le premier iPhone",
    year: 2007,
    category: "Révolution numérique",
    status: "historical",
    intro:
      "Apple a présenté l’iPhone le 9 janvier 2007 ; il a été mis en vente aux États-Unis en juin. Il réunissait un téléphone, un baladeur et internet dans un appareil de poche presque sans boutons.",
    summary: "Un téléphone, un iPod et un appareil internet, commandés avec les doigts.",
    facts: [
      "Un écran multitouch de 3,5 pouces remplaçait le clavier physique. On tapait, faisait glisser et pinçait avec les doigts au lieu d’utiliser un stylet.",
      "Il affichait les pages web complètes plutôt que des versions mobiles simplifiées, à une époque où la plupart des téléphones en étaient incapables.",
      "Il est sorti sans applications tierces et sans 3G. L’App Store est arrivé en juillet 2008, avec le modèle suivant.",
    ],
    whyItMatters:
      "Ce n’était pas le premier smartphone : BlackBerry, Nokia et Palm l’avaient précédé. Mais il a fait du grand écran tactile, commandé directement avec les doigts, la manière standard d’utiliser un téléphone. Avec l’App Store un an plus tard, il a contribué à transformer le téléphone en ordinateur polyvalent, que des milliards de personnes ont aujourd’hui en poche.",
    hotspots: [
      {
        id: "screen",
        label: "Écran multitouch",
        side: "front",
        text: "Un écran de 3,5 pouces, 320 × 480 pixels. Des gestes comme faire défiler d’un glissement ou zoomer en pinçant faisaient de l’écran lui-même l’interface.",
      },
      {
        id: "home",
        label: "Bouton principal",
        side: "front",
        text: "Le seul bouton en façade. Une pression ramenait toujours à l’écran d’accueil, où que l’on soit.",
      },
      {
        id: "body",
        label: "Coque en aluminium",
        side: "back",
        text: "Un dos en aluminium avec une bande de plastique noir en bas, qui laissait passer les signaux radio des antennes. Il intégrait aussi un appareil photo de 2 mégapixels.",
      },
    ],
    sourceLabel: "Apple Newsroom, 9 janvier 2007",
    sourceUrl: "https://www.apple.com/newsroom/2007/01/09Apple-Reinvents-the-Phone-with-iPhone/",
  },
];

export const getExhibit = (id: string) => EXHIBITS.find((e) => e.id === id);
