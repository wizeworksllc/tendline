"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Card,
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
  FileUpload,
  Progress,
} from "@wizeworks/silicaui-react";
import {
  BRAND_IMAGE_MAX_BYTES,
  BRAND_IMAGE_SLOTS,
  PORTRAIT_MIN_SIZE,
  SITE_PHOTO_MAX_BYTES,
  SITE_PHOTO_MIN_WIDTH,
  type ApiError,
  type SiteImage,
  type SiteImageSlot,
} from "@tendline/contracts";
import { RemoveButton } from "@/components/remove-button";
import { words } from "@/lib/words";
import { removeSiteImage } from "./actions";

const isBrand = (slot: SiteImageSlot) => (BRAND_IMAGE_SLOTS as readonly string[]).includes(slot);

/** Where each image shows, and what shows when there is none. */
const USE: Record<SiteImageSlot, { where: string; without: string; shape: string }> = {
  logo: { where: "The top of every page, and sign-in pages.", without: "The icon and the wordmark, or the icon and your name.", shape: "Wide: the mark and the name together." },
  logo_dark: { where: "The website footer, on the dark background.", without: "The icon and the dark wordmark, or your name in white.", shape: "Wide, drawn in light colors." },
  icon: { where: "Beside your name at the top of the website and in the footer, and on the browser tab.", without: "Your initials on your main color.", shape: "Square: the mark on its own." },
  wordmark: { where: "Beside the icon, when there is no logo.", without: "Your name in text.", shape: "Wide: the name on its own." },
  wordmark_dark: { where: "Beside the icon in the footer, when there is no dark logo.", without: "Your name in white text.", shape: "Wide, drawn in light colors." },
  hero: { where: "The top of the home page.", without: "The home page shows no photo.", shape: "A wide photo, 5 by 4 or wider." },
  service_crisis: { where: "Beside crisis services on the home page.", without: "The service shows no photo.", shape: "A photo, 4 by 3." },
  service_fbs: { where: "Beside behavior services on the home page.", without: "The service shows no photo.", shape: "A photo, 4 by 3." },
  service_consulting: { where: "Beside consulting on the home page.", without: "The service shows no photo.", shape: "A photo, 4 by 3." },
  service_training: { where: "Beside training on the home page.", without: "The service shows no photo.", shape: "A photo, 4 by 3." },
};

const BRAND_ACCEPT = "image/svg+xml,image/png,image/webp,image/jpeg,.svg,.png,.webp,.jpg,.jpeg";
const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

