import { describe, expect, it, vi } from "vitest";
import { openNotice } from "../src/components/notice-link/open-notice";

describe("openNotice", () => {
  it("PLAT-04 marks the notice read, then opens its record", async () => {
    const order: string[] = [];
    await openNotice(
      async () => void order.push("read"),
      () => void order.push("open"),
    );
    expect(order).toEqual(["read", "open"]);
  });

  it("PLAT-04 still opens the record when marking it read fails (page review S42: the firewall answered 403)", async () => {
    const open = vi.fn();
    await openNotice(() => Promise.reject(new Error("An unexpected response was received from the server.")), open);
    expect(open).toHaveBeenCalledOnce();
  });
});
