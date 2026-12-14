import { describe, expect, it } from "vitest";
import { dialable, telHref } from "../lib/format";

describe("WEB-02: the site never prints a placeholder phone number", () => {
  it("keeps a real number as the agency typed it", () => {
    expect(dialable("(559) 555-0199")).toBe("(559) 555-0199");
    expect(dialable("+1 559 555 0130")).toBe("+1 559 555 0130");
    expect(telHref(dialable("(559) 555-0199")!)).toBe("tel:5595550199");
  });

  it("drops a placeholder, a short number and an area code that cannot exist", () => {
    expect(dialable("(000) 000-0000")).toBeNull();
    expect(dialable("999-999-9999")).toBeNull();
    expect(dialable("555-0130")).toBeNull();
    expect(dialable("(159) 555-0130")).toBeNull();
    expect(dialable("")).toBeNull();
    expect(dialable(null)).toBeNull();
    expect(dialable(undefined)).toBeNull();
  });
});
