/**
 * Sends a form with a file from the browser, with real progress: fetch cannot
 * say how much has gone up. Answers the status and the JSON body, or null when
 * the connection failed.
 */
export function postForm<T>(url: string, form: FormData, onProgress: (percent: number) => void): Promise<{ status: number; body: T } | null> {
  return new Promise((resolve) => {
    const req = new XMLHttpRequest();
    req.open("POST", url);
    req.responseType = "json";
    req.upload.onprogress = (p) => p.lengthComputable && onProgress(Math.round((p.loaded / p.total) * 100));
    req.onload = () => resolve({ status: req.status, body: req.response as T });
    req.onerror = () => resolve(null);
    req.send(form);
  });
}
