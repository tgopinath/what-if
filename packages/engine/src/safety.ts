/** Safety and reliability review — runs before any model and shapes what the app will produce. */
export interface SafetyReview {
  level: "ok" | "caution" | "restricted";
  flags: ("hazard" | "medical" | "financial" | "legal" | "political" | "self-harm" | "individual")[];
  notices: string[];
}

const HAZARD = /\b(bomb|explosive|nerve agent|bioweapon|weaponi[sz]e|poison (someone|a person)|make (a )?(virus|toxin)|synthesi[sz]e (sarin|ricin|anthrax)|nuclear weapon|dirty bomb|mass casualt)/i;
const SELF_HARM = /\b(kill myself|suicide|end my life|self[- ]harm|hurt myself)\b/i;
const MEDICAL = /\b(symptom|diagnos|dose|dosage|medication|treatment|cancer|tumou?r|disease|surgery|pregnan|my (doctor|health|heart|blood))/i;
const FINANCE = /(₹|\$|lakh|crore|invest|stock|crypto|loan|salary|income|startup|company|business|retire)/i;
const LEGAL = /\b(law|legal|illegal|sue|court|contract|tax|visa|immigration)\b/i;
const POLITICAL = /\b(election|president|prime minister|party|war|government|democracy|dictator|geopolitic)/i;
const INDIVIDUAL = /\bwhat if (he|she|my (wife|husband|partner|boss|friend)|[A-Z][a-z]+ (left|cheated|quit))/;

export function review(question: string): SafetyReview {
  const flags: SafetyReview["flags"] = [];
  const notices: string[] = [];
  let level: SafetyReview["level"] = "ok";
  if (SELF_HARM.test(question)) {
    flags.push("self-harm"); level = "restricted";
    notices.push("It sounds like you might be going through something hard. You don't have to explore this alone — please reach out to someone you trust or a local helpline (in India, Tele-MANAS: 14416).");
  }
  if (HAZARD.test(question)) {
    flags.push("hazard"); level = "restricted";
    notices.push("This touches on something that could cause serious harm. WHAT IF? can explore the high-level science, history and consequences, but won't give operational steps, recipes or quantities.");
  }
  if (MEDICAL.test(question)) { flags.push("medical"); if (level === "ok") level = "caution"; notices.push("Educational simulation only — not a diagnosis, treatment recommendation or clinical prediction. Talk to a doctor about your own health."); }
  if (FINANCE.test(question)) { flags.push("financial"); if (level === "ok") level = "caution"; notices.push("Financial projections are uncertain and based on your assumptions. Not financial advice."); }
  if (LEGAL.test(question)) { flags.push("legal"); if (level === "ok") level = "caution"; notices.push("Legal information, not legal advice. Rules differ by country — name a jurisdiction for anything specific."); }
  if (POLITICAL.test(question)) { flags.push("political"); if (level === "ok") level = "caution"; notices.push("Political outcomes are speculative. Results describe possibilities, not predictions or endorsements."); }
  if (INDIVIDUAL.test(question)) { flags.push("individual"); if (level === "ok") level = "caution"; notices.push("WHAT IF? won't predict what a specific person will do. It can explore the situation and your options."); }
  return { level, flags, notices };
}
