"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Card,
  Heading,
  CardBody,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldControl,
  FieldLabel,
  Progress,
} from "@wizeworks/silicaui-react";
import { FileDrop } from "@tendline/ui/file-drop";
import {
  BRAND_IMAGE_MAX_BYTES,
  BRAND_IMAGE_SLOTS,
  PORTRAIT_MIN_SIZE,
  SIGN_IN_PHOTO_SLOT,
  SITE_PHOTO_MAX_BYTES,
  SITE_PHOTO_MIN_WIDTH,
  type ApiError,
  type SiteImage,
  type SiteImageSlot,
} from "@tendline/contracts";
import { useWords } from "@/components/lang";
import { RemoveButton } from "@/components/remove-button";
import { removeSiteImage } from "./actions";

const isBrand = (slot: SiteImageSlot) => (BRAND_IMAGE_SLOTS as readonly string[]).includes(slot);

const BRAND_ACCEPT = "image/svg+xml,image/png,image/webp,image/jpeg,.svg,.png,.webp,.jpg,.jpeg";
const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

/** WEB-08: one place for an image, with what is there now and the buttons to change it. */
export function ImageSlot({ slot, image, agencyName }: { slot: SiteImageSlot; image: SiteImage | null; agencyName: string }) {
  const { lang, t, terms } = useWords();
  const w = t.settings.website.image;
  // Where the image shows, what shows when there is none, and the shape it needs.
  const use = w.use[slot];
  const name = terms.siteImageSlot[slot];
  const dark = slot.endsWith("_dark");
  const brand = isBrand(slot);
  // D-60: the sign-in photo shows on the sign-in pages, not the website.
  const signIn = slot === SIGN_IN_PHOTO_SLOT;
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Heading level={3} size={6}>{name}</Heading>
            <p className="text-sm text-secondary">{use.where}</p>
          </div>
          <div className="flex gap-2">
            <UploadImageDialog url={`/settings/website/images/${slot}`} the={use.the} kind={brand ? "brand" : "photo"} shape={use.shape} replacing={Boolean(image)} {...(signIn ? { about: w.aboutSignIn(use.shape) } : {})} />
            {image && (
              <RemoveButton
                label={t.common.remove}
                title={w.removeTitle(use.the)}
                confirmLabel={w.removeImage}
                pendingLabel={t.settings.removing}
                cancelLabel={w.keepImage}
                impact={async () => ({ lines: [{ tone: "main", result: signIn ? w.offSignIn : w.offNow, detail: w.inPlace(`${use.without.charAt(0).toLowerCase()}${use.without.slice(1)}`) }], error: null })}
                remove={() => removeSiteImage(slot)}
              />
            )}
          </div>
        </div>
        {image ? (
          <div data-theme={dark ? "dark" : undefined} className={`flex items-center justify-center rounded-field bg-base-200 ${brand ? "h-28 p-4" : "aspect-[4/3] overflow-hidden"}`}>
            <img
              src={image.src}
              alt={brand ? w.brandAlt(agencyName, name) : (image.alt?.[lang] ?? "")}
              className={brand ? "max-h-full max-w-full object-contain" : "size-full object-cover"}
            />
          </div>
        ) : (
          <p className="text-sm">
            <span className="text-secondary">{signIn ? w.notUploadedHere : w.notUploaded}</span>
            {use.without}
          </p>
        )}
        {image && !brand && image.alt && (
          <p className="text-sm text-secondary">{w.describedAs(image.alt[lang])}</p>
        )}
      </CardBody>
    </Card>
  );
}

/**
 * WEB-08, WEB-09: upload one image to a place, or a person's portrait. It goes
 * up with real progress and can be cancelled (components.md: FileUpload); the
 * server reads the type and size from the bytes again.
 */
