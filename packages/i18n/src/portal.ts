// The family and facility portal's words, English and Spanish (PORTAL-01 to
// PORTAL-03). Plain words for parents and house staff: short sentences, no
// clinical terms. The agency's name and phone numbers come from its settings.
import { possessive } from "./possessive.ts";
import { callForHelpWords, planVersion, type CallForHelpWords } from "./call-for-help.ts";
import type { ContentKind, DocumentType, GoalMethod, HouseTrainingState, PortalShiftView, PortalTeamRole, TitleForm, VisitLocation, VisitRole } from "@tendline/contracts";
import { homeParts, type HomeWords } from "./home-parts.ts";
import type { Lang } from "./index.ts";

export interface PortalWords {
  /** The link to the other language, in that language. */
  otherLanguage: string;
  poweredBy: string;
  mainNav: string;
  /** Under the person's name in the sidebar: who they are to the agency. */
  roleFamily: string;
  roleFacility: string;
  home: string;
  documents: string;
  /** PORTAL-04: a house manager's place for the shift roster. */
  shifts: string;
  help: string;
  back: string;

  /** Sign-in */
  signInTitle: string;
  signInLede: (agency: string) => string;
  email: string;
  emailMissing: string;
  emailBad: string;
  sendCode: string;
  codeTitle: string;
  codeLede: (email: string, minutes: number) => string;
  codeLabel: string;
  badCode: string;
  newCode: string;
  codeSent: string;
  otherEmail: string;
  /** PORTAL-01: a code by text, where the agency has a sender. */
  textInstead: string;
  emailInstead: string;
  phone: string;
  phoneMissing: string;
  phoneBad: string;
  textLede: (agency: string) => string;
  codeLedeText: (phone: string, minutes: number) => string;
  otherPhone: string;
  noPassword: string;
  notHere: (agency: string) => string;
  tooMany: string;
  failed: string;
  signedOut: string;
  ended: (agency: string) => string;
  /** The sign-in page's side panel on a computer. */
  noPasswordTitle: string;
  noPasswordBody: string;
  helpNow: string;
  helpNowBody: string;
  /** "Crisis line (559) 555-0100": on sign-in, and the sidebar card's spoken name. */
  crisisLine: (phone: string) => string;
  /** The sidebar's crisis card from 1024 px: "Crisis line", the number, then "Any time, day or night". */
  crisisTitle: string;
  crisisWhen: string;

  /** Home */
  /** D-132: the shared home parts' words (To do, See all), the same in every app. */
  homeParts: HomeWords;
  /** Read out while Home's panels load. */
  homeLoading: string;
  signedInFor: string;
  callCrisis: string;
  crisisAnyTime: string;
  /** PORTAL-02: a facility's crisis card on a computer. */
  happeningNow: string;
  /** The visible label; callNumber names the number for a screen reader. */
  callNow: string;
  callNumber: (phone: string) => string;
  happeningNowHelp: string;
  signThe: (title: string) => string;
  /** "Requested by Renata Alvarez on March 1", or "Sent March 1" when no BCBA is named. */
  requestedBy: (name: string | null, date: string) => string;
  /** PORTAL-03: the day staff asked them to sign by. */
  signByAsk: (name: string | null, date: string) => string;
  nextVisit: string;
  today: string;
  nextVisits: string;
  plansInUse: string;
  noVisit: string;
  cantMakeIt: string;
  recentVisits: string;
  noRecentVisits: string;
  colDate: string;
  colWho: string;
  colLength: string;
  /** "1h 12m": how long a visit lasted. */
  visitLength: (minutes: number) => string;
  yourTeam: string;
  /** A team member's role, in the form of the title they chose (Spanish has "consultor", "consultora" and "especialista"). */
  teamRole: (role: PortalTeamRole, form: TitleForm) => string;
  /** "Sofía Cárdenas, behavior consultant", in the form of the title they chose. */
  with: (name: string, role: VisitRole, form: TitleForm) => string;
  /** PORTAL-02: where the next visit is, after who comes: "· at home". */
  visitPlace: Record<VisitLocation, string>;
  /** Facility home */
  residents: (agency: string) => string;
  noPlanYet: string;
  readUpdate: string;
  /** A resident's other plans in use, after the first one's name: "+1 more". */
  morePlans: (n: number) => string;
  /** Column names of the residents table on a computer. */
  colResident: string;
  colPlan: string;
  colNextVisit: string;
  notBooked: string;
  /** A resident's next visit on a phone: "Next visit: Thu, December 17 · 10:45 AM". */
  visitOn: (when: string) => string;
  /** Under the greeting: "Sunrise Group Home · 5 residents"; "4 homes" when there are more than three. */
  residentCount: (n: number) => string;
  homesCount: (n: number) => string;
  /** Under the residents list: who else sees it. */
  facilityNote: string;
  /** PORTAL-04: a house manager's view of the facility staff's training. */
  houseManagerNote: string;
  staffTraining: string;
  staffTrainingNote: string;
  /** The staff section's heading on Training, and Home's way there. */
  yourStaff: string;
  /** PORTAL-04: a house manager's own courses, above her staff's (D-105). */
  yourCourses: string;
  seeStaffTraining: string;
  /** PORTAL-04: the house manager's shift roster. */
  onShiftTitle: string;
  noOneOnShift: string;
  until: (time: string) => string;
  seeRoster: string;
  rosterTitle: string;
  rosterNote: string;
  /** One line beside the week: "On shift now: Kou Xiong until 3:00 PM and Lia Moss until 11:00 PM". */
  onNowLine: (who: string) => string;
  /** The button on the roster and on the form; the form's page title is addShiftTitle. */
  addShift: string;
  addShiftTitle: string;
  noShifts: string;
  /** PORTAL-04: one shift, opened from the roster. */
  shiftTitle: string;
  changeShiftTitle: string;
  changeShift: string;
  removeShift: string;
  /** D-131: Remove in the shift's More menu: a confirm follows. */
  removeShiftMenu: string;
  /** D-131: the icon button that holds a record's rare actions. */
  more: string;
  keepShift: string;
  /** PORTAL-04: the Add shift and Change shift dialog. Closing it with something typed asks first, inside the dialog. */
  cancel: string;
  /** The X at the dialog's top right, for a screen reader. */
  closeDialog: string;
  discardAsk: string;
  discard: string;
  keepEditing: string;
  removingShift: string;
  removeShiftTitle: string;
  shiftOff: string;
  nothingElse: string;
  undoNote: string;
  shiftAdded: string;
  shiftSaved: string;
  shiftRemoved: string;
  shiftBack: string;
  undo: string;
  shiftSaveFailed: string;
  shiftRemoveFailed: string;
  /** A shift as a screen reader names it: "Kou Xiong, Mon, December 14, 7:00 AM to 3:00 PM". */
  shiftName: (name: string, day: string, from: string, to: string) => string;
  /** The roster's view switch (Month, Week, Day, List), its name, and the arrows that step by each view's unit. */
  shiftView: Record<PortalShiftView, string>;
  shiftViewLabel: string;
  shiftEarlier: Record<PortalShiftView, string>;
  shiftLater: Record<PortalShiftView, string>;
  /** Month: a day's shifts past the first three; a phone's day cell, read aloud. */
  moreShifts: (n: number) => string;
  shiftCount: (n: number) => string;
  monthTable: (month: string) => string;
  weekTable: (week: string) => string;
  /** Day: nothing on it; the timeline's name and what its line marks. */
  noShiftsOn: (day: string) => string;
  noShiftsText: string;
  dayTimeline: string;
  timelineNow: (time: string) => string;
  /** Day: a night shift from the day before that runs into this one, marked "From Sun". */
  fromDay: (day: string) => string;
  /** List: the month's shifts, a search by name, and its columns. */
  listCount: (n: number, month: string) => string;
  listSearch: string;
  noShiftsIn: (month: string) => string;
  noShiftMatch: (q: string) => string;
  colShiftTime: string;
  pagerShowing: (range: string, total: number) => string;
  pagerPages: string;
  shiftPerson: string;
  choosePerson: string;
  personMissing: string;
  /** Add a shift: the line under the title, and where the shift ends, live as the times change. */
  addShiftLede: (place: string) => string;
  addShiftLedeMany: string;
  changeShiftLede: string;
  shiftEnds: (when: string) => string;
  shiftFacility: string;
  shiftDay: string;
  /** An empty calendar date field. */
  pickDate: string;
  shiftStart: string;
  shiftEnd: string;
  saveShift: string;
  shiftFailed: string;
  noPeople: string;
  nextDay: string;
  staffFinished: (done: number, total: number, course: string) => string;
  /** D-132: a course's row on Home, under its title. */
  staffDone: (done: number, total: number) => string;
  seeWho: string;
  colStaff: string;
  colLastIn: string;
  trainingState: Record<HouseTrainingState, string>;
  notAssigned: string;
  neverIn: string;
  lastIn: (day: string) => string;
  noStaffCourses: string;
  allSigned: string;

