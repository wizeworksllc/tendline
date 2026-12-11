// Address to map point (PLAT-10, VISIT-03, VISIT-10). The platform runs its own
// Nominatim, like its Valhalla, so an address never leaves our network
// (integrations.md, D-27). Local development has no geocoder: an address stays
// without a map point, and the dev seed makes up the points it needs.

export interface Point {
  lat: number;
  lng: number;
}

/** A US street address, as the agency typed it. */
export interface Address {
  line: string;
  city: string;
  zip: string;
  /** Two letters; California when left out. */
  state?: string;
}

export interface GeocodingAdapter {
  /** The address as a map point, or null when it can't be found now. Never throws for a miss. */
  locate(address: Address): Promise<Point | null>;
}

/** LOCAL DEVELOPMENT ONLY: finds nothing, so new addresses stay without a map point. */
export function noGeocoder(): GeocodingAdapter {
  return {
    async locate() {
      return null;
    },
  };
}

/** The one call the adapter makes; tests pass their own. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** A geocoder that can't be reached, is too slow, or sends something unreadable: no point this time. */
const unreachable = (e: unknown) =>
  e instanceof TypeError || e instanceof SyntaxError || (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError"));

/** Nominatim's structured /search, limited to the United States. A miss or a failure is null. */
export function nominatim(baseUrl: string, opts: { timeoutMs?: number; fetch?: Fetch } = {}): GeocodingAdapter {
  const get: Fetch = opts.fetch ?? fetch;
  return {
    async locate(a) {
      const q = new URLSearchParams({
        street: a.line,
        city: a.city,
        state: a.state ?? "CA",
        postalcode: a.zip,
        countrycodes: "us",
        format: "jsonv2",
        limit: "1",
      });
      try {
        const res = await get(`${baseUrl.replace(/\/$/, "")}/search?${q}`, {
          method: "GET",
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as { lat?: string; lon?: string }[];
        const lat = Number(body[0]?.lat);
        const lng = Number(body[0]?.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
        return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
      } catch (e) {
        if (unreachable(e)) return null;
        throw e;
      }
    },
  };
}

/**
 * NOMINATIM_URL picks the real geocoder. Without it, production refuses and
 * development finds nothing. GEOCODING=off runs a production build with no
 * geocoder on purpose: the nonprod cluster, which runs no Nominatim (hosting.md).
 * Every address is then not found and its visit is flagged for review (D-27).
 */
export function geocodingFromEnv(env: Record<string, string | undefined>): GeocodingAdapter {
  if (env.NOMINATIM_URL) return nominatim(env.NOMINATIM_URL);
  if (env.GEOCODING === "off") return noGeocoder();
  if (env.NODE_ENV === "production") throw new Error("NOMINATIM_URL must be set in production, or GEOCODING=off");
  return noGeocoder();
}
