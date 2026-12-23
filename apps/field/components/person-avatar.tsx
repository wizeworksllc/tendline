import { Avatar, type AvatarShape, type AvatarSize } from "@wizeworks/silicaui-react";
import { initials } from "@tendline/ui";

/**
 * PLAT-12, D-131: a colleague's or a place's photo, or two initials when there
 * is none (or it cannot be opened). The photo opens through this app at
 * /photos/:id, which the API checks. An individual shows by initials only: the
 * consultant's lists get no client photo.
 */
export function PersonAvatar({
  name,
  photoId = null,
  size,
  shape,
  className,
  label = true,
}: {
  name: string;
  photoId?: string | null;
  size?: AvatarSize;
  /** A place is a rounded square; a person is round. */
  shape?: AvatarShape;
  className?: string;
  /** False when the name is written beside it, so a screen reader does not read it twice. */
  label?: boolean;
}) {
  return (
    <Avatar
      src={photoId ? `/photos/${photoId}` : undefined}
      alt={label ? name : undefined}
      aria-hidden={label ? undefined : true}
      color="primary"
      size={size}
      shape={shape}
      className={className}
    >
      {initials(null, name)}
    </Avatar>
  );
}