  /** Documents */
  documentsLede: string;
  noDocuments: string;
  toSign: string;
  /** After the count on Documents, for a screen reader: "1 to sign". */
  toSignCount: string;
  waiting: string;
  final: string;
  file: string;
  sentOn: (date: string) => string;
  finalOn: (date: string) => string;
  sharedOn: (date: string) => string;
  opensFile: string;
  /** P04: the name a screen reader hears for a file's open control. */
  openFile: (title: string) => string;
  /** P04: a shared file's type, as a family knows it. */
  fileType: Record<DocumentType, string>;
  /** Column names of the documents table on a tablet or computer. */
  colDocument: string;
  colFor: string;
  /** PORTAL-02: the family's plans in use as a table from 1024 px: Plan, Version, In use since; and the link to the rest. */
  colVersion: string;
  colInUseSince: string;
  allDocuments: string;
  opensPlan: string;
  colDetails: string;
  colStatus: string;
  /** PORTAL-02: the search above the documents, over each title and who it is for. */
  documentSearch: string;
  noDocumentMatch: (q: string) => string;

  /** A plan */
  version: (n: number) => string;
  /** P05: the call card on a crisis plan, in the consultant app's words. */
  callHelp: CallForHelpWords;
  /** P05: a contact row that names the person reading ("Guardian · you"). */
  youMark: (label: string) => string;
  sentBy: (date: string, name: string | null) => string;
  finalSince: (date: string) => string;
  changedFrom: (n: number) => string;
  /** In "What changed": a list item that is new or gone, or a section whose words changed. */
  added: string;
  removed: string;
  reworded: string;
  /** The mark on a changed section in the whole plan. */
  changedMark: string;
  /** The mark on an item or step added in this version. */
  newIn: (version: number) => string;
  /** "Being rushed in the morning and 4 more". */
  andMore: (first: string, more: number) => string;
  noChanges: string;
  inThisPlan: string;
  readWhole: string;
  wholePlan: string;
  empty: string;
  steps: (n: number) => string;
  stepDo: string;
  stepSay: string;
  whoSigns: string;
  you: string;
  signedOn: (date: string) => string;
  notSigned: string;
  reviewAndSign: string;
  signedThanks: string;
  /** PORTAL-02: download the plan as a PDF. */
  pdf: string;
  pdfLabel: (title: string, version: number) => string;
  signedThanksBody: string;
  /** PORTAL-03: ask for a change instead of signing. */
  askChange: string;
  askChangeTitle: string;
  askChangeText: string;
  changeTitle: (title: string) => string;
  changeLabel: string;
  changeHint: string;
  changeMissing: string;
  sendChange: string;
  changeFailed: string;
  changeSent: string;
  changeSentBody: string;
  youAsked: (day: string) => string;
  youAskedBody: string;

  /** Signing */
  signTitle: (title: string) => string;
  signAgree: (client: string) => string;
  /** P06: version 1 has nothing that changed, so they read the whole plan. */
  readIt: string;
  /** P06: version 2 and later. */
  readItChanged: string;
  /** P06: opens the plan in a new tab from the sign page. */
  openPlan: string;
  /** P06: the short list of changed sections on a phone. */
  whatChanged: string;
  readItMissing: string;
  fullName: string;
  fullNameMissing: string;
  signHere: string;
  /** The pad's label on a computer, where a mouse is likelier than a finger. */
  signHereWide: string;
  signHereHint: string;
  agreeTitle: string;
  changesTitle: string;
  signMissing: string;
  clear: string;
  /** PORTAL-03: for someone who cannot draw a signature. */
  typeInstead: string;
  drawInstead: string;
  /** Shown where the pad was: the typed name is the signature. */
  typedSignature: string;
  typedSignatureEmpty: string;
  keptNote: string;
  /** D-131: the sign page's last section: the tick, the name and the signature. */
  signSection: string;
  sign: string;

  /** Goals (GOAL-06, D-87): a family's place for each goal and the value from each visit. */
  goals: string;
  goalsLede: string;
  /** One line on how to read a chart, above the goals. */
  /** GOAL-06: the key above the charts: its title, then what a dot, the dashed line and a dotted line mean. */
  goalsKeyTitle: string;
  goalsKeyDot: string;
  goalsKeyTarget: string;
  goalsKeyChange: string;
  noGoals: string;
  noGoalsText: string;
  goalMeasure: string;
  goalMethod: string;
  /** GOAL-06: how a value is counted, in a family's words. */
  goalCounted: Record<GoalMethod, string>;
  /** After a count in the chart's readout: "December 8: 5" then "times in this visit". */
  goalTimes: (n: number) => string;
  /** Under the chart, for each dotted line: "November 3: New target". */
  goalChanged: (day: string, change: string) => string;
  goalTarget: string;
  /** "80% or more", "1/h or fewer". */
  goalTargetLine: (target: string, direction: "at_least" | "at_most") => string;
  goalMetOn: (day: string) => string;
  /** Over the chart: the months it covers. */
  goalPeriod: (months: number) => string;
  /** The same, for a goal added later than that. */
  goalSince: (day: string) => string;
  goalNoValues: (months: number) => string;
  /** The chart's own words (@tendline/ui/goal-chart). */
  goalChart: {
    chartLabel: (goal: string) => string;
    targetLine: (target: string, direction: "at_least" | "at_most") => string;
    point: (day: string, value: string) => string;
    ofTrials: (n: number) => string;
    ofMinutes: (n: number) => string;
  };

  /** Training (PORTAL-04) */
  training: string;
  trainingLede: string;
  noTraining: string;
  noTrainingBody: string;
  /** "For Mateo": which client a course is about. */
  forClient: (name: string) => string;
  progress: (done: number, total: number) => string;
  startWith: (title: string) => string;
  continueWith: (title: string) => string;
  /** D-132: a course in Home's To do: the next lesson, and the one short button. */
  nextLessonIs: (title: string) => string;
  startCourse: string;
  continueCourse: string;
  finishedOn: (date: string) => string;
  yourLessons: string;
  lessonOf: (n: number, total: number) => string;
  minutes: (n: number) => string;
  /** "captions in English and Spanish". */
  captionsIn: (languages: ("en" | "es")[]) => string;
  readMinutes: (n: number) => string;
  watchThen: (questions: number) => string;
  watchIt: string;
  readThen: string;
  /** A PDF lesson with questions, in the lesson list. */
  readThenQuestions: (questions: number) => string;
  doneOn: (date: string) => string;
  opensAfter: (n: number) => string;
  lockedTitle: string;
  lockedBody: (n: number) => string;
  openLesson: (n: number) => string;
  noVideo: string;
  downloadVideo: string;
  openPdf: string;
  questionsTitle: string;
  questionsLocked: string;
  questionsLede: string;
  questionN: (n: number, total: number) => string;
  pickAnswer: string;
  checkAnswers: (questions: number) => string;
  notQuite: (wrong: number) => string;
  tryWrong: (questions: number) => string;
  /** The same for a lesson that is read, not watched. */
  tryWrongRead: (questions: number) => string;
  markRead: string;
  finishLesson: string;
  wrongAnswer: string;
  lessonDoneNext: (title: string) => string;
  markReadLede: string;
  /** A PDF lesson with questions: read it, then answer them. */
  readThenAnswer: string;
  /** The same for a written page, which is there to read already. */
  markPageReadLede: string;
  /** A lesson with no Spanish yet. */
  onlyEnglish: string;
  lessonDone: string;
  lessonDoneOn: (date: string) => string;
  nextLesson: string;
  courseDone: (title: string, date: string) => string;
  courseDoneBody: string;
  certificate: string;
  backToCourse: string;

