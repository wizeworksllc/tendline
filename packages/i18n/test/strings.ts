/** Every string in a words object, with its path, calling each function with sample arguments. */
export function strings(o: unknown, path = ""): [string, string][] {
  if (typeof o === "string") return [[path, o]];
  if (typeof o === "function") {
    // Sample arguments: text and numbers, else lists of text, as the words take.
    for (const sample of [(i: number) => (i % 2 ? 2 : "x"), (i: number) => (i % 2 ? 2 : ["x", "y"]), () => ["x", "y"]]) {
      try {
        return strings((o as (...a: unknown[]) => unknown)(...Array.from({ length: Math.max(1, o.length) }, (_, i) => sample(i))), path);
      } catch (e) {
        // A word that takes a list throws a TypeError when given text: try the next sample.
        if (!(e instanceof TypeError)) throw e;
      }
    }
    return [[path, "(function)"]];
  }
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}
