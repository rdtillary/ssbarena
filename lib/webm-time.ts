/**
 * Repairs the clock inside recordings made by Chrome on phones.
 *
 * Chrome sometimes stamps the first blocks of a recording from 0 and the rest from the phone's
 * uptime, so a one-minute narration claims to be five hours long. Speech services bill and limit by
 * that claimed length (one clip used up a day's allowance). This closes the jump in place: only the
 * cluster times change, never the sound, and the file keeps its size.
 */

const CLUSTER = 0x1f43b675;
const SEGMENT = 0x18538067;
const TIMECODE = 0xe7;
const SIMPLE_BLOCK = 0xa3;
const BLOCK_GROUP = 0xa0;
const BLOCK = 0xa1;
// A recorder writes sound without breaks, so a hole this long is a wrong clock, not silence.
const MAX_GAP_MS = 3000;

function readId(b: Buffer, at: number) {
  let len = 1;
  for (let mask = 0x80; len <= 4 && !(b[at] & mask); mask >>= 1) len++;
  if (len > 4 || at + len > b.length) return null;
  return { id: b.readUIntBE(at, len), len };
}

function readSize(b: Buffer, at: number) {
  let len = 1;
  for (let mask = 0x80; len <= 8 && !(b[at] & mask); mask >>= 1) len++;
  if (len > 8 || at + len > b.length) return null;
  let v = b[at] & (0xff >> len);
  let unknown = v === 0xff >> len;
  for (let i = 1; i < len; i++) {
    v = v * 256 + b[at + i];
    if (b[at + i] !== 0xff) unknown = false;
  }
  return { size: unknown ? -1 : v, len };
}

/** The same bytes with the clock repaired, or the input itself when there is nothing to fix. */
export function fixWebmClock(input: Buffer): Buffer {
  if (input.length < 64 || input.readUInt32BE(0) !== 0x1a45dfa3) return input; // not WebM
  const out = Buffer.from(input);
  let shift = 0; // ms taken off every later cluster
  let last = 0; // repaired time of the latest block
  let clock = { at: 0, len: 0, value: 0 }; // this cluster's own time
  let clusterTime = 0;
  let started = false; // a block was seen
  let first = false; // the next block is this cluster's first
  let changed = false;

  const block = (at: number) => {
    const track = readSize(input, at);
    if (!track || at + track.len + 2 > input.length) return;
    const time = clusterTime + input.readInt16BE(at + track.len);
    if (started && first && time - last > MAX_GAP_MS) {
      const cut = Math.min(time - last - 20, clock.value - shift); // 20 ms: one sound packet
      shift += cut;
      clusterTime -= cut;
      out.writeUIntBE(clusterTime, clock.at, clock.len);
      changed = true;
    }
    started = true;
    first = false;
    last = Math.max(last, clusterTime + input.readInt16BE(at + track.len));
  };

  let at = 0;
  while (at < input.length - 1) {
    const id = readId(input, at);
    const size = id && readSize(input, at + id.len);
    if (!id || !size) break;
    const body = at + id.len + size.len;
    if (id.id === SEGMENT || id.id === CLUSTER || id.id === BLOCK_GROUP) {
      at = body; // look inside
      continue;
    }
    if (size.size < 0 || body + size.size > input.length) break;
    if (id.id === TIMECODE && size.size > 0 && size.size <= 6) {
      const value = input.readUIntBE(body, size.size);
      clock = { at: body, len: size.size, value };
      clusterTime = Math.max(0, value - shift);
      first = true;
      if (shift) out.writeUIntBE(clusterTime, body, size.size);
    } else if (id.id === SIMPLE_BLOCK || id.id === BLOCK) {
      block(body);
    }
    at = body + size.size;
  }
  return changed ? out : input;
}

/** A recording that is safe to send to a speech service. Anything unexpected is passed on as it is. */
export async function repairRecording(file: File): Promise<File> {
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const fixed = fixWebmClock(input);
    return fixed === input ? file : new File([new Uint8Array(fixed)], file.name || 'recording.webm', { type: file.type });
  } catch (e) {
    console.error('Recording clock check failed', e);
    return file;
  }
}
