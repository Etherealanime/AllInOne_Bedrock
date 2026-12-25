/**
 * SoloLeveling_BP/scripts/scenes.js
 * ------------------------------------------------------------
 * Modular 72-scene story database for Solo Leveling (Bedrock).
 * - Part 1 (scene_01 .. scene_18): FULLY scripted dialogue & triggers.
 * - Parts 2–4 (scene_19 .. scene_72): Cleanly structured, exact IDs,
 *   Dual-POV flags from scene_38+, and End-dimension Ender Dragon finale
 *   flags on scene_67 .. scene_72.
 *
 * APPEND-ONLY RULE: Never reorder or delete existing scene IDs.
 * Add future chapters after scene_72 with `isNewChapter: true`, and
 * optional custom behind-the-scenes side entries with `isCustomBTS: true`.
 */

/**
 * Helper to create Dual-POV dialogue entries cleanly.
 * @param {"jinwoo"|"suho"|"echo"|"igris"|"beru"|"system"|"antares"|"npc"} pov
 * @param {string} speaker
 * @param {string} text
 * @param {string} [sound]
 * @param {number} [delayTicks]
 */
function line(pov, speaker, text, sound = "sl.ui.system_blip", delayTicks = 55) {
  return { pov, speaker, text, sound, delayTicks };
}

/**
 * Inner monologue helper (anime-style internal thoughts).
 * Displays in italicized subtle tone so thoughts stand apart from spoken dialogue.
 */
function thought(pov, who, text, sound = "sl.sfx.heartbeat", delayTicks = 60) {
  return { pov, speaker: `§7§o[Thought: ${who}]§r`, text: `§o${text}§r`, sound, delayTicks };
}

/**
 * Helper to scaffold Parts 2–4 scenes while preserving full schema consistency.
 */
function stubScene({
  id,
  num,
  arc,
  title,
  triggerType = "manual_or_proximity",
  triggerData = {},
  dualPov = num >= 38,
  dialogue = [],
  rewards = { xp: num * 40, unlocksWeapons: [] },
  nextSceneId = null,
  extra = {}
}) {
  return {
    id,
    arc,
    title,
    triggerType,
    triggerData,
    dualPov,
    povSequence: dualPov ? ["jinwoo", "suho"] : ["jinwoo"],
    dialogue:
      dialogue.length > 0
        ? dialogue
        : dualPov
          ? [
              line("jinwoo", "§9[POV: Jinwoo]§r", `${title} — holding the line beyond the veil.`, "sl.sfx.pov_shift", 50),
              line("suho", "§b[POV: Suho]§r", `${title} — stepping forward to carry the shadow legacy.`, "sl.ui.system_blip", 55)
            ]
          : [line("system", "§b[System]§r", `Chapter Objective: ${title}.`, "sl.ui.system_blip", 50)],
    rewards,
    nextSceneId,
    isCustomBTS: false,
    isNewChapter: false,
    ...extra
  };
}

