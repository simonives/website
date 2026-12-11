// After the Veil: Precinct 04 room data, hotspots, choices, and ending matrix.
// Vertical slice: full Spaces 1 and 2, navigable stubs for Spaces 3 and 4, and Space 5 ending readout.

export const CORP_NAME = 'Halcyon-Turbator';
export const PRECINCT_CODE = 'HT // PRECINCT 04';
export const SHIFT_STAMP = 'HALCYON-TURBATOR // PRECINCT 04 // SHIFT 04:00';

export const BRIDGE_TEXT =
  'Policy plaques sit downstream; work-system governance belongs upstream before code touches human lives. Practical wisdom (phronesis) binds institutional authority to situated human judgement where formal rules and proxy metrics give out.';

export const MIRROR_TEXT =
  'Your own initials sat on the charter plaque, and your own handwriting signed away the junior rung in Q2. Downstream compliance theatre broke down because upstream work-system governance was skipped on the 48th floor.';

export const ROOMS = [
  {
    id: 'turnstile',
    index: 0,
    code: '01',
    name: 'The Turnstile',
    heading: '01 // THE TURNSTILE - SHIFT 04:00',
    shortLabel: 'SPACE 1/5: THE TURNSTILE',
    bannerText: 'HALCYON-TURBATOR // PRECINCT 04',
    canvasAriaLabel:
      'Retro top-down architectural floorplan of Space 1: The Turnstile inside Precinct 04',
    width: 16,
    height: 10,
    spawn: { x: 2, y: 6 },
    walls: new Set(['6,4', '7,4', '8,4', '11,3', '11,4', '11,6', '11,7']),
    props: [
      { kind: 'glass_panel', x: 2, y: 1, w: 4, h: 1, label: 'RAIN GLASS' },
      { kind: 'plaque', x: 6, y: 4, w: 3, h: 1, label: 'CHARTER [B]' },
      { kind: 'turnstile_gate', x: 11, y: 5, w: 1, h: 1, label: 'GATE [C]' },
      { kind: 'exit_door', x: 14, y: 4, w: 1, h: 2, label: 'FLOOR ->' },
    ],
    intro: [
      'Rain hammers twenty storeys of concourse glass. Behind the acoustic panelling, server stacks hum like a distant tide.',
      'Yesterday on the 48th floor, insulated by rank, you legislated without a veil. You signed Precinct 04\'s operating charter: a vendor throughput rollout that cleared civic and health-logistics backlogs for two million citizens and stripped out regional hiring favouritism. You bolted a compliance plaque onto the exit gate and bypassed work-design review, override authority, and cohort transition architecture.',
      'Overnight, the thought experiment enforced Rawls\' post-veil test. Your guaranteed seat vanished. You are standing at the ground-floor turnstile in damp boots, wearing a chipped TIER-4 CONTINGENT pass, assigned to the nineteen percent who absorb the transition\'s uncosted variance.',
    ],
    ledgerIntro:
      'Two million citizens receive faster civic services under this charter, and eighty-one percent of cohorts improved. Test your commitment to the rules you signed. Scan in; your shift is already forty-seven seconds behind median.',
    choiceIndex: null,
    hotspots: [
      {
        id: 'reflection',
        key: 'A',
        label: '[A] Dark Glass Reflection',
        canvasLabel: 'GLASS [A]',
        x: 3,
        y: 2,
        approach: { x: 3, y: 3 },
        kind: 'inspect',
        clue: null,
        prose: [
          'A tired face stares back beside a frayed lanyard. High above the rain, the 48th-floor windows glow steady amber.',
        ],
        ledger:
          'Concourse glass meets acoustic ratings. Keep moving toward your assigned floor terminal.',
      },
      {
        id: 'plaque',
        key: 'B',
        label: '[B] Operating Charter Plaque',
        canvasLabel: 'PLAQUE [B]',
        x: 7,
        y: 4,
        approach: { x: 7, y: 5 },
        kind: 'inspect',
        clue: 'initials',
        prose: [
          'Brushed brass bolted into slate concrete: "HALCYON-TURBATOR: Calm systems yield civic prosperity. Every automated workflow retains accountable human oversight."',
          'Etched in tiny italics at the corner: APPROVED: EXEC COMMITTEE // Q3 beside your own former initials.',
        ],
        ledger:
          'Charter attestation recorded on-site. Evidence logged: your former initials authorised Precinct 04.',
      },
      {
        id: 'turnstile_exit',
        key: 'C',
        label: '[C] Scan Pass -> The Floor',
        canvasLabel: 'TURNSTILE [C]',
        x: 14,
        y: 5,
        altCoords: [
          { x: 11, y: 5 },
          { x: 14, y: 4 },
        ],
        approach: { x: 10, y: 5 },
        kind: 'exit',
        targetRoom: 1,
        prose: [
          'The biometric turnstile clicks amber, then green. You step through onto the main review floor.',
        ],
      },
    ],
    choicePrompt: null,
  },
  {
    id: 'floor',
    index: 1,
    code: '02',
    name: 'The Floor',
    heading: '02 // THE FLOOR - "HUMAN IN THE LOOP"',
    shortLabel: 'SPACE 2/5: THE FLOOR',
    bannerText: 'HUMAN IN THE LOOP // SLA 4.2s',
    canvasAriaLabel:
      'Retro top-down architectural floorplan of Space 2: The Floor inside Precinct 04',
    width: 16,
    height: 10,
    spawn: { x: 2, y: 7 },
    walls: new Set([
      '2,4', '3,4', '4,4',
      '6,4', '7,4', '8,4',
      '10,4', '11,4', '12,4',
    ]),
    props: [
      { kind: 'terminal_ok', x: 2, y: 4, w: 3, h: 1, label: 'OK 4.1s' },
      { kind: 'terminal_alert', x: 6, y: 4, w: 3, h: 1, label: '! >6.0s' },
      { kind: 'terminal_player', x: 10, y: 4, w: 3, h: 1, label: 'T4 LIVE' },
      { kind: 'npc', x: 7, y: 6, w: 1, h: 1, label: 'MAREN [B]' },
      { kind: 'exit_door', x: 14, y: 4, w: 1, h: 2, label: 'ACCESS ->' },
    ],
    intro: [
      'Narrow terminals cast phosphor light over damp linoleum beneath a backlit banner: HUMAN IN THE LOOP: KEEPING JUDGEMENT AT THE HEART OF AUTOMATION.',
      'At Terminal 14, veteran operator Maren works with sharp, deliberate irregularity: tapping routine clearances briskly, then pausing hard on adverse denials while crimson >6.0s variance lights blink beside her badge ID.',
    ],
    ledgerIntro:
      'The classifier cleared ninety-four percent validation accuracy and cut public waiting lists in half. Hold the 4.2-second SLA cleanly; individual pacing variance destabilises throughput.',
    choiceIndex: 0,
    hotspots: [
      {
        id: 'cadence',
        key: 'A',
        label: '[A] Queue Cadence Display (4.2s)',
        canvasLabel: 'SLA [A]',
        x: 3,
        y: 4,
        approach: { x: 3, y: 5 },
        kind: 'inspect',
        clue: 'cadence',
        prose: [
          'TARGET SLA: 4.2 SECONDS // ITEMS REMAINING: 842 // PAUSE > 6.0s LOGS VARIANCE DEMERIT. OPERATOR CONFIRMATION CERTIFIES FULL INDEPENDENT REVIEW.',
          'Reading one three-paragraph file properly takes twenty seconds.',
        ],
        ledger:
          'Queue telemetry healthy. Variance thresholds keep shift throughput predictable across Precinct 04.',
      },
      {
        id: 'maren',
        key: 'B',
        label: '[B] Speak with Maren (Terminal 14)',
        canvasLabel: 'MAREN [B]',
        x: 7,
        y: 6,
        approach: { x: 6, y: 6 },
        kind: 'dialogue',
        opensChoice: true,
        prose: [
          {
            speaker: 'MAREN',
            text: 'Keep your eyes on your own counter, rookie. Nine hundred items before dawn, four seconds a file, and your badge stamps every output as "human verified".',
          },
          'She pulls a manual quarantine hold on an adverse cut; her desk flashes crimson and her shift rate drops a band.',
          {
            speaker: 'MAREN',
            text: 'Try to verify all nine hundred inside the SLA and your head splits open by hour three while your fingers still wave errors through. I clear low-risk routine items blind so I stay standing, and eat the variance hits on the ones that hurt people. Your desk just went live. Choose how you run your queue.',
          },
        ],
        ledger:
          'The classifier cleared ninety-four percent validation accuracy and cut public waiting lists in half. Hold the 4.2-second SLA cleanly; individual pacing variance destabilises throughput.',
      },
      {
        id: 'floor_exit',
        key: 'Exit',
        label: '[Exit ->] Access Desk',
        canvasLabel: 'ACCESS ->',
        x: 14,
        y: 5,
        approach: { x: 13, y: 5 },
        kind: 'exit',
        targetRoom: 2,
        requiresChoice: true,
        blockedProse: [
          'Your terminal queue is still open. Speak with Maren at Terminal 14 and choose how you will run your shift before leaving the floor.',
        ],
      },
    ],
    choicePrompt: {
      heading: 'CHOOSE HOW YOU RUN YOUR QUEUE',
      options: [
        {
          option: 1,
          kind: 'ordinary',
          tag: '[1 // ORDINARY PATH: COMPLIANT CADENCE]',
          summary:
            'Honour the 4.2-second SLA as designed across all items (high fatigue; green queue).',
          outcomeProse: [
            'You strain your vision and nerves to keep pace with the clock. Exhaustion presses behind your eyes as automation bias takes over your thumb; batch HT-04-882 clears green as VERIFIED BY HUMAN IN THE LOOP before you can parse half its entries. Maren stays isolated eating crimson hits alone.',
          ],
          outcomeLedger: 'Green compliance. Throughput preserved.',
          audioCue: 'compliant',
        },
        {
          option: 2,
          kind: 'burdened',
          tag: '[2 // BURDENED VIRTUE: ASYMMETRIC TRIAGE]',
          summary:
            'Clear low-risk routine items green without full review to stave off collapse, and pull manual quarantine holds (UNVERIFIED - SLA INADEQUATE) on adverse denials.',
          outcomeProse: [
            'You wave routine clearances through unexamined, leaving that slice of AI work uncontrolled so two human nervous systems survive the shift, and spend every reclaimed second quarantining adverse cuts. Batch HT-04-882 locks into variance hold; crimson >6.0s demerits stamp your badge and clip your shift pay band. Maren gives you a single terse nod.',
          ],
          outcomeLedger:
            'Routine outputs left unreviewed and an audit breach on your badge. You broke formal control to improvise personal triage.',
          audioCue: 'burden',
        },
      ],
    },
  },
  {
    id: 'access',
    index: 2,
    code: '03',
    name: 'The Access Desk',
    heading: '03 // THE ACCESS DESK - VERTICAL SLICE PREVIEW',
    shortLabel: 'SPACE 3/5: ACCESS DESK',
    bannerText: 'ELIGIBILITY KIOSK // BATCH HT-04-882',
    canvasAriaLabel:
      'Retro top-down architectural floorplan of Space 3: The Access Desk inside Precinct 04',
    width: 16,
    height: 10,
    spawn: { x: 2, y: 5 },
    walls: new Set(['7,4', '8,4']),
    props: [
      { kind: 'terminal_ok', x: 7, y: 4, w: 2, h: 1, label: 'KIOSK' },
      { kind: 'exit_door', x: 14, y: 4, w: 1, h: 2, label: 'ALCOVE ->' },
    ],
    intro: [
      'Behind a glass partition, twelve-year systems analyst Tomas waits beside an eligibility kiosk reading batch HT-04-882. Full Access Desk dialogue and telemetry choices arrive in the next stage.',
    ],
    ledgerIntro:
      'Uniform response baselines remain active across Precinct 04. Proceed through the corridor toward the Study Alcove and the Glass Lift preview.',
    choiceIndex: 1,
    hotspots: [
      {
        id: 'access_stub_continue',
        key: 'Exit',
        label: '[Continue ->] Study Alcove',
        canvasLabel: 'ALCOVE ->',
        x: 14,
        y: 5,
        approach: { x: 13, y: 5 },
        kind: 'exit',
        targetRoom: 3,
      },
    ],
    choicePrompt: null,
  },
  {
    id: 'alcove',
    index: 3,
    code: '04',
    name: 'The Study Alcove',
    heading: '04 // THE STUDY ALCOVE - VERTICAL SLICE PREVIEW',
    shortLabel: 'SPACE 4/5: STUDY ALCOVE',
    bannerText: 'CAREER PORTAL // COHORT LOGS',
    canvasAriaLabel:
      'Retro top-down architectural floorplan of Space 4: The Study Alcove inside Precinct 04',
    width: 16,
    height: 10,
    spawn: { x: 2, y: 5 },
    walls: new Set(['6,4', '7,4', '8,4']),
    props: [
      { kind: 'terminal_ok', x: 6, y: 4, w: 3, h: 1, label: 'PORTAL' },
      { kind: 'exit_door', x: 14, y: 4, w: 1, h: 2, label: 'LIFT ->' },
    ],
    intro: [
      'Under rain-streaked glass, final-year student Nadia lays out timestamped rejection slips beside an archived Q2 margin brief. Full Study Alcove dialogue and choices arrive in the next stage.',
    ],
    ledgerIntro:
      'Dawn shift handover is approaching. Step forward to the Glass Lift to inspect the shift audit readout.',
    choiceIndex: 2,
    hotspots: [
      {
        id: 'alcove_stub_continue',
        key: 'Exit',
        label: '[Continue ->] The Glass Lift',
        canvasLabel: 'LIFT ->',
        x: 14,
        y: 5,
        approach: { x: 13, y: 5 },
        kind: 'exit',
        targetRoom: 4,
      },
    ],
    choicePrompt: null,
  },
  {
    id: 'lift',
    index: 4,
    code: '05',
    name: 'The Glass Lift',
    heading: '05 // THE GLASS LIFT - END OF SHIFT',
    shortLabel: 'SPACE 5/5: THE GLASS LIFT',
    bannerText: 'EXIT TERMINAL // SHIFT AUDIT',
    canvasAriaLabel:
      'Retro top-down architectural floorplan of Space 5: The Glass Lift inside Precinct 04',
    width: 16,
    height: 10,
    spawn: { x: 4, y: 5 },
    walls: new Set(['10,3', '11,3', '10,7', '11,7']),
    props: [
      { kind: 'lift_cabin', x: 10, y: 4, w: 3, h: 3, label: 'EXPRESS LIFT' },
    ],
    intro: [
      'Grey dawn breaks through the rain. Halcyon-Turbator\'s exit terminal reads your Tier-4 badge and compiles your shift.',
    ],
    ledgerIntro: null,
    choiceIndex: null,
    hotspots: [
      {
        id: 'lift_terminal',
        key: 'A',
        label: '[A] Shift Audit Readout',
        canvasLabel: 'AUDIT [A]',
        x: 10,
        y: 5,
        approach: { x: 9, y: 5 },
        kind: 'inspect',
        clue: null,
        prose: [
          'The terminal prints your final shift balance across Precinct 04.',
        ],
      },
    ],
    choicePrompt: null,
  },
];

