// MKT-03: the 1200 x 630 picture a link shows when it is shared or listed:
// the logo and the page's title on Paper, beside the page's photograph. Drawn
// once at build time from files in this app, so it needs no network.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brandColours as c } from "@tendline/ui/brand-colours";
import { homeContent } from "@/content/home";
import type { Page } from "@/lib/pages";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

export async function ogImage(page: Page) {
  const [regular, bold, logo, photo] = await Promise.all([
    readFile(join(process.cwd(), "assets", "fonts", "DMSans-Regular.ttf")),
    readFile(join(process.cwd(), "assets", "fonts", "DMSans-Bold.ttf")),
    readFile(join(process.cwd(), "public", "brand", "tendline-horizontal.svg")),
    readFile(join(process.cwd(), "photos", `${page.photo.slug}.jpg`)),
  ]);
  const title = page.path === "/" ? homeContent.h1 : page.title;

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: c.paper, fontFamily: "DM Sans" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640, padding: "64px 56px 56px 64px" }}>
          <img src={`data:image/svg+xml;base64,${logo.toString("base64")}`} height={48} style={{ height: 48, alignSelf: "flex-start" }} alt="" />
          <div style={{ display: "flex", fontSize: title.length > 60 ? 46 : 54, fontWeight: 700, lineHeight: 1.12, color: c.graphite, letterSpacing: -1 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 24, color: c.slate }}>tendline.app</div>
        </div>
        <img src={`data:image/jpeg;base64,${photo.toString("base64")}`} width={560} height={630} style={{ width: 560, height: 630, objectFit: "cover" }} alt="" />
      </div>
    ),
    {
      ...ogSize,
      fonts: [
        { name: "DM Sans", data: regular, weight: 400, style: "normal" },
        { name: "DM Sans", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
