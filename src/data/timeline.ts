/**
 * Contenu de la frise. Les entrées historiques sont des jalons réels, datés et sourcés.
 * Les entrées à partir de 2026 sont SPÉCULATIVES : notre projection de ce que nous avons
 * entrevu en 2046. Elles n’ont volontairement pas de source et ne doivent jamais être
 * présentées comme des faits.
 */

export const CATEGORIES = [
  "Révolution numérique",
  "Science et médecine",
  "Espace et exploration",
  "Climat et durabilité",
  "Histoires humaines",
  "L’avenir",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type HistoricalStatus = "historical" | "speculative";

export type TimelineItem = {
  id: string;
  year: number;
  title: string;
  shortDescription: string;
  category: Category;
  status: HistoricalStatus;
  exhibitId?: string;
  image?: string;
  sourceLabel?: string;
  sourceUrl?: string;
};

export const TIMELINE_START = 2006;
export const TIMELINE_END = 2046;
export const PRESENT_YEAR = 2026;

export const TIMELINE: TimelineItem[] = [
  {
    id: "twitter-2006",
    year: 2006,
    title: "Twitter s’ouvre au public",
    shortDescription:
      "Un service fondé sur des messages de 140 caractères est lancé publiquement en juillet 2006 : les courts messages publics deviennent une nouvelle façon de partager l’actualité en temps réel.",
    category: "Révolution numérique",
    status: "historical",
    sourceLabel: "Wikipédia (en) — History of Twitter",
    sourceUrl: "https://en.wikipedia.org/wiki/History_of_Twitter",
  },
  {
    id: "pluto-2006",
    year: 2006,
    title: "Les astronomes redéfinissent « planète »",
    shortDescription:
      "En août 2006, l’Union astronomique internationale adopte une définition officielle de la planète. Pluton est reclassée planète naine.",
    category: "Espace et exploration",
    status: "historical",
    sourceLabel: "Wikipédia (en) — IAU definition of planet",
    sourceUrl: "https://en.wikipedia.org/wiki/IAU_definition_of_planet",
  },
  {
    id: "iphone-2007",
    year: 2007,
    title: "Le premier iPhone est présenté",
    shortDescription:
      "Apple présente l’iPhone en janvier 2007 : un téléphone, un baladeur et un appareil internet, commandés par un écran multitouch.",
    category: "Révolution numérique",
    status: "historical",
    exhibitId: "original-iphone",
    sourceLabel: "Apple Newsroom, 9 janvier 2007",
    sourceUrl: "https://www.apple.com/newsroom/2007/01/09Apple-Reinvents-the-Phone-with-iPhone/",
  },
  {
    id: "lhc-2008",
    year: 2008,
    title: "Le Grand collisionneur de hadrons démarre",
    shortDescription:
      "Le 10 septembre 2008, le premier faisceau de protons circule dans l’anneau de 27 kilomètres du CERN, le plus grand accélérateur de particules jamais construit.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "CERN — Le Grand collisionneur de hadrons",
    sourceUrl: "https://home.cern/science/accelerators/large-hadron-collider",
  },
  {
    id: "kepler-2009",
    year: 2009,
    title: "Kepler part à la recherche d’autres Terres",
    shortDescription:
      "La NASA lance le télescope spatial Kepler en mars 2009. Au cours de sa mission, il confirme des milliers de planètes en orbite autour d’autres étoiles.",
    category: "Espace et exploration",
    status: "historical",
    sourceLabel: "NASA — Mission Kepler",
    sourceUrl: "https://science.nasa.gov/mission/kepler/",
  },
  {
    id: "synthetic-cell-2010",
    year: 2010,
    title: "Une cellule fonctionne avec un génome synthétique",
    shortDescription:
      "Des chercheurs de l’institut J. Craig Venter décrivent une bactérie pilotée par un génome synthétisé en laboratoire.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "Wikipédia (en) — Mycoplasma laboratorium",
    sourceUrl: "https://en.wikipedia.org/wiki/Mycoplasma_laboratorium",
  },
  {
    id: "tunisia-2011",
    year: 2011,
    title: "La révolution tunisienne",
    shortDescription:
      "Des semaines de manifestations mettent fin, le 14 janvier 2011, aux 23 ans de pouvoir de Zine el-Abidine Ben Ali et ouvrent la transition démocratique de la Tunisie.",
    category: "Histoires humaines",
    status: "historical",
    sourceLabel: "Wikipédia (en) — Tunisian revolution",
    sourceUrl: "https://en.wikipedia.org/wiki/Tunisian_revolution",
  },
  {
    id: "crispr-2012",
    year: 2012,
    title: "CRISPR devient un outil d’édition du génome",
    shortDescription:
      "Emmanuelle Charpentier et Jennifer Doudna montrent que le système CRISPR-Cas9 peut être programmé pour couper l’ADN à un endroit choisi. Elles reçoivent le prix Nobel de chimie 2020.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "Prix Nobel de chimie 2020",
    sourceUrl: "https://www.nobelprize.org/prizes/chemistry/2020/summary/",
  },
  {
    id: "higgs-2012",
    year: 2012,
    title: "Le boson de Higgs est découvert",
    shortDescription:
      "Le 4 juillet 2012, les expériences ATLAS et CMS du CERN annoncent une nouvelle particule compatible avec le boson de Higgs, prédit depuis longtemps.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "CERN — Le boson de Higgs",
    sourceUrl: "https://home.cern/science/physics/higgs-boson",
  },
  {
    id: "philae-2014",
    year: 2014,
    title: "Un engin se pose sur une comète",
    shortDescription:
      "Le 12 novembre 2014, l’atterrisseur Philae de l’ESA, transporté par la sonde Rosetta, se pose sur la comète 67P/Tchourioumov-Guérassimenko.",
    category: "Espace et exploration",
    status: "historical",
    sourceLabel: "Wikipédia (en) — Philae (spacecraft)",
    sourceUrl: "https://en.wikipedia.org/wiki/Philae_(spacecraft)",
  },
  {
    id: "quartet-2015",
    year: 2015,
    title: "Le Quartet du dialogue national tunisien reçoit le prix Nobel de la paix",
    shortDescription:
      "Quatre organisations de la société civile sont récompensées pour leur contribution décisive à la construction d’une démocratie pluraliste en Tunisie après 2011.",
    category: "Histoires humaines",
    status: "historical",
    sourceLabel: "NobelPrize.org — Prix Nobel de la paix 2015",
    sourceUrl: "https://www.nobelprize.org/prizes/peace/2015/summary/",
  },
  {
    id: "paris-2015",
    year: 2015,
    title: "L’accord de Paris est adopté",
    shortDescription:
      "En décembre 2015, à Paris, les parties à la convention climat de l’ONU adoptent un accord mondial pour limiter le réchauffement bien en dessous de 2 °C, en visant 1,5 °C.",
    category: "Climat et durabilité",
    status: "historical",
    sourceLabel: "CCNUCC — L’accord de Paris",
    sourceUrl: "https://unfccc.int/process-and-meetings/the-paris-agreement",
  },
  {
    id: "gravitational-waves-2016",
    year: 2016,
    title: "Les ondes gravitationnelles sont détectées",
    shortDescription:
      "En février 2016, LIGO annonce la première détection directe d’ondes gravitationnelles, produites par la fusion de deux trous noirs.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "LIGO Caltech, 11 février 2016",
    sourceUrl: "https://www.ligo.caltech.edu/news/ligo20160211",
  },
  {
    id: "alphago-2016",
    year: 2016,
    title: "AlphaGo bat Lee Sedol",
    shortDescription:
      "AlphaGo, de DeepMind, remporte quatre parties de go sur cinq contre l’un des meilleurs joueurs du monde : une étape pour l’apprentissage automatique.",
    category: "Révolution numérique",
    status: "historical",
    sourceLabel: "Wikipédia (en) — AlphaGo versus Lee Sedol",
    sourceUrl: "https://en.wikipedia.org/wiki/AlphaGo_versus_Lee_Sedol",
  },
  {
    id: "black-hole-2019",
    year: 2019,
    title: "La première image d’un trou noir",
    shortDescription:
      "En avril 2019, la collaboration Event Horizon Telescope publie une image du trou noir situé au centre de la galaxie M87.",
    category: "Espace et exploration",
    status: "historical",
    sourceLabel: "Wikipédia (en) — Event Horizon Telescope",
    sourceUrl: "https://en.wikipedia.org/wiki/Event_Horizon_Telescope",
  },
  {
    id: "mrna-2020",
    year: 2020,
    title: "Les vaccins à ARN messager sont autorisés",
    shortDescription:
      "En décembre 2020, les premiers vaccins à ARNm contre la COVID-19 reçoivent une autorisation d’urgence, moins d’un an après le séquençage du virus.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "Wikipédia (en) — Pfizer–BioNTech COVID-19 vaccine",
    sourceUrl: "https://en.wikipedia.org/wiki/Pfizer%E2%80%93BioNTech_COVID-19_vaccine",
  },
  {
    id: "alphafold-2021",
    year: 2021,
    title: "AlphaFold prédit la structure des protéines",
    shortDescription:
      "Un article de Nature décrit AlphaFold, qui prédit la forme 3D des protéines avec une précision proche des méthodes expérimentales.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "Nature, juillet 2021",
    sourceUrl: "https://www.nature.com/articles/s41586-021-03819-2",
  },
  {
    id: "jwst-2021",
    year: 2021,
    title: "Le télescope spatial James Webb est lancé",
    shortDescription:
      "Lancé le 25 décembre 2021 depuis Kourou, Webb observe dans l’infrarouge et remonte le temps jusqu’aux premières galaxies de l’Univers.",
    category: "Espace et exploration",
    status: "historical",
    sourceLabel: "NASA — Mission Webb",
    sourceUrl: "https://science.nasa.gov/mission/webb/",
  },
  {
    id: "chatgpt-2022",
    year: 2022,
    title: "L’IA conversationnelle arrive auprès du public",
    shortDescription:
      "OpenAI lance ChatGPT le 30 novembre 2022, et les grands modèles de langage deviennent vite des outils du quotidien pour des millions de personnes.",
    category: "Révolution numérique",
    status: "historical",
    sourceLabel: "OpenAI — Introducing ChatGPT",
    sourceUrl: "https://openai.com/index/chatgpt/",
  },
  {
    id: "fusion-2022",
    year: 2022,
    title: "L’ignition de la fusion en laboratoire",
    shortDescription:
      "Le 5 décembre 2022, la National Ignition Facility américaine produit plus d’énergie de fusion que l’énergie laser apportée à sa cible.",
    category: "Climat et durabilité",
    status: "historical",
    sourceLabel: "Lawrence Livermore National Laboratory",
    sourceUrl: "https://lasers.llnl.gov/science/achieving-fusion-ignition",
  },
  {
    id: "chandrayaan-2023",
    year: 2023,
    title: "Un alunissage près du pôle Sud de la Lune",
    shortDescription:
      "La mission indienne Chandrayaan-3 se pose le 23 août 2023 : le premier atterrissage en douceur près du pôle Sud lunaire.",
    category: "Espace et exploration",
    status: "historical",
    sourceLabel: "ISRO — Chandrayaan-3",
    sourceUrl: "https://www.isro.gov.in/Chandrayaan3_Details.html",
  },
  {
    id: "protein-nobel-2024",
    year: 2024,
    title: "Un prix Nobel pour le calcul des protéines",
    shortDescription:
      "David Baker, Demis Hassabis et John Jumper partagent le prix Nobel de chimie pour la conception de protéines par ordinateur et la prédiction de leur structure.",
    category: "Science et médecine",
    status: "historical",
    sourceLabel: "Prix Nobel de chimie 2024",
    sourceUrl: "https://www.nobelprize.org/prizes/chemistry/2024/summary/",
  },

  // Spéculatif : souvenirs de 2046
  {
    id: "return-2026",
    year: 2026,
    title: "Nous revenons de 2046",
    shortDescription:
      "Dans notre récit, une équipe revient d’un bref voyage en 2046. Leurs souvenirs s’effacent déjà : ils commencent à construire cette archive, au Louvre.",
    category: "Histoires humaines",
    status: "speculative",
  },
  {
    id: "hoverboard-2027",
    year: 2027,
    title: "Les planches volantes envahissent les rues",
    shortDescription:
      "Une vision : des planches à lévitation magnétique glissent à quelques centimètres au-dessus de pistes conductrices, sans roue ni bruit. Paris en équipe d’abord les quais de Seine.",
    category: "L’avenir",
    status: "speculative",
  },
  {
    id: "organs-2029",
    year: 2029,
    title: "Des organes imprimés sur mesure",
    shortDescription:
      "Une vision : des bio-imprimantes fabriquent un cœur ou un rein à partir des propres cellules du patient. Les listes d’attente pour une greffe commencent à disparaître.",
    category: "Science et médecine",
    status: "speculative",
  },
  {
    id: "whales-2031",
    year: 2031,
    title: "Nous parlons aux baleines",
    shortDescription:
      "Une vision : après des années d’écoute, une IA traduit les chants des cachalots. Pour la première fois, une autre espèce nous répond, et elle parle de la mer.",
    category: "Révolution numérique",
    status: "speculative",
  },
  {
    id: "mammoth-2033",
    year: 2033,
    title: "Le clonage ramène le mammouth",
    shortDescription:
      "Une vision : à partir d’ADN conservé dans le permafrost, un petit mammouth laineux naît en Sibérie. Le clonage passe de la science-fiction à la protection des espèces disparues.",
    category: "Science et médecine",
    status: "speculative",
  },
  {
    id: "bionic-2035",
    year: 2035,
    title: "Des mains bioniques qui ressentent",
    shortDescription:
      "Une vision : des bras artificiels reliés aux nerfs rendent le toucher. Une personne amputée sent à nouveau la chaleur d’une autre main.",
    category: "Science et médecine",
    status: "speculative",
  },
  {
    id: "elevator-2037",
    year: 2037,
    title: "L’ascenseur spatial",
    shortDescription:
      "Une vision : un câble ultrarésistant relie l’équateur à une station en orbite. On monte dans l’espace comme on prend un train de nuit, sans fusée.",
    category: "Espace et exploration",
    status: "speculative",
  },
  {
    id: "dreams-2039",
    year: 2039,
    title: "On enregistre les rêves",
    shortDescription:
      "Une vision : un bandeau léger capte l’activité du cerveau endormi et la transforme en images floues mais reconnaissables. Au réveil, on peut revoir son rêve.",
    category: "Histoires humaines",
    status: "speculative",
  },
  {
    id: "wormhole-2042",
    year: 2042,
    title: "Un premier objet traverse un trou de ver",
    shortDescription:
      "Une vision : un minuscule trou de ver, maintenu ouvert quelques secondes, fait passer une bille de cristal du Louvre à Kourou en un instant. La téléportation n’est plus un mot de roman.",
    category: "Espace et exploration",
    status: "speculative",
  },
  {
    id: "leaves-2044",
    year: 2044,
    title: "Des forêts artificielles respirent pour nous",
    shortDescription:
      "Une vision : des arbres aux feuilles photosynthétiques artificielles captent le CO₂ des villes et rendent de l’oxygène, dix fois plus vite qu’une vraie forêt.",
    category: "Climat et durabilité",
    status: "speculative",
  },
  {
    id: "museum-2046",
    year: 2046,
    title: "Le Musée de l’Humanité",
    shortDescription:
      "Ce que nous avons entrevu : une archive où chacun peut ajouter l’histoire de ce qu’il a construit. C’est le musée dont nous essayons de nous souvenir.",
    category: "L’avenir",
    status: "speculative",
  },
];
