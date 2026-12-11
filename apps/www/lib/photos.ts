// MKT-02, D-37: photographs of the kind of work Tendline supports. Every one is
// public domain (CC0 1.0) from StockSnap, found through Openverse, and credited
// on /photo-credits and in each page's structured data. The people are
// photographers' models, never an agency's clients.
import type { StaticImageData } from "next/image";
import caregiverAndResident from "@/photos/caregiver-and-resident.jpg";
import drawingAtADesk from "@/photos/drawing-at-a-desk.jpg";
import drivingInTheRain from "@/photos/driving-in-the-rain.jpg";
import familyPlayingAtHome from "@/photos/family-playing-at-home.jpg";
import helpingABoyDraw from "@/photos/helping-a-boy-draw.jpg";
import motherAndDaughterWithTablet from "@/photos/mother-and-daughter-with-tablet.jpg";
import phoneCall from "@/photos/phone-call.jpg";
import sessionAtTheKitchenTable from "@/photos/session-at-the-kitchen-table.jpg";
import workingOnALaptop from "@/photos/working-on-a-laptop.jpg";

export type Photo = {
  /** The file name, without .jpg. */
  slug: string;
  image: StaticImageData;
  /** What the photo shows, for screen readers and search engines. */
  alt: string;
  /** What it stands for on this site, shown on the credits page. */
  usedFor: string;
  creator: string;
  /** The photo's own page at its source. */
  source: string;
  license: { name: string; url: string };
};

const CC0 = { name: "CC0 1.0 (public domain)", url: "https://creativecommons.org/publicdomain/zero/1.0/" };

export const photos = {
  helpingABoyDraw: {
    slug: "helping-a-boy-draw",
    image: helpingABoyDraw,
    alt: "A man sits beside a young boy at a kitchen table, guiding him as he draws with a green pencil.",
    usedFor: "A session in the family's home",
    creator: "Direct Media",
    source: "https://stocksnap.io/photo/father-son-OJYJ8OE9OA",
    license: CC0,
  },
  sessionAtTheKitchenTable: {
    slug: "session-at-the-kitchen-table",
    image: sessionAtTheKitchenTable,
    alt: "A woman works with a young boy at a kitchen counter, watching him write on a worksheet.",
    usedFor: "A consultant's visit",
    creator: "Direct Media",
    source: "https://stocksnap.io/photo/mother-child-1QSVAPCGK5",
    license: CC0,
  },
  motherAndDaughterWithTablet: {
    slug: "mother-and-daughter-with-tablet",
    image: motherAndDaughterWithTablet,
    alt: "A mother and her young daughter sit together on a sofa, looking at a tablet.",
    usedFor: "A family using the portal",
    creator: "Family First",
    source: "https://stocksnap.io/photo/mother-daughter-SPDL9FZZV7",
    license: CC0,
  },
  familyPlayingAtHome: {
    slug: "family-playing-at-home",
    image: familyPlayingAtHome,
    alt: "Two parents play on a living-room rug with their three young children.",
    usedFor: "Families the agency serves",
    creator: "Direct Media",
    source: "https://stocksnap.io/photo/family-playing-CKT87YHJH0",
    license: CC0,
  },
  caregiverAndResident: {
    slug: "caregiver-and-resident",
    image: caregiverAndResident,
    alt: "A caregiver kneels beside a woman in a wheelchair and holds her hand while they talk.",
    usedFor: "Care at a group home or day program",
    creator: "Direct Media",
    source: "https://stocksnap.io/photo/caregiver-nurse-TBEMNLXLVQ",
    license: CC0,
  },
  drivingInTheRain: {
    slug: "driving-in-the-rain",
    image: drivingInTheRain,
    alt: "The view from the back seat of a car driving through rain, wipers on.",
    usedFor: "Consultants on the road between visits",
    creator: "Matheus Bertelli",
    source: "https://stocksnap.io/photo/driving-car-ZUFTSZQS2P",
    license: CC0,
  },
  phoneCall: {
    slug: "phone-call",
    image: phoneCall,
    alt: "A woman with grey hair holds a phone to her ear, one hand on her shoulder, listening closely.",
    usedFor: "A call to the crisis line",
    creator: "Direct Media",
    source: "https://stocksnap.io/photo/phone-call-6WFSVFZQ9F",
    license: CC0,
  },
  workingOnALaptop: {
    slug: "working-on-a-laptop",
    image: workingOnALaptop,
    alt: "A person types on a laptop at a wooden desk by a window.",
    usedFor: "Office work: approvals, billing and payroll",
    creator: "Bench Accounting",
    source: "https://stocksnap.io/photo/working-typing-0E0M5W9O3V",
    license: CC0,
  },
  drawingAtADesk: {
    slug: "drawing-at-a-desk",
    image: drawingAtADesk,
    alt: "A girl draws with coloured pencils at a desk by a window, a teddy bear beside her.",
    usedFor: "Children's progress at home and school",
    creator: "Direct Media",
    source: "https://stocksnap.io/photo/child-homework-GV5GIEXDBA",
    license: CC0,
  },
} satisfies Record<string, Photo>;

export const allPhotos: Photo[] = Object.values(photos);
