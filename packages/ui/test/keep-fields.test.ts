// PLAT-08: a refused save keeps every choice. React calls form.reset() after a
// form action, which fires a "reset" event that a listener can cancel.
import { describe, expect, it } from "vitest";
import { cancelReset } from "../src/components/keep-fields/keep-fields";

const reset = () => new Event("reset", { cancelable: true });

describe("PLAT-08 a form that keeps its fields", () => {
  it("PLAT-08 cancels the form's reset until it is stopped", () => {
    const form = new EventTarget();
    const stop = cancelReset(form);
    expect(form.dispatchEvent(reset())).toBe(false);
    stop();
    expect(form.dispatchEvent(reset())).toBe(true);
  });
});
