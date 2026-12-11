// A ZIP writer with no compression ("stored"), for files people open in Excel or
// any unzip tool. Stored parts keep the writer small and the text readable in tests.
// No ZIP64: one archive holds at most 65,535 files and 4 GiB, far past one agency.

const enc = new TextEncoder();

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const MAX_FILES = 0xffff;
const MAX_BYTES = 0xffffffff;
// 1 January 2026, 00:00, in MS-DOS date and time: every part has the same date, so the same input gives the same file.
const TIME = 0;
const DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

/** Writes one part at a time and the directory at the end, so parts can be sent as they are made. */
class ZipWriter {
  private central: Uint8Array[] = [];
  private offset = 0;

  /** The bytes for one part: its header, then its contents. */
  add(name: string, content: string | Uint8Array): Uint8Array[] {
    const data = typeof content === "string" ? enc.encode(content) : content;
    const fileName = enc.encode(name);
    if (this.central.length >= MAX_FILES || this.offset + 30 + fileName.length + data.length > MAX_BYTES) {
      throw new Error("The archive is too large for a ZIP without ZIP64");
    }
    const crc = crc32(data);
    const local = new Uint8Array(30 + fileName.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // names are UTF-8
    lv.setUint16(8, 0, true);
    lv.setUint16(10, TIME, true);
    lv.setUint16(12, DATE, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, fileName.length, true);
    lv.setUint16(28, 0, true);
    local.set(fileName, 30);

    const head = new Uint8Array(46 + fileName.length);
    const cv = new DataView(head.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, TIME, true);
    cv.setUint16(14, DATE, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, fileName.length, true);
    cv.setUint32(42, this.offset, true);
    head.set(fileName, 46);
    this.central.push(head);
    this.offset += local.length + data.length;
    return [local, data];
  }

  /** The directory of every part, and the end record. */
  finish(): Uint8Array[] {
    const centralSize = this.central.reduce((n, c) => n + c.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, this.central.length, true);
    ev.setUint16(10, this.central.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, this.offset, true);
    return [...this.central, end];
  }
}

/** A whole ZIP in memory, for small files such as a workbook. */
export function zip(files: Record<string, string | Uint8Array>): Uint8Array {
  const w = new ZipWriter();
  const parts = Object.entries(files).flatMap(([name, content]) => w.add(name, content));
  parts.push(...w.finish());
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export interface ZipEntry {
  name: string;
  content: string | Uint8Array;
}

/**
 * A ZIP sent as it is made: each part is asked for only when the reader is ready,
 * so only one part is in memory at a time. A failure part way ends the stream with
 * an error, and the reader gets a broken file, never a short one that looks whole.
 */
export function zipStream(entries: AsyncIterable<ZipEntry>): ReadableStream<Uint8Array> {
  const w = new ZipWriter();
  const it = entries[Symbol.asyncIterator]();
  let done = false;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (done) return;
      const next = await it.next();
      if (next.done) {
        done = true;
        for (const p of w.finish()) controller.enqueue(p);
        controller.close();
        return;
      }
      for (const p of w.add(next.value.name, next.value.content)) controller.enqueue(p);
    },
    async cancel() {
      await it.return?.();
    },
  });
}
