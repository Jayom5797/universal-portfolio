/**
 * Keeps text that came from outside (a résumé, a data file, a GitHub description, the person's own notes) from closing the
 * tag it is wrapped in. The opening "<" of any tag name the prompts use becomes a look-alike, so the text stays readable but
 * can no longer end its own fence and pose as an instruction.
 */
export const neutralize = (s: string): string =>
  s.replace(/<\/?(?:untrusted_document|untrusted_data|text|context|skills|details|existing|wishes|section)\b/gi, (m) => m.replace("<", "\u2039"));