// D-37: the WizeLens HUD shows on dev pages only. The layout asks this on
// each request, so one image serves every environment (REL-02).
export function hudOn(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.TENDLINE_HUD === "on" && env.TENDLINE_ENV === "dev";
}
