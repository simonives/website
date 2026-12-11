export const ROOM_IDS = ['turnstile', 'floor', 'access', 'alcove', 'lift'];

export const CLUE_BITS = {
  initials: 1,
  cadence: 2,
  ripple_hit: 4,
  blindspot: 8,
  memo: 16,
};

export const ENDING_BITS = {
  green: 1,
  standing: 2,
  seeing: 4,
  mirror: 8,
};

export function createInitialState(spawn = { x: 2, y: 4 }) {
  return {
    version: 1,
    room: 0,
    choices: [0, 0, 0],
    clues: 0,
    endingsSeen: 0,
    player: { x: spawn.x, y: spawn.y },
  };
}

export function chooseSpaceOption(state, spaceIdx, option) {
  if (spaceIdx < 0 || spaceIdx > 2) return state;
  if (option !== 1 && option !== 2) return state;
  const choices = state.choices.slice();
  choices[spaceIdx] = option;
  return { ...state, choices };
}

export function unlockClue(state, clueKey) {
  const bit = CLUE_BITS[clueKey] || 0;
  return { ...state, clues: state.clues | bit };
}

export function markEndingSeen(state, endingKey, hasMirror = false) {
  const bit = (ENDING_BITS[endingKey] || 0) | (hasMirror ? ENDING_BITS.mirror : 0);
  return { ...state, endingsSeen: state.endingsSeen | bit };
}

export function moveToRoom(state, roomIdx, roomDef) {
  const clamped = Math.max(0, Math.min(ROOM_IDS.length - 1, roomIdx));
  const spawn = roomDef?.spawn || { x: 2, y: 4 };
  return { ...state, room: clamped, player: { x: spawn.x, y: spawn.y } };
}

export function stepPlayer(state, dx, dy, roomDef) {
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  if (nx < 1 || ny < 1 || nx >= roomDef.width - 1 || ny >= roomDef.height - 1) return state;
  if (roomDef.walls && roomDef.walls.has(`${nx},${ny}`)) return state;
  return { ...state, player: { x: nx, y: ny } };
}

export function deriveView(state) {
  const [floorChoice, accessChoice, alcoveChoice] = state.choices;
  const burdens = [];
  const auditFlags = [];

  if (floorChoice === 2) {
    burdens.push('triage');
    auditFlags.push('SLA VARIANCE');
  }
  if (accessChoice === 2) {
    burdens.push('opacity');
    auditFlags.push('TELEMETRY GAP OVERRIDE');
  }
  if (alcoveChoice === 2) {
    burdens.push('grief');
    auditFlags.push('OFF-STATION PAUSE & UNAPPROVED DISCLOSURE');
  }

  const burdenCount = burdens.length;
  const fatigue = floorChoice === 1 ? 3 : 0;
  const batch882 = floorChoice === 2 ? 'quarantined' : floorChoice === 1 ? 'verified_rubber_stamp' : 'pending';

  let compliance = 'green';
  if (auditFlags.length >= 3) compliance = 'revoked';
  else if (auditFlags.length >= 1) compliance = 'amber';

  let endingKey = 'green';
  if (burdenCount === 3) endingKey = 'seeing';
  else if (burdenCount >= 1) endingKey = 'standing';

  const hasMirror = Boolean((state.clues & CLUE_BITS.initials) && (state.clues & CLUE_BITS.memo));

  return {
    burdens,
    burdenCount,
    fatigue,
    compliance,
    auditFlags,
    batch882,
    endingKey,
    hasMirror,
  };
}
