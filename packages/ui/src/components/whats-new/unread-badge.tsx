"use client";

import { useState } from "react";
import { Badge } from "@wizeworks/silicaui-react";

/** Opening What's new reads it, and the page draws again. The badge stays as it was until the person leaves the page. */
export function UnreadBadge({ unread, text }: { unread: boolean; text: string }) {
  const [first] = useState(unread);
  return first ? (
    <Badge color="primary" size="sm">
      {text}
    </Badge>
  ) : null;
}
