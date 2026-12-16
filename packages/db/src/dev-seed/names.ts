// Synthetic people for local development only. Varied names that fit the
// Central Valley and Los Angeles; none is a real client or staff member.

import type { Language, StaffRole } from "@tendline/contracts";

export const FIRST_NAMES = [
  "Adrián", "Aiyana", "Alondra", "Amrit", "Anahí", "Arman", "Ashwin", "Bao", "Brielle", "Camila", "Chue", "Dakota",
  "Damián", "Darnell", "Deja", "Elijah", "Emilio", "Esperanza", "Fatima", "Gurleen", "Hana", "Harjot", "Imani",
  "Isaiah", "Itzel", "Jasmine", "Jayden", "Joaquín", "Kai", "Kalani", "Kou", "Lucía", "Malik", "Mateo", "Mai Nou",
  "Narek", "Nevaeh", "Noor", "Pa Houa", "Rafael", "Ramón", "Rosalinda", "Samir", "Seng", "Simran", "Tobias", "Tou",
  "Valeria", "Xochitl", "Yesenia", "Zion", "Ximena", "Teo", "Ani", "Lilit", "Jovan", "Keanu", "Marisol", "Nalani",
];

export const LAST_NAMES = [
  "Alvarado", "Arakelian", "Avila", "Bautista", "Bhatia", "Brooks", "Cabrera", "Castañeda", "Cha", "Dhillon",
  "Espinoza", "Figueroa", "Gill", "Grigoryan", "Guzmán", "Her", "Hollis", "Ibarra", "Jáuregui", "Kang", "Khalsa",
  "Lara", "Lee", "Lor", "Madrigal", "Mendoza", "Moua", "Navarro", "Okafor", "Orozco", "Pacheco", "Petrosyan",
  "Quintero", "Ramírez", "Reyes", "Rosales", "Sahota", "Sandhu", "Serrano", "Tamayo", "Thao", "Toledo", "Underwood",
  "Valdez", "Vang", "Villanueva", "Washington", "Xiong", "Yang", "Zamora", "Zepeda", "Delgado", "Fonseca",
];

export const STAFF_NAMES = [
  "Renata Alvarez", "Daniela Ortiz", "Marcus Bell", "Priya Natarajan", "Lena Ochoa", "Tomás Herrera", "Kayla Whitfield",
  "Nhia Vue", "Gabriel Sotelo", "Harpreet Mann", "Alyssa Kimura", "Jerome Batiste", "Sofía Cárdenas", "Vartan Avetisyan",
  "Celeste Romero", "Owen Pritchard",
];

/** How often each language comes up among made-up clients, by language code. */
export const CLIENT_LANGUAGE_WEIGHTS: [Language, number][] = [
  ["en", 62], ["es", 26], ["hmn", 5], ["pa", 4], ["hy", 3],
];

/** Cities by county, with a ZIP code in each. */
export const CITIES: Record<string, [string, string][]> = {
  Fresno: [["Fresno", "93722"], ["Clovis", "93611"], ["Sanger", "93657"], ["Reedley", "93654"]],
  Kings: [["Hanford", "93230"], ["Lemoore", "93245"], ["Corcoran", "93212"]],
  Madera: [["Madera", "93637"], ["Chowchilla", "93610"]],
  Mariposa: [["Mariposa", "95338"]],
  Merced: [["Merced", "95340"], ["Atwater", "95301"], ["Los Banos", "93635"]],
  Tulare: [["Visalia", "93291"], ["Tulare", "93274"], ["Porterville", "93257"], ["Dinuba", "93618"]],
  Kern: [["Bakersfield", "93306"], ["Delano", "93215"], ["Shafter", "93263"], ["Arvin", "93203"]],
  Inyo: [["Bishop", "93514"]],
  Mono: [["Mammoth Lakes", "93546"]],
  "Los Angeles (north)": [["Lancaster", "93534"], ["Palmdale", "93550"], ["Van Nuys", "91405"], ["Santa Clarita", "91350"]],
  "Los Angeles (east)": [["Whittier", "90602"], ["Montebello", "90640"], ["El Monte", "91731"], ["Alhambra", "91801"]],
};

