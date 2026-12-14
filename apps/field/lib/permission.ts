// What the browser says about the camera or location for this site, so the
// check-in screen tells the real cause: still asking, blocked, or allowed.
import { useEffect, useState } from "react";

/** "unknown" where the browser can't say (Firefox has no camera permission to ask about). */
export type Permission = PermissionState | "unknown";

/** Follows one permission as it changes, for as long as the screen is open. */
export function usePermission(name: "camera" | "geolocation"): Permission {
  const [state, setState] = useState<Permission>("unknown");
  useEffect(() => {
    let status: PermissionStatus | null = null;
    let gone = false;
    const update = () => status && setState(status.state);
    navigator.permissions
      ?.query({ name: name as PermissionName })
      .then((s) => {
        if (gone) return;
        status = s;
        update();
        s.addEventListener("change", update);
      })
      // A browser that can't be asked about this permission throws here: it stays "unknown".
      .catch(() => setState("unknown"));
    return () => {
      gone = true;
      status?.removeEventListener("change", update);
    };
  }, [name]);
  return state;
}
