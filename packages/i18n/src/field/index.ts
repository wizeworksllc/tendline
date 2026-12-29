// The consultant app's words, English and Spanish (VISIT-11). One file per
// part of the app; each part's Spanish is typed against its English, so a
// missing or extra word fails the typecheck. Value lists (statuses, services,
// roles) come from terms(); dates, times and amounts from fieldFormat().
import type { Lang } from "../index.ts";
import { checkin } from "./checkin.ts";
import { checkout } from "./checkout.ts";
import { clients } from "./clients.ts";
import { frame } from "./frame.ts";
import { library } from "./library.ts";
import { crisis } from "./crisis.ts";
import { note } from "./note.ts";
import { notes } from "./notes.ts";
import { submit } from "./submit.ts";
import { notices } from "./notices.ts";
import { outbox } from "./outbox.ts";
import { plan } from "./plan.ts";
import { questions } from "./questions.ts";
import { incidents } from "./incidents.ts";
import { chat } from "../staff/chat.ts";
import { session } from "./session.ts";
import { supervision } from "./supervision.ts";
import { tasks } from "./tasks.ts";
import { training } from "./training.ts";
import { visit } from "./visit.ts";
import { work } from "./work.ts";
import { people } from "../staff/people.ts";
import { indexToolbar } from "../index-toolbar.ts";
import { homeParts } from "../home-parts.ts";
import { todayBoardWords } from "../today-board.ts";

const pick = (lang: Lang) => ({
  ...frame[lang],
  visit: visit[lang],
  checkin: checkin[lang],
  checkout: checkout[lang],
  note: note[lang],
  /** VISIT-24, VISIT-25: the person's own notes, a note with no visit, addenda. */
  notes: notes[lang],
  /** D-128: Submit visit, the service log. */
  submit: submit[lang],
  session: session[lang],
  outbox: outbox[lang],
  crisis: crisis[lang],
  training: training[lang],
  notices: notices[lang],
  library: library[lang],
  clients: clients[lang],
  plan: plan[lang],
  tasks: tasks[lang],
  questions: questions[lang],
  incidents: incidents[lang],
  supervision: supervision[lang],
  /** Team messages (MSG-01 to MSG-04): the same words as the staff app. */
  chat: chat[lang],
  /** Schedule, service logs, places, mileage and settings (D-91, D-128). */
  ...work[lang],
  /** STAFF-05 to STAFF-07: own documents and steps, and the directory: the same words as the staff app. */
  people: people[lang],
  /** D-131: the index page toolbar's filters, the same on every list and app. */
  index: indexToolbar[lang],
  /** D-132: the home page parts (To do, See all), the same on every home and app. Today's own words are `home`. */
  homeParts: homeParts[lang],
  /** D-173: Today's numbers. */
  board: todayBoardWords(lang),
});

export type FieldWords = ReturnType<typeof pick>;

const all: Record<Lang, FieldWords> = { en: pick("en"), es: pick("es") };

/** Every consultant-app word in `lang`. */
export const fieldWords = (lang: Lang): FieldWords => all[lang];

export { fieldFormat, type FieldFormat } from "./format.ts";
