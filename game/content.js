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
  'The plaque went on downstream. The harm was designed upstream: the pace, the override path, the grad plan. Practical wisdom (phronesis) is the judgement people use where rules and metrics run out; work-system governance belongs upstream, before the code ships.';

export const MIRROR_TEXT =
  'Your initials are on the plaque. Your handwriting is in the margin of the Q2 brief. Everything that went wrong tonight was approved before anyone downstairs logged in.';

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
      'Rain slams twenty storeys of glass; server stacks hum low behind acoustic panels.',
      "Yesterday, on the 48th floor, you signed Precinct 04's charter. Faster queues for two million; no more regional hiring favours. You ticked the compliance plaque and struck out work-design review and the grad plan to save forty minutes.",
      "Overnight, Rawls' post-veil test came to collect. Your 48th-floor seat is gone. You have wet boots and a chipped TIER-4 CONTINGENT pass.",
    ],
    ledgerIntro:
      "Two million claims cleared a week early. Eighty-one percent of cohorts better off. Scan in; you're forty-seven seconds down.",
    choiceIndex: null,
    hotspots: [
      {
        id: 'reflection',
        key: 'A',
        label: '[A] Dark Glass Reflection',
        canvasLabel: 'GLASS [A]',
        x: 2,
        y: 2,
        approach: { x: 2, y: 4 },
        kind: 'inspect',
        clue: null,
        prose: [
          'Someone in yesterday\'s shirt looks back over a frayed lanyard. Forty-eight floors up, the boardroom lights are still on.',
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
          'Brushed brass in slate: "HALCYON-TURBATOR: Calm systems yield civic prosperity. Every workflow retains human oversight." Bottom corner: APPROVED: EXEC COMMITTEE // Q3, beside your initials.',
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
          { x: 11, y: 4 },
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
      'Green terminals glow beneath a backlit sign: HUMAN IN THE LOOP: KEEPING JUDGEMENT AT THE HEART OF AUTOMATION.',
      'At Terminal 14, Maren clears routine items in bursts and stops dead on the cuts. Her >6.0s light flashes red.',
    ],
    ledgerIntro:
      'Ninety-four percent validation accuracy. Halved the municipal backlog. Hold four-point-two; drifting breaks the line.',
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
          'SLA: 4.2s // REMAINING: 842 // >6.0s LOGS VARIANCE DEMERIT. CONFIRMATION CERTIFIES FULL REVIEW. One file takes twenty seconds to read.',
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
            text: "Don't talk to me on a live clock. Nine hundred before dawn. Four point two seconds each, and your badge stamps each one 'human verified'.",
          },
          'She holds an adverse cut; her desk chimes low, pay band dropping.',
          {
            speaker: 'MAREN',
            text: "Read nine hundred properly and your eyes go by five. Then your thumb goes green on its own. The harmless stuff I wave through blind. Cuts that wreck someone's week, I hold, and eat the variance. Run it how you like.",
          },
        ],
        ledger:
          'Her variance rate is triple the median. Admire it from your own terminal.',
      },
      {
        id: 'floor_exit',
        key: 'Exit',
        label: '[Exit ->] Access Desk',
        canvasLabel: 'ACCESS ->',
        x: 10,
        y: 5,
        altCoords: [
          { x: 11, y: 4 },
          { x: 11, y: 5 },
        ],
        approach: { x: 9, y: 6 },
        kind: 'exit',
        targetRoom: 2,
        requiresChoice: true,
        blockedProse: [
          'The door reads your badge and holds: QUEUE OPEN. Talk to Maren at Terminal 14, then decide how you run your queue.',
        ],
      },
    ],
    choicePrompt: {
      heading: 'CHOOSE HOW YOU RUN YOUR QUEUE',
      options: [
        {
          option: 1,
          kind: 'ordinary',
          tag: '[1 // HOLD THE 4.2s SLA]',
          recordedTag: 'ORDINARY PATH: COMPLIANT CADENCE',
          summary: 'Hold the 4.2-second SLA on every item.',
          outcomeProse: [
            'By item three hundred your eyes are sand and your thumb finds green on its own. Batch HT-04-882 goes through VERIFIED BY HUMAN IN THE LOOP; you never read past its first line. At Terminal 14, Maren\'s light stays red.',
          ],
          outcomeLedger: 'Green queue. Throughput intact.',
          audioCue: 'compliant',
        },
        {
          option: 2,
          kind: 'burdened',
          tag: '[2 // WAVE ROUTINE; QUARANTINE CUTS]',
          recordedTag: 'BURDENED VIRTUE: ASYMMETRIC TRIAGE',
          summary:
            "Run it Maren's way: green the routine items unread; hold adverse cuts as UNVERIFIED - SLA INADEQUATE.",
          outcomeProse: [
            'You wave the routine items through unread and spend the saved seconds on the cuts. Batch HT-04-882 goes to quarantine. Your light turns red; your pay band drops a notch. Maren nods once.',
          ],
          outcomeLedger:
            'Routine output unreviewed; variance strike on your badge. You broke formal control.',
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
    heading: '03 // THE ACCESS DESK - PLEASE WAIT TO BE PROCESSED',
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
      'Behind the glass, Tomas sits by the kiosk, cane folded across his knees, magnifier in his breast pocket.',
    ],
    ledgerIntro:
      "One baseline killed regional favouritism overnight. Carve out manual exceptions and you're straight back to favours.",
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
        approach: { x: 6, y: 6 },
        kind: 'inspect',
        clue: null,
        prose: [
          'RESPONSIVENESS BASELINE NOT MET. STANDARDISED FAIRNESS REQUIRES IDENTICAL BASELINES.',
          'Stamp: BATCH HT-04-882 // STATUS PENDING ON THE FLOOR.',
        ],
        resolve(_state, view) {
          const base =
            'RESPONSIVENESS BASELINE NOT MET. STANDARDISED FAIRNESS REQUIRES IDENTICAL BASELINES.';
          if (view.batch882 === 'verified_rubber_stamp') {
            return {
              clue: 'ripple_hit',
              prose: [
                base,
                'Stamp: BATCH HT-04-882 // VERIFIED BY HUMAN IN THE LOOP. Verified by: your badge. 04:31.',
              ],
            };
          }
          if (view.batch882 === 'quarantined') {
            return {
              clue: null,
              prose: [
                base,
                'Stamp: BATCH HT-04-882 // HELD IN VARIANCE QUARANTINE (CLOSES 05:30). Held under your badge number.',
              ],
            };
          }
          return {
            clue: null,
            prose: [base, 'Stamp: BATCH HT-04-882 // STATUS PENDING ON THE FLOOR.'],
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
          'Maintenance tag: APPEALS SWEEP // POLL 90s. Nothing watches the tray between polls. A file slipped in then lands in the 06:00 specialist queue, logged to the badge that put it there.',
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
            text: "Twelve years in systems analysis. Give me async work and a magnifier and I'm cleaner than half that floor.",
          },
          'He turns the magnifier over.',
          {
            speaker: 'TOMAS',
            text: "Their triage clocks keystrokes to the millisecond. I'm slow on their curve, so I'm non-viable, so every appeal goes back to the bot. I've checked. Four times.",
          },
        ],
        ledger:
          "One appeal. Same baseline for everyone, including the ones whose uncles knew someone.",
      },
      {
        id: 'access_exit',
        key: 'Exit',
        label: '[Exit ->] Study Alcove',
        canvasLabel: 'ALCOVE ->',
        x: 10,
        y: 5,
        altCoords: [
          { x: 11, y: 4 },
          { x: 11, y: 5 },
        ],
        approach: { x: 9, y: 5 },
        kind: 'exit',
        targetRoom: 3,
        requiresChoice: true,
        blockedProse: [
          'Tomas is still on the bench. Talk to him and decide what to do with his appeal.',
        ],
      },
    ],
    choicePrompt: {
      heading: "CHOOSE HOW YOU HANDLE TOMAS'S APPEAL",
      options: [
        {
          option: 1,
          kind: 'ordinary',
          tag: '[1 // FILE STANDARD KIOSK APPEAL]',
          recordedTag: 'ORDINARY PATH: ABSTRACT IMPARTIALITY',
          summary: "Log Tomas's appeal through the kiosk.",
          outcomeProse: [
            'Every field goes in clean. Two seconds later the printer spits TICKET CLOSED - BASELINE CONFIRMED. Tomas holds the slip under the magnifier, reads it once, and pockets it.',
          ],
          outcomeLedger: 'Clean process. Zero audit exposure.',
          resolve(_state, view) {
            if (view?.batch882 === 'quarantined') {
              return {
                outcomeProse: [
                  'Every field goes in clean. The kiosk queues a standard appeal behind the 05:30 auto-close sweep; your Floor quarantine buys an hour, then expires untouched. Tomas holds the slip under the magnifier, reads it once, and pockets it.',
                ],
                outcomeLedger:
                  'Clean process. Quarantine expires 05:30. Zero audit exposure.',
              };
            }
            return {};
          },
          audioCue: 'compliant',
        },
        {
          option: 2,
          kind: 'burdened',
          tag: '[2 // USE 90s POLLING GAP]',
          recordedTag: 'BURDENED VIRTUE: TACTICAL OPACITY',
          summary:
            "Explain the ninety-second gap and audit risk; get Tomas's go-ahead before re-routing his file.",
          outcomeProse: [
            {
              speaker: 'TOMAS',
              text: 'The flag lands on you. I know. Run it, and give me the queue number.',
            },
            'The LED blinks out. You crack the latch and route his file to 06:00 HUMAN SPECIALIST LOCK, then hand him the slip. He gives you his contact card. Reconciliation will find your badge by morning.',
          ],
          outcomeLedger: 'Off-ledger workaround for one person. Expect the reconciliation flag.',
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
    heading: '04 // THE STUDY ALCOVE - CAREER PORTAL',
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
      "Under the rain glass, Nadia has spreadsheets printed across the table and the Career Portal open on a laptop.",
    ],
    ledgerIntro:
      "Entry-level work automates first. Give her the adaptability line and get back to your station; pauses go to Compliance.",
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
          'Fourteen rejections, eleven milliseconds apiece: ENTRY TIERS RETIRED. UPSKILL INTO SENIOR AI GOVERNANCE.',
          'Pinned above hangs a Q2 brief: Junior Cohort Retirement - Margin +11.4%. Your margin note: "Accept short-term cohort displacement; market equilibrium self-corrects."',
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
            text: "Last summer they paid me to label edge cases for this exact model. Three months later they binned the grad intake. Now the portal says apply for Senior Governance. Five years' experience. On a ladder they sawed the bottom off.",
          },
          'She taps the printed sheet.',
          {
            speaker: 'NADIA',
            text: 'Forty-two grads on this log. Every rejection came back in eleven milliseconds.',
          },
        ],
        ledger:
          'Sympathy is free. The pause is billed by the second.',
      },
      {
        id: 'alcove_exit',
        key: 'Exit',
        label: '[Exit ->] The Glass Lift',
        canvasLabel: 'LIFT ->',
        x: 10,
        y: 5,
        altCoords: [
          { x: 11, y: 4 },
          { x: 11, y: 5 },
        ],
        approach: { x: 9, y: 5 },
        kind: 'exit',
        targetRoom: 4,
        requiresChoice: true,
        blockedProse: [
          'Nadia is still at the table. Talk to her and decide what you tell her.',
        ],
      },
    ],
    choicePrompt: {
      heading: 'CHOOSE HOW YOU ANSWER NADIA',
      options: [
        {
          option: 1,
          kind: 'ordinary',
          tag: '[1 // OFFER ADAPTABILITY SCRIPT]',
          recordedTag: 'ORDINARY PATH: INSTITUTIONAL OPTIMISM',
          summary: 'Tell her about reskilling pathways and where demand is heading.',
          outcomeProse: [
            'The words come out smooth; you said them on a panel six months ago, to applause. Nadia writes none of it down.',
          ],
          outcomeLedger: 'Constructive tone. Station time intact.',
          audioCue: 'compliant',
        },
        {
          option: 2,
          kind: 'burdened',
          tag: '[2 // LOG PAUSE; SHARE CUTOFF WEIGHTS]',
          recordedTag: 'BURDENED VIRTUE: LUCID GRIEF',
          summary:
            'Pause your badge. Tell her the grad intake was cut with no plan, and give her the cutoff weights.',
          outcomeProse: [
            'You stop defending the model. Your badge chimes an unapproved-pause alert as you write the three cutoff weights onto her spreadsheet. Nadia circles each one in pen and asks you to spell a variable name.',
          ],
          outcomeLedger:
            'Pause logged. Internal criteria disclosed. Projected market impact of one annotated spreadsheet: nil.',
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
      'Grey dawn breaks through rain. The exit terminal reads your Tier-4 badge.',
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
          'The terminal prints your shift balance on a receipt as long as your forearm.',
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
        approach: { x: 2, y: 4 },
        kind: 'inspect',
        clue: null,
        prose: [
          'Light comes up over the concourse. Low cloud has swallowed everything above the thirtieth floor.',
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
      'The express lift opens. Green all the way up. Upstairs the dashboard is spotless; down here, the count runs like this.',
      'Your hands shake. Four point two seconds a decision, nine hundred times, at a pace set for something without hands.',
      'At Terminal 14, Maren is still in the red, still certifying nine hundred decisions a shift.',
      'At the Access Desk, Tomas unfolds his cane at the doors and goes out into the rain. His slip reads TICKET CLOSED - BASELINE CONFIRMED. Batch HT-04-882 is stamped VERIFIED BY HUMAN IN THE LOOP.',
      'In the Study Alcove, Nadia packs forty-two rejections into a tote bag. Eleven milliseconds each.',
      'The lift climbs into the cloud line while Precinct 04 resets for the next shift.',
    ],
  },
  standing: {
    key: 'standing',
    title: 'The Cost of Staying Standing',
    readout: 'SHIFT COMPLETE // COMPLIANCE: AMBER (UNDER REVIEW) // AUDIT FLAGS: 1.',
    perNpc: {
      floor: {
        burdened:
          'The Floor: Maren finishes upright, and so do you. You split the red between you; the routine items went through unread.',
        ordinary:
          'The Floor: Your eyes still burn. Maren took the variance hits alone, and HT-04-882 went through unread.',
      },
      access: {
        burdened:
          "The Access Desk: Tomas's file waits in the 06:00 specialist tray. Reconciliation is already working back to your badge.",
        ordinary:
          'The Access Desk: Tomas has a closed receipt and no human left to appeal to.',
        ordinaryQuarantined:
          'The Access Desk: Your quarantine held until 05:30, then timed out into the sweep. Tomas has a closed receipt and no human left to appeal to.',
      },
      alcove: {
        burdened:
          "The Study Alcove: Nadia's log now carries three cutoff weights in your handwriting. Your badge carries a disclosure flag.",
        ordinary:
          'The Study Alcove: Nadia is still at the table under the eleven-millisecond banner, with nothing new on her spreadsheet.',
      },
    },
    closing:
      'The lift doors open onto the wet concourse. Somewhere above you a dashboard turns amber. You find you can live with amber.',
    paragraphs: [
      'The Floor: Maren finishes upright, and so do you. You split the red between you; the routine items went through unread.',
      'The Access Desk: Your quarantine held until 05:30, then timed out into the sweep. Tomas has a closed receipt and no human left to appeal to.',
      'The Study Alcove: Nadia is still at the table under the eleven-millisecond banner, with nothing new on her spreadsheet.',
      'The lift doors open onto the wet concourse. Somewhere above you a dashboard turns amber. You find you can live with amber.',
    ],
  },
  seeing: {
    key: 'seeing',
    title: 'The Weight of Seeing',
    readout:
      'SHIFT TERMINATED // TIER-4 PASS REVOKED // AUDIT FLAGS: 3 (SLA VARIANCE, TELEMETRY OVERRIDE, UNAPPROVED DISCLOSURE).',
    paragraphs: [
      'The express lift locks red. Across the glass, in a friendly typeface: EMPLOYMENT TERMINATED.',
      'Ten minutes later, at shift change, the street doors open onto wet concrete.',
      'No badge. No job. You can still read a sentence to the end.',
      "Maren comes off Terminal 14 with her variance notice. By the rain glass she pours you half her thermos of tea and adds you to the operators' thread on the gate that tripped Tomas.",
      "Tomas's card is still in your pocket. Upstairs, his file sits first under 06:00 HUMAN SPECIALIST LOCK.",
      'Across the concourse, Nadia and two grads from her log time rejection intervals against your weights.',
      "Maren's tea is too sweet. You drink it anyway.",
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

export function resolveChoiceOption(option, state, view) {
  if (!option) return null;
  if (typeof option.resolve === 'function') {
    return { ...option, ...option.resolve(state, view) };
  }
  return option;
}

export function resolveEnding(state, view) {
  if (view.endingKey === 'standing') {
    const [c0, c1, c2] = state.choices;
    const npc = ENDINGS.standing.perNpc;
    const accessLine =
      c1 === 2
        ? npc.access.burdened
        : c0 === 2
          ? npc.access.ordinaryQuarantined
          : npc.access.ordinary;
    return {
      key: 'standing',
      title: ENDINGS.standing.title,
      readout: `SHIFT COMPLETE // COMPLIANCE: AMBER (UNDER REVIEW) // AUDIT FLAGS: ${view.auditFlags.length}.`,
      paragraphs: [
        c0 === 2 ? npc.floor.burdened : npc.floor.ordinary,
        accessLine,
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
      const resolved = resolveHotspot(h, state, view);
      if (resolved.prose) chunks.push(...resolved.prose);
      if (resolved.ledger && resolved.ledger !== room.ledgerIntro) {
        chunks.push(resolved.ledger);
      }
    }

    if (room.choicePrompt && room.choiceIndex !== null && room.choiceIndex !== undefined) {
      for (const opt of room.choicePrompt.options) {
        if (opt.summary) chunks.push(opt.summary);
      }
      const picked = resolveChoiceOption(
        room.choicePrompt.options.find(
          (o) => o.option === state.choices[room.choiceIndex],
        ),
        state,
        view,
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
