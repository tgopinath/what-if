import type { Consequence, Inputs, Metric, ModelPlugin, SimResult } from "../contracts";
import { hasAny, readRatio, sig } from "../util";

const G0 = 9.80665; // m/s², standard gravity
const R_EARTH = 6.371e6; // m
const AU_KM = 149.6e6;
const MOON_KM = 384_400;

/**
 * Two-body orbit after the central body's gravitational parameter μ is scaled by f.
 * Start: circular orbit radius r with speed v = sqrt(μ/r).
 *  - instant change: vis-viva with μ' = fμ gives a = r·f/(2f−1). Escape when f ≤ 0.5.
 *  - gradual (adiabatic) change: angular momentum L = sqrt(μ a) is conserved, so a ∝ 1/f
 *    and the orbit stays circular.
 */
export function orbitAfter(f: number, onset: "instant" | "gradual") {
  if (onset === "gradual") {
    const a = 1 / f;
    return { escapes: false, perihelion: a, aphelion: a, semiMajor: a, periodRatio: Math.pow(a, 1.5) / Math.sqrt(f) };
  }
  if (f <= 0.5) return { escapes: true, perihelion: 1, aphelion: null as number | null, semiMajor: Infinity, periodRatio: Infinity };
  const a = f / (2 * f - 1);
  const other = 1 / (2 * f - 1); // the far (f<1) or near (f>1) apsis
  return {
    escapes: false,
    perihelion: Math.min(1, other),
    aphelion: Math.max(1, other),
    semiMajor: a,
    periodRatio: Math.sqrt(Math.pow(a, 3) / f),
  };
}

