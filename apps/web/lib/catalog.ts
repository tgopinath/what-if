import { DOMAIN_LEXICON, plugins } from "@whatif/engine";

export const DOMAIN_LEXICON_NAMES = Object.keys(DOMAIN_LEXICON);

/** Which registered models cover a domain. */
export function catalogFor(domain: string) {
  return plugins().filter((p) => p.domains.includes(domain)).map((p) => p.title);
}