export const SCENES = [
  // =========================================================================
  // PART 1: SCENES 01–18 (FULLY SCRIPTED)
  // =========================================================================
  {
    id: "scene_01",
    arc: "part1_awakening",
    title: "D-Rank Raid Entry",
    triggerType: "spawn",
    triggerData: { autoStart: true },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Gate Detected: D-Rank Dungeon — Party assembling.", "sl.sfx.gate_hum", 50),
      line("npc", "§a[Song Chi-Yul]§r", "Stay close, Jinwoo. Even a D-Rank gate can turn deadly.", "sl.ui.npc_voice", 55),
      line("npc", "§d[Lee Joohee]§r", "You're already hurt... please don't push yourself today.", "sl.ui.npc_voice", 55),
      thought("jinwoo", "Jinwoo", "I'm still the weakest hunter here... one slip and I won't make it home to Jinah and Mom.", "sl.sfx.heartbeat", 60),
      line("jinwoo", "§9[POV: Jinwoo]§r", "I'm the Weakest Hunter of All Mankind... but I can't turn back now.", "sl.ui.system_blip", 60)
    ],
    rewards: { xp: 50, unlocksWeapons: ["sl:broken_hunter_dagger"] },
    nextSceneId: "scene_02",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_02",
    arc: "part1_awakening",
    title: "The Double Dungeon",
    triggerType: "collision_sensor",
    triggerData: { sensorTag: "sl_double_dungeon_door" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("npc", "§a[Song Chi-Yul]§r", "Wait... a second passage inside the boss room? A Double Dungeon!", "sl.sfx.stone_door", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "The air is freezing. Every instinct says we shouldn't cross this threshold.", "sl.ui.system_blip", 60),
      line("system", "§b[System]§r", "Warning: Unknown Cartenon Temple detected. Majority vote recorded.", "sl.sfx.alarm_soft", 50)
    ],
    rewards: { xp: 75, unlocksWeapons: [] },
    nextSceneId: "scene_03",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_03",
    arc: "part1_awakening",
    title: "Statue of God Trial",
    triggerType: "boss_enter",
    triggerData: { bossId: "sl:statue_of_god" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§c[Cartenon Rule]§r", "First: Worship the God. Second: Praise the God. Third: Prove your faith.", "sl.sfx.statue_groan", 65),
      line("jinwoo", "§9[POV: Jinwoo]§r", "That smile... the Statue's eyes just moved! Get down, everyone!", "sl.sfx.laser_charge", 50),
      line("npc", "§d[Lee Joohee]§r", "My legs won't move! Jinwoo, behind you!", "sl.ui.npc_voice", 50)
    ],
    rewards: { xp: 120, unlocksWeapons: [] },
    nextSceneId: "scene_04",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_04",
    arc: "part1_awakening",
    title: "Altar Sacrifice",
    triggerType: "collision_sensor",
    triggerData: { sensorTag: "sl_cartenon_altar" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("jinwoo", "§9[POV: Jinwoo]§r", "I'll hold the altar. Song Chi-Yul, take Joohee and run for the gate!", "sl.sfx.heartbeat", 60),
      line("npc", "§a[Song Chi-Yul]§r", "Forgive me, kid... we won't forget what you did here.", "sl.ui.npc_voice", 55),
      line("system", "§4[Fatal Warning]§r", "HP Critical (1%). You have met the secret requirements: Courage of the Weak.", "sl.sfx.system_chime", 60),
      thought("jinwoo", "Jinwoo", "So this is really it... if I had just a little more strength, I wouldn't have to die alone on this stone.", "sl.sfx.heartbeat", 65)
    ],
    rewards: { xp: 150, unlocksWeapons: [] },
    nextSceneId: "scene_05",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_05",
    arc: "part1_awakening",
    title: "System Awakening",
    triggerType: "quest_event",
    triggerData: { eventKey: "accept_player_prompt" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "§l[ALARM]§r Will you accept the qualification to become a §bPlayer§r?", "sl.sfx.system_chime", 65),
      line("jinwoo", "§9[POV: Jinwoo]§r", "If there's even a sliver of a chance to survive... yes! I accept!", "sl.sfx.level_up", 60),
      line("system", "§b[System]§r", "Welcome, §fPlayer Sung Jinwoo§r. Evolution state updated: §bSystem Awakened§r.", "sl.sfx.level_up", 60)
    ],
    rewards: { xp: 200, evolution: "system_awakened", unlocksWeapons: [] },
    nextSceneId: "scene_06",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_06",
    arc: "part1_awakening",
    title: "Daily Training Quest",
    triggerType: "daily_quest",
    triggerData: {
      targetPushups: 100,
      targetSitups: 100,
      targetSquats: 100,
      targetRunMeters: 10000
    },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "§l[DAILY QUEST] Preparing to Become Strong.§r", "sl.sfx.system_chime", 55),
      line("system", "§b[System]§r", "Goals: §f100 Push-Ups§r | §f100 Sit-Ups§r | §f100 Squats§r | §f10 km Run§r.", "sl.ui.system_blip", 60),
      line("system", "§c[Warning]§r", "Failure to complete before midnight will trigger the §4Penalty Quest§r.", "sl.sfx.alarm_soft", 55),
      thought("jinwoo", "Jinwoo", "If I don't train today, the System will drag me somewhere worse than a dungeon. No excuses.", "sl.sfx.heartbeat", 60),
      line("jinwoo", "§9[POV: Jinwoo]§r", "I just woke up in a hospital bed... and it wants 100 of each and a 10 km run? Fine. Let's start.", "sl.ui.system_blip", 60)
    ],
    rewards: { xp: 150, statPoints: 3, unlocksWeapons: [] },
    nextSceneId: "scene_07",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_07",
    arc: "part1_awakening",
    title: "Punishment Zone",
    triggerType: "quest_event",
    triggerData: { eventKey: "daily_penalty_or_skip" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§c[Penalty Quest]§r", "You failed to complete the Daily Quest. Transporting to Penalty Zone: Desert.", "sl.sfx.alarm_soft", 60),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Giant centipedes! Survive the timer... never miss a Daily Quest again!", "sl.sfx.monster_roar", 55)
    ],
    rewards: { xp: 180, unlocksWeapons: [] },
    nextSceneId: "scene_08",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_08",
    arc: "part1_growth",
    title: "Hapjeong Subway Gate",
    triggerType: "item_use",
    triggerData: { itemId: "sl:instant_dungeon_key" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Instant Dungeon Key consumed. Entrance: Hapjeong Station (E-Rank?).", "sl.sfx.gate_hum", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "No retreat until the boss falls. Let's see how far my stats take me.", "sl.ui.system_blip", 55)
    ],
    rewards: { xp: 160, unlocksWeapons: [] },
    nextSceneId: "scene_09",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_09",
    arc: "part1_growth",
    title: "Kasaka Boss Fight",
    triggerType: "boss_defeat",
    triggerData: { bossId: "sl:kasaka" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§c[Boss Alert]§r", "Blue Venom-Fanged Kasaka has surfaced!", "sl.sfx.monster_roar", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Its scales block my broken dagger... I need raw strength and a clean strike!", "sl.ui.system_blip", 55),
      line("system", "§b[System]§r", "Boss defeated! Acquired §3Kasaka's Venom Fang§r (Rank C).", "sl.sfx.level_up", 60)
    ],
    rewards: { xp: 280, unlocksWeapons: ["sl:kasaka_fang"] },
    nextSceneId: "scene_10",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_10",
    arc: "part1_growth",
    title: "Yoo Jinho Alliance",
    triggerType: "npc_interact",
    triggerData: { npcId: "sl:yoo_jinho" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("npc", "§e[Yoo Jinho]§r", "Hyung-nim! My guild team was a trap, and you cleared that spider alone!", "sl.ui.npc_voice", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Nineteen C-Rank gates. You secure the permits; I handle the monsters.", "sl.ui.system_blip", 55)
    ],
    rewards: { xp: 200, unlocksWeapons: [] },
    nextSceneId: "scene_11",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_11",
    arc: "part1_growth",
    title: "Kang Taeshik Clash",
    triggerType: "boss_defeat",
    triggerData: { bossId: "sl:kang_taeshik" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("npc", "§c[Kang Taeshik]§r", "You can actually see my Stealth? Then you can't leave alive.", "sl.ui.npc_voice", 55),
      line("system", "§4[Emergency Quest]§r", "Eliminate the threat: Kang Taeshik.", "sl.sfx.alarm_soft", 50),
      line("jinwoo", "§9[POV: Jinwoo]§r", "That was fast... but I'm faster now. Acquired §cKnight Killer§r!", "sl.sfx.level_up", 60)
    ],
    rewards: { xp: 340, unlocksWeapons: ["sl:knight_killer"] },
    nextSceneId: "scene_12",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_12",
    arc: "part1_monarch",
    title: "Job Change Gauntlet",
    triggerType: "collision_sensor",
    triggerData: { sensorTag: "sl_job_change_gate" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Level 40 reached. Job Change Quest unlocked. No potions or recall outside combat.", "sl.sfx.gate_hum", 60),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Endless knights guarding a throne room... the real trial begins.", "sl.ui.system_blip", 55)
    ],
    rewards: { xp: 350, unlocksWeapons: [] },
    nextSceneId: "scene_13",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_13",
    arc: "part1_monarch",
    title: "Commander Igris Duel",
    triggerType: "boss_defeat",
    triggerData: { bossId: "sl:igris" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("igris", "§c[Igris]§r", "§o(The Blood-Red Commander draws his greatsword, honoring a bare-handed duel.)§r", "sl.sfx.sword_draw", 60),
      thought("jinwoo", "Jinwoo", "He's faster than anything I've fought... one mistake and it's over. Focus on the gap in his guard.", "sl.sfx.heartbeat", 60),
      line("jinwoo", "§9[POV: Jinwoo]§r", "He dropped his blade just to fight me evenly... I won't waste this respect!", "sl.ui.system_blip", 55),
      line("system", "§b[System]§r", "Blood-Red Commander Igris defeated! Class unlocked: §5Necromancer§r → §9Shadow Monarch§r.", "sl.sfx.level_up", 65)
    ],
    rewards: { xp: 520, unlocksWeapons: [] },
    nextSceneId: "scene_14",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_14",
    arc: "part1_monarch",
    title: "First \"Arise\"",
    triggerType: "command_or_item",
    triggerData: { command: "arise" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§5[Shadow Extraction]§r", "Choose a command word to extract the fallen knight's shadow.", "sl.sfx.shadow_whisper", 55),
      thought("jinwoo", "Jinwoo", "A shadow strong enough to stand beside me... just one word.", "sl.sfx.heartbeat", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "§l§5ARISE.§r", "sl.voice.arise", 70),
      line("igris", "§c[Igris]§r", "§o(Kneels before the Monarch as your first Shadow Knight. Active Shadow Cap: 4.)§r", "sl.sfx.shadow_summon", 60)
    ],
    rewards: { xp: 450, evolution: "monarch_form", unlocksWeapons: ["sl:igris_greatsword"] },
    nextSceneId: "scene_15",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_15",
    arc: "part1_monarch",
    title: "Red Gate Ice Survival",
    triggerType: "boss_defeat",
    triggerData: { bossId: "sl:baruka" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§c[Red Gate]§r", "Warning: Gate sealed. Biome shifted to Frozen Wastes. Defeat Baruka to exit.", "sl.sfx.wind_howl", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Igris, Iron—flank him! We're taking §bBaruka's Dagger§r and going home.", "sl.sfx.shadow_summon", 55)
    ],
    rewards: { xp: 480, unlocksWeapons: ["sl:baruka_dagger"] },
    nextSceneId: "scene_16",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_16",
    arc: "part1_monarch",
    title: "Demon Castle Climb",
    triggerType: "boss_defeat",
    triggerData: { bossId: "sl:baran" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("npc", "§d[Esil Radiru]§r", "This is the 100th floor... Demon King Baran waits above with lightning!", "sl.ui.npc_voice", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "I need the last ingredient for the Elixir of Life. §5Demon King's Daggers§r—let's end this!", "sl.sfx.thunder", 60)
    ],
    rewards: {
      xp: 600,
      unlocksWeapons: ["sl:demon_king_daggers", "sl:demon_king_longsword"]
    },
    nextSceneId: "scene_17",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_17",
    arc: "part1_monarch",
    title: "Jeju Island Ant Raid",
    triggerType: "collision_sensor",
    triggerData: { sensorTag: "sl_jeju_island_landing" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("npc", "§f[Cha Hae-In]§r", "The S-Rank team is pinned down inside the Queen's chamber!", "sl.ui.npc_voice", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Shadow Exchange... locked. I'm coming.", "sl.sfx.shadow_exchange", 55)
    ],
    rewards: { xp: 520, unlocksWeapons: [] },
    nextSceneId: "scene_18",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "scene_18",
    arc: "part1_monarch",
    title: "Shadow Monarch Army",
    triggerType: "quest_event",
    triggerData: { eventKey: "part1_complete" },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Part 1 Complete! The Shadow Legion answers your call (Cap: 4–6 active entities).", "sl.sfx.level_up", 60),
      line("jinwoo", "§9[POV: Jinwoo]§r", "This is only the beginning. The Monarchs are watching.", "sl.sfx.shadow_whisper", 55)
    ],
    rewards: { xp: 700, unlocksWeapons: [] },
    nextSceneId: "scene_19",
    isCustomBTS: false,
    isNewChapter: false
  },

  // =========================================================================
  // PART 2: SCENES 19–36 (STRUCTURED SCAFFOLD)
  // =========================================================================
  stubScene({ id: "scene_19", num: 19, arc: "part2_war", title: "Hunters Guild Gate", nextSceneId: "scene_20" }),
  stubScene({ id: "scene_20", num: 20, arc: "part2_war", title: "Kargalgan / Tusk Boss", triggerType: "boss_defeat", triggerData: { bossId: "sl:tusk" }, rewards: { xp: 620, unlocksWeapons: ["sl:orb_of_avarice"] }, nextSceneId: "scene_21" }),
  stubScene({ id: "scene_21", num: 21, arc: "part2_war", title: "Mother Elixir Recovery", triggerType: "item_use", triggerData: { itemId: "sl:elixir_of_life" }, nextSceneId: "scene_22" }),
  stubScene({ id: "scene_22", num: 22, arc: "part2_war", title: "Jeju Island Raid Start", nextSceneId: "scene_23" }),
  stubScene({ id: "scene_23", num: 23, arc: "part2_war", title: "Beru Ant King Clash", triggerType: "boss_defeat", triggerData: { bossId: "sl:beru" }, nextSceneId: "scene_24" }),
  stubScene({ id: "scene_24", num: 24, arc: "part2_war", title: "Beru Arise Shadow", triggerType: "command_or_item", triggerData: { command: "arise" }, nextSceneId: "scene_25" }),
  stubScene({ id: "scene_25", num: 25, arc: "part2_war", title: "Ahjin Guild Formation", nextSceneId: "scene_26" }),
  stubScene({ id: "scene_26", num: 26, arc: "part2_war", title: "Return to Cartenon", nextSceneId: "scene_27" }),
  stubScene({ id: "scene_27", num: 27, arc: "part2_war", title: "Architect Kandiaru", triggerType: "boss_defeat", triggerData: { bossId: "sl:architect" }, nextSceneId: "scene_28" }),
  stubScene({ id: "scene_28", num: 28, arc: "part2_war", title: "Ashborn Throne Truth", nextSceneId: "scene_29" }),
  stubScene({ id: "scene_29", num: 29, arc: "part2_war", title: "Japan Giant Invasion", nextSceneId: "scene_30" }),
  stubScene({ id: "scene_30", num: 30, arc: "part2_war", title: "Thomas Andre Duel", triggerType: "boss_defeat", triggerData: { bossId: "sl:thomas_andre" }, nextSceneId: "scene_31" }),
  stubScene({ id: "scene_31", num: 31, arc: "part2_war", title: "Three Monarchs Ambush", nextSceneId: "scene_32" }),
  stubScene({ id: "scene_32", num: 32, arc: "part2_war", title: "Jinwoo Awakening (True Shadow Monarch)", rewards: { xp: 900, evolution: "shadow_monarch", unlocksWeapons: ["sl:kamish_wrath"] }, nextSceneId: "scene_33" }),
  stubScene({ id: "scene_33", num: 33, arc: "part2_war", title: "Monarchs War Front", nextSceneId: "scene_34" }),
  stubScene({ id: "scene_34", num: 34, arc: "part2_war", title: "Antares Dragon Battle", nextSceneId: "scene_35" }),
  stubScene({ id: "scene_35", num: 35, arc: "part2_war", title: "Cup of Reincarnation", nextSceneId: "scene_36" }),
  stubScene({ id: "scene_36", num: 36, arc: "part2_war", title: "Epilogue New World", nextSceneId: "scene_37" }),

  // =========================================================================
  // PART 3: SCENES 37–54 (WEDDING -> DUAL-POV BEGINS AT SCENE 38!)
  // =========================================================================
  stubScene({
    id: "scene_37",
    num: 37,
    arc: "part3_ragnarok",
    title: "Wedding & Ring",
    dualPov: false,
    dialogue: [
      line("jinwoo", "§9[POV: Jinwoo]§r", "A peaceful world... Hae-In, this ring is a promise that our family stays safe.", "sl.sfx.chime_warm", 65),
      line("system", "§b[System]§r", "Milestone reached. From the next scene onward, §bDual-POV (Jinwoo / Suho)§r activates.", "sl.sfx.pov_shift", 60)
    ],
    nextSceneId: "scene_38"
  }),
  stubScene({
    id: "scene_38",
    num: 38,
    arc: "part3_ragnarok",
    title: "Jinah School Life (Dual-POV Begins)",
    dualPov: true,
    dialogue: [
      line("jinwoo", "§9[POV: Jinwoo]§r", "Watching over Jinah and young Suho from the shadows—peace is heavier than war.", "sl.sfx.pov_shift", 60),
      line("suho", "§b[POV: Suho]§r", "Dad's eyes always look toward the sky... like he's waiting for something to return.", "sl.ui.system_blip", 60)
    ],
    nextSceneId: "scene_39"
  }),
  stubScene({ id: "scene_39", num: 39, arc: "part3_ragnarok", title: "Suho Awakening", nextSceneId: "scene_40" }),
  stubScene({ id: "scene_40", num: 40, arc: "part3_ragnarok", title: "System Reset", nextSceneId: "scene_41" }),
  stubScene({ id: "scene_41", num: 41, arc: "part3_ragnarok", title: "Rift Gate Opening", nextSceneId: "scene_42" }),
  stubScene({ id: "scene_42", num: 42, arc: "part3_ragnarok", title: "Igris Mentorship", nextSceneId: "scene_43" }),
  stubScene({ id: "scene_43", num: 43, arc: "part3_ragnarok", title: "Beru Guard Duty", nextSceneId: "scene_44" }),
  stubScene({ id: "scene_44", num: 44, arc: "part3_ragnarok", title: "Apostles Invasion", nextSceneId: "scene_45" }),
  stubScene({ id: "scene_45", num: 45, arc: "part3_ragnarok", title: "Itarim Echoes", nextSceneId: "scene_46" }),
  stubScene({ id: "scene_46", num: 46, arc: "part3_ragnarok", title: "Shadow Dungeon Trial", nextSceneId: "scene_47" }),
  stubScene({ id: "scene_47", num: 47, arc: "part3_ragnarok", title: "Monarch Remnants", nextSceneId: "scene_48" }),
  stubScene({ id: "scene_48", num: 48, arc: "part3_ragnarok", title: "Ruler Weapon Forge", nextSceneId: "scene_49" }),
  stubScene({ id: "scene_49", num: 49, arc: "part3_ragnarok", title: "Dimensional Breach", nextSceneId: "scene_50" }),
  stubScene({ id: "scene_50", num: 50, arc: "part3_ragnarok", title: "Suho vs Beast", nextSceneId: "scene_51" }),
  stubScene({ id: "scene_51", num: 51, arc: "part3_ragnarok", title: "Monarch of Destruction Echo", nextSceneId: "scene_52" }),
  stubScene({ id: "scene_52", num: 52, arc: "part3_ragnarok", title: "Gate Guardian Standoff", nextSceneId: "scene_53" }),
  stubScene({ id: "scene_53", num: 53, arc: "part3_ragnarok", title: "Jinwoo Return", nextSceneId: "scene_54" }),
  stubScene({ id: "scene_54", num: 54, arc: "part3_ragnarok", title: "Eternal Monarch", nextSceneId: "scene_55" }),

  // =========================================================================
  // PART 4: SCENES 55–72 (CELESTIAL ASCENDANCY & END-DIMENSION FINALE)
  // =========================================================================
  stubScene({ id: "scene_55", num: 55, arc: "part4_celestial", title: "The Celestial Rift", nextSceneId: "scene_56" }),
  stubScene({ id: "scene_56", num: 56, arc: "part4_celestial", title: "Rulers Assembly", nextSceneId: "scene_57" }),
  stubScene({ id: "scene_57", num: 57, arc: "part4_celestial", title: "Itarim World Eater", triggerType: "boss_defeat", triggerData: { bossId: "sl:itarim_avatar" }, nextSceneId: "scene_58" }),
  stubScene({ id: "scene_58", num: 58, arc: "part4_celestial", title: "Shadow Citadel", nextSceneId: "scene_59" }),
  stubScene({ id: "scene_59", num: 59, arc: "part4_celestial", title: "Suho's Dragon Mount", nextSceneId: "scene_60" }),
  stubScene({ id: "scene_60", num: 60, arc: "part4_celestial", title: "Celestial Recruitment", nextSceneId: "scene_61" }),
  stubScene({ id: "scene_61", num: 61, arc: "part4_celestial", title: "Star Gate Invasion", nextSceneId: "scene_62" }),
  stubScene({ id: "scene_62", num: 62, arc: "part4_celestial", title: "Beru's Evolution", nextSceneId: "scene_63" }),
  stubScene({ id: "scene_63", num: 63, arc: "part4_celestial", title: "Igris' Redemption", nextSceneId: "scene_64" }),
  stubScene({ id: "scene_64", num: 64, arc: "part4_celestial", title: "The Abyssal Raid", nextSceneId: "scene_65" }),
  stubScene({ id: "scene_65", num: 65, arc: "part4_celestial", title: "Monarch Dual Combat", nextSceneId: "scene_66" }),
  stubScene({ id: "scene_66", num: 66, arc: "part4_celestial", title: "Cosmic Barrier Breach", nextSceneId: "scene_67" }),
  stubScene({
    id: "scene_67",
    num: 67,
    arc: "part4_end_finale",
    title: "Itarim Avatar Boss",
    triggerType: "boss_defeat",
    triggerData: { bossId: "sl:itarim_avatar" },
    dialogue: [
      line("system", "§c[Cosmic Boss Alert]§r", "Six-Armed Itarim Avatar descends through the dimensional rift!", "sl.sfx.dragon_roar", 60),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Igris, Beru—pin its flanks! Don't let that golden blade reach Suho!", "sl.sfx.sword_draw", 55),
      line("suho", "§b[POV: Suho]§r", "It's massive... I can feel the whole sky shaking!", "sl.sfx.end_portal_open", 55)
    ],
    nextSceneId: "scene_68",
    extra: { highPolyBoss: "sl:itarim_avatar", endDimensionFinale: true }
  }),
  stubScene({
    id: "scene_68",
    num: 68,
    arc: "part4_end_finale",
    title: "The Shadow Commandment",
    triggerType: "quest_event",
    triggerData: { eventKey: "shadow_commandment_unleashed" },
    dialogue: [
      line("jinwoo", "§9[POV: Jinwoo]§r", "Shadow tendrils—bind the Avatar! Every soldier, hold the line!", "sl.sfx.shadow_summon", 60),
      line("suho", "§b[POV: Suho]§r", "The whole battlefield just turned purple—Dad's pushing past his limit!", "sl.sfx.thunder", 55)
    ],
    nextSceneId: "scene_69",
    extra: { endDimensionFinale: true, bossId: "sl:antares_ender_dragon" }
  }),
  stubScene({
    id: "scene_69",
    num: 69,
    arc: "part4_end_finale",
    title: "Sacrifice of the False",
    triggerType: "quest_event",
    triggerData: { eventKey: "jinwoo_disappears" },
    dialogue: [
      line("echo", "§5[Echo: Jinwoo]§r", "A singularity rift is collapsing... Suho, stay behind Igris and Beru.", "sl.sfx.echo_fade", 65),
      line("igris", "§c[Igris]§r", "§o(Steps in front of young Suho with crimson blade raised as the rift swallows the light.)§r", "sl.sfx.sword_draw", 60),
      line("suho", "§b[POV: Suho]§r", "Wait—Dad! Hold on!", "sl.sfx.pov_shift", 60)
    ],
    nextSceneId: "scene_70",
    extra: { endDimensionFinale: true, setsJinwooFaded: true }
  }),
  stubScene({
    id: "scene_70",
    num: 70,
    arc: "part4_end_finale",
    title: "Victory at the Beyond",
    triggerType: "quest_event",
    triggerData: { eventKey: "victory_at_beyond" },
    dialogue: [
      line("echo", "§5[Echo: Jinwoo]§r", "The sunset is quiet again. You held your ground, Suho.", "sl.sfx.echo_fade", 60),
      line("suho", "§b[POV: Suho]§r", "We won... but the sky still feels different without you here.", "sl.ui.system_blip", 60)
    ],
    nextSceneId: "scene_71",
    extra: { endDimensionFinale: true, suhoOnlyControl: true }
  }),
  stubScene({
    id: "scene_71",
    num: 71,
    arc: "part4_end_finale",
    title: "The Monarch's Inheritance",
    dialogue: [
      line("echo", "§5[Echo: Jinwoo]§r", "Take this core. The System and the Shadows are yours now.", "sl.sfx.echo_fade", 60),
      line("system", "§b[System]§r", "Inheritance complete. §bSung Suho§r recognized as next Monarch heir.", "sl.sfx.level_up", 65)
    ],
    nextSceneId: "scene_72",
    extra: { endDimensionFinale: true, suhoOnlyControl: true }
  }),
  stubScene({
    id: "scene_72",
    num: 72,
    arc: "part4_end_finale",
    title: "Eternal Guardians",
    dialogue: [
      line("igris", "§c[Igris]§r", "§o(Stands shoulder-to-shoulder with Beru behind Jinwoo and Suho overlooking the valley.)§r", "sl.sfx.shadow_whisper", 60),
      line("suho", "§b[POV: Suho]§r", "Under the stars, the Eternal Guardians watch over this world.", "sl.sfx.level_up", 65)
    ],
    nextSceneId: "arc9_scene73_template",
    extra: { endDimensionFinale: true, suhoOnlyControl: true }
  }),

  // =========================================================================
  // FUTURE EXPANSION & CUSTOM BTS TEMPLATES (APPEND-ONLY)
  // =========================================================================
  {
    id: "arc9_scene73_template",
    arc: "arc9_future",
    title: "Future Chapter Entry (Template)",
    triggerType: "manual_or_proximity",
    triggerData: {},
    dualPov: true,
    povSequence: ["suho"],
    dialogue: [
      line("system", "§b[System]§r", "New chapter slot ready (`arc9_scene73_...`). Append scenes here without breaking old saves!", "sl.ui.system_blip", 55)
    ],
    rewards: { xp: 0, unlocksWeapons: [] },
    nextSceneId: null,
    isCustomBTS: false,
    isNewChapter: true
  },
  {
    id: "bts_custom_01_camp",
    arc: "custom_bts",
    title: "BTS: Shadows by the Campfire",
    triggerType: "command_or_item",
    triggerData: { command: "bts_01" },
    dualPov: false,
    povSequence: ["suho"],
    dialogue: [
      line("igris", "§c[Igris]§r", "§o(Quietly polishes his greatsword beside the fire while Beru watches the stars.)§r", "sl.ui.npc_voice", 55)
    ],
    rewards: { xp: 25, unlocksWeapons: [] },
    nextSceneId: null,
    isCustomBTS: true,
    isNewChapter: false
  },

  // =========================================================================
  // DAILY TRAINING SUB-SCENES (APPEND-ONLY — SAFE FOR EXISTING SAVES)
  // =========================================================================
  {
    id: "daily_01_pushups",
    arc: "part1_awakening_daily",
    title: "Daily Training: 100 Push-Ups",
    triggerType: "daily_quest",
    triggerData: { exercise: "pushups", target: 100 },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Push-Ups: §e[0 / 100]§r. Use §f/scriptevent sl:train pushup§r (or training item) to log reps.", "sl.ui.system_blip", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Arms are burning already... ninety-nine more to go.", "sl.ui.system_blip", 55),
      line("system", "§a[Complete]§r", "Push-Ups §a[100 / 100]§r! Strength +1.", "sl.sfx.system_chime", 55)
    ],
    rewards: { xp: 60, statPoints: 1, unlocksWeapons: [] },
    nextSceneId: "daily_02_situps",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "daily_02_situps",
    arc: "part1_awakening_daily",
    title: "Daily Training: 100 Sit-Ups",
    triggerType: "daily_quest",
    triggerData: { exercise: "situps", target: 100 },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Sit-Ups: §e[0 / 100]§r. Maintain steady breathing.", "sl.ui.system_blip", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "My core feels lighter than yesterday... the System is actually rebuilding me.", "sl.ui.system_blip", 55),
      line("system", "§a[Complete]§r", "Sit-Ups §a[100 / 100]§r! Vitality +1.", "sl.sfx.system_chime", 55)
    ],
    rewards: { xp: 60, statPoints: 1, unlocksWeapons: [] },
    nextSceneId: "daily_03_squats",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "daily_03_squats",
    arc: "part1_awakening_daily",
    title: "Daily Training: 100 Squats",
    triggerType: "daily_quest",
    triggerData: { exercise: "squats", target: 100 },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Squats: §e[0 / 100]§r. Keep your posture locked.", "sl.ui.system_blip", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Legs are shaking... but I'm not stopping here.", "sl.ui.system_blip", 55),
      line("system", "§a[Complete]§r", "Squats §a[100 / 100]§r! Agility +1.", "sl.sfx.system_chime", 55)
    ],
    rewards: { xp: 60, statPoints: 1, unlocksWeapons: [] },
    nextSceneId: "daily_04_run_10km",
    isCustomBTS: false,
    isNewChapter: false
  },
  {
    id: "daily_04_run_10km",
    arc: "part1_awakening_daily",
    title: "Daily Training: 10 km Run",
    triggerType: "daily_quest",
    triggerData: { exercise: "run", targetMeters: 10000 },
    dualPov: false,
    povSequence: ["jinwoo"],
    dialogue: [
      line("system", "§b[System]§r", "Running: §e[0 / 10,000 m]§r. Sprint distance tracks automatically.", "sl.sfx.gate_hum", 55),
      line("jinwoo", "§9[POV: Jinwoo]§r", "Ten kilometers... no more running away from dungeons. Now I run to conquer them.", "sl.ui.system_blip", 60),
      line("system", "§a[Daily Quest Complete]§r", "10 km Run §a[10,000 / 10,000 m]§r! Full Recovery + Stat Points awarded.", "sl.sfx.level_up", 60)
    ],
    rewards: { xp: 120, statPoints: 3, unlocksWeapons: [] },
    nextSceneId: "scene_07",
    isCustomBTS: false,
    isNewChapter: false
  }
];

export const SCENE_MAP = Object.freeze(
  Object.fromEntries(SCENES.map((scene) => [scene.id, scene]))
);

export function getSceneById(sceneId) {
  return SCENE_MAP[sceneId] ?? null;
}

export function getSceneNumber(sceneId) {
  const m = String(sceneId).match(/^scene_(\d+)/);
  return m ? parseInt(m[1], 10) : -1;
}
