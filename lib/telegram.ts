// Small Telegram Bot API client. Server only.

export class TelegramError extends Error {
  constructor(message: string, public code: number, public retryAfter?: number, public migrateTo?: string) {
    super(message);
  }
}

export async function tg(token: string, method: string, body: Record<string, unknown> = {}): Promise<any> {
  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    // The original error can carry the address, which holds the token.
    throw new TelegramError('Telegram could not be reached', 0);
  }
  const j = await res.json().catch(() => ({}));
  if (!j.ok) {
    const to = j.parameters?.migrate_to_chat_id;
    throw new TelegramError(j.description || `Telegram error ${res.status}`, j.error_code || res.status, j.parameters?.retry_after, to ? String(to) : undefined);
  }
  return j.result;
}

export const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const sendMessage = (token: string, chatId: string, html: string, silent = false) =>
  tg(token, 'sendMessage', {
    chat_id: chatId,
    text: html,
    parse_mode: 'HTML',
    disable_notification: silent,
    link_preview_options: { is_disabled: true },
  });
