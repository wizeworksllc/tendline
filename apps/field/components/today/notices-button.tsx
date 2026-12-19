import Link from "next/link";
import { Badge, Button, Indicator, IndicatorItem } from "@wizeworks/silicaui-react";
import { Bell } from "@tendline/ui/icons";

/** PLAT-04 (D-92): Notices from Today's top bar under 1024 px, with how many are new. From there the sidebar has them. */
export function NoticesButton({ unread, label }: { unread: number; label: string }) {
  return (
    <Button render={<Link href="/notifications" />} variant="ghost" shape="square" aria-label={label} className="lg:hidden">
      <Indicator>
        {unread > 0 && (
          <IndicatorItem aria-hidden>
            <Badge color="primary" size="xs">{unread > 99 ? "99+" : unread}</Badge>
          </IndicatorItem>
        )}
        <Bell aria-hidden />
      </Indicator>
    </Button>
  );
}