export const STREETS = [
  "N Blackstone Ave", "E Shields Ave", "W Main St", "S Mooney Blvd", "Olive Ave", "Willow Ave", "E Tulare Ave",
  "Ming Ave", "Chester Ave", "Panama Ln", "W Avenue J", "Sierra Hwy", "Whittier Blvd", "Garfield Ave", "Grove Ave",
  "N Cedar Ave", "Kings River Rd", "Lacey Blvd", "Yosemite Pkwy", "G St",
];

/** The Owner the browser tests sign in as (tests/e2e/src/places.ts). */
export const OWNER_LOGIN = STAFF_NAMES[0]!;
/** The consultant the browser tests sign in as in the consultant app. */
export const FIELD_LOGIN = STAFF_NAMES[7]!;
/** A consultant whose My training has a course in each state: not started, part done and finished. */
export const TRAINING_LOGIN = STAFF_NAMES[6]!;
/** The consultant the page review signs in as (docs/05-delivery/page-review-guide.md): a facility session today. */
export const REVIEW_LOGIN = STAFF_NAMES[6]!;

/**
 * The made-up contacts dev-logins lets into the portal: a parent (the browser
 * tests' family login) and a facility's house manager with several residents.
 */
export const PORTAL_FAMILY_EMAIL = "family.alvarado@example.test";
export const portalFacilityContact = { name: "Imani Okafor", email: "imani.okafor@facility.example.test", detail: "House manager" } as const;
/**
 * PLAT-10: the agency's own testers on dev (testers.ts), two for each role. Two-step sign-in ties an
 * account to one phone, so each tester needs a sign-in of their own. Consultants report to the tester
 * BCBA at the same place in the list: the first and third to the first BCBA, the second and fourth to
 * the second.
 */
export const TESTER_STAFF: { name: string; roles: StaffRole[]; title: string }[] = [
  { name: "Monique Ferris", roles: ["owner"], title: "Owner" },
  { name: "Davit Sargsyan", roles: ["owner"], title: "Owner" },
  { name: "Lorena Quiroz", roles: ["operations"], title: "Operations manager" },
  { name: "Bryce Halvorsen", roles: ["operations"], title: "Operations manager" },
  { name: "Thuy Pham", roles: ["billing"], title: "Billing specialist" },
  { name: "Andre Coleman", roles: ["billing"], title: "Billing specialist" },
  { name: "Rebecca Lindqvist", roles: ["bcba"], title: "BCBA supervisor" },
  { name: "Arturo Becerra", roles: ["bcba"], title: "BCBA supervisor" },
  { name: "Destiny Okoro", roles: ["consultant"], title: "Behavior consultant" },
  { name: "Pao Chang", roles: ["consultant"], title: "Behavior consultant" },
  { name: "Isaiah Wren", roles: ["consultant", "crisis"], title: "Behavior consultant" },
  { name: "Mariela Pineda", roles: ["consultant", "crisis"], title: "Behavior consultant" },
];
/** PLAT-10: two tester parents, one on a client of each of the first two tester consultants. */
export const TESTER_PARENTS = [
  { name: "Teresa Molina", email: "teresa.molina@example.test" },
  { name: "Kevin Tran", email: "kevin.tran@example.test" },
] as const;
/** PLAT-10: two tester house managers, each at a home of their own. */
export const TESTER_HOUSE_MANAGERS = [
  { name: "Gloria Benítez", email: "gloria.benitez@facility.example.test", detail: "House manager" },
  { name: "Samuel Ortega", email: "samuel.ortega@facility.example.test", detail: "House manager" },
] as const;
/** Everyone dev-logins lets into the portal: the browser tests' two, then the testers. */
export const DEV_PORTAL_EMAILS = [
  PORTAL_FAMILY_EMAIL,
  portalFacilityContact.email,
  ...TESTER_PARENTS.map((p) => p.email),
  ...TESTER_HOUSE_MANAGERS.map((p) => p.email),
] as const;
/** PORTAL-04: the staff at the house manager's home, for her shift roster and staff training. No portal sign-in. */
export const portalHouseStaff = [
  { name: "Darnell Brooks", email: "darnell.brooks@facility.example.test" },
  { name: "Itzel Navarro", email: "itzel.navarro@facility.example.test" },
  { name: "Kou Xiong", email: "kou.xiong@facility.example.test" },
  { name: "Rosalinda Ibarra", email: "rosalinda.ibarra@facility.example.test" },
] as const;
