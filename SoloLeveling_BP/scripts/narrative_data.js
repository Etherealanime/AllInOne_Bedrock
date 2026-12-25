/**
 * SoloLeveling_BP/scripts/narrative_data.js
 * Complete 10-Arc Manhwa-Accurate Narrative, Dialogue Trees & Ambient Bark System.
 * Structured for mobile-friendly 1-2 sentence bubbles with conditional triggers.
 */

export const ARC_ORDER = [
  "ARC_01_WEAKEST",
  "ARC_02_DOUBLE_DUNGEON",
  "ARC_03_HOSPITAL_SYSTEM",
  "ARC_04_STRIKE_SQUAD",
  "ARC_05_ASSOCIATION_SURVIVORS",
  "ARC_06_JOB_CHANGE",
  "ARC_07_RED_GATE",
  "ARC_08_RE_EVALUATION",
  "ARC_09_DEMON_CASTLE",
  "ARC_10_MONARCH_WAR"
];

export const DIALOGUES = [
  // ========================================================================
  // ARC 1: THE WORLD'S WEAKEST HUNTER (E-RANK ERA)
  // ========================================================================
  {
    dialogue_id: "arc01_jinah_morning",
    arc_id: "ARC_01_WEAKEST",
    conditions: { rank: "E_RANK", timeOfDay: "day" },
    lines: [
      { speaker: "Sung Jinah", mood: "teasing", text: "Bandages again? Honestly, you're keeping the hospital in business by yourself." },
      { speaker: "Sung Jinwoo", mood: "calm", text: "Just a scratch from an E-Rank gate. Don't worry, Jinah." },
      { speaker: "Sung Jinah", mood: "worried", text: "Mom's bills can wait a day. Just come home in one piece, okay?" }
    ],
    triggers_after: { advanceArc: null, systemNotice: "[NOTIFICATION] Daily Schedule: Report to the Association Raid Gate.", xpReward: 25 }
  },
  {
    dialogue_id: "arc01_jinah_evening",
    arc_id: "ARC_01_WEAKEST",
    conditions: { rank: "E_RANK", timeOfDay: "night", hpBelowPct: 60 },
    lines: [
      { speaker: "Sung Jinah", mood: "scolding", text: "Sit down. I made soup—and don't lie about how you got those bruises." },
      { speaker: "Sung Jinwoo", mood: "relieved", text: "My luck's just bad today. Thanks for dinner." }
    ],
    triggers_after: { systemNotice: "[NOTIFICATION] Rest bonus active.", xpReward: 15 }
  },
  {
    dialogue_id: "arc01_prer_raid_joohee",
    arc_id: "ARC_01_WEAKEST",
    conditions: { rank: "E_RANK" },
    lines: [
      { speaker: "Lee Joohee", mood: "anxious", text: "Here, coffee. Jinwoo, why do you keep coming back to dungeons?" },
      { speaker: "Kim Sangshik", mood: "dismissive", text: "Let the kid carry the bags. At least he's useful for something." },
      { speaker: "Song Chi-Yul", mood: "calm", text: "Enough, Mr. Kim. Stay sharp—every hunter earns their place here." }
    ],
    triggers_after: { advanceArc: "ARC_02_DOUBLE_DUNGEON", systemNotice: "[QUEST] Enter the D-Rank Dungeon." }
  },

  // ========================================================================
  // ARC 2: THE DOUBLE DUNGEON (CARTENON TEMPLE)
  // ========================================================================
  {
    dialogue_id: "arc02_temple_commandments",
    arc_id: "ARC_02_DOUBLE_DUNGEON",
    conditions: { arc: "ARC_02_DOUBLE_DUNGEON" },
    lines: [
      { speaker: "Song Chi-Yul", mood: "serious", text: "Commandments of the Cartenon Temple: First, worship God. Second, praise God. Third, prove your faith." },
      { speaker: "Kim Sangshik", mood: "scared", text: "Forget this! I'm leaving—the doors just slammed shut!" },
      { speaker: "Sung Jinwoo", mood: "urgent", text: "Everyone, GET DOWN! Bow your heads to the statue, don't look up!" }
    ],
    triggers_after: { systemNotice: "[WARNING] Commandment trial initiated. Do not move recklessly." }
  },
  {
    dialogue_id: "arc02_altar_awakening",
    arc_id: "ARC_02_DOUBLE_DUNGEON",
    conditions: { arc: "ARC_02_DOUBLE_DUNGEON", hpBelowPct: 25 },
    lines: [
      { speaker: "Lee Joohee", mood: "scared", text: "Jinwoo, my legs won't move—don't stay behind!" },
      { speaker: "Sung Jinwoo", mood: "determined", text: "Mr. Song, take Joohee and run! I'll hold the altar." },
      { speaker: "The System", mood: "mechanical", text: "[NOTIFICATION: You have completed the Secret Quest: Courage of the Weak.]" },
      { speaker: "The System", mood: "mechanical", text: "[You have earned the qualification to become a Player. Will you accept?]" }
    ],
    triggers_after: { advanceArc: "ARC_03_HOSPITAL_SYSTEM", setRank: "PLAYER_UNRANKED", xpReward: 150, systemNotice: "[NOTIFICATION] Welcome, Player." }
  },

  // ========================================================================
  // ARC 3: HOSPITAL & THE PLAYER SYSTEM
  // ========================================================================
  {
    dialogue_id: "arc03_hospital_visit",
    arc_id: "ARC_03_HOSPITAL_SYSTEM",
    conditions: { arc: "ARC_03_HOSPITAL_SYSTEM" },
    lines: [
      { speaker: "Sung Jinah", mood: "relieved", text: "You slept for three whole days! Do you know how scared I was?!" },
      { speaker: "Woo Jinchul", mood: "strict", text: "Mr. Sung, the crystal still reads E-Rank. No Double Awakening. Stay out of trouble." },
      { speaker: "The System", mood: "mechanical", text: "[QUEST] Daily Training: 100 Push-ups, 100 Sit-ups, 100 Squats, 10km Run." }
    ],
    triggers_after: { advanceArc: "ARC_04_STRIKE_SQUAD", systemNotice: "[WARNING] Failure to complete Daily Quest will transport you to the Penalty Zone." }
  },

  // ========================================================================
  // ARC 4: THE C-RANK STRIKE SQUAD & YOO JINHO
  // ========================================================================
  {
    dialogue_id: "arc04_dongsuk_betrayal",
    arc_id: "ARC_04_STRIKE_SQUAD",
    conditions: { arc: "ARC_04_STRIKE_SQUAD" },
    lines: [
      { speaker: "Yoo Jinho", mood: "scared", text: "Hyung-nim, stay behind me! My gear is expensive—I'll hold the spider off!" },
      { speaker: "Sung Jinwoo", mood: "calm", text: "Step back, Jinho. I'll handle this." },
      { speaker: "The System", mood: "mechanical", text: "[EMERGENCY QUEST: KILL THE ENEMIES.]" },
      { speaker: "Hwang Dongsuk", mood: "scared", text: "Wait—we're sorry! We'll pay you anything!" },
      { speaker: "Sung Jinwoo", mood: "cold", text: "When you locked that door, you made your choice." }
    ],
    triggers_after: { systemNotice: "[NOTIFICATION] Emergency Quest updated.", xpReward: 250 }
  },
  {
    dialogue_id: "arc04_jinho_pitch",
    arc_id: "ARC_04_STRIKE_SQUAD",
    conditions: { arc: "ARC_04_STRIKE_SQUAD" },
    lines: [
      { speaker: "Yoo Jinho", mood: "formal", text: "Hyung-nim! Run nineteen C-Rank raids with me, and this entire building deed is yours." },
      { speaker: "Sung Jinwoo", mood: "smirk", text: "Deal. You handle the paperwork. I'll handle the monsters." }
    ],
    triggers_after: { advanceArc: "ARC_05_ASSOCIATION_SURVIVORS", xpReward: 150 }
  },

  // ========================================================================
  // ARC 5: ASSOCIATION SURVIVORS & KANG TAESHIK
  // ========================================================================
  {
    dialogue_id: "arc05_taeshik_confrontation",
    arc_id: "ARC_05_ASSOCIATION_SURVIVORS",
    conditions: { arc: "ARC_05_ASSOCIATION_SURVIVORS" },
    lines: [
      { speaker: "Lee Joohee", mood: "shocked", text: "Jinwoo... you're not the fragile boy I used to heal anymore." },
      { speaker: "Kang Taeshik", mood: "unhinged", text: "Humans break so nicely when they stop pretending to be strong." },
      { speaker: "Sung Jinwoo", mood: "cold", text: "Then stop talking and show me what you've got." }
    ],
    triggers_after: { advanceArc: "ARC_06_JOB_CHANGE", xpReward: 300, systemNotice: "[NOTIFICATION] Job Change Quest unlocked." }
  },

  // ========================================================================
  // ARC 6: JOB CHANGE QUEST & THE BLOOD-RED COMMANDER
  // ========================================================================
  {
    dialogue_id: "arc06_first_arise",
    arc_id: "ARC_06_JOB_CHANGE",
    conditions: { arc: "ARC_06_JOB_CHANGE" },
    lines: [
      { speaker: "Sung Jinwoo", mood: "focused", text: "That crimson knight fought like a true swordsman... not a monster." },
      { speaker: "The System", mood: "mechanical", text: "[You may extract shadows from the fallen. Speak the command.]" },
      { speaker: "Sung Jinwoo", mood: "commanding", text: "Arise." },
      { speaker: "Igris", mood: "bow", text: "..." }
    ],
    triggers_after: { advanceArc: "ARC_07_RED_GATE", xpReward: 500, systemNotice: "[NOTIFICATION] Shadow Commander Igris added to your Shadow Legion." }
  },

  // ========================================================================
  // ARC 7: THE RED GATE & WHITE TIGER GUILD
  // ========================================================================
  {
    dialogue_id: "arc07_red_gate_barca",
    arc_id: "ARC_07_RED_GATE",
    conditions: { arc: "ARC_07_RED_GATE" },
    lines: [
      { speaker: "Kim Chul", mood: "angry", text: "Trash E-Rankers! Stay out of my way—I'll clear this gate myself!" },
      { speaker: "Barca", mood: "mocking", text: "Curious... you don't smell like an ordinary human." },
      { speaker: "Sung Jinwoo", mood: "cold", text: "Stand still. This won't take long." }
    ],
    triggers_after: { advanceArc: "ARC_08_RE_EVALUATION", xpReward: 450, systemNotice: "[NOTIFICATION] Zero casualties recorded inside the Red Gate." }
  },

  // ========================================================================
  // ARC 8: RE-EVALUATION, S-RANK REVEAL & CHA HAE-IN
  // ========================================================================
  {
    dialogue_id: "arc08_srank_reveal",
    arc_id: "ARC_08_RE_EVALUATION",
    conditions: { arc: "ARC_08_RE_EVALUATION" },
    lines: [
      { speaker: "Go Gunhee", mood: "dignified", text: "The mana meter didn't malfunction. It simply couldn't measure you." },
      { speaker: "Woo Jinchul", mood: "respectful", text: "Korea has its tenth S-Rank Hunter." },
      { speaker: "Cha Hae-In", mood: "curious", text: "Excuse me... are you really a miner? You don't smell like other hunters." }
    ],
    triggers_after: { advanceArc: "ARC_09_DEMON_CASTLE", setRank: "S_RANK", xpReward: 600, systemNotice: "[NOTIFICATION] Official Rank Updated: S-RANK." }
  },

  // ========================================================================
  // ARC 9: DEMON CASTLE & CURE FOR MOTHER
  // ========================================================================
  {
    dialogue_id: "arc09_esil_and_mother",
    arc_id: "ARC_09_DEMON_CASTLE",
    conditions: { arc: "ARC_09_DEMON_CASTLE" },
    lines: [
      { speaker: "Esil Radiru", mood: "nervous", text: "Please spare the Radiru clan! I'll guide you straight to the upper floors!" },
      { speaker: "Park Kyung-Hye", mood: "relieved", text: "Jinwoo... Jinah... you both grew up so well." },
      { speaker: "Sung Jinwoo", mood: "emotional", text: "Welcome home, Mom." }
    ],
    triggers_after: { advanceArc: "ARC_10_MONARCH_WAR", xpReward: 800, systemNotice: "[NOTIFICATION] Eternal Slumber cured." }
  },

  // ========================================================================
  // ARC 10: JEJU ISLAND & THE MONARCHS
  // ========================================================================
  {
    dialogue_id: "arc10_jeju_beru",
    arc_id: "ARC_10_MONARCH_WAR",
    conditions: { arc: "ARC_10_MONARCH_WAR" },
    lines: [
      { speaker: "Go Gunhee", mood: "dignified", text: "You don't owe the world your life, Jinwoo. Only step in if you choose to." },
      { speaker: "Beru", mood: "menacing", text: "Who is the king here?" },
      { speaker: "Sung Jinwoo", mood: "commanding", text: "I am. Exchange." },
      { speaker: "Thomas Andre", mood: "boastful", text: "Ha! Finally, someone worth throwing a punch at." }
    ],
    triggers_after: { xpReward: 1000, systemNotice: "[NOTIFICATION] Monarch War arc active." }
  }
];

export const AMBIENT_BARKS = {
  citizens: [
    "Did you hear? A Red Gate opened near the subway!",
    "They say the new S-Rank Hunter walks with an army of shadows.",
    "Ahjin Guild only has two members? That's insane."
  ],
  recruiters: [
    "Hey! Looking for a top guild? We offer double raid shares and gear.",
    "High-level hunters don't waste time freelancing—sign with us!"
  ],
  clerks: [
    "Please present your Hunter license before entering any gate.",
    "Reminder: D-Rank and higher raids require Association clearance."
  ],
  shadows: [
    "*Igris silently polishes his crimson blade, keeping watch.*",
    "*Iron puffs out his chest proudly beside you.*",
    "*Beru mutters anxiously: 'My Liege, shall I eliminate them?'*"
  ]
};
