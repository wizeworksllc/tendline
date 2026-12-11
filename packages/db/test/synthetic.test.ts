// REL-11: synthetic data goes only to a local database or the dev cluster's.
import { describe, expect, it } from "vitest";
import { syntheticDataAllowed } from "../src/synthetic.ts";

describe("REL-11 where synthetic data may be written", () => {
  it("allows a local database outside production mode", () => {
    expect(syntheticDataAllowed("postgres://u:p@localhost:5432/tendline", "development")).toBe(true);
    expect(syntheticDataAllowed("postgres://u:p@127.0.0.1/tendline", undefined)).toBe(true);
  });

  it("refuses a local database in production mode", () => {
    expect(syntheticDataAllowed("postgres://u:p@localhost:5432/tendline", "production")).toBe(false);
  });

  it("allows the dev cluster's database, which runs in production mode", () => {
    expect(syntheticDataAllowed("postgresql://o:p@psql-x.postgres.database.azure.com:5432/tendline_dev?sslmode=require", "production")).toBe(true);
  });

  it("refuses staging, production and any other remote database", () => {
    for (const name of ["tendline_staging", "tendline_prod", "tendline", "tendline_dev_copy"]) {
      expect(syntheticDataAllowed(`postgresql://o:p@psql-x.postgres.database.azure.com:5432/${name}?sslmode=require`, "development")).toBe(false);
    }
  });

  it("refuses an address it cannot read", () => {
    expect(syntheticDataAllowed("not a url", "development")).toBe(false);
  });
});
