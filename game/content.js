// After the Veil: Full 5-space Precinct 04 narrative, cross-room ripples, and ending matrix.

import {
  createInitialState,
  chooseSpaceOption,
  unlockClue,
  deriveView,
} from './engine.js';

export const CORP_NAME = 'Halcyon-Turbator';
export const PRECINCT_CODE = 'HT // PRECINCT 04';
export const SHIFT_STAMP = 'HALCYON-TURBATOR // PRECINCT 04 // SHIFT 04:00';

export const BRIDGE_TEXT =
  'Compliance plaques sit downstream; work-system governance belongs upstream before code touches human lives. Practical wisdom (phronesis) binds institutional authority to situated human judgement where formal rules and proxy metrics give out.';

export const MIRROR_TEXT =
  'Your own initials sat on the charter plaque, and your own handwriting signed away the grad rung in Q2. Downstream compliance theatre failed because upstream work-system governance was skipped on the 48th floor.';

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
    width: 12,
    height: 10,
    spawn: { x: 2, y: 6 },
    walls: new Set(['5,4', '6,4', '8,3', '8,4', '8,6', '8,7']),
    props: [
      { kind: 'glass_panel', x: 1, y: 2, w: 3, h: 1, label: 'GLASS [A]' },
      { kind: 'plaque', x: 5, y: 4, w: 2, h: 1, label: 'PLAQUE [B]' },
      { kind: 'turnstile_gate', x: 8, y: 5, w: 1, h: 1, label: 'GATE [C]' },
      { kind: 'exit_door', x: 10, y: 4, w: 1, h: 2, label: 'FLOOR ->' },
    ],
    intro: [
      'Rain slams twenty storeys of concourse glass; behind acoustic panels, server stacks hum like a low tide.',
      "Yesterday on the 48th floor you signed Precinct 04's charter: clearing queues for two million people and breaking regional hiring favouritism. You bolted a compliance plaque on the gate, skipping work-design review, override authority, and grad transition planning.",
      "Overnight, Rawls' post-veil test collected. Your 48th-floor seat is gone. You stand at the turnstile in wet boots with a chipped TIER-4 CONTINGENT pass, carrying uncosted variance.",
    ],
    ledgerIntro:
      "Two million claims cleared a week early. Eighty-one percent of cohorts came out ahead. Drop the theatrics over your badge. Scan in; you're forty-seven seconds down.",
    choiceIndex: null,
    hotspots: [
      {
        id: 'reflection',
        key: 'A',
        label: '[A] Dark Glass Reflection',
        canvasLabel: 'GLASS [A]',
        x: 2,
        y: 2,
        approach: { x: 2, y: 3 },
        kind: 'inspect',
        clue: null,
        prose: [
          'A tired stranger looks back over a frayed lanyard. Above the rain line, the 48th-floor windows glow steady amber.',
        ],
      },
      {
        id: 'plaque',
        key: 'B',
        label: '[B] Operating Charter Plaque',
        canvasLabel: 'PLAQUE [B]',
        x: 5,
        y: 4,
        approach: { x: 5, y: 5 },
        kind: 'inspect',
        clue: 'initials',
        prose: [
          'Brushed brass in slate: "HALCYON-TURBATOR: Calm systems yield civic prosperity. Every automated workflow retains accountable human oversight." Etched in small italics at the corner: APPROVED: EXEC COMMITTEE // Q3, beside your initials.',
        ],
      },
      {
        id: 'turnstile_exit',
        key: 'C',
        label: '[C] Scan Pass -> The Floor',
        canvasLabel: 'TURNSTILE [C]',
        x: 10,
        y: 5,
        altCoords: [
          { x: 8, y: 5 },
          { x: 10, y: 4 },
          { x: 11, y: 5 },
        ],
        approach: { x: 7, y: 5 },
        kind: 'exit',
        targetRoom: 1,
        prose: [
          'The turnstile clicks amber, then green. You step through onto the main floor.',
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
    width: 12,
    height: 10,
    spawn: { x: 1, y: 7 },
    walls: new Set(['2,4', '3,4', '5,4', '6,4', '8,4', '9,4']),
    props: [
      { kind: 'terminal_ok', x: 2, y: 4, w: 2, h: 1, label: 'OK 4.1s' },
      { kind: 'terminal_alert', x: 5, y: 4, w: 2, h: 1, label: '! >6.0s' },
      { kind: 'terminal_player', x: 8, y: 4, w: 2, h: 1, label: 'T4 LIVE' },
      { kind: 'npc', x: 5, y: 6, w: 1, h: 1, label: 'MAREN [B]' },
      { kind: 'exit_door', x: 10, y: 4, w: 1, h: 2, label: 'ACCESS ->' },
    ],
    intro: [
      'Narrow terminals throw green light across damp linoleum under a backlit sign: HUMAN IN THE LOOP: KEEPING JUDGEMENT AT THE HEART OF AUTOMATION.',
      'At Terminal 14, Maren works in jagged bursts: waving routine items fast, then stopping hard on adverse cuts as crimson >6.0s variance lights flash.',
    ],
    ledgerIntro:
      'Ninety-four percent validation accuracy in trials. Halved the municipal backlog. Hold the four-point-two; drifting off cadence breaks the line.',
    choiceIndex: 0,
    hotspots: [
      {
        id: 'cadence',
        key: 'A',
        label: '[A] Queue Cadence Display (4.2s)',
        canvasLabel: 'SLA [A]',
        x: 2,
        y: 4,
        approach: { x: 2, y: 5 },
        kind: 'inspect',
        clue: 'cadence',
        prose: [
          'TARGET SLA: 4.2s // REMAINING: 842 // PAUSE >6.0s LOGS VARIANCE DEMERIT. OPERATOR CONFIRMATION CERTIFIES FULL INDEPENDENT REVIEW. Reading one three-paragraph file takes twenty seconds.',
        ],
      },
      {
        id: 'maren',
        key: 'B',
        label: '[B] Speak with Maren (Terminal 14)',
        canvasLabel: 'MAREN [B]',
        x: 5,
        y: 6,
        approach: { x: 4, y: 6 },
        kind: 'dialogue',
        opensChoice: true,
        prose: [
          {
            speaker: 'MAREN',
            text: "Don't talk to me on a live clock. Nine hundred before dawn. Four point two seconds each, and your badge stamps every single one as 'human verified'.",
          },
          'She pulls a manual hold on an adverse cut; her desk chimes low and her pay band drops.',
          {
            speaker: 'MAREN',
            text: "Try reading all nine hundred properly and your eyes pack it in by three AM. Worse, your thumb still hits green out of habit. I wave the harmless stuff through blind so I stay upright, then wear the variance hits on the cuts that actually wreck someone's week. Your terminal's live. Run it how you like.",
          },
        ],
        ledger:
          'Ninety-four percent validation accuracy in trials. Halved the municipal backlog. Hold the four-point-two; drifting off cadence breaks the line.',
      },
      {
        id: 'floor_exit',
        key: 'Exit',
        label: '[Exit ->] Access Desk',
        canvasLabel: 'ACCESS ->',
        x: 10,
        y: 5,
        altCoords: [
          { x: 10, y: 4 },
          { x: 11, y: 5 },
        ],
        approach: { x: 9, y: 6 },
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
          summary: 'Hold the 4.2-second SLA across every item as written.',
          outcomeProse: [
            'Your eyes burn chasing the clock. Exhaustion presses behind your temples as muscle memory takes your thumb; batch HT-04-882 clears green as VERIFIED BY HUMAN IN THE LOOP unread. Maren wears crimson demerits alone.',
          ],
          outcomeLedger: 'Green queue. Throughput intact.',
          audioCue: 'compliant',
        },
        {
          option: 2,
          kind: 'burdened',
          tag: '[2 // BURDENED VIRTUE: ASYMMETRIC TRIAGE]',
          summary:
            "Share Maren's risk: wave low-risk routine items green without full review to stay standing, and quarantine adverse cuts under UNVERIFIED - SLA INADEQUATE.",
          outcomeProse: [
            'You wave routine clearances unexamined so two nervous systems reach dawn, then spend reclaimed seconds quarantining adverse denials. Batch HT-04-882 locks on hold; crimson >6.0s demerits clip your pay band. Maren gives one quick nod without looking up.',
          ],
          outcomeLedger:
            'Routine AI output left unreviewed and a variance strike on your badge. You broke formal control to improvise.',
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
    heading: '03 // THE ACCESS DESK - ALGORITHMIC PACE EXCLUSION',
    shortLabel: 'SPACE 3/5: ACCESS DESK',
    bannerText: 'ELIGIBILITY KIOSK // BATCH HT-04-882',
    canvasAriaLabel:
      'Retro top-down architectural floorplan of Space 3: The Access Desk inside Precinct 04',
    width: 12,
    height: 10,
    spawn: { x: 1, y: 7 },
    walls: new Set(['4,3', '4,4', '4,5', '6,4', '7,4']),
    props: [
      { kind: 'glass_partition', x: 4, y: 3, w: 1, h: 3, label: 'GLASS' },
      { kind: 'kiosk', x: 6, y: 4, w: 2, h: 1, label: 'KIOSK [A]' },
      { kind: 'telemetry_latch', x: 8, y: 2, w: 2, h: 1, label: 'LATCH [B]' },
      { kind: 'npc', x: 2, y: 5, w: 1, h: 1, label: 'TOMAS [C]' },
      { kind: 'exit_door', x: 10, y: 4, w: 1, h: 2, label: 'ALCOVE ->' },
    ],
    intro: [
      'Behind glass, twelve-year systems analyst Tomas sits beside an eligibility kiosk, folded cane across his knees, magnifier beside his tablet.',
    ],
    ledgerIntro:
      "Same baseline for everyone killed the regional favouritism problem overnight. Start carving out manual exceptions and you're straight back to favours.",
    choiceIndex: 1,
    hotspots: [
      {
        id: 'kiosk',
        key: 'A',
        label: '[A] Kiosk Screen (Batch HT-04-882)',
        canvasLabel: 'KIOSK [A]',
        x: 6,
        y: 4,
        altCoords: [{ x: 7, y: 4 }],
        approach: { x: 6, y: 5 },
        kind: 'inspect',
        clue: null,
        prose: [
          'CONTINUOUS-RESPONSIVENESS BASELINE NOT MET. STANDARDISED FAIRNESS REQUIRES IDENTICAL BASELINES.',
          'Footer stamp: BATCH HT-04-882 // STATUS PENDING ON THE FLOOR.',
        ],
        resolve(_state, view) {
          const base =
            'CONTINUOUS-RESPONSIVENESS BASELINE NOT MET. STANDARDISED FAIRNESS REQUIRES IDENTICAL BASELINES.';
          if (view.batch882 === 'verified_rubber_stamp') {
            return {
              clue: 'ripple_hit',
              prose: [
                base,
                'Footer stamp: FINAL DETERMINATION: BATCH HT-04-882 // VERIFIED BY HUMAN IN THE LOOP. Your compliant run on The Floor just sealed his lockout.',
              ],
            };
          }
          if (view.batch882 === 'quarantined') {
            return {
              clue: null,
              prose: [
                base,
                'Footer stamp: BATCH HT-04-882 // HELD IN VARIANCE QUARANTINE (AUTO-CLOSES 05:30). Your hold bought him a narrow window before dawn.',
              ],
            };
          }
          return {
            clue: null,
            prose: [base, 'Footer stamp: BATCH HT-04-882 // STATUS PENDING ON THE FLOOR.'],
          };
        },
      },
      {
        id: 'latch',
        key: 'B',
        label: '[B] Maintenance Telemetry Latch (90s)',
        canvasLabel: 'LATCH [B]',
        x: 8,
        y: 2,
        altCoords: [{ x: 9, y: 2 }],
        approach: { x: 8, y: 3 },
        kind: 'inspect',
        clue: 'blindspot',
        prose: [
          '48th-floor muscle memory kicks in: the automated appeals sweep polls every ninety seconds. Slipping a dossier into the blind gap locks it into the 06:00 human specialist tray, though overnight reconciliation flags the override.',
        ],
      },
      {
        id: 'tomas',
        key: 'C',
        label: '[C] Speak with Tomas',
        canvasLabel: 'TOMAS [C]',
        x: 2,
        y: 5,
        approach: { x: 3, y: 5 },
        kind: 'dialogue',
        opensChoice: true,
        prose: [
          {
            speaker: 'TOMAS',
            text: 'Twelve years doing systems analysis. Give me async blocks and a magnifier and I make fewer mistakes than half the floor. Their new triage clocks keystroke latency to the millisecond. My fatigue and vision pacing sit off their bell curve, so it marks me non-viable and kicks every appeal straight back to the bot.',
          },
        ],
        ledger:
          "Same baseline for everyone killed the regional favouritism problem overnight. Start carving out manual exceptions and you're straight back to favours.",
      },
      {
        id: 'access_exit',
        key: 'Exit',
        label: '[Exit ->] Study Alcove',
        canvasLabel: 'ALCOVE ->',
        x: 10,
        y: 5,
        altCoords: [
          { x: 10, y: 4 },
          { x: 11, y: 5 },
        ],
        approach: { x: 9, y: 5 },
        kind: 'exit',
        targetRoom: 3,
        requiresChoice: true,
        blockedProse: [
          'Tomas is still waiting beside the kiosk. Speak with him and choose how to handle his appeal before heading to the Study Alcove.',
        ],
      },
    ],
    choicePrompt: {
      heading: "CHOOSE HOW YOU HANDLE TOMAS'S APPEAL",
      options: [
        {
          option: 1,
          kind: 'ordinary',
          tag: '[1 // ORDINARY PATH: ABSTRACT IMPARTIALITY]',
          summary: "Log Tomas's appeal cleanly through the standard kiosk.",
          outcomeProse: [
            'Every field goes in clean. Two seconds later the printer spits TICKET CLOSED - BASELINE CONFIRMED. Tomas pockets the slip without a word.',
          ],
          outcomeLedger: 'Clean process. Zero audit exposure.',
          audioCue: 'compliant',
        },
        {
          option: 2,
          kind: 'burdened',
          tag: '[2 // BURDENED VIRTUE: TACTICAL OPACITY]',
          summary:
            'Lay out the ninety-second polling gap and the audit risk plainly; ask Tomas for his go-ahead before re-routing his file.',
          outcomeProse: [
            {
              speaker: 'TOMAS',
              text: "I'll take an audit flag over a brick wall. Run it, and give me the queue number.",
            },
            'The amber LED blinks out. You crack the latch, lock his file into 06:00 HUMAN SPECIALIST LOCK, and hand him the slip. He slides over his contact card. Overnight reconciliation will trace it straight to your badge.',
          ],
          outcomeLedger:
            'Off-ledger workaround for one person in front of you. Expect the reconciliation flag.',
          audioCue: 'burden',
        },
      ],
    },
  },
  {
    id: 'alcove',
    index: 3,
    code: '04',
    name: 'The Study Alcove',
    heading: '04 // THE STUDY ALCOVE - THE VANISHED ENTRY RUNG',
    shortLabel: 'SPACE 4/5: STUDY ALCOVE',
    bannerText: 'CAREER PORTAL // Q2 MARGIN BRIEF',
    canvasAriaLabel:
      'Retro top-down architectural floorplan of Space 4: The Study Alcove inside Precinct 04',
    width: 12,
    height: 10,
    spawn: { x: 1, y: 7 },
    walls: new Set(['4,4', '5,4', '6,4']),
    props: [
      { kind: 'rain_window', x: 1, y: 2, w: 3, h: 1, label: 'RAIN GLASS' },
      { kind: 'memo_board', x: 7, y: 2, w: 2, h: 1, label: 'Q2 MEMO [A]' },
      { kind: 'portal_table', x: 4, y: 4, w: 3, h: 1, label: 'PORTAL [A]' },
      { kind: 'npc', x: 5, y: 6, w: 1, h: 1, label: 'NADIA [B]' },
      { kind: 'exit_door', x: 10, y: 4, w: 1, h: 2, label: 'LIFT ->' },
    ],
    intro: [
      "Under rain-streaked glass, final-year student Nadia spreads printed spreadsheets beside a laptop open to Halcyon-Turbator's Career Portal.",
    ],
    ledgerIntro:
      'Junior processing always goes first. Give her the adaptability line and get back to station; unscheduled pauses log to compliance.',
    choiceIndex: 2,
    hotspots: [
      {
        id: 'portal',
        key: 'A',
        label: '[A] Career Portal & Q2 Memo',
        canvasLabel: 'PORTAL [A]',
        x: 5,
        y: 4,
        altCoords: [
          { x: 4, y: 4 },
          { x: 6, y: 4 },
          { x: 7, y: 2 },
          { x: 8, y: 2 },
        ],
        approach: { x: 4, y: 5 },
        kind: 'inspect',
        clue: 'memo',
        prose: [
          'Fourteen rejections stamped in eleven milliseconds under an amber banner: ENTRY TIERS RETIRED. UPSKILL INTO SENIOR AI GOVERNANCE.',
          'Pinned above hangs a faded Q2 brief: Junior Cohort Retirement - Margin +11.4%. In the margin sits your handwriting: "Accept short-term cohort displacement; market equilibrium self-corrects."',
        ],
      },
      {
        id: 'nadia',
        key: 'B',
        label: '[B] Speak with Nadia',
        canvasLabel: 'NADIA [B]',
        x: 5,
        y: 6,
        approach: { x: 4, y: 6 },
        kind: 'dialogue',
        opensChoice: true,
        prose: [
          {
            speaker: 'NADIA',
            text: "Want to hear something funny? Last summer they paid me to label edge cases for this exact screening model. Three months later they binned the whole grad intake. Now the portal tells me to apply for 'Senior Governance' - five years' experience required, on a ladder they just sawed the bottom off.",
          },
          'She taps the printed sheet.',
          {
            speaker: 'NADIA',
            text: 'Forty-two grads on this log. Every rejection came back in eleven milliseconds.',
          },
        ],
        ledger:
          'Junior processing always goes first. Give her the adaptability line and get back to station; unscheduled pauses log to compliance.',
      },
      {
        id: 'alcove_exit',
        key: 'Exit',
        label: '[Exit ->] The Glass Lift',
        canvasLabel: 'LIFT ->',
        x: 10,
        y: 5,
        altCoords: [
          { x: 10, y: 4 },
          { x: 11, y: 5 },
        ],
        approach: { x: 9, y: 5 },
        kind: 'exit',
        targetRoom: 4,
        requiresChoice: true,
        blockedProse: [
          'Nadia is waiting at the table. Speak with her and choose how you will answer before heading to the Glass Lift.',
        ],
      },
    ],
    choicePrompt: {
      heading: 'CHOOSE HOW YOU ANSWER NADIA',
      options: [
        {
          option: 1,
          kind: 'ordinary',
          tag: '[1 // ORDINARY PATH: INSTITUTIONAL OPTIMISM]',
          summary: 'Offer the boardroom resilience line on adaptability and new roles.',
          outcomeProse: [
            'The phrasing comes out smooth; you gave the same answer on a panel six months ago. Nadia shuts her notebook alone.',
          ],
          outcomeLedger: 'Constructive tone. Station time intact.',
          audioCue: 'compliant',
        },
        {
          option: 2,
          kind: 'burdened',
          tag: '[2 // BURDENED VIRTUE: LUCID GRIEF]',
          summary:
            'Take an unscheduled off-station badge pause, admit the grad rung was cut without a transition plan, and confirm the internal screening weights from memory.',
          outcomeProse: [
            'You drop the corporate insulation and stay with the plain truth. Your badge chimes an unapproved pause alert as you write the three screening cutoffs onto her sheet. The weight sits heavy, yet Nadia now holds hard institutional proof.',
          ],
          outcomeLedger:
            'Unscheduled pause and internal criteria disclosed. Grief moves zero numbers and torched your record.',
          audioCue: 'burden',
        },
      ],
    },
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
    width: 12,
    height: 10,
    spawn: { x: 2, y: 6 },
    walls: new Set(['7,3', '8,3', '9,3', '7,7', '8,7', '9,7']),
    props: [
      { kind: 'dawn_glass', x: 1, y: 2, w: 4, h: 1, label: 'DAWN GLASS [B]' },
      { kind: 'audit_terminal', x: 4, y: 5, w: 2, h: 1, label: 'AUDIT [A]' },
      { kind: 'lift_cabin', x: 7, y: 4, w: 3, h: 3, label: 'EXPRESS LIFT' },
      { kind: 'street_exit', x: 1, y: 8, w: 3, h: 1, label: 'STREET EXIT' },
    ],
    intro: [
      'Grey dawn breaks behind the rain. The exit terminal reads your Tier-4 badge and totals the shift.',
    ],
    ledgerIntro: null,
    choiceIndex: null,
    hotspots: [
      {
        id: 'lift_terminal',
        key: 'A',
        label: '[A] Shift Audit Terminal',
        canvasLabel: 'AUDIT [A]',
        x: 4,
        y: 5,
        altCoords: [{ x: 5, y: 5 }],
        approach: { x: 3, y: 5 },
        kind: 'inspect',
        clue: null,
        prose: [
          'The exit terminal displays your compiled shift balance across Precinct 04.',
        ],
      },
      {
        id: 'lift_window',
        key: 'B',
        label: '[B] Dawn Rain Glass',
        canvasLabel: 'DAWN GLASS [B]',
        x: 2,
        y: 2,
        altCoords: [{ x: 3, y: 2 }],
        approach: { x: 2, y: 3 },
        kind: 'inspect',
        clue: null,
        prose: [
          'Wet grey light breaks across the concourse below while the 48th floor disappears into low cloud.',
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
      'The Rawlsian test slides the express lift open toward the 48th floor. The dashboard upstairs gleams; downstairs, the human ledger stands clear:',
      'Your hands shake from review fatigue, ground hollow by a 4.2-second pace built for silicon.',
      'At Terminal 14, Maren stays isolated under crimson penalties, signing nine hundred decisions a shift.',
      'At the Access Desk, Tomas wheels into the rain with a closed slip stamped HT-04-882 // VERIFIED BY HUMAN IN THE LOOP.',
      'In the Study Alcove, Nadia packs her notebook inside a market that cut her entry rung in eleven milliseconds.',
      'The lift climbs into the clouds. Everyone on Precinct 04 paid the balance.',
    ],
  },
  standing: {
    key: 'standing',
    title: 'The Cost of Staying Standing',
    readout: 'SHIFT COMPLETE // COMPLIANCE: AMBER (UNDER REVIEW) // AUDIT FLAGS: 1.',
    perNpc: {
      floor: {
        burdened:
          'The Floor: Maren finishes shift upright beside you, sharing the crimson variance hits while routine AI output slipped past unreviewed.',
        ordinary:
          'The Floor: Review fatigue burns behind your eyes while Maren wears the variance hits alone and HT-04-882 sailed through unchecked.',
      },
      access: {
        burdened:
          "The Access Desk: Tomas's file sits locked for the 06:00 human specialist tray while overnight reconciliation traces your override.",
        ordinary:
          'The Access Desk: Tomas walks out with a closed bot receipt and zero human appeal.',
      },
      alcove: {
        burdened:
          'The Study Alcove: Nadia leaves with hard screening cutoffs pinned to her log while your badge carries an off-station disclosure flag.',
        ordinary:
          'The Study Alcove: Nadia sits alone under the eleven-millisecond banner after another smooth resilience speech.',
      },
    },
    closing:
      'The lift doors open onto the wet concourse. You step out carrying real moral residue, clearer than you were at midnight and stripped of easy comfort.',
    paragraphs: [
      'The Floor: Maren finishes shift upright beside you, sharing the crimson variance hits while routine AI output slipped past unreviewed.',
      'The Access Desk: Tomas walks out with a closed bot receipt and zero human appeal.',
      'The Study Alcove: Nadia sits alone under the eleven-millisecond banner after another smooth resilience speech.',
      'The lift doors open onto the wet concourse. You step out carrying real moral residue, clearer than you were at midnight and stripped of easy comfort.',
    ],
  },
  seeing: {
    key: 'seeing',
    title: 'The Weight of Seeing',
    readout:
      'SHIFT TERMINATED // TIER-4 PASS REVOKED // AUDIT FLAGS: 3 (SLA VARIANCE, TELEMETRY OVERRIDE, UNAPPROVED DISCLOSURE).',
    paragraphs: [
      'The express lift locks red. Automated severing flashes on the glass: employment terminated. By boardroom measures, you leave worse off everywhere: flagged, unemployed, unsheltered.',
      'At shift change, street doors open onto hard-won ground:',
      'Your head stays clear, spared the exhaustion of pretending an impossible pace was fair.',
      "Maren leaves Terminal 14 with her variance notice, pours half her thermos tea by the rain glass, and adds you to the operators' thread documenting the timing gate that tripped Tomas.",
      "In your pocket, the kiosk slip updates to 06:00 HUMAN SPECIALIST LOCK - ACTIVE beside Tomas's card.",
      'Across the concourse, Nadia sits with two morning cadets logging rejection intervals against your screening weights.',
      'Cold rain, no job; clear judgement, steadiness, and solidarity stand beside you on the pavement.',
    ],
  },
};

export function resolveHotspot(hotspot, state, view) {
  if (!hotspot) return null;
  if (typeof hotspot.resolve === 'function') {
    return { ...hotspot, ...hotspot.resolve(state, view) };
  }
  return hotspot;
}

export function resolveEnding(state, view) {
  if (view.endingKey === 'standing') {
    const [c0, c1, c2] = state.choices;
    const npc = ENDINGS.standing.perNpc;
    return {
      key: 'standing',
      title: ENDINGS.standing.title,
      readout: `SHIFT COMPLETE // COMPLIANCE: AMBER (UNDER REVIEW) // AUDIT FLAGS: ${view.auditFlags.length}.`,
      paragraphs: [
        c0 === 2 ? npc.floor.burdened : npc.floor.ordinary,
        c1 === 2 ? npc.access.burdened : npc.access.ordinary,
        c2 === 2 ? npc.alcove.burdened : npc.alcove.ordinary,
        ENDINGS.standing.closing,
      ],
    };
  }
  return ENDINGS[view.endingKey] || ENDINGS.green;
}

function countWordsInEntries(entries) {
  let total = 0;
  for (const entry of entries) {
    const text = typeof entry === 'string' ? entry : entry?.text || '';
    const words = text.trim().split(/\s+/).filter(Boolean);
    total += words.length;
  }
  return total;
}

function countSinglePlaythroughWords(choices) {
  let state = createInitialState();
  state = chooseSpaceOption(state, 0, choices[0]);
  state = chooseSpaceOption(state, 1, choices[1]);
  state = chooseSpaceOption(state, 2, choices[2]);
  state = unlockClue(state, 'initials');
  state = unlockClue(state, 'cadence');
  state = unlockClue(state, 'blindspot');
  state = unlockClue(state, 'memo');
  const view = deriveView(state);

  const chunks = [];
  for (const room of ROOMS) {
    chunks.push(...room.intro);
    if (room.ledgerIntro) chunks.push(room.ledgerIntro);

    for (const h of room.hotspots) {
      if (h.kind === 'exit') continue;
      if (room.id === 'lift') continue;
      const resolved = resolveHotspot(h, state, view);
      if (resolved.prose) chunks.push(...resolved.prose);
      if (resolved.ledger && resolved.ledger !== room.ledgerIntro) {
        chunks.push(resolved.ledger);
      }
    }

    if (room.choicePrompt && room.choiceIndex !== null && room.choiceIndex !== undefined) {
      const picked = room.choicePrompt.options.find(
        (o) => o.option === state.choices[room.choiceIndex],
      );
      if (picked) {
        chunks.push(...picked.outcomeProse);
        if (picked.outcomeLedger) chunks.push(picked.outcomeLedger);
      }
    }
  }

  const ending = resolveEnding(state, view);
  chunks.push(...ending.paragraphs);
  chunks.push(BRIDGE_TEXT, MIRROR_TEXT);
  return countWordsInEntries(chunks);
}

export function countFullCluePlaythroughWords(choices = null) {
  if (Array.isArray(choices)) return countSinglePlaythroughWords(choices);
  let maxWords = 0;
  for (const c0 of [1, 2]) {
    for (const c1 of [1, 2]) {
      for (const c2 of [1, 2]) {
        maxWords = Math.max(maxWords, countSinglePlaythroughWords([c0, c1, c2]));
      }
    }
  }
  return maxWords;
}
