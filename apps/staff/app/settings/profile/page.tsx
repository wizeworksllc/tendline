import type { Metadata } from "next";
import { Card, CardBody, Heading } from "@wizeworks/silicaui-react";
import { SettingsPage } from "@/components/settings/settings-page";
import { PersonAvatar } from "@/components/person-avatar";
import { PhotoButton } from "@/components/photo-dialog";
import { getWords } from "@/lib/lang";
import { currentUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords();
  return { title: t.shared.settingsNav.pages.profile.label };
}

/** PLAT-12: the reader's own photo. Every staff member adds and changes their own. */
export default async function ProfileSettingsPage() {
  const [{ t }, user] = await Promise.all([getWords(), currentUser()]);
  const page = t.shared.settingsNav.pages.profile;
  const w = t.shared.photo;
  const name = user?.name ?? "";
  return (
    <SettingsPage title={page.label} description={page.summary}>
      <section aria-labelledby="photo-title" className="flex flex-col gap-3">
        <Heading level={2} size={5} id="photo-title">{w.yours}</Heading>
        <Card>
          <CardBody className="flex-row flex-wrap items-center gap-4">
            <PersonAvatar name={name} photoId={user?.photoId ?? null} size="xl" label={false} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-semibold">{name}</span>
              <p className="max-w-prose text-sm text-secondary">{user?.id && !user.support ? w.yoursText : w.noPerson}</p>
            </div>
            {user?.id && !user.support && <PhotoButton whose={{ owner: "me", id: "me", name, photoId: user.photoId }} />}
          </CardBody>
        </Card>
      </section>
    </SettingsPage>
  );
}