  /** Help */
  helpTitle: string;
  crisisHelp: string;
  office: string;
  officeHelp: string;
  callOffice: string;
  emailOffice: string;
  account: string;
  signedInAs: (email: string) => string;
  /** Help: the agency's first three guides, and the way to the rest on Documents. */
  commonQuestions: string;
  seeAllGuides: (n: number) => string;
  signOut: string;
  privacy: string;
  notFoundTitle: string;
  /** A page that could not reach the server. */
  errorTitle: string;
  errorBody: string;
  tryAgain: string;
  notFoundBody: string;
  goHome: string;

  /** News and library (CONTENT-02, CONTENT-06) */
  fromAgency: (agency: string) => string;
  fromAgencyLede: string;
  /** The article's way back, to the place it was opened from: "Back to Help". */
  backTo: (place: string) => string;
  /** The line under an article's title starts with what it is (page review): a guide or a news item. */
  itemKind: Record<ContentKind, string>;
  /** Under an article: up to three others of its kind, then the way to all of them on Documents. */
  moreOfKind: Record<ContentKind, string>;
  seeAllNews: (n: number) => string;
  publishedOn: (date: string) => string;
  shownUntil: (date: string) => string;
  contentFallback: string;
  itemFallback: string;
  /** CONTENT-04: the agency asks families to confirm they read a guide. */
  toConfirm: string;
  /** CONTENT-04: the staff member who asks for the confirmation, with their job title when there is one. */
  askedBy: (name: string, title: string) => string;
  /** The agency's news and guides: a search over titles and summaries, and two groups. */
  shelfSearch: string;
  news: string;
  guides: string;
  noMatches: (q: string) => string;
  noMatchesText: string;
  clearSearch: string;
  confirmTitle: string;
  confirmText: string;
  /** Ticked before Confirm, so a confirmation is a choice and not a stray tap. */
  confirmTick: string;
  confirmButton: string;
  confirmAgain: string;
  confirming: string;
  confirmedOn: (day: string) => string;
  confirmedText: string;
  changedSince: string;
  changedSinceText: string;
  notConfirmed: string;
}

