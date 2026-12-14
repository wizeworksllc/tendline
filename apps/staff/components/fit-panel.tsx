"use client";
import { useEffect, useRef } from "react";

/** The width at which the panel sits beside the list (Tailwind xl). */
const WIDE = "(min-width: 80rem)";

/**
 * The sticky panel beside a list. On wide screens it reaches from its top (under
 * the page header, or the sticky top once the page scrolls) to the bottom of the
 * scrolling area, however long or short the list is. The height is set as
 * --panel-h; the CSS keeps a fallback for the first paint.
 */
export function FitPanel({ labelledBy, className, children }: { labelledBy: string; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia(WIDE);
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!wide.matches) return el.style.removeProperty("--panel-h");
        // The page scrolls inside <main>: its bottom edge, less its bottom padding, is where the panel stops.
        const area = el.closest("main") ?? document.documentElement;
        const box = area.getBoundingClientRect();
        const bottom = Math.min(box.bottom, window.innerHeight) - parseFloat(getComputedStyle(area).paddingBottom || "0");
        const stick = parseFloat(getComputedStyle(el).top || "0");
        const top = Math.max(el.getBoundingClientRect().top, box.top + stick);
        el.style.setProperty("--panel-h", `${Math.max(320, Math.round(bottom - top))}px`);
      });
    };
    fit();
    const area = el.closest("main");
    area?.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    wide.addEventListener("change", fit);
    const seen = new ResizeObserver(fit);
    if (area) seen.observe(area);
    return () => {
      cancelAnimationFrame(frame);
      area?.removeEventListener("scroll", fit);
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      wide.removeEventListener("change", fit);
      seen.disconnect();
    };
  }, []);
  return (
    <section ref={ref} aria-labelledby={labelledBy} className={className}>
      {children}
    </section>
  );
}
