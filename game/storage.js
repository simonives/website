export const STORAGE_KEY = 'simonives.veil.v1';
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const DECODE_MAP = new Map(ALPHABET.split('').map((c, i) => [c, i]));

function crc8(payload22) {
  let crc = 0x00;
  const bytes = [(payload22 >>> 16) & 0xff, (payload22 >>> 8) & 0xff, payload22 & 0xff];
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) {
      crc = (crc & 0x80) ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}

export function encodeSaveCode(state) {
  if (!state || typeof state !== 'object') state = {};
  const version = Math.max(1, Math.min(7, state.version | 0));
  const room = Math.max(0, Math.min(4, state.room | 0));
  const c0 = Math.max(0, Math.min(2, state.choices?.[0] | 0));
  const c1 = Math.max(0, Math.min(2, state.choices?.[1] | 0));
  const c2 = Math.max(0, Math.min(2, state.choices?.[2] | 0));
  const clues = (state.clues | 0) & 0x1f;
  const endingsSeen = (state.endingsSeen | 0) & 0x1f;

  const payload =
    (version << 19) |
    (room << 16) |
    (c0 << 14) |
    (c1 << 12) |
    (c2 << 10) |
    (clues << 5) |
    endingsSeen;

  const packed30 = ((payload >>> 0) * 256) + crc8(payload);
  let chars = '';
  let n = packed30;
  for (let i = 0; i < 6; i++) {
    chars = ALPHABET[n % 32] + chars;
    n = Math.floor(n / 32);
  }
  return `VEIL-${chars}`;
}

export function decodeSaveCode(raw) {
  if (typeof raw !== 'string') return { ok: false, error: 'Enter a six-character save code.' };
  const cleaned = raw.trim().toUpperCase().replace(/^VEIL-/, '').replace(/[-\s]/g, '');
  if (cleaned.length !== 6) return { ok: false, error: 'Save code must contain six characters after VEIL-.' };

  let packed30 = 0;
  for (const ch of cleaned) {
    const normalized = ch === 'O' ? '0' : (ch === 'I' || ch === 'L') ? '1' : ch;
    if (!DECODE_MAP.has(normalized)) return { ok: false, error: 'Save code contains an unrecognised character.' };
    packed30 = packed30 * 32 + DECODE_MAP.get(normalized);
  }

  const expectedCrc = packed30 % 256;
  const payload = Math.floor(packed30 / 256);
  if (crc8(payload) !== expectedCrc) {
    return { ok: false, error: 'Save code checksum failed. Check each character and try again.' };
  }

  const version = (payload >>> 19) & 0x7;
  const room = Math.min(4, (payload >>> 16) & 0x7);
  const c0 = Math.min(2, (payload >>> 14) & 0x3);
  const c1 = Math.min(2, (payload >>> 12) & 0x3);
  const c2 = Math.min(2, (payload >>> 10) & 0x3);
  const clues = (payload >>> 5) & 0x1f;
  const endingsSeen = payload & 0x1f;

  if (version !== 1) return { ok: false, error: 'Unsupported save-code version.' };
  return {
    ok: true,
    state: { version, room, choices: [c0, c1, c2], clues, endingsSeen, player: { x: 2, y: 4 } },
  };
}

function resolveStore(explicitStore) {
  if (explicitStore !== undefined) return explicitStore;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function createStorage(store) {
  return {
    load() {
      try {
        const backing = resolveStore(store);
        if (!backing) return null;
        const raw = backing.getItem(STORAGE_KEY);
        if (!raw) return null;
        const decoded = decodeSaveCode(raw);
        return decoded.ok ? decoded.state : null;
      } catch {
        return null;
      }
    },
    save(state) {
      try {
        const backing = resolveStore(store);
        if (!backing) return false;
        backing.setItem(STORAGE_KEY, encodeSaveCode(state));
        return true;
      } catch {
        return false;
      }
    },
    clear() {
      try {
        const backing = resolveStore(store);
        if (!backing) return false;
        backing.removeItem(STORAGE_KEY);
        return true;
      } catch {
        return false;
      }
    },
  };
}