export function UploadImageDialog({
  url,
  the,
  kind,
  shape,
  replacing,
  about,
}: {
  url: string;
  /** What is uploaded, with its article, as in "Upload the logo": "the logo", "the portrait of Ana Reyes". */
  the: string;
  kind: "brand" | "photo" | "portrait";
  shape: string;
  replacing: boolean;
  /** What the dialog says about where the image shows, when it is not the website. */
  about?: string;
}) {
  const { lang, t } = useWords();
  const w = t.settings.website.image;
  const router = useRouter();
  const brand = kind === "brand";
  const photo = kind === "photo";
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [altEn, setAltEn] = useState("");
  const [altEs, setAltEs] = useState("");
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const file = files[0] ?? null;

  function changeOpen(next: boolean) {
    if (!next) {
      xhr.current?.abort();
      setFiles([]);
      setAltEn("");
      setAltEs("");
      setConsent(false);
      setProgress(null);
      setError(null);
    }
    setOpen(next);
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError(w.chooseImage);
    if (photo && (!altEn.trim() || !altEs.trim())) return setError(w.describeBoth);
    if (!brand && !consent) return setError(photo ? w.confirmPhoto : w.confirmPortrait);
    const form = new FormData();
    form.set("file", file);
    if (photo) {
      form.set("altEn", altEn.trim());
      form.set("altEs", altEs.trim());
    }
    if (!brand) form.set("consent", "1");
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("PUT", url);
    req.upload.onprogress = (p) => p.lengthComputable && setProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => {
      xhr.current = null;
      if (req.status === 200) {
        router.refresh();
        changeOpen(false);
        return;
      }
      setProgress(null);
      try {
        setError((JSON.parse(req.responseText) as ApiError).error.message);
      } catch {
        setError(w.failed);
      }
    };
    req.onerror = () => {
      xhr.current = null;
      setProgress(null);
      setError(w.offline);
    };
    req.onabort = () => {
      xhr.current = null;
      setProgress(null);
    };
    setError(null);
    setProgress(0);
    req.send(form);
  }

  const uploading = progress !== null;
  return (
    <Dialog open={open} disablePointerDismissal onOpenChange={changeOpen}>
      <DialogTrigger>
        <Button size="sm" className="max-sm:min-h-11 max-sm:px-4">{replacing ? w.replace : w.upload}</Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{w.uploadTitle(replacing, the)}</DialogTitle>
        </DialogHeader>
        <DialogDescription>{about ?? (brand ? w.aboutBrand(shape) : w.about(shape))}</DialogDescription>
        <form onSubmit={send} className="mt-2 flex flex-col gap-4">
          {uploading ? (
            <Progress color="primary" value={progress} showValue label={w.uploading(file?.name ?? "")} />
          ) : (
            <FileDrop lang={lang}
              accept={brand ? BRAND_ACCEPT : PHOTO_ACCEPT}
              multiple={false}
              maxSize={brand ? BRAND_IMAGE_MAX_BYTES : SITE_PHOTO_MAX_BYTES}
              value={files}
              onFilesChange={(next) => {
                const last = next.at(-1);
                setFiles(last ? [last] : []);
                setError(null);
              }}
              title={w.drop}
              hint={brand ? w.brandHint : photo ? w.photoHint(SITE_PHOTO_MIN_WIDTH) : w.portraitHint(PORTRAIT_MIN_SIZE)}
            />
          )}
          {photo && (
            <>
              <Field>
                <FieldLabel required>{w.altEn}</FieldLabel>
                <FieldControl lang="en" value={altEn} onChange={(e) => setAltEn(e.target.value)} maxLength={200} required disabled={uploading} autoComplete="off" />
              </Field>
              <Field>
                <FieldLabel required>{w.altEs}</FieldLabel>
                <FieldControl lang="es" value={altEs} onChange={(e) => setAltEs(e.target.value)} maxLength={200} required disabled={uploading} autoComplete="off" />
              </Field>
              <p className="text-sm text-secondary">{w.altText}</p>
            </>
          )}
          {!brand && (
            <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={uploading} color="primary">
              {photo ? w.consentPhoto : w.consentPortrait}
            </Checkbox>
          )}
          {error && (
            <Alert role="alert" color="error" variant="soft">
              {error}
            </Alert>
          )}
          <DialogFooter>
            {uploading ? (
              <Button type="button" variant="ghost" color="neutral" onClick={() => xhr.current?.abort()}>
                {w.cancelUpload}
              </Button>
            ) : (
              <DialogClose>
                <Button type="button" variant="ghost" color="neutral">{t.common.cancel}</Button>
              </DialogClose>
            )}
            <Button type="submit" loading={uploading} disabled={!file}>{replacing ? w.replace : w.upload}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
