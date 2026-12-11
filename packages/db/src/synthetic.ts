// Where synthetic data (the development seed and its shared-password logins)
// may be written: a database on this machine, outside production mode, or the
// dev cluster's database, `tendline_dev`, which holds synthetic data only.
// Never staging or production: those start empty, and people come in by
// invitation.
const LOCAL = /@(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//;
export const SYNTHETIC_CLUSTER_DATABASE = "tendline_dev";

export function syntheticDataAllowed(url: string, nodeEnv = process.env.NODE_ENV): boolean {
  if (!URL.canParse(url)) return false;
  const database = decodeURIComponent(new URL(url).pathname.slice(1));
  if (database === SYNTHETIC_CLUSTER_DATABASE) return true;
  return LOCAL.test(url) && nodeEnv !== "production";
}
