// D-174: the words of the step-by-step parts (the step line, Back, Next, Change), the same in every app.
const en = {
  steps: "Steps",
  stepOf: (n: number, total: number, name: string) => `Step ${n} of ${total}: ${name}`,
  stepShort: (n: number, total: number) => `Step ${n} of ${total}`,
  done: "Done",
  back: "Back",
  next: (name: string) => `Next: ${name}`,
  nextShort: "Next",
  change: "Change",
  changeWhat: (name: string) => `Change ${name.toLowerCase()}`,
  saved: (time: string) => `Saved as a draft at ${time}`,
  fixes: (n: number) => (n === 1 ? "1 thing needs a fix before you go on" : `${n} things need a fix before you go on`),
  fixesText: "Each one is marked below.",
};

const es: typeof en = {
  steps: "Pasos",
  stepOf: (n, total, name) => `Paso ${n} de ${total}: ${name}`,
  stepShort: (n, total) => `Paso ${n} de ${total}`,
  done: "Hecho",
  back: "Atrás",
  next: (name) => `Siguiente: ${name}`,
  nextShort: "Siguiente",
  change: "Cambiar",
  changeWhat: (name) => `Cambiar ${name.toLowerCase()}`,
  saved: (time) => `Guardado como borrador a las ${time}`,
  fixes: (n) => (n === 1 ? "Hay 1 cosa que corregir antes de seguir" : `Hay ${n} cosas que corregir antes de seguir`),
  fixesText: "Cada una está marcada abajo.",
};

export const wizardParts = { en, es };
export type WizardWords = typeof en;
