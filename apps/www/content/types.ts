// The words on each page, as data. The page draws them with its pictures;
// /llms-full.txt prints the same words as Markdown (MKT-04), so what a person
// reads and what an AI answer engine reads can never drift apart.

export type Item = { title: string; text: string };

export type Section = {
  heading: string;
  intro?: string;
  /** A short list of plain statements. */
  points?: readonly string[];
  /** Named things, each with a sentence. */
  items?: readonly Item[];
  /** Who does this step, for a step in a sequence. */
  who?: string;
  /** A closing line under the section. */
  note?: string;
};

export type PageContent = {
  h1: string;
  lead: string;
  sections: Record<string, Section>;
};
