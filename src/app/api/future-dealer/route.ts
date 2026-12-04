import {
  OUTCOME_INFO,
  OUTCOMES,
  houseReading,
  isCard,
  museumBrief,
  sanitizeContext,
  strongestPreference,
  type FutureCardData,
} from "@/lib/futureCasino";

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
/** Override with GROQ_MODEL. */
const DEFAULT_MODEL = "openai/gpt-oss-120b";

const CARD_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Short card title naming the wheel's future, in French, e.g. 'Votre avenir — Avenir vert'." },
    vision: { type: "string", description: "In French. One or two sentences interpreting the visitor's bet and the wheel's outcome." },
    evidence: {
      type: "array",
      items: { type: "string" },
      description: "In French. Two or three short points, each grounded in one of the museum exhibits the visitor discovered (cite the year and title).",
    },
    risks: { type: "array", items: { type: "string" }, description: "In French. Two short risks of this future." },
    scenario2046: { type: "string", description: "In French. Two sentences imagining 2046 under this future. Clearly imagined, not a prediction." },
    dealerMessage: { type: "string", description: "In French. One memorable closing line from the Dealer." },
  },
  required: ["title", "vision", "evidence", "risks", "scenario2046", "dealerMessage"],
  additionalProperties: false,
} as const;

const SYSTEM = `You are the Future Dealer (« le Croupier du Futur ») of the Future Casino in the Musée de l'Humanité, an exhibition piece set under the Louvre in Paris and built for La Nuit de l'Info.
The visitor has walked through a museum of human achievements from 2006 to 2046, then bet three Memory Chips on one of four possible futures and spun a roulette wheel. Memory Chips are recovered knowledge, never money.

Write the visitor's Future Card as a JSON object with the fields title, vision, evidence (2–3 strings), risks (2 strings), scenario2046 and dealerMessage.

Language: write every field in natural, elegant French (vouvoiement: address the visitor as « vous »). Use French typography: a space before « : ; ? », guillemets « » for quotes, and the future names exactly as given in the visitor's data, in guillemets (« Avenir vert »).
Glossary (always use these words): Memory Chips = « jetons de mémoire » or « jetons » (never « puces »); an exhibit = « un souvenir » (never « exposé »); the Dealer = « le Croupier »; the wheel = « la roue ». Write « Imaginez un 2046 où… », not « Imaginez 2046 où… ».

Voice: calm, intelligent, slightly mysterious, a little provocative, human. Short sentences. No grandiose science-fiction language, no exclamation marks, no emojis.

Grounding rules:
- Historical claims must come only from the exhibits listed in the visitor's history, using their facts as given. Do not add numbers, names or dates that are not in that list.
- Exhibits marked speculative are imagined; never present them as fact.
- Everything about 2046 is imagined. Phrase the scenario as a possibility (« Imaginez… », « Peut-être… »), never as a forecast or a probability.
- The card is about the future the wheel chose (wheelOutcome), not the one the visitor bet on. The title, the risks and scenario2046 all describe the wheelOutcome future. The vision may contrast it with the visitor's bet.
- The wheel's result was random. Interpret it; do not claim it was deserved, chosen by the visitor's curiosity, or predicted.
- Make the card personal: refer to how the visitor spread their chips, whether the wheel matched their strongest bet, and which years they explored.
- Each evidence point cites one discovered exhibit (« 2007 : Le premier iPhone… »). Never write a point about an exhibit that was not discovered, and never write « aucune exposition » or similar filler.
- If the visitor discovered fewer than two exhibits, give only one evidence point for each discovered exhibit, then complete the list with a point about how the visitor bet (still one sentence). If nothing was discovered, say once, gently, that the archive still holds forty years of memories.

Length: every field must be brief enough to read in a few seconds. The vision is at most two sentences; each evidence and risk point is one sentence.`;

function respond(card: FutureCardData, source: "dealer" | "house") {
  return Response.json({ card, source }, { headers: { "Cache-Control": "no-store" } });
}

let warnedNoKey = false;

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const ctx = sanitizeContext(raw);
  if (!ctx) return Response.json({ error: "Invalid visitor context" }, { status: 400 });

  const fallback = () => respond(houseReading(ctx), "house");

  const key = process.env.GROQ_API_KEY;
  if (!key) {
    if (!warnedNoKey) console.warn("Future Dealer: GROQ_API_KEY is not set, serving the house reading.");
    warnedNoKey = true;
    return fallback();
  }
  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;

  const brief = museumBrief(ctx);
  const pref = strongestPreference(ctx.allocation);
  const visitor = {
    currentExhibition: ctx.currentYear,
    exploredYears: ctx.exploredYears,
    discoveredExhibits: brief,
    chipAllocation: Object.fromEntries(OUTCOMES.map((o) => [OUTCOME_INFO[o].name, ctx.allocation[o]])),
    strongestPreference: pref === "undecided" ? "indécis (jetons répartis à égalité ou non placés)" : OUTCOME_INFO[pref].name,
    wheelOutcome: OUTCOME_INFO[ctx.outcome].name,
    wheelOutcomeMeaning: OUTCOME_INFO[ctx.outcome].line,
  };

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model,
        temperature: 0.8,
        max_completion_tokens: 2000,
        // gpt-oss models think before answering; a little thinking is enough here
        ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        response_format: { type: "json_schema", json_schema: { name: "future_card", strict: true, schema: CARD_SCHEMA } },
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `The wheel stopped on « ${visitor.wheelOutcome} ». The card is about that future.\n\nThe visitor's history and bet, as JSON:\n${JSON.stringify(visitor, null, 2)}\n\nWrite their Future Card, in French, titled « Votre avenir — ${visitor.wheelOutcome} ».`,
          },
        ],
      }),
    });
    if (!res.ok) {
      if (res.status === 401) console.error("Future Dealer: invalid GROQ_API_KEY");
      else if (res.status === 429) console.error("Future Dealer: rate limited by Groq");
      else console.error(`Future Dealer: Groq error ${res.status}`, (await res.text()).slice(0, 300));
      return fallback();
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string | null }; finish_reason?: string }[] };
    const choice = data.choices?.[0];
    if (!choice?.message?.content || choice.finish_reason === "length") return fallback();
    const card: unknown = JSON.parse(choice.message.content);
    if (!isCard(card)) return fallback();
    // the card always names the wheel's result, whatever the model wrote
    const title = `Votre avenir — ${OUTCOME_INFO[ctx.outcome].name}`;
    return respond({ ...card, title, evidence: card.evidence.slice(0, 3), risks: card.risks.slice(0, 2) }, "dealer");
  } catch (error) {
    console.error("Future Dealer: request failed", error instanceof Error ? error.message : error);
    return fallback();
  }
}
