/** An English possessive: "Lucía's", "Kings County Adult Services'". */
export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}
