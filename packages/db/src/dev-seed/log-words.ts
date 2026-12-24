// VISIT-27, VISIT-29: made-up words for the seeded visits' service logs. Picked
// by position, not from the seed's random numbers, so adding them moves nothing else.
const PERFORMED = [
  "Practised asking for a break with a card, then without it. Used the wait timer four times, up to three minutes.",
  "Worked on the morning routine: dressing, teeth and packing the bag. Two steps needed a prompt.",
  "Went over the plan with the family and showed how to offer two choices before a change.",
  "Practised greetings and taking turns in a board game. Stayed at the table for twenty minutes.",
  "Walked through a crowded place with a visual schedule. Left the noisy part once, then came back calm.",
  "Reviewed the calm-down steps and practised them twice when upset. Used deep breaths without a prompt the second time.",
];
const PLACES = ["Woodward Park, Fresno", "Public library", "Grocery store near home", "Community pool"];

export const servicesPerformed = (n: number): string => PERFORMED[n % PERFORMED.length]!;
export const communityPlace = (n: number): string => PLACES[n % PLACES.length]!;
