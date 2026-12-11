// A family contact's invitation to the portal (PORTAL-01). Names the reader and
// the agency, never the client. Design board: "Portal invitation".
import type { Template } from "../render.ts";

export const portalInvite: Template<{ name: string; link: string }> = {
  id: "portal-invite",
  audience: "family",
  build: ({ name, link }, w, brand) => ({
    subject: w.portalInvite.subject(name.split(" ")[0]!, brand.name),
    preheader: w.portalInvite.preheader,
    blocks: [
      { kind: "heading", text: w.portalInvite.heading },
      { kind: "paragraph", text: w.portalInvite.lede(brand.name) },
      { kind: "steps", items: [...w.portalInvite.steps] },
      { kind: "button", label: w.portalInvite.button, href: link },
    ],
    // "Reply and we'll remove you" only where a reply reaches the agency.
    why: brand.replyTo ? `${w.portalInvite.why(brand.name)} ${w.portalInvite.whyReply}` : w.portalInvite.why(brand.name),
  }),
};