export const gravity: ModelPlugin = {
  id: "physics.gravity-scale",
  version: "1.0.0",
  title: "Changed gravity",
  summary:
    "Newtonian mechanics with surface gravity scaled by a factor. Computes how bodies, falls, the atmosphere and orbits respond, keeping physically different causes (Earth's mass vs. the gravitational constant) separate.",
  domains: ["Physics & the Universe", "Earth & Natural Phenomena", "Biology & Human Body"],
  methods: ["physics", "deterministic"],
  mode: "science",
  examples: ["What if gravity suddenly became half as strong?", "What if Earth's gravity doubled?"],
  inputs: [
    { kind: "number", key: "factor", label: "Gravity factor", help: "1 = today's gravity", min: 0.1, max: 5, step: 0.05, default: 0.5, unit: "× g", group: "Change" },
    {
      kind: "select", key: "mechanism", label: "What causes the change", group: "Change",
      options: [
        { value: "G", label: "Gravitational constant G changes", help: "Every gravitational pull in the universe changes, including the Sun's." },
        { value: "planet", label: "Only Earth's mass changes", help: "Earth's surface gravity changes; the Sun is unaffected, the Moon's orbit is." },
      ],
      default: "G",
    },
    {
      kind: "select", key: "onset", label: "How fast it changes", group: "Change",
      options: [
        { value: "instant", label: "Instantly" },
        { value: "gradual", label: "Gradually (over many orbits)" },
      ],
      default: "instant",
    },
    { kind: "number", key: "mass", label: "Person's mass", min: 20, max: 150, step: 1, default: 70, unit: "kg", group: "Reference" },
  ],
  scenarios: [
    { id: "baseline", role: "baseline", label: "As asked", description: "The change exactly as you set it.", overrides: {} },
    { id: "gradual", role: "alternative", label: "Slow change instead", description: "Same final gravity, reached slowly. Orbits widen smoothly instead of becoming eccentric.", overrides: { onset: "gradual" } },
    { id: "planet", role: "alternative", label: "Only Earth changes", description: "Earth's mass changes instead of the constant G, so the Sun's pull stays as it is.", overrides: { mechanism: "planet" } },
    { id: "unexpected", role: "unexpected", label: "Just below half", description: "At an instant drop to 45% of G, Earth is no longer bound to the Sun.", overrides: { factor: 0.45, mechanism: "G", onset: "instant" } },
  ],
  match(q) {
    return Math.min(1, hasAny(q, ["gravity", "gravitational", /\bweigh(t|ed|s)?\b/, "heavier", "lighter planet", "g-force"]) * 0.6);
  },
  extract(q) {
    const r = readRatio(q);
    const inputs: Inputs = {};
    const notes: string[] = [];
    if (r !== undefined) {
      inputs.factor = r === 0 ? 0.1 : r;
      notes.push(r === 0 ? "“No gravity” can't be simulated with these equations; using 10% as the lowest value." : `Read gravity factor ${sig(r)}× from your question.`);
    }
    if (/sudden|instant|overnight|immediately/i.test(q)) { inputs.onset = "instant"; notes.push("“Suddenly” → the change is instant."); }
    if (/gradual|slowly|over (time|years)/i.test(q)) inputs.onset = "gradual";
    if (/earth'?s (mass|gravity)|planet/i.test(q)) inputs.mechanism = "planet";
    return { inputs, notes };
  },
  run(inputs, ctx): SimResult {
    const f = inputs.factor as number;
    const mech = inputs.mechanism as "G" | "planet";
    const onset = inputs.onset as "instant" | "gradual";
    const m = inputs.mass as number;
    const g = G0 * f;

    const jump0 = 0.5; // m, typical standing vertical jump
    const v0 = Math.sqrt(2 * G0 * jump0);
    const jump = (v0 * v0) / (2 * g);
    const fall = Math.sqrt((2 * 10) / g);
    const fall0 = Math.sqrt((2 * 10) / G0);
    const vesc = Math.sqrt(2 * g * R_EARTH) / 1000;
    const vesc0 = Math.sqrt(2 * G0 * R_EARTH) / 1000;
    const H = 8.5 / f; // km, isothermal scale height H = RT/(Mg)
    const pressure = 101.325 * f; // kPa, same atmosphere mass: P = M_atm·g / A
    const pendulum = 2 * Math.PI * Math.sqrt(1 / g);
    const pendulum0 = 2 * Math.PI * Math.sqrt(1 / G0);

    const orbitBody = mech === "G" ? "Earth around the Sun" : "Moon around Earth";
    const refKm = mech === "G" ? AU_KM : MOON_KM;
    const o = orbitAfter(f, onset);

    const metrics: Metric[] = [
      { key: "g", label: "Surface gravity", value: sig(g), baseline: sig(G0), unit: "m/s²", evidence: "established", trace: { formula: "g = f × 9.807", values: { f } } },
      { key: "weight", label: `Felt weight of a ${m} kg person`, value: sig(m * f), baseline: m, unit: "kg-equivalent", evidence: "established", trace: { formula: "W = m × g ÷ 9.807", values: { m, f } } },
      { key: "jump", label: "Standing jump height", value: sig(jump), baseline: jump0, unit: "m", evidence: "conditional", trace: { formula: "h = v₀² ÷ (2g), v₀ = √(2 × 9.807 × 0.5)", values: { v0: sig(v0), g: sig(g) } } },
      { key: "fall", label: "Time to fall 10 m (no air)", value: sig(fall), baseline: sig(fall0), unit: "s", evidence: "established", trace: { formula: "t = √(2h ÷ g)", values: { h: 10, g: sig(g) } } },
      { key: "vesc", label: "Escape velocity from Earth", value: sig(vesc), baseline: sig(vesc0), unit: "km/s", evidence: "established", trace: { formula: "v = √(2gR)", values: { g: sig(g), R_km: 6371 } } },
      { key: "H", label: "Atmosphere scale height", value: sig(H), baseline: 8.5, unit: "km", evidence: "model", trace: { formula: "H = RT ÷ (Mg) ≈ 8.5 km ÷ f (isothermal)", values: { f } } },
      { key: "P", label: "Sea-level air pressure", value: sig(pressure), baseline: 101.3, unit: "kPa", evidence: "model", trace: { formula: "P = M_atm × g ÷ A (same air mass)", values: { f } } },
      { key: "pendulum", label: "1 m pendulum period", value: sig(pendulum), baseline: sig(pendulum0), unit: "s", evidence: "established", trace: { formula: "T = 2π√(L ÷ g)", values: { L: 1, g: sig(g) } } },
      {
        key: "orbit",
        label: `Orbit of the ${orbitBody}`,
        value: o.escapes ? "Unbound — escapes" : `${sig(o.perihelion * refKm)}–${sig((o.aphelion ?? 1) * refKm)} km`,
        baseline: `${refKm.toLocaleString()} km (circular)`,
        evidence: "model",
        trace: onset === "instant"
          ? { formula: "vis-viva: a = r·f ÷ (2f − 1); far apsis = r ÷ (2f − 1); unbound if f ≤ 0.5", values: { f } }
          : { formula: "adiabatic: L = √(μa) conserved ⇒ a = r ÷ f", values: { f } },
      },
    ];
    if (!o.escapes) {
      const years = o.periodRatio * (mech === "G" ? 365.25 : 27.32);
      metrics.push({
        key: "period", label: mech === "G" ? "Length of a year" : "Length of a lunar orbit",
        value: sig(years), baseline: mech === "G" ? 365.25 : 27.32, unit: "days", evidence: "model",
        trace: { formula: "T ∝ √(a³ ÷ μ), μ' = f·μ", values: { a: sig(o.semiMajor), f } },
      });
      if (mech === "G") {
        const minFlux = 1 / Math.pow(o.aphelion ?? 1, 2);
        const maxFlux = 1 / Math.pow(o.perihelion, 2);
        metrics.push({
          key: "flux", label: "Sunlight at Earth over the year", value: `${Math.round(minFlux * 100)}–${Math.round(maxFlux * 100)}%`, baseline: "100%", evidence: "model",
          trace: { formula: "S ∝ 1 ÷ d² (Sun's output unchanged)", values: { dmin: sig(o.perihelion), dmax: sig(o.aphelion ?? 1) } },
        });
      }
    }

    const sweep = Array.from({ length: 30 }, (_, i) => 0.1 + i * 0.1);
    const lower = f < 1;
    const c: Consequence[] = [
      {
        id: "body", horizon: "immediate", order: "direct", evidence: "established",
        title: lower ? "Everything feels lighter" : "Everything feels heavier",
        detail: `A ${m} kg person feels like ${sig(m * f)} kg. Objects fall ${lower ? "slower" : "faster"}: a 10 m drop takes ${sig(fall)} s instead of ${sig(fall0)} s.`,
      },
      {
        id: "air", horizon: "short", order: "direct", evidence: "model",
        title: lower ? "The atmosphere puffs up and thins at the surface" : "The atmosphere is squeezed toward the ground",
        detail: `Air pressure at sea level becomes about ${sig(pressure)} kPa (today 101 kPa) and the air thins out over ${sig(H)} km instead of 8.5 km.${lower && f < 0.6 ? " Breathing gets harder, like living at high altitude." : ""}`,
      },
      ...(mech === "G"
        ? [{
            id: "orbit", horizon: (onset === "instant" ? "immediate" : "long") as "immediate" | "long", order: "direct" as const, evidence: "model" as const,
            title: o.escapes ? "Earth leaves the Sun" : lower ? "Earth's orbit widens" : "Earth's orbit tightens",
            detail: o.escapes
              ? "When G drops to half or less in an instant, Earth's orbital speed is enough to escape. The planet drifts out of the solar system and slowly freezes."
              : `Earth's distance from the Sun now ranges ${sig(o.perihelion)}–${sig(o.aphelion ?? 1)} AU, and sunlight varies over the year accordingly.`,
          }]
        : [{
            id: "moon", horizon: "short" as const, order: "direct" as const, evidence: "model" as const,
            title: o.escapes ? "The Moon is lost" : lower ? "The Moon drifts farther away" : "The Moon swings closer",
            detail: o.escapes
              ? "With Earth's mass halved or less in an instant, the Moon is no longer bound to Earth."
              : `The Moon's distance ranges ${sig(o.perihelion * MOON_KM)}–${sig((o.aphelion ?? 1) * MOON_KM)} km, so ocean tides change in strength.`,
          }]),
      {
        id: "climate", horizon: "medium", order: "indirect", evidence: "speculative",
        title: "Weather and climate shift",
        detail: "Changed air pressure, a different atmosphere height and (if the orbit moves) different sunlight alter how heat moves around the planet. This model doesn't compute weather; the direction is plausible, the size is unknown.",
      },
      {
        id: "life", horizon: "long", order: "cascade", evidence: "speculative",
        title: lower ? "Bodies and buildings adapt to lighter loads" : "Life and structures strain under heavier loads",
        detail: lower
          ? "Over generations, bones and muscles of people living with less gravity would weaken (as seen in astronauts), and taller plants and structures become possible."
          : "Hearts must pump harder, falls become more dangerous, and tall structures need stronger materials.",
      },
    ];

    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs, seed: ctx.seed,
      headline:
        `With gravity at ${sig(f)}× today's (${mech === "G" ? "the constant G changing everywhere" : "only Earth's mass changing"}, ${onset}), a person feels like ${sig(m * f)} kg, jumps ${sig(jump)} m high and air pressure is about ${sig(pressure)} kPa. ` +
        (o.escapes ? `Most dramatically, the ${mech === "G" ? "Earth is no longer bound to the Sun" : "Moon is no longer bound to Earth"}.` : `The ${orbitBody} ${onset === "instant" ? "becomes an ellipse" : "settles into a new circle"} ${o.semiMajor > 1 ? "farther out" : "closer in"}.`),
      metrics,
      visuals: [
        {
          kind: "orbit", title: `Orbit of the ${orbitBody} after the change`, perihelion: o.perihelion, aphelion: o.aphelion, reference: 1,
          note: o.escapes ? "The new path is open (parabola or hyperbola): the body leaves." : "Dashed circle: today's orbit. Solid: after the change. Distances in units of today's radius.",
        },
        {
          kind: "line", title: "Jumping and falling across gravity strengths", xLabel: "Gravity factor (× g)", yLabel: "",
          series: [
            { key: "jump", label: "Jump height (m)", points: sweep.map((x) => ({ x: sig(x), y: sig(jump0 / x) })) },
            { key: "fall", label: "10 m fall time (s)", points: sweep.map((x) => ({ x: sig(x), y: sig(Math.sqrt(20 / (G0 * x))) })) },
          ],
          note: `Your setting: ${sig(f)}×.`,
        },
      ],
      consequences: c,
      unchanged: [
        "Length of a day (Earth's spin isn't changed by gravity's strength alone)",
        "Chemistry and how atoms behave (electromagnetic forces, not gravity, hold them together)",
        "The Sun's brightness in this model (in reality, a change in G would also change how the Sun burns — not modelled)",
      ],
      graph: {
        root: "g",
        nodes: [
          { id: "g", label: `Gravity × ${sig(f)}`, direction: lower ? -1 : 1 },
          { id: "weight", label: "Body weight", direction: lower ? -1 : 1, whatIf: "What if humans weighed half as much?" },
          { id: "air", label: "Air pressure", direction: lower ? -1 : 1, whatIf: "What if air pressure halved?" },
          { id: "orbit", label: mech === "G" ? "Earth's orbit" : "Moon's orbit", direction: 0, whatIf: mech === "G" ? "What if Earth moved farther from the Sun?" : "What if the Moon drifted away?" },
          { id: "sun", label: mech === "G" ? "Sunlight received" : "Tides", direction: lower ? -1 : 1 },
          { id: "climate", label: "Climate", direction: 0, whatIf: "What if global temperature rose 2°C?" },
          { id: "bones", label: "Bone & muscle strength", direction: lower ? -1 : 1 },
          { id: "build", label: "Possible building height", direction: lower ? 1 : -1 },
          { id: "rocket", label: "Cost of reaching space", direction: lower ? -1 : 1, whatIf: "What if launching rockets cost 10 times less?" },
        ],
        edges: [
          { from: "g", to: "weight", strength: "established" },
          { from: "g", to: "air", strength: "established" },
          { from: "g", to: "orbit", strength: "established" },
          { from: "orbit", to: "sun", strength: "established" },
          { from: "sun", to: "climate", strength: "likely" },
          { from: "air", to: "climate", strength: "likely" },
          { from: "weight", to: "bones", strength: "likely", note: "Seen in astronauts in low gravity" },
          { from: "g", to: "build", strength: "likely" },
          { from: "g", to: "rocket", strength: "established", note: "Escape velocity ∝ √g" },
        ],
      },
      insights: [
        { kind: "interpretation", title: "“Gravity got weaker” can mean two very different things", detail: "If the constant G changes, the Sun's pull changes too and Earth's orbit moves. If only Earth's mass changes, the year stays the same but the Moon moves. Switch “What causes the change” to compare." },
        { kind: "failure-point", title: "Half is a tipping point", detail: "For an instant change in G, 50% is exactly where Earth's orbital speed becomes escape speed. Just above it Earth survives on a very stretched orbit; just below it, it leaves the Sun for good." },
        { kind: "hidden-variable", title: "Speed of change matters as much as size", detail: "A slow change lets orbits widen smoothly and stay circular. The same change made suddenly makes them elliptical, with seasons driven by distance." },
        { kind: "trade-off", title: "Easier space travel, harder breathing", detail: `Escape velocity becomes ${sig(vesc)} km/s, ${lower ? "making rockets far cheaper" : "making launches harder"} — but the same change ${lower ? "thins" : "thickens"} the air at the surface.` },
      ],
      assumptions: [
        { text: "Newtonian gravity; no relativity (accurate at these scales).", evidence: "established" },
        { text: "Earth's radius and the mass of the atmosphere stay the same right after the change.", evidence: "conditional" },
        { text: "A person's leg power stays the same, so jump height follows h = v₀²/2g.", evidence: "conditional" },
        { text: "The atmosphere is treated as isothermal at 288 K for scale height.", evidence: "model" },
        { text: "Changes to how the Sun and Earth's interior behave under a new G are not modelled.", evidence: "speculative" },
      ],
      limitations: this.limitations,
      sources: [
        { label: "Vis-viva equation", citation: "Standard result of two-body orbital mechanics; e.g. Curtis, H. Orbital Mechanics for Engineering Students." },
        { label: "Adiabatic invariance of orbits", citation: "Angular momentum conservation under slowly varying central force; see Landau & Lifshitz, Mechanics, §49." },
      ],
      warnings: f <= 0.15 ? ["At very low gravity Earth would lose much of its atmosphere to space over time — not modelled here."] : [],
    };
  },
  limitations: [
    "No weather, ocean-circulation or geology model.",
    "The Sun's own response to a changed G is not modelled.",
    "Biological effects are described qualitatively only.",
  ],
};
