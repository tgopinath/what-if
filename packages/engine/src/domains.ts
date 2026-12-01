/**
 * Discovery categories — not limits. `classify` returns every domain that
 * matches; when none does, it names a new emergent domain from the question.
 */
export const DOMAIN_LEXICON: Record<string, (string | RegExp)[]> = {
  "Physics & the Universe": ["gravity", "light", "speed of light", "time travel", "black hole", "quantum", "relativity", "dimension", "galaxy", "star", "asteroid", "energy", "matter", "physics", /\brotat/],
  "Earth & Natural Phenomena": ["earth", "climate", "earthquake", "volcano", "tsunami", "flood", "drought", "ocean", "weather", "atmosphere", "ice age", "sea level", "magnetic field", "planet"],
  "Biology & Human Body": ["human", "body", "evolution", "gene", "dna", "aging", "ageing", "live for", "lifespan", "brain", "memory", "sleep", "photosynth", "immune", "species", "dinosaur", "animal"],
  "Technology & Artificial Intelligence": ["ai", "artificial intelligence", "robot", "computer", "internet", "software", "automation", "virtual reality", "brain-computer", "technology", "app", "smartphone"],
  "Humanity & Society": ["society", "everyone", "people", "population", "city", "cities", "migration", "culture", "language", "education", "community", "inequality", "family"],
  "Economics & Global Finance": ["economy", "money", "inflation", "currency", "price", "prices", "trade", "jobs", "employment", "wealth", "recession", "₹", "$", "lakh", "crore", "income", "salary"],
  "Government & Geopolitics": ["government", "country", "countries", "policy", "law", "nation", "war", "election", "un ", "treaty"],
  "Business & Entrepreneurship": ["company", "startup", "business", "product", "customers", "market", "café", "cafe", "shop", "launch", "hire"],
  "Personal Life & Decisions": [/\bi\b/, /\bmy\b/, "career", "move to", "moved to", "quit", "habit", "retire", "relationship", "fitness"],
  "Agriculture & Food Systems": ["farm", "crop", "tree", "plant", "irrigation", "soil", "food", "hydroponic", "greenhouse", "livestock", "solar drying"],
  "Architecture & Engineering": ["build", "house", "bridge", "road", "tunnel", "building", "underwater", "construction", "engineer"],
  "Environment & Ecology": ["forest", "tree", "biodiversity", "carbon", "pollution", "wildlife", "renewable", "waste", "ecosystem", "emission"],
  "History & Alternative History": ["history", "historical", "empire", "civilization", "civilisation", "ancient", "medieval", "century", "invented earlier", "years earlier", "extinct", "printing press"],
  "Space & Future Civilization": ["mars", "moon", "space", "orbit", "interstellar", "terraform", "colony", "settlement", "rocket"],
  "Mathematics & Logic": ["math", "probability", "prime", "number", "geometry", "algorithm", "game theory", "infinity"],
  "Sports & Human Performance": ["sport", "athlete", "olympic", "football", "cricket", "marathon", "training", "tournament"],
  "Education & Knowledge": ["school", "learn", "university", "teacher", "study", "degree", "classroom"],
  "Transportation & Mobility": ["car", "vehicle", "electric vehicle", "traffic", "train", "hyperloop", "flying", "aviation", "shipping", "transport"],
  "Energy & Resources": ["solar", "wind", "nuclear", "fusion", "hydrogen", "battery", "grid", "oil", "coal", "fuel", "renewable"],
  "Fiction & Imagination": ["magic", "dragon", "superpower", "superhuman", "fictional", "fantasy", "wizard", "alien", "invisible", "teleport", "unicorn"],
  "Law, Ethics & Philosophy": ["ethic", "moral", "legal", "justice", "privacy", "freedom", "philosoph", "right to"],
  "Food, Materials & Chemistry": ["chemical", "material", "recipe", "cooking", "plastic", "metal", "reaction", "recycl"],
  "Healthcare & Medical Science": ["disease", "health", "hospital", "vaccine", "medicine", "pandemic", "cancer", "doctor", "medical"],
};

const STOP = new Set(["what", "if", "the", "a", "an", "i", "my", "we", "our", "could", "would", "should", "every", "all", "became", "become", "suddenly", "were", "was", "had", "have", "has", "did", "do", "does", "to", "of", "in", "on", "for", "and", "or", "with", "into", "is", "are", "be", "been", "never", "no", "one", "only", "per", "it", "its", "their", "them", "they", "you", "your", "there", "this", "that", "than", "as", "at", "by", "from", "can", "will", "just", "how", "much", "many", "more", "less"]);

export function classify(question: string): { domains: string[]; emergent?: string } {
  const t = ` ${question.toLowerCase()} `;
  const scored = Object.entries(DOMAIN_LEXICON)
    .map(([d, words]) => ({ d, n: words.filter((w) => (typeof w === "string" ? t.includes(w.length <= 3 ? ` ${w} ` : w) : w.test(t))).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  if (scored.length) return { domains: scored.slice(0, 5).map((x) => x.d) };
  const words = question.toLowerCase().replace(/[^a-z\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
  const key = words.sort((a, b) => b.length - a.length)[0];
  const emergent = key ? `${key[0].toUpperCase()}${key.slice(1)} (new domain)` : "Open exploration (new domain)";
  return { domains: [emergent], emergent };
}
