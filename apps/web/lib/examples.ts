/** Example questions shown across Home, Explore and Discover. `model` says which engine answers it. */
export const EXAMPLES: { q: string; domain: string; kind: "Physics" | "Population" | "Monte Carlo" | "Ecology" | "Climate" | "Decision" | "Counterfactual" | "Open" }[] = [
  { q: "What if gravity suddenly became half as strong?", domain: "Physics & the Universe", kind: "Physics" },
  { q: "What if humans could live for 200 years?", domain: "Biology & Human Body", kind: "Population" },
  { q: "What if I started a company with ₹1 lakh?", domain: "Business & Entrepreneurship", kind: "Monte Carlo" },
  { q: "What if I planted one million trees?", domain: "Environment & Ecology", kind: "Ecology" },
  { q: "What if every country switched to renewable energy?", domain: "Energy & Resources", kind: "Climate" },
  { q: "What if I chose a different career?", domain: "Personal Life & Decisions", kind: "Decision" },
  { q: "What if dinosaurs never became extinct?", domain: "History & Alternative History", kind: "Counterfactual" },
  { q: "What if the printing press had been invented 400 years earlier?", domain: "History & Alternative History", kind: "Counterfactual" },
  { q: "What if Earth's gravity doubled?", domain: "Earth & Natural Phenomena", kind: "Physics" },
  { q: "What if every family had only one child?", domain: "Humanity & Society", kind: "Population" },
  { q: "What if I opened a café with ₹10 lakh?", domain: "Business & Entrepreneurship", kind: "Monte Carlo" },
  { q: "What if I moved to Japan for work?", domain: "Personal Life & Decisions", kind: "Decision" },
  { q: "What if humans could photosynthesize?", domain: "Biology & Human Body", kind: "Open" },
  { q: "What if the internet disappeared for one month?", domain: "Technology & Artificial Intelligence", kind: "Open" },
];
