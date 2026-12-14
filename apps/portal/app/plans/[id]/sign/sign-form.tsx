"use client";
import { useRef, useState, useTransition, type PointerEvent } from "react";
import { Alert, AlertContent, AlertTitle, Button, Card, CardBody, Checkbox, Field, FieldControl, FieldLabel, FieldStatus } from "@wizeworks/silicaui-react";
import { portalWords, type Lang } from "@tendline/i18n";
import { ActionFooter } from "@/components/action-footer";
import { PAGE, READING } from "@/lib/page";
import { signPlan } from "./actions";
import { FieldMessage } from "@tendline/ui/field-message";

/** The pad's drawing box. The API accepts moves and lines inside it, whole numbers only. */
const W = 300;
const H = 120;

/**
 * PORTAL-03: the summary, "I've read it", the person's typed name and a
 * signature drawn with a finger, a pen or a mouse. Someone who cannot draw
 * picks "Type my name instead": the typed name is then the signature. From
 * 1024 px the summary moves to the side panel the page sends (what they agree
 * to, what changed).
 */
export function SignForm({
  lang,
  planId,
  signerId,
  heading,
  sub,
  agree,
  ask,
  aside,
}: {
  lang: Lang;
  planId: string;
  signerId: string;
  heading: string;
  sub: string;
  agree: string;
  /** "Renata Alvarez asked you to sign by March 5", or null. */
  ask: string | null;
  aside: React.ReactNode;
}) {
  const t = portalWords(lang);
  const [agreed, setAgreed] = useState(false);
  const [name, setName] = useState("");
  const [strokes, setStrokes] = useState<string[]>([]);
  const [typed, setTyped] = useState(false);
  const [errors, setErrors] = useState<{ agreed?: string; name?: string; signature?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const pad = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = pad.current!.getBoundingClientRect();
    const x = Math.round(Math.min(W, Math.max(0, ((e.clientX - box.left) / box.width) * W)));
    const y = Math.round(Math.min(H, Math.max(0, ((e.clientY - box.top) / box.height) * H)));
    return `${x} ${y}`;
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    pad.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    setStrokes((s) => [...s, `M${point(e)}`]);
    if (errors.signature) setErrors((x) => ({ ...x, signature: undefined }));
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!drawing.current) return;
    const p = point(e);
    setStrokes((s) => {
      const last = s.at(-1)!;
      // Skip a point the same as the one before: it adds length and nothing to see.
      return last.endsWith(p) ? s : [...s.slice(0, -1), `${last} L${p}`];
    });
  };
  const up = () => {
    drawing.current = false;
  };

  const path = strokes.join(" ");
  const lines = (path.match(/L/g) ?? []).length;

  const submit = () => {
    const found = {
      agreed: agreed ? undefined : t.readItMissing,
      name: name.trim().length >= 2 ? undefined : t.fullNameMissing,
      signature: typed || lines >= 4 ? undefined : t.signMissing,
    };
    setErrors(found);
    if (found.agreed || found.name || found.signature) return;
    setFailure(null);
    start(async () => {
      const problem = await signPlan(planId, { signerId, name: name.trim(), signature: typed ? null : path, agreed });
      if (problem) setFailure(problem);
    });
  };

  return (
    <>
      <main className={`${PAGE} ${READING} flex flex-col gap-3.5 pb-32 md:pb-12`}>
        <p className="hidden text-secondary lg:block">{sub}</p>
        {/* From 1024 px: the form on the left, what they agree to and what changed on the right. */}
        <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-3.5 md:gap-5">
        <Card className="lg:hidden">
          <CardBody className="gap-1 px-4 py-3 md:px-5 md:py-4">
            <span className="font-semibold">{heading}</span>
            <span className="text-sm text-secondary">{sub}</span>
            {ask && <span className="text-sm font-semibold text-warning">{ask}</span>}
            <span className="mt-1.5 text-sm">{agree}</span>
          </CardBody>
        </Card>

        {failure && (
          <Alert color="error" variant="soft" role="alert">
            <AlertContent>
              <AlertTitle>{failure}</AlertTitle>
            </AlertContent>
          </Alert>
        )}

        <div className="flex flex-col gap-1">
          {/* The whole row is the tap target, at least 44px tall. */}
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <Checkbox
              color={errors.agreed ? "error" : "primary"}
              size="lg"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                if (errors.agreed) setErrors((x) => ({ ...x, agreed: undefined }));
              }}
              aria-invalid={Boolean(errors.agreed)}
              aria-describedby={errors.agreed ? "agreed-error" : undefined}
            />
            <span>{t.readIt}</span>
          </label>
          {errors.agreed && (
            <FieldStatus id="agreed-error" status="error" attached={false}>
              {errors.agreed}
            </FieldStatus>
          )}
        </div>

        <Field {...(errors.name ? { status: "error" as const } : {})}>
          <FieldLabel>{t.fullName}</FieldLabel>
          <FieldControl
            render={<input className="input input-lg w-full" />}
            name="name"
            autoComplete="name"
            maxLength={120}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((x) => ({ ...x, name: undefined }));
            }}
            aria-invalid={Boolean(errors.name)}
          />
          <FieldMessage>{errors.name}</FieldMessage>
        </Field>

        <div className="flex flex-col gap-1.5">
          {typed ? (
            <>
              <span id="typed-label" className="field-label">{t.typedSignature}</span>
              {/* Where the pad was: the name as it will stand on the plan, on the same signing line. */}
              <div
                role="img"
                aria-labelledby="typed-label"
                className="input relative flex aspect-[5/2] h-auto w-full max-w-2xl items-end px-[4%] pb-[9%]"
              >
                {/* The same signing line as the pad. */}
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
                  <line x1={12} x2={W - 12} y1={H - 22} y2={H - 22} className="stroke-base-300" strokeWidth={1} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                </svg>
                {name.trim() ? (
                  <span className="relative min-w-0 truncate font-serif text-3xl italic md:text-4xl">{name.trim()}</span>
                ) : (
                  <span className="relative text-sm text-secondary">{t.typedSignatureEmpty}</span>
                )}
              </div>
            </>
          ) : (
            <>
              {/* A computer is likelier to have a mouse than a finger on the screen. */}
              <span id="pad-label" className="field-label">
                <span className="lg:hidden">{t.signHere}</span>
                <span className="hidden lg:inline">{t.signHereWide}</span>
              </span>
              {/* Silica's input box, so the border, focus ring and error colour match the name field. */}
              <div className="input relative aspect-[5/2] h-auto w-full max-w-2xl p-0" data-status={errors.signature ? "error" : undefined}>
                <svg
                  ref={pad}
                  viewBox={`0 0 ${W} ${H}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-labelledby="pad-label"
                  aria-describedby={errors.signature ? "pad-error" : "pad-hint"}
                  className="absolute inset-0 size-full cursor-crosshair touch-none"
                  onPointerDown={down}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={up}
                >
                  {/* The line people sign on. */}
                  <line x1={12} x2={W - 12} y1={H - 22} y2={H - 22} className="stroke-base-300" strokeWidth={1} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                  <path d={path} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
              </div>
              {errors.signature ? (
                <FieldStatus id="pad-error" status="error" attached={false}>
                  {errors.signature}
                </FieldStatus>
              ) : (
                <p id="pad-hint" className="sr-only">{t.signHereHint}</p>
              )}
            </>
          )}
          {/* Clear for a drawing, and the switch between drawing and typing. Each at least 44px tall. */}
          <div className="flex flex-wrap items-center gap-x-6">
            {!typed && (
              <Button type="button" variant="link" className="min-h-11 px-0" disabled={!strokes.length} onClick={() => setStrokes([])}>
                {t.clear}
              </Button>
            )}
            <Button
              type="button"
              variant="link"
              className="min-h-11 px-0"
              aria-pressed={typed}
              onClick={() => {
                setTyped((v) => !v);
                if (errors.signature) setErrors((x) => ({ ...x, signature: undefined }));
              }}
            >
              {typed ? t.drawInstead : t.typeInstead}
            </Button>
          </div>
        </div>

        <p className="text-[13px] text-secondary">{t.keptNote}</p>
        {/* On a phone the button is fixed to the bottom; from 768 px it ends the form, under the signature. */}
        <ActionFooter inline>
          <Button type="button" color="primary" size="lg" className="w-full md:w-auto md:px-10" loading={pending} onClick={submit}>
            {t.sign}
          </Button>
        </ActionFooter>
        </div>
        <aside className="hidden lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-5">{aside}</aside>
        </div>
      </main>
    </>
  );
}
