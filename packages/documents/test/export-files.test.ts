import { describe, expect, it } from "vitest";
import { csv, zip, zipStream } from "../src/index.ts";

describe("export files (PLAT-06)", () => {
  it("PLAT-06 writes CSV that Excel reads safely: quoted, marked as UTF-8, formulas defused", () => {
    expect(csv(["a", "b"], [["=SUM(A1)", -5], ['Peña, "Lu"', null], ["-12.5", "+1 555"]])).toBe(
      '﻿"a","b"\r\n"\'=SUM(A1)","-5"\r\n"Peña, ""Lu""",""\r\n"-12.5","\'+1 555"\r\n',
    );
  });

  it("PLAT-06 streams the same bytes as the ZIP made in memory", async () => {
    const files = { "README.txt": "hello", "tables/a.csv": '"x"\r\n', "files/b.bin": new Uint8Array([0, 1, 2, 255]) };
    async function* entries() {
      for (const [name, content] of Object.entries(files)) yield { name, content };
    }
    const streamed = new Uint8Array(await new Response(zipStream(entries())).arrayBuffer());
    expect(streamed).toEqual(zip(files));
  });
});