const en: PortalWords = {
  otherLanguage: "Español",
  poweredBy: "Powered by",
  mainNav: "Main",
  roleFamily: "Family",
  roleFacility: "Home staff",
  home: "Home",
  documents: "Documents",
  shifts: "Shifts",
  help: "Help",
  back: "Back",

  signInTitle: "Sign in",
  signInLede: (agency) => `Use the email ${agency} has for you. We'll email you a code.`,
  email: "Email",
  emailMissing: "Enter your email.",
  emailBad: "Enter an email like name@example.com.",
  sendCode: "Email a code",
  codeTitle: "Enter the code we emailed you",
  codeLede: (email, minutes) => `We sent a 6-digit code to ${email}. It works for ${minutes} minutes.`,
  codeLabel: "Code",
  badCode: "That code didn't work. Check it, or send a new one.",
  newCode: "Send new code",
  codeSent: "We sent a new code.",
  otherEmail: "Use another email",
  textInstead: "Text me instead",
  emailInstead: "Email me instead",
  phone: "Mobile phone",
  phoneMissing: "Enter your mobile phone number.",
  phoneBad: "Enter a 10-digit phone number, like (559) 555-0100.",
  textLede: (agency) => `Use the mobile number ${agency} has for you. We'll text you a code.`,
  codeLedeText: (phone, minutes) => `If ${phone} is on file for texts, a 6-digit code is on its way. It works for ${minutes} minutes.`,
  otherPhone: "Use another number",
  noPassword: "There is no password. You get a new code each time you sign in. Never share it, even with our staff.",
  notHere: (agency) => `This email can't sign in here. Call ${agency} if you think it should.`,
  tooMany: "Too many tries. Wait a minute, then try again.",
  failed: "We couldn't reach the server. Check your connection and try again.",
  signedOut: "You signed out.",
  ended: (agency) => `Your portal access has ended. Call ${agency} if you think this is a mistake.`,
  noPasswordTitle: "No password to remember",
  noPasswordBody: "Each time you sign in, we email you a new code. Never share it, even with our staff.",
  helpNow: "Need help right now?",
  helpNowBody: "Day or night. You don't need to sign in.",
  crisisLine: (phone) => `Crisis line ${phone}`,
  crisisTitle: "Crisis line",
  crisisWhen: "Any time, day or night",

  homeParts: homeParts.en,
  homeLoading: "Loading your home page",
  signedInFor: "You're signed in for",
  callCrisis: "Call the crisis line",
  crisisAnyTime: "any time, day or night",
  happeningNow: "Something happening now?",
  callNow: "Call now",
  callNumber: (phone) => `Call ${phone}`,
  happeningNowHelp: "Tell us the resident's initials. The plan opens for whoever answers.",
  signThe: (title) => `Sign the ${title}`,
  requestedBy: (name, date) => (name ? `Requested by ${name} on ${date}` : `Sent ${date}`),
  signByAsk: (name, date) => (name ? `${name} asked you to sign by ${date}` : `Please sign by ${date}`),
  nextVisit: "Next visit",
  today: "Today",
  nextVisits: "Next visits",
  plansInUse: "Plans in use",
  noVisit: "No visit booked yet.",
  cantMakeIt: "Can't make it?",
  recentVisits: "Recent visits",
  noRecentVisits: "No visits yet. Each visit shows here once it happens.",
  colDate: "Date",
  colWho: "Who",
  colLength: "Length",
  visitLength: (minutes) => (minutes < 60 ? `${minutes} min` : minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`),
  yourTeam: "Your team",
  teamRole: (role) => ({ supervisor: "BCBA supervisor", consultant: "Behavior consultant", bcba: "BCBA", crisis_backup: "Crisis line backup" })[role],
  with: (name, role) => `${name}, ${{ bcba: "BCBA", consultant: "behavior consultant", crisis: "crisis team", staff: "team member" }[role]}`,
  visitPlace: { home: "at home", community: "in the community", facility: "at the residence" },
  residents: (agency) => `Residents ${agency} supports`,
  noPlanYet: "No final plan yet",
  readUpdate: "Updated",
  morePlans: (n) => `+${n} more`,
  colResident: "Resident",
  colPlan: "Plan",
  colNextVisit: "Next visit",
  notBooked: "Not booked yet",
  visitOn: (when) => `Next visit: ${when}`,
  residentCount: (n) => (n === 1 ? "1 resident" : `${n} residents`),
  homesCount: (n) => `${n} homes`,
  facilityNote: "Your shift staff see the same list when they sign in.",
  houseManagerNote: "You are the house manager. Your shift staff see the same residents, but not the staff training.",
  staffTraining: "Staff training",
  staffTrainingNote: "Only you see this, as house manager.",
  yourStaff: "Your staff",
  yourCourses: "Your courses",
  seeStaffTraining: "See staff training",
  onShiftTitle: "Staff on shift",
  noOneOnShift: "No one is on shift now.",
  until: (time) => `until ${time}`,
  seeRoster: "See the shift roster",
  rosterTitle: "Shift roster",
  rosterNote: "Who works when. Only you see and change it, as house manager.",
  onNowLine: (who) => `On shift now: ${who}`,
  addShift: "Add shift",
  addShiftTitle: "Add a shift",
  noShifts: "No shifts",
  shiftTitle: "Shift",
  changeShiftTitle: "Change shift",
  changeShift: "Change",
  removeShift: "Remove",
  removeShiftMenu: "Remove…",
  more: "More",
  keepShift: "Keep",
  cancel: "Cancel",
  closeDialog: "Close",
  discardAsk: "Discard changes?",
  discard: "Discard",
  keepEditing: "Keep editing",
  removingShift: "Removing…",
  removeShiftTitle: "Remove this shift?",
  shiftOff: "Off the roster",
  nothingElse: "Nothing else changes",
  undoNote: "Undo puts it back right after.",
  shiftAdded: "Shift added",
  shiftSaved: "Shift saved",
  shiftRemoved: "Shift removed",
  shiftBack: "Shift put back",
  undo: "Undo",
  shiftSaveFailed: "The shift was not saved. Try again.",
  shiftRemoveFailed: "The shift was not removed. Try again.",
  shiftName: (name, day, from, to) => `${name}, ${day}, ${from} to ${to}`,
  shiftView: { month: "Month", week: "Week", day: "Day", list: "List" },
  shiftViewLabel: "Roster view",
  shiftEarlier: { month: "Previous month", week: "Previous week", day: "Previous day", list: "Previous month" },
  shiftLater: { month: "Next month", week: "Next week", day: "Next day", list: "Next month" },
  moreShifts: (n) => `+${n} more`,
  shiftCount: (n) => (n === 0 ? "No shifts" : n === 1 ? "1 shift" : `${n} shifts`),
  monthTable: (month) => `Shifts in ${month}`,
  weekTable: (week) => `Shifts, ${week}`,
  noShiftsOn: (day) => `No shifts on ${day}`,
  noShiftsText: "No one is on the roster for this day. Add a shift to fill it.",
  dayTimeline: "Shifts across the day",
  timelineNow: (time) => `The red line is the time now, ${time}.`,
  fromDay: (day) => `From ${day}`,
  listCount: (n, month) => (n === 1 ? `1 shift in ${month}` : `${n} shifts in ${month}`),
  listSearch: "Search by name",
  noShiftsIn: (month) => `No shifts in ${month}`,
  noShiftMatch: (q) => `No shifts for “${q}”`,
  colShiftTime: "Time",
  pagerShowing: (range, total) => `Showing ${range} of ${total}`,
  pagerPages: "Pages",
  shiftPerson: "Who",
  choosePerson: "Choose a person",
  personMissing: "Choose who works this shift.",
  addShiftLede: (place) => `Add a shift to the ${place} roster.`,
  addShiftLedeMany: "Add a shift to the roster of one of your homes.",
  changeShiftLede: "Change who works this shift, or when.",
  shiftEnds: (when) => `Ends ${when}`,
  shiftFacility: "Facility",
  shiftDay: "Day",
  pickDate: "Pick a date",
  shiftStart: "Starts",
  shiftEnd: "Ends",
  saveShift: "Save shift",
  shiftFailed: "The shift was not added. Try again.",
  noPeople: "Your facility staff are not on the list yet. Ask the agency to add them as contacts.",
  nextDay: "next day",
  staffFinished: (done, total, course) => `${done} of ${total} staff finished “${course}”`,
  staffDone: (done, total) => `${done} of ${total} staff finished`,
  seeWho: "See who",
  colStaff: "Staff member",
  colLastIn: "Last in",
  trainingState: { done: "Done", started: "Started", not_started: "Not started" },
  notAssigned: "Not assigned",
  neverIn: "Never",
  lastIn: (day) => `Last in: ${day}`,
  noStaffCourses: "No training is assigned to your staff yet. The agency assigns it.",
  allSigned: "Nothing waits for your signature.",

  documentsLede: "Plans and files the team shared with you.",
  noDocuments: "Nothing shared yet. Plans and files the team shares with you show here.",
  toSign: "To sign",
  toSignCount: "to sign",
  waiting: "With others",
  final: "In use",
  file: "File",
  sentOn: (date) => `Sent ${date}`,
  finalOn: (date) => `In use since ${date}`,
  sharedOn: (date) => `Shared ${date}`,
  opensFile: "Opens the file",
  openFile: (title) => `Open ${title}`,
  fileType: { "application/pdf": "PDF", "image/jpeg": "Photo", "image/png": "Picture", "image/heic": "Photo" },
  colDocument: "Document",
  colFor: "For",
  colVersion: "Version",
  colInUseSince: "In use since",
  allDocuments: "All documents",
  opensPlan: "Opens the plan",
  documentSearch: "Search documents",
  noDocumentMatch: (q) => `No document matches “${q}”`,
  colDetails: "Details",
  colStatus: "Status",

  version: planVersion.en,
  callHelp: callForHelpWords.en,
  youMark: (label) => `${label} · you`,
  sentBy: (date, name) => (name ? `Sent ${date} by ${name}` : `Sent ${date}`),
  finalSince: (date) => `In use since ${date}`,
  changedFrom: (n) => `What changed from version ${n}`,
  added: "Added",
  removed: "Taken out",
  reworded: "The wording changed.",
  changedMark: "Changed",
  newIn: (version) => `New in version ${version}`,
  andMore: (first, more) => `${first} and ${more} more`,
  noChanges: "The words are the same as the last version.",
  inThisPlan: "In this plan",
  readWhole: "Read the whole plan",
  wholePlan: "The whole plan",
  empty: "Nothing here yet",
  steps: (n) => (n === 1 ? "1 step" : `${n} steps, in order`),
  stepDo: "Do",
  stepSay: "Say",
  whoSigns: "Who signs",
  you: "you",
  signedOn: (date) => `Signed ${date}`,
  notSigned: "Not signed yet",
  reviewAndSign: "Review and sign",
  signedThanks: "Thank you. You signed the plan.",
  pdf: "Download PDF",
  pdfLabel: (title, version) => `Download PDF of ${title}, version ${version}`,
  signedThanksBody: "We keep the signed copy here in Documents.",
  askChange: "Request a change",
  askChangeTitle: "Something to change?",
  askChangeText: "Tell the team what you want changed before you sign. They will call you or send a new version.",
  changeTitle: (title) => `Ask for a change to the ${title}`,
  changeLabel: "What do you want changed?",
  changeHint: "Your words go to the team and stay with the plan.",
  changeMissing: "Enter what you want changed.",
  sendChange: "Send to team",
  changeFailed: "Your request was not sent. Try again.",
  changeSent: "Your request is sent.",
  changeSentBody: "The team will call you or send a new version.",
  youAsked: (day) => `You asked for a change on ${day}`,
  youAskedBody: "The team will call you or send a new version. You can still sign this version.",

  signTitle: (title) => `Sign the ${title}`,
  // The name ends in a dot ("Keanu B."), so it never ends the sentence.
  signAgree: (client) => `By signing, you agree that ${possessive(client)} team can use this plan. You can ask for changes any time.`,
  readIt: "I read the whole plan",
  readItChanged: "I read the plan and what changed",
  openPlan: "Open plan",
  whatChanged: "What changed",
  readItMissing: "Tick the box to say you read the plan.",
  fullName: "Your full name",
  fullNameMissing: "Type your full name.",
  signHere: "Sign with your finger",
  signHereWide: "Sign with your mouse, finger or stylus",
  signHereHint: "Draw your signature in the box.",
  agreeTitle: "What you're agreeing to",
  changesTitle: "Changes in this version",
  signMissing: "Sign in the box first.",
  clear: "Clear",
  typeInstead: "Type instead",
  drawInstead: "Draw instead",
  typedSignature: "Your typed name is your signature.",
  typedSignatureEmpty: "Type your full name above. It will show here as your signature.",
  keptNote: "We keep the signed copy in Documents.",
  signSection: "Your signature",
  sign: "Sign",

  goals: "Goals",
  goalsLede: "What the team is working toward, with the value from each visit.",
  goalsKeyTitle: "How to read the charts",
  goalsKeyDot: "One dot is the value from one visit",
  goalsKeyTarget: "The target",
  goalsKeyChange: "The day the goal changed",
  noGoals: "No goals to show yet",
  noGoalsText: "When the BCBA sets goals, they show here with the value from each visit.",
  goalMeasure: "What is measured",
  goalMethod: "How it is counted",
  goalCounted: { count: "Times in a visit", rate: "Times in an hour", duration: "Minutes in a visit", trials: "Share of tries done right" },
  goalTimes: (n) => (n === 1 ? "time in this visit" : "times in this visit"),
  goalChanged: (day, change) => `${day}: ${change}`,
  goalTarget: "Target",
  goalTargetLine: (target, direction) => (direction === "at_least" ? `${target} or more` : `${target} or fewer`),
  goalMetOn: (day) => `Met on ${day}`,
  goalPeriod: (months) => `Last ${months} months`,
  goalSince: (day) => `Since ${day}`,
  goalNoValues: (months) => `No visit values in the last ${months} months.`,
  goalChart: {
    chartLabel: (goal) => `${goal}: the value from each visit, with the target line`,
    targetLine: (target, direction) => (direction === "at_least" ? `Target ${target} or more` : `Target ${target} or fewer`),
    point: (day, value) => `${day}: ${value}`,
    ofTrials: (n) => (n === 1 ? "out of 1 try" : `out of ${n} tries`),
    ofMinutes: (n) => `in a ${n}-minute visit`,
  },
  training: "Training",
  trainingLede: "Short lessons from your care team. Watch or read each one, then answer a few questions.",
  noTraining: "No training yet",
  noTrainingBody: "When your care team gives you a course, it shows here.",
  forClient: (name) => `For ${name}`,
  progress: (done, total) => `${done} of ${total} done`,
  startWith: (title) => `Start: ${title}`,
  continueWith: (title) => `Continue: ${title}`,
  nextLessonIs: (title) => `Next: ${title}`,
  startCourse: "Start",
  continueCourse: "Continue",
  finishedOn: (date) => `Finished ${date}`,
  yourLessons: "Your lessons",
  lessonOf: (n, total) => `Lesson ${n} of ${total}`,
  minutes: (n) => `${n} min`,
  captionsIn: (languages) => `captions in ${languages.map((l) => (l === "es" ? "Spanish" : "English")).join(" and ")}`,
  readMinutes: (n) => `${n} min read`,
  watchThen: (questions) => (questions === 1 ? "Watch, then 1 question" : `Watch, then ${questions} questions`),
  watchIt: "Watch the video",
  readThen: "Read, then mark it read",
  readThenQuestions: (questions) => (questions === 1 ? "Read, then 1 question" : `Read, then ${questions} questions`),
  doneOn: (date) => `Done ${date}`,
  opensAfter: (n) => `Opens after lesson ${n}`,
  lockedTitle: "This lesson is not open yet",
  lockedBody: (n) => `Finish lesson ${n} first. Lessons open one at a time.`,
  openLesson: (n) => `Go to lesson ${n}`,
  noVideo: "This browser can't play the video.",
  downloadVideo: "Download the video",
  openPdf: "Open the PDF",
  questionsTitle: "Check what you learned",
  questionsLocked: "The questions open when the video ends.",
  questionsLede: "Pick one answer for each question.",
  questionN: (n, total) => `Question ${n} of ${total}`,
  pickAnswer: "Pick an answer.",
  checkAnswers: (questions) => (questions === 1 ? "Check answer" : "Check answers"),
  notQuite: (wrong) => (wrong === 1 ? "1 answer is not right yet." : `${wrong} answers are not right yet.`),
  tryWrong: (questions) =>
    questions === 1
      ? "Look at the marked question and try again. You can watch the video again first."
      : "Look at the marked questions and try again. You can watch the video again first.",
  tryWrongRead: (questions) => `Look at the marked ${questions === 1 ? "question" : "questions"} and try again. You can read the lesson again first.`,
  markRead: "I read it",
  finishLesson: "Finish the lesson",
  wrongAnswer: "Not right yet. Try another answer.",
  lessonDoneNext: (title) => `Lesson done. Next up: ${title}`,
  markReadLede: "Open the PDF and read it. Then tell us you read it.",
  readThenAnswer: "Open the PDF and read it. Then answer the questions below.",
  markPageReadLede: "Read the page. Then tell us you read it.",
  onlyEnglish: "This lesson is only in English for now.",
  lessonDone: "Lesson done",
  lessonDoneOn: (date) => `You finished this lesson on ${date}.`,
  nextLesson: "Next lesson",
  courseDone: (title, date) => `You finished ${title} on ${date}`,
  courseDoneBody: "Your care team can see that you finished. You can open any lesson again.",
  certificate: "Download your certificate",
  backToCourse: "Back to the course",

  helpTitle: "Help",
  crisisHelp: "If someone may get hurt, call the crisis line now. Call 911 in an emergency.",
  office: "The office",
  officeHelp: "Questions about a visit, a plan or this portal.",
  callOffice: "Call the office",
  emailOffice: "Email the office",
  account: "Your account",
  signedInAs: (email) => `Signed in as ${email}`,
  commonQuestions: "Common questions",
  seeAllGuides: (n) => `See all ${n} guides`,
  signOut: "Sign out",
  privacy: "Privacy",
  notFoundTitle: "We couldn't find that page",
  errorTitle: "This page didn't load",
  errorBody: "Our server did not answer, so this page has nothing to show. Try again in a minute. In a crisis, call the crisis line or 911.",
  tryAgain: "Try again",
  notFoundBody: "It may no longer be shared with you.",
  goHome: "Go home",
  fromAgency: (agency) => `From ${agency}`,
  fromAgencyLede: "News and guides the agency wrote for families and facilities.",
  backTo: (place) => `Back to ${place}`,
  itemKind: { article: "Guide", announcement: "News" },
  moreOfKind: { article: "More guides", announcement: "More news" },
  seeAllNews: (n) => `See all ${n} news items`,
  publishedOn: (date) => `Posted ${date}`,
  shownUntil: (date) => `Shown until ${date}`,
  contentFallback: "There is no Spanish version of this page yet, so it shows in English.",
  itemFallback: "In English",
  toConfirm: "Please confirm",
  askedBy: (name, title) => (title ? `Asked by ${name}, ${title}` : `Asked by ${name}`),
  shelfSearch: "Search news and guides",
  news: "News",
  guides: "Guides",
  noMatches: (q) => `Nothing matches “${q}”`,
  noMatchesText: "Try another word, or clear the search to see everything.",
  clearSearch: "Clear search",
  confirmTitle: "Confirm you've read this",
  confirmText: "The agency asked families to confirm they read this. Your team can see that you did.",
  confirmTick: "I read all of this",
  confirmButton: "Confirm",
  confirmAgain: "Confirm this version",
  confirming: "Confirming…",
  confirmedOn: (day) => `Confirmed ${day}`,
  confirmedText: "Your team can see your confirmation.",
  changedSince: "This page changed since you confirmed it",
  changedSinceText: "Read it again, then confirm this version.",
  notConfirmed: "The confirmation was not saved. Check the connection and try again.",
};

const es: PortalWords = {
  otherLanguage: "English",
  poweredBy: "Con la tecnología de",
  mainNav: "Principal",
  roleFamily: "Familia",
  roleFacility: "Personal del hogar",
  home: "Inicio",
  documents: "Documentos",
  shifts: "Turnos",
  help: "Ayuda",
  back: "Atrás",

  signInTitle: "Iniciar sesión",
  signInLede: (agency) => `Use el correo que ${agency} tiene de usted. Le enviaremos un código por correo.`,
  email: "Correo electrónico",
  emailMissing: "Escriba su correo.",
  emailBad: "Escriba un correo como nombre@ejemplo.com.",
  sendCode: "Enviar por correo",
  codeTitle: "Escriba el código que le enviamos",
  codeLede: (email, minutes) => `Enviamos un código de 6 dígitos a ${email}. Sirve por ${minutes} minutos.`,
  codeLabel: "Código",
  badCode: "Ese código no funcionó. Revíselo o pida uno nuevo.",
  newCode: "Enviar otro código",
  codeSent: "Le enviamos un código nuevo.",
  otherEmail: "Usar otro correo",
  textInstead: "Mejor por mensaje",
  emailInstead: "Mejor por correo",
  phone: "Teléfono celular",
  phoneMissing: "Escriba su número de celular.",
  phoneBad: "Escriba un número de 10 dígitos, como (559) 555-0100.",
  textLede: (agency) => `Use el celular que ${agency} tiene de usted. Le enviaremos un código por mensaje de texto.`,
  codeLedeText: (phone, minutes) => `Si ${phone} está registrado para mensajes, le llegará un código de 6 dígitos. Sirve por ${minutes} minutos.`,
  otherPhone: "Usar otro número",
  noPassword: "No hay contraseña. Recibe un código nuevo cada vez que entra. Nunca lo comparta, ni siquiera con nuestro personal.",
  notHere: (agency) => `Este correo no puede entrar aquí. Llame a ${agency} si cree que debería.`,
  tooMany: "Demasiados intentos. Espere un minuto y vuelva a intentarlo.",
  failed: "No pudimos conectar con el servidor. Revise su conexión e inténtelo de nuevo.",
  signedOut: "Cerró la sesión.",
  ended: (agency) => `Su acceso al portal terminó. Llame a ${agency} si cree que es un error.`,
  noPasswordTitle: "No hay contraseña que recordar",
  noPasswordBody: "Cada vez que entra, le enviamos un código nuevo por correo. Nunca lo comparta, ni siquiera con nuestro personal.",
  helpNow: "¿Necesita ayuda ahora mismo?",
  helpNowBody: "De día o de noche. No necesita iniciar sesión.",
  crisisLine: (phone) => `Línea de crisis ${phone}`,
  crisisTitle: "Línea de crisis",
  crisisWhen: "A cualquier hora, de día o de noche",

  homeParts: homeParts.es,
  homeLoading: "Cargando su página de inicio",
  signedInFor: "Está viendo la información de",
  callCrisis: "Llamar a la línea de crisis",
  crisisAnyTime: "a cualquier hora, de día o de noche",
  happeningNow: "¿Pasa algo ahora?",
  callNow: "Llamar ahora",
  callNumber: (phone) => `Llamar al ${phone}`,
  happeningNowHelp: "Díganos las iniciales del residente. Quien conteste abre el plan.",
  signThe: (title) => `Firmar: ${title}`,
  requestedBy: (name, date) => (name ? `Lo pidió ${name} el ${date}` : `Enviado el ${date}`),
  signByAsk: (name, date) => (name ? `${name} le pidió firmar a más tardar el ${date}` : `Firme a más tardar el ${date}`),
  nextVisit: "Próxima visita",
  today: "Hoy",
  nextVisits: "Próximas visitas",
  plansInUse: "Planes en uso",
  noVisit: "Todavía no hay visita programada.",
  cantMakeIt: "¿No puede?",
  recentVisits: "Visitas recientes",
  noRecentVisits: "Todavía no hay visitas. Cada visita aparece aquí cuando ocurre.",
  colDate: "Fecha",
  colWho: "Quién",
  colLength: "Duración",
  visitLength: (minutes) => (minutes < 60 ? `${minutes} min` : minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`),
  yourTeam: "Su equipo",
  teamRole: (role, form) =>
    ({
      supervisor: { masculine: "Supervisor BCBA", feminine: "Supervisora BCBA", neutral: "BCBA a cargo" }[form],
      consultant: { masculine: "Consultor de conducta", feminine: "Consultora de conducta", neutral: "Especialista en conducta" }[form],
      bcba: "BCBA",
      crisis_backup: "Respaldo de la línea de crisis",
    })[role],
  with: (name, role, form) =>
    `${name}, ${{ bcba: "BCBA", consultant: { masculine: "consultor de conducta", feminine: "consultora de conducta", neutral: "especialista en conducta" }[form], crisis: "equipo de crisis", staff: "miembro del equipo" }[role]}`,
  visitPlace: { home: "en casa", community: "en la comunidad", facility: "en la residencia" },
  residents: (agency) => `Residentes que apoya ${agency}`,
  noPlanYet: "Todavía no hay plan final",
  readUpdate: "Actualizado",
  morePlans: (n) => `+${n} más`,
  colResident: "Residente",
  colPlan: "Plan",
  colNextVisit: "Próxima visita",
  notBooked: "Todavía sin programar",
  visitOn: (when) => `Próxima visita: ${when}`,
  residentCount: (n) => (n === 1 ? "1 residente" : `${n} residentes`),
  homesCount: (n) => `${n} residencias`,
  facilityNote: "El personal de su turno ve la misma lista al entrar.",
  houseManagerNote: "Usted es el encargado de la casa. El personal de su turno ve los mismos residentes, pero no la capacitación del personal.",
  staffTraining: "Capacitación del personal",
  staffTrainingNote: "Solo usted ve esto, como encargado de la casa.",
  yourStaff: "Su personal",
  yourCourses: "Sus cursos",
  seeStaffTraining: "Ver la capacitación del personal",
  onShiftTitle: "Personal en turno",
  noOneOnShift: "Nadie está en turno ahora.",
  until: (time) => `hasta las ${time}`,
  seeRoster: "Ver los turnos",
  rosterTitle: "Turnos del personal",
  rosterNote: "Quién trabaja y cuándo. Solo usted lo ve y lo cambia, como encargado de la casa.",
  onNowLine: (who) => `En turno ahora: ${who}`,
  addShift: "Agregar turno",
  addShiftTitle: "Agregar un turno",
  noShifts: "Sin turnos",
  shiftTitle: "Turno",
  changeShiftTitle: "Cambiar turno",
  changeShift: "Cambiar",
  removeShift: "Quitar",
  removeShiftMenu: "Quitar…",
  more: "Más",
  keepShift: "Conservar",
  cancel: "Cancelar",
  closeDialog: "Cerrar",
  discardAsk: "¿Descartar los cambios?",
  discard: "Descartar",
  keepEditing: "Seguir editando",
  removingShift: "Quitando…",
  removeShiftTitle: "¿Quitar este turno?",
  shiftOff: "Sale de los turnos",
  nothingElse: "Nada más cambia",
  undoNote: "Con Deshacer vuelve enseguida.",
  shiftAdded: "Turno agregado",
  shiftSaved: "Turno guardado",
  shiftRemoved: "Turno quitado",
  shiftBack: "Turno restaurado",
  undo: "Deshacer",
  shiftSaveFailed: "El turno no se guardó. Vuelva a intentarlo.",
  shiftRemoveFailed: "El turno no se quitó. Vuelva a intentarlo.",
  shiftName: (name, day, from, to) => `${name}, ${day}, de ${from} a ${to}`,
  shiftView: { month: "Mes", week: "Semana", day: "Día", list: "Lista" },
  shiftViewLabel: "Vista de los turnos",
  shiftEarlier: { month: "Mes anterior", week: "Semana anterior", day: "Día anterior", list: "Mes anterior" },
  shiftLater: { month: "Mes siguiente", week: "Semana siguiente", day: "Día siguiente", list: "Mes siguiente" },
  moreShifts: (n) => `+${n} más`,
  shiftCount: (n) => (n === 0 ? "Sin turnos" : n === 1 ? "1 turno" : `${n} turnos`),
  monthTable: (month) => `Turnos de ${month}`,
  weekTable: (week) => `Turnos, ${week}`,
  noShiftsOn: (day) => `Sin turnos el ${day}`,
  noShiftsText: "No hay nadie en los turnos de este día. Agregue un turno para cubrirlo.",
  dayTimeline: "Turnos a lo largo del día",
  timelineNow: (time) => `La línea roja es la hora actual, ${time}.`,
  fromDay: (day) => `Del ${day}`,
  listCount: (n, month) => (n === 1 ? `1 turno en ${month}` : `${n} turnos en ${month}`),
  listSearch: "Buscar por nombre",
  noShiftsIn: (month) => `Sin turnos en ${month}`,
  noShiftMatch: (q) => `No hay turnos de “${q}”`,
  colShiftTime: "Horario",
  pagerShowing: (range, total) => `Se muestran ${range} de ${total}`,
  pagerPages: "Páginas",
  shiftPerson: "Quién",
  choosePerson: "Elija a una persona",
  personMissing: "Elija quién trabaja este turno.",
  addShiftLede: (place) => `Agregue un turno a los turnos de ${place}.`,
  addShiftLedeMany: "Agregue un turno a los turnos de una de sus casas.",
  changeShiftLede: "Cambie quién trabaja este turno o cuándo.",
  shiftEnds: (when) => `Termina ${when}`,
  shiftFacility: "Centro",
  shiftDay: "Día",
  pickDate: "Elija una fecha",
  shiftStart: "Empieza",
  shiftEnd: "Termina",
  saveShift: "Guardar turno",
  shiftFailed: "El turno no se agregó. Vuelva a intentarlo.",
  noPeople: "Su personal aún no está en la lista. Pida a la agencia que los agregue como contactos.",
  nextDay: "día siguiente",
  staffFinished: (done, total, course) => `${done} de ${total} del personal terminaron “${course}”`,
  staffDone: (done, total) => `${done} de ${total} del personal terminaron`,
  seeWho: "Ver quiénes",
  colStaff: "Persona",
  colLastIn: "Última entrada",
  trainingState: { done: "Terminado", started: "Empezado", not_started: "Sin empezar" },
  notAssigned: "No asignado",
  neverIn: "Nunca",
  lastIn: (day) => `Última entrada: ${day}`,
  noStaffCourses: "Aún no hay capacitación asignada a su personal. La asigna la agencia.",
  allSigned: "Nada espera su firma.",

  documentsLede: "Planes y archivos que el equipo compartió con usted.",
  noDocuments: "Todavía no hay nada. Aquí aparecen los planes y archivos que el equipo comparte con usted.",
  toSign: "Por firmar",
  toSignCount: "por firmar",
  waiting: "Con otros",
  final: "En uso",
  file: "Archivo",
  sentOn: (date) => `Enviado el ${date}`,
  finalOn: (date) => `En uso desde el ${date}`,
  sharedOn: (date) => `Compartido el ${date}`,
  opensFile: "Abre el archivo",
  openFile: (title) => `Abrir ${title}`,
  fileType: { "application/pdf": "PDF", "image/jpeg": "Foto", "image/png": "Imagen", "image/heic": "Foto" },
  colDocument: "Documento",
  colFor: "Para",
  colVersion: "Versión",
  colInUseSince: "En uso desde",
  allDocuments: "Todos los documentos",
  opensPlan: "Abre el plan",
  documentSearch: "Buscar documentos",
  noDocumentMatch: (q) => `Ningún documento coincide con “${q}”`,
  colDetails: "Detalles",
  colStatus: "Estado",

  version: planVersion.es,
  callHelp: callForHelpWords.es,
  youMark: (label) => `${label} · usted`,
  sentBy: (date, name) => (name ? `Enviado el ${date} por ${name}` : `Enviado el ${date}`),
  finalSince: (date) => `En uso desde el ${date}`,
  changedFrom: (n) => `Qué cambió desde la versión ${n}`,
  added: "Se agregó",
  removed: "Se quitó",
  reworded: "Cambió la redacción.",
  changedMark: "Cambió",
  newIn: (version) => `Nuevo en la versión ${version}`,
  andMore: (first, more) => `${first} y ${more} más`,
  noChanges: "El texto es igual al de la versión anterior.",
  inThisPlan: "En este plan",
  readWhole: "Leer todo el plan",
  wholePlan: "Todo el plan",
  empty: "Todavía no hay nada",
  steps: (n) => (n === 1 ? "1 paso" : `${n} pasos, en orden`),
  stepDo: "Haga",
  stepSay: "Diga",
  whoSigns: "Quién firma",
  you: "usted",
  signedOn: (date) => `Firmado el ${date}`,
  notSigned: "Sin firmar",
  reviewAndSign: "Revisar y firmar",
  signedThanks: "Gracias. Firmó el plan.",
  pdf: "Descargar PDF",
  pdfLabel: (title, version) => `Descargar PDF de ${title}, versión ${version}`,
  signedThanksBody: "Guardamos la copia firmada aquí en Documentos.",
  askChange: "Pedir un cambio",
  askChangeTitle: "¿Algo que cambiar?",
  askChangeText: "Diga al equipo qué quiere cambiar antes de firmar. Le llamarán o le enviarán una nueva versión.",
  changeTitle: (title) => `Pedir un cambio: ${title}`,
  changeLabel: "¿Qué quiere cambiar?",
  changeHint: "Sus palabras llegan al equipo y quedan con el plan.",
  changeMissing: "Escriba qué quiere cambiar.",
  sendChange: "Enviar al equipo",
  changeFailed: "Su pedido no se envió. Vuelva a intentarlo.",
  changeSent: "Su pedido se envió.",
  changeSentBody: "El equipo le llamará o le enviará una nueva versión.",
  youAsked: (day) => `Usted pidió un cambio el ${day}`,
  youAskedBody: "El equipo le llamará o le enviará una nueva versión. Aún puede firmar esta versión.",

  signTitle: (title) => `Firmar: ${title}`,
  signAgree: (client) => `Al firmar, acepta que el equipo de ${client} use este plan. Puede pedir cambios en cualquier momento.`,
  readIt: "Leí todo el plan",
  readItChanged: "Leí el plan y lo que cambió",
  openPlan: "Abrir plan",
  whatChanged: "Qué cambió",
  readItMissing: "Marque la casilla para decir que leyó el plan.",
  fullName: "Su nombre completo",
  fullNameMissing: "Escriba su nombre completo.",
  signHere: "Firme con el dedo",
  signHereWide: "Firme con el mouse, el dedo o un lápiz digital",
  signHereHint: "Dibuje su firma en el recuadro.",
  agreeTitle: "Lo que acepta",
  changesTitle: "Cambios en esta versión",
  signMissing: "Primero firme en el recuadro.",
  clear: "Borrar",
  typeInstead: "Escribir nombre",
  drawInstead: "Dibujar firma",
  typedSignature: "Su nombre escrito es su firma.",
  typedSignatureEmpty: "Escriba su nombre completo arriba. Aparecerá aquí como su firma.",
  keptNote: "Guardamos la copia firmada en Documentos.",
  signSection: "Su firma",
  sign: "Firmar",

  goals: "Metas",
  goalsLede: "Lo que el equipo busca lograr, con el valor de cada visita.",
  goalsKeyTitle: "Cómo leer las gráficas",
  goalsKeyDot: "Cada punto es el valor de una visita",
  goalsKeyTarget: "La meta",
  goalsKeyChange: "El día en que la meta cambió",
  noGoals: "Aún no hay metas para mostrar",
  noGoalsText: "Cuando el BCBA fije metas, aparecerán aquí con el valor de cada visita.",
  goalMeasure: "Qué se mide",
  goalMethod: "Cómo se cuenta",
  goalCounted: { count: "Veces en una visita", rate: "Veces en una hora", duration: "Minutos en una visita", trials: "Parte de los intentos logrados" },
  goalTimes: (n) => (n === 1 ? "vez en esta visita" : "veces en esta visita"),
  goalChanged: (day, change) => `${day}: ${change}`,
  goalTarget: "Meta numérica",
  goalTargetLine: (target, direction) => (direction === "at_least" ? `${target} o más` : `${target} o menos`),
  goalMetOn: (day) => `Cumplida el ${day}`,
  goalPeriod: (months) => `Últimos ${months} meses`,
  goalSince: (day) => `Desde el ${day}`,
  goalNoValues: (months) => `No hay valores de visitas en los últimos ${months} meses.`,
  goalChart: {
    chartLabel: (goal) => `${goal}: el valor de cada visita, con la línea de la meta`,
    targetLine: (target, direction) => (direction === "at_least" ? `Meta ${target} o más` : `Meta ${target} o menos`),
    point: (day, value) => `${day}: ${value}`,
    ofTrials: (n) => (n === 1 ? "de 1 intento" : `de ${n} intentos`),
    ofMinutes: (n) => `en una visita de ${n} min`,
  },
  training: "Capacitación",
  trainingLede: "Lecciones cortas de su equipo de atención. Vea o lea cada una y luego conteste unas preguntas.",
  noTraining: "Todavía no hay capacitación",
  noTrainingBody: "Cuando su equipo de atención le asigne un curso, aparecerá aquí.",
  forClient: (name) => `Para ${name}`,
  progress: (done, total) => `${done} de ${total} terminadas`,
  startWith: (title) => `Empezar: ${title}`,
  continueWith: (title) => `Continuar: ${title}`,
  nextLessonIs: (title) => `Siguiente: ${title}`,
  startCourse: "Empezar",
  continueCourse: "Continuar",
  finishedOn: (date) => `Terminado el ${date}`,
  yourLessons: "Sus lecciones",
  lessonOf: (n, total) => `Lección ${n} de ${total}`,
  minutes: (n) => `${n} min`,
  captionsIn: (languages) => `subtítulos en ${languages.map((l) => (l === "es" ? "español" : "inglés")).join(" y ")}`,
  readMinutes: (n) => `${n} min de lectura`,
  watchThen: (questions) => (questions === 1 ? "Véala y conteste 1 pregunta" : `Véala y conteste ${questions} preguntas`),
  watchIt: "Vea el video",
  readThen: "Léala y márquela como leída",
  readThenQuestions: (questions) => (questions === 1 ? "Léala y conteste 1 pregunta" : `Léala y conteste ${questions} preguntas`),
  doneOn: (date) => `Terminada el ${date}`,
  opensAfter: (n) => `Se abre después de la lección ${n}`,
  lockedTitle: "Esta lección todavía no está abierta",
  lockedBody: (n) => `Primero termine la lección ${n}. Las lecciones se abren una a la vez.`,
  openLesson: (n) => `Ir a la lección ${n}`,
  noVideo: "Este navegador no puede reproducir el video.",
  downloadVideo: "Descargar el video",
  openPdf: "Abrir el PDF",
  questionsTitle: "Revise lo que aprendió",
  questionsLocked: "Las preguntas se abren cuando termina el video.",
  questionsLede: "Elija una respuesta para cada pregunta.",
  questionN: (n, total) => `Pregunta ${n} de ${total}`,
  pickAnswer: "Elija una respuesta.",
  checkAnswers: (questions) => (questions === 1 ? "Revisar respuesta" : "Revisar respuestas"),
  notQuite: (wrong) => (wrong === 1 ? "1 respuesta todavía no es correcta." : `${wrong} respuestas todavía no son correctas.`),
  tryWrong: (questions) =>
    questions === 1
      ? "Revise la pregunta marcada e intente de nuevo. Si quiere, vea el video otra vez primero."
      : "Revise las preguntas marcadas e intente de nuevo. Si quiere, vea el video otra vez primero.",
  tryWrongRead: (questions) => `Revise ${questions === 1 ? "la pregunta marcada" : "las preguntas marcadas"} e intente de nuevo. Si quiere, lea la lección otra vez primero.`,
  markRead: "Ya lo leí",
  finishLesson: "Terminar la lección",
  wrongAnswer: "Todavía no es correcta. Pruebe otra respuesta.",
  lessonDoneNext: (title) => `Lección terminada. Sigue: ${title}`,
  markReadLede: "Abra el PDF y léalo. Luego díganos que lo leyó.",
  readThenAnswer: "Abra el PDF y léalo. Luego conteste las preguntas de abajo.",
  markPageReadLede: "Lea la página. Luego díganos que la leyó.",
  onlyEnglish: "Por ahora, esta lección solo está en inglés.",
  lessonDone: "Lección terminada",
  lessonDoneOn: (date) => `Terminó esta lección el ${date}.`,
  nextLesson: "Siguiente lección",
  courseDone: (title, date) => `Terminó ${title} el ${date}`,
  courseDoneBody: "Su equipo de atención puede ver que terminó. Puede abrir cualquier lección otra vez.",
  certificate: "Descargar su certificado",
  backToCourse: "Volver al curso",

  helpTitle: "Ayuda",
  crisisHelp: "Si alguien puede salir herido, llame ahora a la línea de crisis. En una emergencia, llame al 911.",
  office: "La oficina",
  officeHelp: "Preguntas sobre una visita, un plan o este portal.",
  callOffice: "Llamar a la oficina",
  emailOffice: "Escribir a la oficina",
  account: "Su cuenta",
  signedInAs: (email) => `Entró como ${email}`,
  commonQuestions: "Preguntas comunes",
  seeAllGuides: (n) => `Ver las ${n} guías`,
  signOut: "Cerrar sesión",
  privacy: "Privacidad",
  notFoundTitle: "No encontramos esa página",
  errorTitle: "Esta página no cargó",
  errorBody: "Nuestro servidor no respondió, así que esta página no tiene nada que mostrar. Intente de nuevo en un minuto. En una crisis, llame a la línea de crisis o al 911.",
  tryAgain: "Intentar de nuevo",
  notFoundBody: "Puede que ya no esté compartida con usted.",
  goHome: "Ir al inicio",
  fromAgency: (agency) => `De ${agency}`,
  fromAgencyLede: "Noticias y guías que la agencia escribió para familias y centros.",
  backTo: (place) => `Volver a ${place}`,
  itemKind: { article: "Guía", announcement: "Noticia" },
  moreOfKind: { article: "Más guías", announcement: "Más noticias" },
  seeAllNews: (n) => `Ver las ${n} noticias`,
  publishedOn: (date) => `Publicado el ${date}`,
  shownUntil: (date) => `Visible hasta el ${date}`,
  contentFallback: "Esta página aún no tiene versión en español, así que se muestra en inglés.",
  itemFallback: "En inglés",
  toConfirm: "Por confirmar",
  askedBy: (name, title) => (title ? `Lo pide ${name}, ${title}` : `Lo pide ${name}`),
  shelfSearch: "Buscar noticias y guías",
  news: "Noticias",
  guides: "Guías",
  noMatches: (q) => `Nada coincide con “${q}”`,
  noMatchesText: "Pruebe otra palabra o borre la búsqueda para ver todo.",
  clearSearch: "Borrar búsqueda",
  confirmTitle: "Confirme que leyó esto",
  confirmText: "La agencia pidió a las familias que confirmen que leyeron esto. Su equipo puede ver que lo hizo.",
  confirmTick: "Lo leí todo",
  confirmButton: "Confirmar",
  confirmAgain: "Confirmar esta versión",
  confirming: "Confirmando…",
  confirmedOn: (day) => `Confirmado el ${day}`,
  confirmedText: "Su equipo puede ver su confirmación.",
  changedSince: "Esta página cambió desde que la confirmó",
  changedSinceText: "Léala de nuevo y luego confirme esta versión.",
  notConfirmed: "La confirmación no se guardó. Revise la conexión e intente de nuevo.",
};

export function portalWords(lang: Lang): PortalWords {
  return lang === "es" ? es : en;
}