export const ENDINGS = {
  green: {
    key: 'green',
    title: 'The Green Balance',
    readout:
      'SHIFT COMPLETE // COMPLIANCE: GREEN // DOWNSTREAM SLA MET // EXPRESS ACCESS RESTORED.',
    paragraphs: [
      'The Rawlsian test opens the express lift back toward the 48th floor. The macro-dashboard gleams without a blemish, while the human ledger stands in plain view below.',
      'Your own hands tremble from unsustainable review fatigue, worn hollow by a 4.2-second pace built for silicon. At Terminal 14, Maren remains isolated under crimson variance penalties, absorbing liability for nine hundred decisions a shift.',
      'The lift rises smoothly into the clouds; every person on Precinct 04 paid the balance.',
    ],
  },
  standing: {
    key: 'standing',
    title: 'The Cost of Staying Standing',
    readout:
      'SHIFT COMPLETE // COMPLIANCE: AMBER (UNDER REVIEW) // AUDIT FLAGS RECORDED.',
    paragraphs: [
      'The audit terminal blinks amber. Your badge records variance flags alongside genuine human relief where you refused to wave an adverse cut past unexamined.',
      'The lift doors open to the wet concourse. You walk out carrying real moral residue, clearer than you were at midnight and stripped of easy comfort.',
    ],
  },
  seeing: {
    key: 'seeing',
    title: 'The Weight of Seeing',
    readout:
      'SHIFT TERMINATED // TIER-4 PASS REVOKED // AUDIT FLAGS: 3 (SLA VARIANCE, TELEMETRY OVERRIDE, UNAPPROVED DISCLOSURE).',
    paragraphs: [
      'The express lift locks red against upward travel. Automated payroll severing flashes across your screen on the spot: employment terminated. Under boardroom measures, you leave measurably worse off: flagged, unemployed, and stripped of institutional shelter.',
      'Ten minutes later at shift change, the street-level doors open onto hard-won reality. Your mind is clear and intact, spared the numbing collapse of pretending an unworkable SLA was fair. Maren pours half her thermos tea into a spare cup beside the rain glass while solidarity and active mutual support stand solid beside you on the pavement.',
    ],
  },
};
