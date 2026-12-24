import { useEffect, useState } from "react";

/** The side a Drawer comes from: the right on a laptop, a sheet from the bottom on a phone (under 640 px). */
export function useSide(): "right" | "bottom" {
  const [side, setSide] = useState<"right" | "bottom">("bottom");
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 40rem)");
    const pick = () => setSide(wide.matches ? "right" : "bottom");
    pick();
    wide.addEventListener("change", pick);
    return () => wide.removeEventListener("change", pick);
  }, []);
  return side;
}
