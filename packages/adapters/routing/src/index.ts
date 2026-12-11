// Road distance between two points (EXP-01, PLAT-10). The platform runs its
// own Valhalla, so coordinates never leave our network (integrations.md).
// Local development has no Valhalla: it uses a straight-line estimate and
// says so, and production refuses to start without the real one.

export interface Point {
  lat: number;
  lng: number;
}

export interface RoadDistance {
  miles: number;
  /** Driving time in whole minutes, at least 1. */
  minutes: number;
  /** True when the miles are a straight-line estimate, not a road route. */
  estimated: boolean;
}

export interface RoutingAdapter {
  /** Road miles from one point to another, or null when no route could be found. */
  roadMiles(from: Point, to: Point): Promise<RoadDistance | null>;
}

const METERS_PER_MILE = 1609.344;
/** Roads are longer than a straight line; about a third longer in towns. */
const ROAD_FACTOR = 1.3;
/** The estimate's driving speed in miles an hour, town roads with lights. */
const ESTIMATE_MPH = 25;

function straightMeters(a: Point, b: Point): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

const tenths = (n: number) => Math.round(n * 10) / 10;

/** LOCAL DEVELOPMENT ONLY: the straight line times a road factor, marked as an estimate. */
export function straightLineEstimate(): RoutingAdapter {
  return {
    async roadMiles(from, to) {
      const miles = (straightMeters(from, to) * ROAD_FACTOR) / METERS_PER_MILE;
      return { miles: tenths(miles), minutes: Math.max(1, Math.round((miles / ESTIMATE_MPH) * 60)), estimated: true };
    },
  };
}

/** Valhalla's /route, driving. A failure or a slow answer is "no route", never an error for the caller. */
/** The one call the adapter makes; tests pass their own. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** A router that can't be reached, is too slow, or sends something unreadable: no route this time. */
const unreachable = (e: unknown) =>
  e instanceof TypeError || e instanceof SyntaxError || (e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError"));

export function valhalla(baseUrl: string, opts: { timeoutMs?: number; fetch?: Fetch } = {}): RoutingAdapter {
  const get: Fetch = opts.fetch ?? fetch;
  return {
    async roadMiles(from, to) {
      try {
        const res = await get(`${baseUrl.replace(/\/$/, "")}/route`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            locations: [
              { lat: from.lat, lon: from.lng },
              { lat: to.lat, lon: to.lng },
            ],
            costing: "auto",
            units: "miles",
            directions_type: "none",
          }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as { trip?: { summary?: { length?: number; time?: number } } };
        const miles = body.trip?.summary?.length;
        const seconds = body.trip?.summary?.time;
        if (typeof miles !== "number" || !Number.isFinite(miles)) return null;
        const minutes = typeof seconds === "number" && Number.isFinite(seconds) ? Math.max(1, Math.round(seconds / 60)) : Math.max(1, Math.round((miles / ESTIMATE_MPH) * 60));
        return { miles: tenths(miles), minutes, estimated: false };
      } catch (e) {
        if (unreachable(e)) return null;
        throw e;
      }
    },
  };
}

/** VALHALLA_URL picks the real router. Without it, production refuses and development estimates. */
export function routingFromEnv(env: Record<string, string | undefined>): RoutingAdapter {
  if (env.VALHALLA_URL) return valhalla(env.VALHALLA_URL);
  if (env.NODE_ENV === "production") throw new Error("VALHALLA_URL must be set in production");
  return straightLineEstimate();
}
