/** What a student reads when every AI service is at its limit. `waitMs` is how long the limit lasts, if known. */
export function busyMessage(what: 'report' | 'transcript', waitMs = 15 * 60_000) {
  const mins = Math.max(1, Math.ceil(waitMs / 60_000));
  const when = mins > 60 ? 'later today' : `in about ${mins} minute${mins > 1 ? 's' : ''}`;
  return `Your ${what} is taking longer than usual. Keep this page open and press Retry ${when}. You won't have to do the test again.`;
}
