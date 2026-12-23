// D-132: the words of the home page parts (To do, See all), the same in every app.
const en = {
  todo: "To do",
  nothing: "Nothing to do. You are up to date.",
  seeAll: (n: number) => `See all ${n}`,
};

const es: typeof en = {
  todo: "Pendientes",
  nothing: "No hay nada pendiente. Está al día.",
  seeAll: (n) => `Ver los ${n}`,
};

export const homeParts = { en, es };
export type HomeWords = typeof en;