/** WEB-08: one place for an image, with what is there now and the buttons to change it. */
export function ImageSlot({ slot, image, agencyName }: { slot: SiteImageSlot; image: SiteImage | null; agencyName: string }) {
  const use = USE[slot];
  const name = words.siteImageSlot[slot];
  const dark = slot.endsWith("_dark");
  const brand = isBrand(slot);
  return (
    <Card>
      <CardBody className="gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h3>{name}</h3>
            <p className="text-sm text-secondary">{use.where}</p>
          </div>
          <div className="flex gap-2">
            <UploadImageDialog url={`/settings/website/images/${slot}`} name={name.toLowerCase()} kind={brand ? "brand" : "photo"} shape={use.shape} replacing={Boolean(image)} />
            {image && (
              <RemoveButton
                label="Remove"
                title={`Remove the ${name.toLowerCase()}?`}
                confirmLabel="Remove image"
                pendingLabel="Removing…"
                cancelLabel="Keep image"
                impact={async () => ({ lines: [{ tone: "main", result: "It comes off the website at once", detail: `In its place: ${use.without.charAt(0).toLowerCase()}${use.without.slice(1)}` }], error: null })}
                remove={() => removeSiteImage(slot)}
              />
            )}
          </div>
        </div>
        {image ? (
          <div data-theme={dark ? "dark" : undefined} className={`flex items-center justify-center rounded-field bg-base-200 ${brand ? "h-28 p-4" : "aspect-[4/3] overflow-hidden"}`}>
            <img
              src={image.src}
              alt={brand ? `${agencyName} ${name.toLowerCase()}` : (image.alt?.en ?? "")}
              className={brand ? "max-h-full max-w-full object-contain" : "size-full object-cover"}
            />
          </div>
        ) : (
          <p className="text-sm">
            <span className="text-secondary">Not uploaded. The website shows: </span>
            {use.without}
          </p>
        )}
        {image && !brand && image.alt && (
          <p className="text-sm text-secondary">{`Described as: ${image.alt.en}`}</p>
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
  name,
  kind,
  shape,
  replacing,
}: {
  url: string;
  /** What is uploaded, as in "Upload the logo": "logo", "portrait of Ana Reyes". */
  name: string;
  kind: "brand" | "photo" | "portrait";
  shape: string;
  replacing: boolean;
}) {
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
    if (!file) return setError("Choose an image to upload");
    if (photo && (!altEn.trim() || !altEs.trim())) return setError("Describe the photo in English and in Spanish");
    if (!brand && !consent) return setError(photo ? "Confirm you may use this photo, and that it shows no client or you have their written consent" : "Confirm this person agreed to show their photo and name");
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
        setError("The upload did not finish. Try again.");
      }
    };
    req.onerror = () => {
      xhr.current = null;
      setProgress(null);
      setError("The upload did not finish. Check the connection and try again.");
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
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger>
        <Button size="sm">{replacing ? "Replace" : "Upload"}</Button>
      </DialogTrigger>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{`${replacing ? "Replace" : "Upload"} the ${name}`}</DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {brand ? `${shape} An SVG stays sharp at every size. Anyone can see it on your website.` : `${shape} Anyone can see it on your website.`}
        </DialogDescription>
        <form onSubmit={send} className="mt-2 flex flex-col gap-4">
          {uploading ? (
            <Progress color="primary" value={progress} showValue label={`Uploading ${file?.name ?? ""}`} />
          ) : (
            <FileUpload
              accept={brand ? BRAND_ACCEPT : PHOTO_ACCEPT}
              multiple={false}
              maxSize={brand ? BRAND_IMAGE_MAX_BYTES : SITE_PHOTO_MAX_BYTES}
              value={files}
              onFilesChange={(next) => {
                const last = next.at(-1);
                setFiles(last ? [last] : []);
                setError(null);
              }}
              title="Drop an image here, or click to choose one"
              hint={
                brand
                  ? "SVG, PNG, WebP or JPEG, up to 2 MB"
                  : photo
                    ? `JPEG, PNG or WebP, at least ${SITE_PHOTO_MIN_WIDTH} pixels wide, up to 8 MB`
                    : `JPEG, PNG or WebP, at least ${PORTRAIT_MIN_SIZE} pixels wide and tall, up to 8 MB`
              }
            />
          )}
          {photo && (
            <>
              <Field>
                <FieldLabel required>What the photo shows, in English</FieldLabel>
                <FieldControl value={altEn} onChange={(e) => setAltEn(e.target.value)} maxLength={200} required disabled={uploading} autoComplete="off" />
              </Field>
              <Field>
                <FieldLabel required>What the photo shows, in Spanish</FieldLabel>
                <FieldControl lang="es" value={altEs} onChange={(e) => setAltEs(e.target.value)} maxLength={200} required disabled={uploading} autoComplete="off" />
              </Field>
              <p className="text-sm text-secondary">People who cannot see the photo hear this instead. Say what is in it: &quot;Two staff members at a table with a parent&quot;.</p>
            </>
          )}
          {!brand && (
            <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={uploading} color="primary">
              {photo ? "We may use this photo (our own, or licensed stock), and it shows no client, or we have their written consent" : "This person agreed to show this photo and their name on the website"}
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
                Cancel upload
              </Button>
            ) : (
              <DialogClose>
                <Button type="button" variant="ghost" color="neutral">Cancel</Button>
              </DialogClose>
            )}
            <Button type="submit" loading={uploading} disabled={!file}>{replacing ? "Replace" : "Upload"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
