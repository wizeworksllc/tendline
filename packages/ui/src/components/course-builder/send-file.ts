// LMS-06: one small upload (a PDF, a picture, a captions file), with its progress.

export type Sent<T> = { ok: true; body: T } | { ok: false; refused: string | null };

/** The API's own words for a refusal, when it gave any. */
function refusal(text: string): string | null {
  try {
    return (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? null;
  } catch (e) {
    // Not JSON: the answer came from something on the way, not from the API.
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}

/** Sends the file and gives the API's answer. `progress` is 0 to 100. */
export function sendFile<T>(url: string, file: File, progress: (percent: number) => void, signal?: AbortSignal): Promise<Sent<T>> {
  return new Promise((done) => {
    const req = new XMLHttpRequest();
    req.open("POST", url);
    req.upload.onprogress = (e) => e.lengthComputable && progress(Math.round((e.loaded / e.total) * 100));
    req.onload = () => done(req.status === 201 ? { ok: true, body: JSON.parse(req.responseText) as T } : { ok: false, refused: refusal(req.responseText) });
    req.onerror = () => done({ ok: false, refused: null });
    req.onabort = () => done({ ok: false, refused: null });
    signal?.addEventListener("abort", () => req.abort(), { once: true });
    const form = new FormData();
    form.set("file", file);
    req.send(form);
  });
}
