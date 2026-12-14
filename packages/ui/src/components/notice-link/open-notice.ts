/**
 * PLAT-04: opening a notice. An unread notice is marked read first, so the
 * page it opens already shows the lower count. Marking it read is a courtesy:
 * when it fails (the API is down, the firewall refuses, the session ended),
 * the record still opens and the notice stays unread.
 */
export async function openNotice(markRead: () => Promise<unknown>, open: () => void): Promise<void> {
  try {
    await markRead();
    // slop-ok: the record must open even when the read mark could not be saved.
  } catch {
    // The notice stays unread; the next visit to Notices shows it again.
  }
  open();
}
