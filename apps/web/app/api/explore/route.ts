import { NextResponse } from "next/server";
import { review } from "@whatif/engine";

/**
 * AI qualitative explorer. Runs only on the server (the API key never reaches the client).
 * Uses OpenAI Structured Outputs so the model must return the engine's own qualitative shape.
 * It never produces numbers: numbers come only from validated plugins.
 */
const EV = ["established", "evidence", "conditional", "speculative", "fictional"];
const str = { type: "string" };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["headline", "consequences", "unchanged", "graph", "insights", "assumptions"],
  properties: {
    headline: str,
    consequences: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["id", "horizon", "order", "title", "detail", "evidence"],
        properties: { id: str, horizon: { enum: ["immediate", "short", "medium", "long"] }, order: { enum: ["direct", "indirect", "cascade", "unintended"] }, title: str, detail: str, evidence: { enum: EV } },
      },
    },
    unchanged: { type: "array", items: str },
    graph: {
      type: "object", additionalProperties: false, required: ["root", "nodes", "edges"],
      properties: {
        root: str,
        nodes: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "label", "direction", "whatIf"], properties: { id: str, label: str, direction: { enum: [-1, 0, 1] }, whatIf: str } } },
        edges: { type: "array", items: { type: "object", additionalProperties: false, required: ["from", "to", "strength"], properties: { from: str, to: str, strength: { enum: ["established", "likely", "speculative"] } } } },
      },
    },
    insights: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["kind", "title", "detail"], properties: { kind: { enum: ["hidden-variable", "dependency", "trade-off", "assumption", "failure-point", "rare", "interpretation"] }, title: str, detail: str } },
    },
    assumptions: { type: "array", items: { type: "object", additionalProperties: false, required: ["text", "evidence"], properties: { text: str, evidence: { enum: EV } } } },
  },
};

const SYSTEM = `You are the qualitative exploration module of WHAT IF?, a possibility simulator.
Explore the user's hypothetical with careful, neutral reasoning.
Rules:
- Never give numerical estimates, probabilities, dates you are unsure of, or invented sources. Qualitative only.
- Label every consequence and assumption with an honest evidence level. Use "established" only for well-known science or history; most hypothetical outcomes are "speculative" or "conditional"; premises that aren't physically real are "fictional".
- State the key assumption you make (e.g. sudden vs gradual change). Don't mix physically different scenarios.
- Separate historical fact from counterfactual speculation.
- Give 6–9 consequences spread over the four horizons, at least one indirect, one cascade and one unintended.
- Graph: the root node is the change itself; 6–9 nodes; every edge references existing node ids; whatIf is a short follow-up question starting "What if" (empty string for the root).
- 3–4 insights that add genuine value: hidden variables, overlooked dependencies, trade-offs, failure points.
- Never give operational instructions for anything dangerous. Medical, legal and financial topics are educational only.
- Plain, short sentences.`;

export async function GET() {
  return NextResponse.json({ configured: !!process.env.OPENAI_API_KEY });
}

export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return NextResponse.json({ error: "AI exploration isn't configured on this server." }, { status: 503 });
  const { question, domains } = (await req.json()) as { question?: string; domains?: string[] };
  if (!question || question.length > 500) return NextResponse.json({ error: "Ask a question under 500 characters." }, { status: 400 });
  const safety = review(question);
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      messages: [
        { role: "system", content: SYSTEM + (safety.level === "restricted" ? "\nThis question touches a hazardous or sensitive area: keep to high-level history, ethics and consequences only." : "") },
        { role: "user", content: `Question: ${question}\nDomains detected: ${(domains ?? []).join(", ")}` },
      ],
      response_format: { type: "json_schema", json_schema: { name: "qualitative_exploration", strict: true, schema: SCHEMA } },
    }),
  });
  if (!res.ok) return NextResponse.json({ error: `The AI service returned ${res.status}.` }, { status: 502 });
  const data = await res.json();
  const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
  // Keep the graph consistent even if the model slips.
  const ids = new Set((parsed.graph?.nodes ?? []).map((n: { id: string }) => n.id));
  parsed.graph.edges = (parsed.graph?.edges ?? []).filter((e: { from: string; to: string }) => ids.has(e.from) && ids.has(e.to));
  parsed.graph.nodes = parsed.graph.nodes.map((n: { whatIf: string }) => ({ ...n, whatIf: n.whatIf || undefined }));
  return NextResponse.json({ result: parsed });
}
