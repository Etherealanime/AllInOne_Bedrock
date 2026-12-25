/**
 * SoloLeveling_BP/scripts/main.js
 * ------------------------------------------------------------
 * Core Story Engine, Dual-Dialogue Queue, Dual-POV Controller,
 * Daily Quest Tracker, Shadow Summon Cap (4–6), and Weapon Switcher
 * for Minecraft Bedrock Beta & Preview 27.0.22.
 *
 * Script API Safety Rules:
 * - Zero deprecated APIs; uses current 2.14.0-beta signatures.
 * - Defers world/scoreboard/UI calls to worldLoad, playerSpawn, or system.run.
 * - Throttled loops: 10–20 ticks (NO 1-tick world scans).
 * - Append-only dynamic property keys for save-safe future updates.
 */

import { world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { SCENES, getSceneById, getSceneNumber } from "./scenes.js";
import "./story_v104.js";
import "./story_manager.js";
import "./combat_skills.js";
import { shouldSpawnAmbientFX } from "./perf_watchdog.js";
import "./hunter_stats.js";
import "./boss_loot.js";
import "./arise_menu.js";
import "./second_dungeon.js";
import "./daily_quest.js";
import "./jeju_entry.js";
import "./seoul_skyline.js";
import "./narrative_engine.js";
import {
  WEAPONS,
  WEAPON_IDS,
  getWeapon,
  isWeaponUnlocked,
  unlockWeapon,
  applyWeaponPassives,
  switchPlayerWeapon
} from "./weapons.js";

// ============================================================================
// CONSTANTS & SAVE-SAFE KEYS (APPEND-ONLY)
// ============================================================================
const DEFAULT_SHADOW_CAP = 4;
const UPGRADED_SHADOW_CAP = 6;
const POV_COOLDOWN_TICKS = 60; // 3 seconds anti-spam cooldown per player
const DIALOGUE_LOOP_TICKS = 10; // Throttled 0.5s check (Android friendly)
const PASSIVE_LOOP_TICKS = 20; // 1.0s passive/quest/HUD refresh

// Dynamic Property Keys (never rename existing keys)
const PROP_SCENE_ID = "sl:activeSceneId";
const PROP_COMPLETED_SCENES = "sl:completedScenes";
const PROP_POV_INDEX = "sl:povIndex";
const PROP_ACTIVE_POV = "sl:activePov"; // "jinwoo" | "suho" | "echo"
const PROP_JINWOO_FADED = "sl:jinwooFaded";
const PROP_POV_COOLDOWN = "sl:povCooldownTick";
const PROP_SHADOW_CAP = "sl:shadowCapMax";
const PROP_LEVEL = "sl:playerLevel";
const PROP_XP = "sl:playerXp";
const PROP_DAILY_PUSHUPS = "sl:dailyPushups";
const PROP_DAILY_SITUPS = "sl:dailySitups";
const PROP_DAILY_SQUATS = "sl:dailySquats";
const PROP_DAILY_RUN = "sl:dailyRunMeters";
const PROP_ACTIVE_WEAPON = "sl:activeWeapon";
const PROP_EVOLUTION = "sl:evolutionState";
const PROP_CREATIVE_EXPLORE = "sl:creativeExplore";
const PROP_RUN_SCALE_10X = "sl:runScale10x";
const PROP_ARISE_COOLDOWN = "sl:ariseCooldownTick";
const PROP_STARTER_SPAWN_BUILT = "sl:starterSpawnBuilt";
const PROP_GATE_POS = "sl:firstGatePos";

const DAILY_TARGETS = Object.freeze({
  pushups: 100,
  situps: 100,
  squats: 100,
  runMeters: 10000
});

// Progression-based Area & Boss Gates (append-only)
// Players cannot fight a boss or trigger its area until they meet both
// requiredScene (completed) and minLevel.
const BOSS_AND_AREA_GATES = Object.freeze({
  "sl:statue_of_god": { label: "Cartenon Temple (Statue of God)", requiredScene: "scene_02", minLevel: 1 },
  "sl:kasaka": { label: "Hapjeong Subway Gate (Kasaka)", requiredScene: "scene_06", minLevel: 2, requiresDailyQuest: true },
  "sl:kang_taeshik": { label: "C-Rank Dungeon (Kang Taeshik)", requiredScene: "scene_10", minLevel: 5 },
  "sl:igris": { label: "Job Change Throne Room (Igris)", requiredScene: "scene_12", minLevel: 10 },
  "sl:baruka": { label: "Red Gate Frozen Wastes (Baruka)", requiredScene: "scene_14", minLevel: 14 },
  "sl:baran": { label: "Demon Castle 100F (Baran)", requiredScene: "scene_15", minLevel: 18 },
  "sl:tusk": { label: "Hunters Guild Gate (Tusk)", requiredScene: "scene_19", minLevel: 22 },
  "sl:beru": { label: "Jeju Island Nest (Ant King Beru)", requiredScene: "scene_22", minLevel: 26 },
  "sl:architect": { label: "Cartenon Return (Architect)", requiredScene: "scene_26", minLevel: 30 },
  "sl:thomas_andre": { label: "Scavenger Guild Arena (Thomas Andre)", requiredScene: "scene_29", minLevel: 35 },
  "sl:itarim_avatar": { label: "Celestial Rift (Itarim Avatar)", requiredScene: "scene_66", minLevel: 45 },
  "sl:antares_ender_dragon": { label: "The End (Antares Dragon)", requiredScene: "scene_67", minLevel: 50 }
});

// Commemorative Titles & Milestones ("Shadow Chronicle") — append-only
const COMMEMORATIVE_TITLES = Object.freeze([
  { id: "weakest_hunter", title: "§7The Weakest Hunter", reqScene: "scene_01", desc: "Stepped into the D-Rank Double Dungeon." },
  { id: "system_player", title: "§bSystem Player", reqScene: "scene_05", desc: "Accepted the secret qualification." },
  { id: "iron_will", title: "§aIron Will", reqDaily: true, desc: "Cleared 100 Push-Ups, 100 Sit-Ups, 100 Squats & 10 km Run." },
  { id: "shadow_commander", title: "§5Shadow Commander", reqScene: "scene_14", desc: "Spoke your first ARISE." },
  { id: "ant_king_master", title: "§dAnt King's Master", reqScene: "scene_24", desc: "Raised Beru into the Shadow Legion." },
  { id: "true_monarch", title: "§9True Shadow Monarch", reqScene: "scene_32", desc: "Awakened the full power of Ashborn." },
  { id: "heir_of_shadows", title: "§bHeir of Shadows", reqScene: "scene_71", desc: "Received the Monarch's Inheritance as Suho." },
  { id: "eternal_guardian", title: "§6§lEternal Guardian", reqScene: "scene_72", desc: "Completed all 72 Solo Leveling story scenes." }
]);

// In-memory transient dialogue queues (keyed by player.id)
/** @type {Map<string, { sceneId: string, lines: any[], index: number, nextTick: number }>} */
const dialogueQueues = new Map();
/** @type {Map<string, { x: number, y: number, z: number }>} */
const lastPlayerPos = new Map();
/** Global flag paused during Dual-POV transition cuts to keep mobile frame pacing smooth */
let povTransitionActive = false;

// ============================================================================
// SCOREBOARD & WORLD INITIALIZATION (DEFERRED TO worldLoad)
// ============================================================================
function ensureObjectives() {
  const specs = [
    ["sl_level", "SL Level"],
    ["sl_xp", "SL XP"],
    ["sl_scene_num", "SL Scene"]
  ];
  for (const [id, display] of specs) {
    if (!world.scoreboard.getObjective(id)) {
      world.scoreboard.addObjective(id, display);
    }
  }
}

const _slInitEvent = world.afterEvents.worldInitialize ?? world.afterEvents.worldLoad;
if (_slInitEvent) {
  _slInitEvent.subscribe(() => {
    system.run(() => {
      ensureObjectives();
      world.sendMessage("§b[System]§r Solo Leveling: System Awakened loaded (§772 scenes | v1.0.2 Stable§r).");
    });
  });
}

/**
 * Builds the starting street & glowing D-Rank Gate right beside the player
 * on first spawn in a new world, and gives them the core starter items.
 */
function buildFirstSceneStreetAndGate(player, forceRebuild = false) {
  if (!forceRebuild && world.getDynamicProperty(PROP_STARTER_SPAWN_BUILT)) return;
  world.setDynamicProperty(PROP_STARTER_SPAWN_BUILT, true);

  const dim = player.dimension;
  const px = Math.floor(player.location.x);
  const py = Math.floor(player.location.y) - 1;
  const pz = Math.floor(player.location.z);

  try {
    // 1. Short stone street leading straight ahead (+Z) to the first D-Rank Gate
    for (let z = 1; z <= 12; z++) {
      for (let x = -2; x <= 2; x++) {
        const isCenter = x === 0;
        dim.getBlock({ x: px + x, y: py, z: pz + z })?.setType(
          isCenter ? "minecraft:polished_deepslate" : "minecraft:stone_bricks"
        );
        // Clear walkway headroom so the player never spawns inside terrain
        for (let h = 1; h <= 4; h++) {
          dim.getBlock({ x: px + x, y: py + h, z: pz + z })?.setType("minecraft:air");
        }
      }
      // Curb lanterns every 5 blocks
      if (z === 4 || z === 9) {
        dim.getBlock({ x: px - 2, y: py + 1, z: pz + z })?.setType("minecraft:lantern");
        dim.getBlock({ x: px + 2, y: py + 1, z: pz + z })?.setType("minecraft:lantern");
      }
    }

    // 2. Massive 3D D-Rank Gate monument at z = +12 (7 wide x 8 tall, deep recessed arch)
    const gz = pz + 12;
    for (let gy = 0; gy <= 8; gy++) {
      for (let gx = -3; gx <= 3; gx++) {
        // Clear 3D depth around the portal so terrain never hides it
        for (let gd = -1; gd <= 1; gd++) {
          dim.getBlock({ x: px + gx, y: py + gy, z: gz + gd })?.setType("minecraft:air");
        }
      }
    }
    for (let gx = -3; gx <= 3; gx++) {
      for (let gd = -1; gd <= 1; gd++) {
        dim.getBlock({ x: px + gx, y: py, z: gz + gd })?.setType("minecraft:polished_blackstone_bricks");
      }
    }
    for (let gy = 1; gy <= 8; gy++) {
      for (let gx = -3; gx <= 3; gx++) {
        const isOuter = Math.abs(gx) === 3 || gy === 8;
        const isInnerRim = (Math.abs(gx) === 2 && gy <= 7) || (gy === 7 && Math.abs(gx) <= 2);
        const isCore = Math.abs(gx) <= 1 && gy >= 1 && gy <= 6;

        if (isOuter) {
          dim.getBlock({ x: px + gx, y: py + gy, z: gz })?.setType("minecraft:polished_blackstone_bricks");
          if (Math.abs(gx) === 3 && (gy === 3 || gy === 6)) {
            dim.getBlock({ x: px + gx, y: py + gy, z: gz - 1 })?.setType("minecraft:sea_lantern");
          }
        } else if (isInnerRim) {
          dim.getBlock({ x: px + gx, y: py + gy, z: gz })?.setType("minecraft:crying_obsidian");
          dim.getBlock({ x: px + gx, y: py + gy, z: gz - 1 })?.setType("minecraft:crying_obsidian");
        } else if (isCore) {
          const glass = (gx + gy) % 2 === 0 ? "minecraft:blue_stained_glass" : "minecraft:light_blue_stained_glass";
          dim.getBlock({ x: px + gx, y: py + gy, z: gz })?.setType(glass);
        }
      }
    }
    // Floating rune pillars flanking the gate entrance
    dim.getBlock({ x: px - 3, y: py + 1, z: gz - 2 })?.setType("minecraft:sea_lantern");
    dim.getBlock({ x: px + 3, y: py + 1, z: gz - 2 })?.setType("minecraft:sea_lantern");
    dim.getBlock({ x: px - 3, y: py + 2, z: gz - 2 })?.setType("minecraft:end_rod");
    dim.getBlock({ x: px + 3, y: py + 2, z: gz - 2 })?.setType("minecraft:end_rod");

    world.setDynamicProperty(PROP_GATE_POS, JSON.stringify({ x: px, y: py + 2, z: gz }));
    dim.spawnParticle("sl:boss_telegraph_ring", { x: px, y: py + 2, z: gz - 1 });
    player.teleport(
      { x: px + 0.5, y: py + 1, z: pz + 0.5 },
      { facingLocation: { x: px + 0.5, y: py + 2, z: gz } }
    );
    player.sendMessage(
      `§b[System]§r First D-Rank Gate built straight ahead at §eX:${px} Y:${py + 2} Z:${gz}§r.`
    );
  } catch {
    // Non-fatal if chunk boundary prevents block placement.
  }

  // Give starter kit once so custom items & textures are ready immediately
  try {
    player.runCommandAsync?.("give @s sl:broken_hunter_dagger 1");
    player.runCommandAsync?.("give @s sl:system_tablet 1");
    player.runCommandAsync?.("give @s sl:training_mat 1");
    player.runCommandAsync?.("give @s sl:sprint_tracker_ring 1");
    player.runCommandAsync?.("give @s sl:pov_toggle 1");
  } catch {}
}

world.afterEvents.playerSpawn.subscribe((ev) => {
  const { player, initialSpawn } = ev;
  if (!initialSpawn) return;

  system.run(() => {
    initPlayerProps(player);
    syncScoreboards(player);
    const currentSceneId = String(player.getDynamicProperty(PROP_SCENE_ID) ?? "scene_01");
    if (currentSceneId === "scene_01" && !hasCompletedScene(player, "scene_01")) {
      buildFirstSceneStreetAndGate(player);
      startScene(player, "scene_01");
    } else {
      updateHudFallback(player);
    }
  });
});

function initPlayerProps(player) {
  if (player.getDynamicProperty(PROP_SCENE_ID) === undefined) {
    player.setDynamicProperty(PROP_SCENE_ID, "scene_01");
  }
  if (player.getDynamicProperty(PROP_POV_INDEX) === undefined) {
    player.setDynamicProperty(PROP_POV_INDEX, 0);
  }
  if (player.getDynamicProperty(PROP_ACTIVE_POV) === undefined) {
    player.setDynamicProperty(PROP_ACTIVE_POV, "jinwoo");
  }
  if (player.getDynamicProperty(PROP_JINWOO_FADED) === undefined) {
    player.setDynamicProperty(PROP_JINWOO_FADED, false);
  }
  if (player.getDynamicProperty(PROP_SHADOW_CAP) === undefined) {
    player.setDynamicProperty(PROP_SHADOW_CAP, DEFAULT_SHADOW_CAP);
  }
  if (player.getDynamicProperty(PROP_LEVEL) === undefined) {
    player.setDynamicProperty(PROP_LEVEL, 1);
  }
  if (player.getDynamicProperty(PROP_XP) === undefined) {
    player.setDynamicProperty(PROP_XP, 0);
  }
  if (player.getDynamicProperty(PROP_DAILY_PUSHUPS) === undefined) {
    player.setDynamicProperty(PROP_DAILY_PUSHUPS, 0);
  }
  if (player.getDynamicProperty(PROP_DAILY_SITUPS) === undefined) {
    player.setDynamicProperty(PROP_DAILY_SITUPS, 0);
  }
  if (player.getDynamicProperty(PROP_DAILY_SQUATS) === undefined) {
    player.setDynamicProperty(PROP_DAILY_SQUATS, 0);
  }
  if (player.getDynamicProperty(PROP_DAILY_RUN) === undefined) {
    player.setDynamicProperty(PROP_DAILY_RUN, 0);
  }
  if (player.getDynamicProperty(PROP_ACTIVE_WEAPON) === undefined) {
    player.setDynamicProperty(PROP_ACTIVE_WEAPON, "sl:broken_hunter_dagger");
  }
  if (player.getDynamicProperty(PROP_EVOLUTION) === undefined) {
    player.setDynamicProperty(PROP_EVOLUTION, "e_rank_weakest");
  }
  if (player.getDynamicProperty(PROP_CREATIVE_EXPLORE) === undefined) {
    player.setDynamicProperty(PROP_CREATIVE_EXPLORE, false);
  }
  if (player.getDynamicProperty(PROP_RUN_SCALE_10X) === undefined) {
    player.setDynamicProperty(PROP_RUN_SCALE_10X, true); // Mobile-friendly default: 1 block = 10m canon
  }
}

function syncScoreboards(player) {
  try {
    const level = Number(player.getDynamicProperty(PROP_LEVEL) ?? 1);
    const xp = Number(player.getDynamicProperty(PROP_XP) ?? 0);
    const sceneId = String(player.getDynamicProperty(PROP_SCENE_ID) ?? "scene_01");
    const sceneNum = Math.max(0, getSceneNumber(sceneId));

    world.scoreboard.getObjective("sl_level")?.setScore(player, level);
    world.scoreboard.getObjective("sl_xp")?.setScore(player, xp);
    world.scoreboard.getObjective("sl_scene_num")?.setScore(player, sceneNum);
  } catch {
    // Scoreboard objective not ready yet; retried on next throttled pass.
  }
}

// ============================================================================
// 3x4 GLOWING DUNGEON GATE PORTAL (Remote gate + deep subterranean chamber!)
// Trigger: /scriptevent sl:gate
// ============================================================================
const activePortals = []; // { dim, x, y, z, targetX, targetY, targetZ, chamberBuilt }

function buildDungeonChamber(dim, cx, cy, cz) {
  // Deep subterranean anime-style Cartenon/Subway chamber (19 x 7 x 19)
  for (let dx = -9; dx <= 9; dx++) {
    for (let dy = 0; dy <= 6; dy++) {
      for (let dz = -9; dz <= 9; dz++) {
        const isFloor = dy === 0;
        const isCeil = dy === 6;
        const isWall = dx === -9 || dx === 9 || dz === -9 || dz === 9;
        try {
          const blk = dim.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
          if (!blk) continue;
          if (isFloor) {
            blk.setType((Math.abs(dx) + Math.abs(dz)) % 4 === 0 ? "minecraft:polished_blackstone_bricks" : "minecraft:deepslate_bricks");
          } else if (isCeil || isWall) {
            blk.setType(isCeil ? "minecraft:obsidian" : "minecraft:deepslate_tiles");
          } else {
            blk.setType("minecraft:air");
          }
        } catch {}
      }
    }
  }
  // Soul lanterns on pillars for moody anime dungeon lighting
  const pillars = [[-6, -6], [6, -6], [-6, 6], [6, 6]];
  for (const [px, pz] of pillars) {
    for (let dy = 1; dy <= 5; dy++) {
      try {
        dim.getBlock({ x: cx + px, y: cy + dy, z: cz + pz })?.setType("minecraft:polished_deepslate_wall");
      } catch {}
    }
    try {
      dim.getBlock({ x: cx + px, y: cy + 5, z: cz + pz })?.setType("minecraft:soul_lantern");
    } catch {}
  }
  // Spawn the first canon Double Dungeon boss (Statue of God / Cartenon Temple!)
  try {
    dim.spawnEntity("sl:statue_of_god", { x: cx, y: cy + 1, z: cz + 5 });
    // Position the raid party across the temple floor facing the Statue of God
    dim.spawnEntity("sl:song_chiyul", { x: cx - 1.5, y: cy + 1, z: cz - 2 });
    dim.spawnEntity("sl:lee_joohee", { x: cx + 1.5, y: cy + 1, z: cz - 3 });
    dim.spawnEntity("sl:yoo_jinho", { x: cx - 3.5, y: cy + 1, z: cz - 4 });
    dim.spawnEntity("sl:woo_jinchul", { x: cx + 3.5, y: cy + 1, z: cz - 4 });
  } catch {}
}

function spawnDungeonGate3x4(player) {
  const dim = player.dimension;
  // Remote gate location (far from spawn, not right on top of the player)
  const px = Math.floor(player.location.x) + 12;
  const py = Math.floor(player.location.y);
  const pz = Math.floor(player.location.z) + 12;

  // Deep subterranean chamber at Y = -58 (bottom bedrock layer, far away)
  const cx = px + 200;
  const cy = -58;
  const cz = pz + 200;

  // Build a flat solid 5x7 landing platform so the portal never hangs off a ledge!
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      try {
        dim.getBlock({ x: px + dx, y: py - 1, z: pz + dz })?.setType("minecraft:polished_deepslate");
      } catch {}
    }
  }

  // Outer obsidian frame (5 wide x 6 tall) around a 3 wide x 4 tall glowing portal opening
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = 0; dy <= 5; dy++) {
      const isBorder = dx === -2 || dx === 2 || dy === 0 || dy === 5;
      try {
        const blk = dim.getBlock({ x: px + dx, y: py + dy, z: pz });
        if (!blk) continue;
        blk.setType(isBorder ? "minecraft:crying_obsidian" : "minecraft:air");
      } catch {}
    }
  }
  activePortals.push({
    dim,
    x: px,
    y: py + 1,
    z: pz,
    targetX: cx,
    targetY: cy + 1,
    targetZ: cz - 5,
    chamberBuilt: false,
    cx,
    cy,
    cz,
  });
  player.sendMessage(`§b[System]§r §a3×4 Glowing Dungeon Gate opened at (§e${px}, ${py}, ${pz}§a)! Step through to enter the subterranean dungeon.`);
}

// Tick loop for glowing 3x4 portal particles & step-in teleportation
system.runInterval(() => {
  const spawnFX = shouldSpawnAmbientFX();
  for (const p of activePortals) {
    try {
      if (spawnFX) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = 0; dy <= 3; dy++) {
            if ((dx + dy + system.currentTick) % 3 === 0) {
              p.dim.spawnParticle("minecraft:portal", {
                x: p.x + dx + 0.5,
                y: p.y + dy + 0.5,
                z: p.z + 0.5,
              });
            }
          }
        }
      }
      for (const player of world.getAllPlayers()) {
        if (
          Math.abs(player.location.x - (p.x + 0.5)) < 1.8 &&
          player.location.y >= p.y - 0.5 &&
          player.location.y <= p.y + 4 &&
          Math.abs(player.location.z - (p.z + 0.5)) < 1.2
        ) {
          if (!p.chamberBuilt) {
            buildDungeonChamber(p.dim, p.cx, p.cy, p.cz);
            p.chamberBuilt = true;
          }
          player.teleport({ x: p.targetX, y: p.targetY, z: p.targetZ }, { dimension: p.dim });
          player.sendMessage("§b[System]§r §dYou entered the §fCartenon Double Dungeon§d! §cThe Statue of God awaits—survive to awaken your System powers.");
        }
      }
    } catch {}
  }
}, 10);

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id === "sl:gate" && ev.sourceEntity?.typeId === "minecraft:player") {
    spawnDungeonGate3x4(ev.sourceEntity);
  }
});

// ============================================================================
// DIALOGUE & DUAL-HUD OUTPUT (Chat + Side-Screen HUD / Action Bar Fallback)
// ============================================================================
function emitDualDialogue(player, speaker, text, soundId) {
  const fullChat = `${speaker} ${text}`;
  player.sendMessage(fullChat);

  // Also feed the HUD action bar fallback so mobile players always see lines
  // clearly even if chat is hidden. Keep concise for small Android screens.
  const activePov = String(player.getDynamicProperty(PROP_ACTIVE_POV) ?? "jinwoo").toUpperCase();
  const sceneId = String(player.getDynamicProperty(PROP_SCENE_ID) ?? "scene_01");
  const hudLine = `§7[${sceneId} | POV:${activePov}]§r ${speaker} ${text}`;

  try {
    player.onScreenDisplay.setActionBar(hudLine.slice(0, 140));
  } catch {
    // Fallback ignored if display is unavailable.
  }

  if (soundId) {
    try {
      if (soundId === "sl.voice.arise" || soundId === "solo.arise.command") {
        player.playSound("solo.arise.command", { volume: 1.0, pitch: 0.95 });
      } else if (soundId === "sl.sfx.system_chime" || soundId === "solo.ui.system_chime") {
        player.playSound("solo.ui.system_chime", { volume: 0.85, pitch: 1.0 });
      } else {
        player.playSound(soundId, { volume: 0.9, pitch: 1.0 });
      }
    } catch {
      // Missing custom .ogg placeholder is non-fatal during scaffolding.
    }
  }
}

function updateHudFallback(player) {
  if (dialogueQueues.has(player.id)) return; // Don't overwrite active dialogue line.
  const sceneId = String(player.getDynamicProperty(PROP_SCENE_ID) ?? "scene_01");
  const level = Number(player.getDynamicProperty(PROP_LEVEL) ?? 1);
  const pov = String(player.getDynamicProperty(PROP_ACTIVE_POV) ?? "jinwoo");
  const faded = Boolean(player.getDynamicProperty(PROP_JINWOO_FADED));
  const cap = Number(player.getDynamicProperty(PROP_SHADOW_CAP) ?? DEFAULT_SHADOW_CAP);
  const activeShadows = getPlayerShadows(player).length;
  const povLabel = faded ? "§bSUHO§7(Jinwoo Faded)" : pov === "suho" ? "§bSUHO" : "§9JINWOO";

  try {
    player.onScreenDisplay.setActionBar(
      `§bLV.${level}§r | §f${sceneId}§r | POV:${povLabel}§r | §5Shadows:${activeShadows}/${cap}§r`
    );
  } catch {
    // Ignore transient HUD error.
  }
}

// ============================================================================
// STORY ENGINE & PROGRESSION
// ============================================================================
function hasCompletedScene(player, sceneId) {
  const raw = String(player.getDynamicProperty(PROP_COMPLETED_SCENES) ?? "");
  return raw.split(",").filter(Boolean).includes(sceneId);
}

function markSceneCompleted(player, sceneId) {
  const raw = String(player.getDynamicProperty(PROP_COMPLETED_SCENES) ?? "");
  const set = new Set(raw.split(",").filter(Boolean));
  set.add(sceneId);
  player.setDynamicProperty(PROP_COMPLETED_SCENES, Array.from(set).join(","));
}

function awardXp(player, amount) {
  if (!amount || amount <= 0) return;
  let xp = Number(player.getDynamicProperty(PROP_XP) ?? 0) + amount;
  let level = Number(player.getDynamicProperty(PROP_LEVEL) ?? 1);
  const threshold = () => level * 150;

  while (xp >= threshold()) {
    xp -= threshold();
    level += 1;
    player.sendMessage(`§b[System]§r §lLEVEL UP!§r You are now Level §e${level}§r.`);
    try {
      player.playSound("solo.ui.system_chime", { volume: 0.85, pitch: 1.0 });
    } catch {}
  }

  player.setDynamicProperty(PROP_XP, xp);
  player.setDynamicProperty(PROP_LEVEL, level);
  syncScoreboards(player);
}

function isDailyQuestComplete(player) {
  return (
    Number(player.getDynamicProperty(PROP_DAILY_PUSHUPS) ?? 0) >= DAILY_TARGETS.pushups &&
    Number(player.getDynamicProperty(PROP_DAILY_SITUPS) ?? 0) >= DAILY_TARGETS.situps &&
    Number(player.getDynamicProperty(PROP_DAILY_SQUATS) ?? 0) >= DAILY_TARGETS.squats &&
    Number(player.getDynamicProperty(PROP_DAILY_RUN) ?? 0) >= DAILY_TARGETS.runMeters
  );
}

function isUnrestrictedMode(player) {
  if (Boolean(player.getDynamicProperty(PROP_CREATIVE_EXPLORE))) return true;
  try {
    const gm = player.getGameMode?.();
    if (gm === "Creative" || gm === "creative") return true;
  } catch {
    // Ignore if getGameMode is unavailable in context.
  }
  return false;
}

/**
 * Check if a player has unlocked a specific boss/dungeon area.
 * Returns { allowed: boolean, reason?: string, gate?: object }.
 */
export function checkAreaAccess(player, gateId) {
  const gate = BOSS_AND_AREA_GATES[gateId];
  if (!gate) return { allowed: true };

  if (isUnrestrictedMode(player)) {
    return { allowed: true, gate, creativeBypass: true };
  }

  const level = Number(player.getDynamicProperty(PROP_LEVEL) ?? 1);
  if (gate.requiredScene && !hasCompletedScene(player, gate.requiredScene)) {
    return {
      allowed: false,
      gate,
      reason: `§c[LOCKED]§r ${gate.label} requires completing §e${gate.requiredScene}§r first.`
    };
  }
  if (gate.requiresDailyQuest && !isDailyQuestComplete(player)) {
    return {
      allowed: false,
      gate,
      reason: `§c[LOCKED]§r Complete your §bDaily Training Quest§r (100 Push-Ups, 100 Sit-Ups, 100 Squats, 10 km Run) before entering ${gate.label}.`
    };
  }
  if (level < (gate.minLevel ?? 1)) {
    return {
      allowed: false,
      gate,
      reason: `§c[LOCKED]§r ${gate.label} requires §eLevel ${gate.minLevel}§r (Current: LV.${level}).`
    };
  }
  return { allowed: true, gate };
}

export function startScene(player, sceneId, bypassLock = false) {
  const scene = getSceneById(sceneId);
  if (!scene) {
    player.sendMessage(`§c[System]§r Scene not found: ${sceneId}`);
    return false;
  }

  // Enforce progression-based gate on boss scenes unless explicitly bypassed
  const bossId = scene.triggerData?.bossId;
  if (!bypassLock && bossId && BOSS_AND_AREA_GATES[bossId]) {
    const check = checkAreaAccess(player, bossId);
    if (!check.allowed) {
      emitDualDialogue(player, "§c[Area Locked]§r", check.reason, "sl.sfx.alarm_soft");
      return false;
    }
  }

  player.setDynamicProperty(PROP_SCENE_ID, scene.id);
  syncScoreboards(player);

  // Scene 38+ Dual-POV initialization (Phase A: Jinwoo -> Phase B: Suho)
  const faded = Boolean(player.getDynamicProperty(PROP_JINWOO_FADED));
  if (scene.dualPov && !faded) {
    player.setDynamicProperty(PROP_POV_INDEX, 0);
    player.setDynamicProperty(PROP_ACTIVE_POV, scene.povSequence?.[0] ?? "jinwoo");
  } else if (faded) {
    player.setDynamicProperty(PROP_ACTIVE_POV, "suho");
  }

  // Handle disappearance handoff flag on Scene 69
  if (scene.setsJinwooFaded) {
    player.setDynamicProperty(PROP_JINWOO_FADED, true);
    player.setDynamicProperty(PROP_ACTIVE_POV, "suho");
    emitDualDialogue(
      player,
      "§5[System Handoff]§r",
      "Sung Jinwoo has vanished beyond the rift. Control transferred to Sung Suho (guarded by Igris).",
      "sl.sfx.echo_fade"
    );
  }

  // Title banner
  try {
    player.onScreenDisplay.setTitle(`§b${scene.title}`, {
      subtitle: scene.dualPov ? "§7Dual-POV Sequence Active" : `§7${scene.arc}`,
      fadeInDuration: 8,
      stayDuration: 45,
      fadeOutDuration: 12
    });
  } catch {}

  // Queue dialogue lines with readable tick delays
  dialogueQueues.set(player.id, {
    sceneId: scene.id,
    lines: scene.dialogue ?? [],
    index: 0,
    nextTick: system.currentTick + 10
  });

  // Apply rewards safely on first completion
  if (!hasCompletedScene(player, scene.id)) {
    markSceneCompleted(player, scene.id);
    if (scene.rewards?.xp) awardXp(player, scene.rewards.xp);
    if (scene.rewards?.evolution) {
      player.setDynamicProperty(PROP_EVOLUTION, scene.rewards.evolution);
      player.sendMessage(`§b[System]§r Evolution State Updated: §d${scene.rewards.evolution}§r`);
    }
    if (Array.isArray(scene.rewards?.unlocksWeapons)) {
      for (const wId of scene.rewards.unlocksWeapons) {
        if (unlockWeapon(player, wId)) {
          const w = getWeapon(wId);
          player.sendMessage(
            `§b[System]§r Weapon Unlocked: ${w?.colorTag ?? "§f"}${w?.name ?? wId}§r`
          );
        }
      }
    }
  }

  return true;
}

// ============================================================================
// DUAL-POV CONTROLLER (COOLDOWN-GUARDED, MOBILE FRAME-PACING SAFE)
// ============================================================================
export function togglePlayerPov(player, forcedPov = null) {
  const now = system.currentTick;
  const lastCooldown = Number(player.getDynamicProperty(PROP_POV_COOLDOWN) ?? 0);
  if (now < lastCooldown) {
    const secs = Math.ceil((lastCooldown - now) / 20);
    player.sendMessage(`§7[POV] Cooling down (${secs}s) to prevent camera desync.§r`);
    return false;
  }

  const faded = Boolean(player.getDynamicProperty(PROP_JINWOO_FADED));
  const sceneId = String(player.getDynamicProperty(PROP_SCENE_ID) ?? "scene_01");
  const sceneNum = getSceneNumber(sceneId);

  if (sceneNum < 38 && forcedPov === null) {
    player.sendMessage("§7[POV] Dual-POV unlocks automatically at Scene 38 (after Wedding & Ring).§r");
    return false;
  }

  if (faded && forcedPov !== "echo") {
    player.setDynamicProperty(PROP_ACTIVE_POV, "suho");
    player.setDynamicProperty(PROP_POV_COOLDOWN, now + POV_COOLDOWN_TICKS);
    emitDualDialogue(
      player,
      "§5[Echo: Jinwoo]§r",
      "Jinwoo is beyond the abyss. Only brief Echo memories remain — Suho holds the reins.",
      "sl.sfx.echo_fade"
    );
    return true;
  }

  const prevIndex = Number(player.getDynamicProperty(PROP_POV_INDEX) ?? 0);
  const nextIndex = prevIndex === 0 ? 1 : 0;
  const nextPov = forcedPov ?? (nextIndex === 0 ? "jinwoo" : "suho");

  player.setDynamicProperty(PROP_POV_INDEX, nextIndex);
  player.setDynamicProperty(PROP_ACTIVE_POV, nextPov);
  player.setDynamicProperty(PROP_POV_COOLDOWN, now + POV_COOLDOWN_TICKS);

  // Brief fade/pause cue to keep mobile frame pacing smooth during POV cuts
  povTransitionActive = true;
  try {
    player.onScreenDisplay.setTitle(
      nextPov === "jinwoo" ? "§9POV: SUNG JINWOO" : nextPov === "suho" ? "§bPOV: SUNG SUHO" : "§5ECHO: JINWOO",
      { subtitle: "§7Switching perspective...", fadeInDuration: 4, stayDuration: 22, fadeOutDuration: 8 }
    );
    player.playSound("solo.ui.system_chime", { volume: 0.85, pitch: 1.0 });
  } catch {}

  system.runTimeout(() => {
    povTransitionActive = false;
  }, 20);

  return true;
}

// ============================================================================
// SHADOW SUMMON CAP (4–6 ACTIVE ENTITIES) & RECALL
// ============================================================================
function getPlayerShadows(player) {
  const ownerTag = `sl_owner_${player.id}`;
  const entities = [];
  for (const dimId of ["overworld", "nether", "the_end"]) {
    try {
      const dim = world.getDimension(dimId);
      const found = dim.getEntities({ tags: ["sl_shadow_minion", ownerTag] });
      entities.push(...found);
    } catch {
      // Dimension might not have loaded chunks.
    }
  }
  return entities;
}

export function summonShadow(player, entityTypeId = "sl:shadow_soldier") {
  const cap = Number(player.getDynamicProperty(PROP_SHADOW_CAP) ?? DEFAULT_SHADOW_CAP);
  const current = getPlayerShadows(player);
  if (current.length >= cap) {
    player.sendMessage(
      `§5[Shadow Legion]§r Active Shadow cap reached (§e${current.length}/${cap}§r). Recall one or toggle cap to ${UPGRADED_SHADOW_CAP}.`
    );
    return false;
  }

  try {
    const loc = player.location;
    const spawnPos = { x: loc.x + 2, y: loc.y, z: loc.z + 2 };
    const mob = player.dimension.spawnEntity(entityTypeId, spawnPos);
    mob.addTag("sl_shadow_minion");
    mob.addTag(`sl_owner_${player.id}`);
    emitDualDialogue(
      player,
      "§5[Arise]§r",
      `Shadow summoned! Active Shadows: §e${current.length + 1}/${cap}§r.`,
      "solo.arise.command"
    );
    return true;
  } catch (err) {
    player.sendMessage(`§e[Shadow Legion]§r Could not spawn ${entityTypeId} (${err?.message ?? "register entity JSON"}).`);
    return false;
  }
}

export function recallAllShadows(player) {
  const shadows = getPlayerShadows(player);
  for (const s of shadows) {
    try {
      s.remove();
    } catch {}
  }
  player.sendMessage(`§5[Shadow Legion]§r Recalled §e${shadows.length}§r active Shadow(s).`);
}

export function setShadowCap(player, newCap) {
  const clamped = newCap >= UPGRADED_SHADOW_CAP ? UPGRADED_SHADOW_CAP : DEFAULT_SHADOW_CAP;
  player.setDynamicProperty(PROP_SHADOW_CAP, clamped);
  player.sendMessage(`§b[System]§r Shadow Summon Cap set to §e${clamped}§r active entities.`);
}

// ============================================================================
// SYSTEM UI MENU (@minecraft/server-ui 2.x)
// ============================================================================
export function openSystemMenu(player) {
  const sceneId = String(player.getDynamicProperty(PROP_SCENE_ID) ?? "scene_01");
  const cap = Number(player.getDynamicProperty(PROP_SHADOW_CAP) ?? DEFAULT_SHADOW_CAP);
  const nextCap = cap === DEFAULT_SHADOW_CAP ? UPGRADED_SHADOW_CAP : DEFAULT_SHADOW_CAP;
  const exploreOn = Boolean(player.getDynamicProperty(PROP_CREATIVE_EXPLORE));

  const form = new ActionFormData()
    .title("§b§l[SYSTEM] Menu")
    .body(`Current Scene: §f${sceneId}§r\nActive Shadow Cap: §e${cap}§r\nFree Explore Mode: ${exploreOn ? "§aON" : "§cOFF"}§r\nChoose an action:`)
    .button("Advance to Next Scene")
    .button("Toggle Dual-POV (Jinwoo / Suho)")
    .button("Switch Weapon / Artifact")
    .button(`Set Shadow Cap → ${nextCap}`)
    .button("Recall All Active Shadows")
    .button(`Free Explore Mode: ${exploreOn ? "Turn OFF" : "Turn ON"}`)
    .button("Shadow Chronicle (Titles & Progress)");

  form.show(player).then((res) => {
    if (res.canceled) return;
    switch (res.selection) {
      case 0: {
        const cur = getSceneById(sceneId);
        if (cur?.nextSceneId) startScene(player, cur.nextSceneId);
        else player.sendMessage("§b[System]§r No next scene linked yet. Append Scene 73+ in scenes.js!");
        break;
      }
      case 1:
        togglePlayerPov(player);
        break;
      case 2:
        openWeaponMenu(player);
        break;
      case 3:
        setShadowCap(player, nextCap);
        break;
      case 4:
        recallAllShadows(player);
        break;
      case 5: {
        const nextVal = !exploreOn;
        player.setDynamicProperty(PROP_CREATIVE_EXPLORE, nextVal);
        player.sendMessage(
          nextVal
            ? "§a[Free Explore]§r ON — You can visit all dungeon areas and bosses without story restrictions."
            : "§e[Free Explore]§r OFF — Story progression gates re-enabled."
        );
        break;
      }
      case 6:
        openChronicleMenu(player);
        break;
    }
  });
}

function openChronicleMenu(player) {
  const level = Number(player.getDynamicProperty(PROP_LEVEL) ?? 1);
  const completedRaw = String(player.getDynamicProperty(PROP_COMPLETED_SCENES) ?? "");
  const completedCount = completedRaw
    .split(",")
    .filter((id) => /^scene_\d+$/.test(id)).length;
  const dailyDone = isDailyQuestComplete(player);

  let unlockedCount = 0;
  const lines = COMMEMORATIVE_TITLES.map((t) => {
    const unlocked = t.reqDaily ? dailyDone : hasCompletedScene(player, t.reqScene);
    if (unlocked) unlockedCount += 1;
    return `${unlocked ? "§a★" : "§8☆"} ${unlocked ? t.title : "§8Locked Title"}§r\n  §7${t.desc}§r`;
  });

  try {
    player.playSound("solo.ui.system_chime", { volume: 0.85, pitch: 1.0 });
  } catch {}

  const form = new ActionFormData()
    .title("§6§lShadow Chronicle")
    .body(
      `§bLevel:§r ${level} | §bScenes:§r ${completedCount}/72 | §6Titles:§r ${unlockedCount}/${COMMEMORATIVE_TITLES.length}\n\n` +
        lines.join("\n\n")
    )
    .button("Close");

  form.show(player).catch(() => {});
}

function openTrainingMenu(player) {
  const push = Number(player.getDynamicProperty(PROP_DAILY_PUSHUPS) ?? 0);
  const sit = Number(player.getDynamicProperty(PROP_DAILY_SITUPS) ?? 0);
  const sq = Number(player.getDynamicProperty(PROP_DAILY_SQUATS) ?? 0);
  const run = Number(player.getDynamicProperty(PROP_DAILY_RUN) ?? 0);

  const form = new ActionFormData()
    .title("§b§lDaily Training Mat")
    .body(`Push-Ups: ${push}/100 | Sit-Ups: ${sit}/100\nSquats: ${sq}/100 | Run: ${run}/10000m`)
    .button("Log +25 Push-Ups")
    .button("Log +25 Sit-Ups")
    .button("Log +25 Squats")
    .button("Check 10 km Run Progress");

  form.show(player).then((res) => {
    if (res.canceled) return;
    if (res.selection === 0) logDailyTraining(player, "pushup", 25);
    else if (res.selection === 1) logDailyTraining(player, "situp", 25);
    else if (res.selection === 2) logDailyTraining(player, "squat", 25);
    else player.sendMessage(`§b[Daily Quest]§r Running Progress: §e${run} / 10,000 m§r`);
  });
}

function dissolveNearbyBarriers(player, gateId, radius = 4) {
  const check = checkAreaAccess(player, gateId);
  if (!check.allowed) {
    emitDualDialogue(player, "§c[Gate Barrier]§r", check.reason, "sl.sfx.alarm_soft");
    return false;
  }
  const dim = player.dimension;
  const cx = Math.floor(player.location.x);
  const cy = Math.floor(player.location.y);
  const cz = Math.floor(player.location.z);
  let removed = 0;
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -2; dy <= 3; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        try {
          const blk = dim.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
          if (blk?.typeId === "sl:gate_barrier") {
            blk.setType("minecraft:air");
            removed += 1;
          }
        } catch {}
      }
    }
  }
  try {
    dim.spawnParticle("sl:boss_telegraph_ring", { x: cx, y: cy + 1, z: cz });
    player.playSound("sl.sfx.gate_hum", { volume: 1.0, pitch: 1.2 });
  } catch {}
  player.sendMessage(`§a[Gate Unlocked]§r Dissolved §e${removed}§r barrier block(s) for ${gateId}.`);
  return true;
}

function openWeaponMenu(player) {
  const form = new ActionFormData()
    .title("§b§lArsenal Switcher")
    .body("Select an unlocked weapon or artifact:");

  for (const id of WEAPON_IDS) {
    const w = WEAPONS[id];
    const unlocked = isWeaponUnlocked(player, id);
    form.button(`${unlocked ? w.colorTag : "§8[Locked] "}${w.name} §7(Rank ${w.rank})`);
  }

  form.show(player).then((res) => {
    if (res.canceled) return;
    const pickedId = WEAPON_IDS[res.selection];
    if (!pickedId) return;
    const result = switchPlayerWeapon(player, pickedId);
    player.sendMessage(result.message);
  });
}

// ============================================================================
// EVENTS: WEAPON PASSIVES, ITEM USE, BOSS DEFEAT, DIMENSION ENTER, SCRIPTEVENT
// ============================================================================
world.afterEvents.itemUse.subscribe((ev) => {
  const { source: player, itemStack } = ev;
  if (!player || !itemStack) return;

  if (itemStack.typeId === "sl:pov_toggle") {
    system.run(() => togglePlayerPov(player));
  } else if (itemStack.typeId === "sl:system_tablet") {
    system.run(() => openSystemMenu(player));
  } else if (itemStack.typeId === "sl:training_mat") {
    system.run(() => openTrainingMenu(player));
  } else if (itemStack.typeId === "sl:sprint_tracker_ring") {
    system.run(() => {
      const cur = Boolean(player.getDynamicProperty(PROP_RUN_SCALE_10X));
      const next = !cur;
      player.setDynamicProperty(PROP_RUN_SCALE_10X, next);
      player.sendMessage(
        next
          ? "§b[Sprint Ring]§r Story Scale §a1:10 ON§r (1,000 blocks = 10 km canon run)."
          : "§b[Sprint Ring]§r Story Scale §e1:1 (True Scale)§r (10,000 blocks = 10 km)."
      );
    });
  } else if (itemStack.typeId === "sl:instant_dungeon_key") {
    system.run(() => startScene(player, "scene_08"));
  } else if (itemStack.typeId === "sl:elixir_of_life") {
    system.run(() => startScene(player, "scene_21"));
  }
});

world.afterEvents.entityHitEntity.subscribe((ev) => {
  const attacker = ev.damagingEntity;
  const target = ev.hitEntity;
  if (!attacker || !target || attacker.typeId !== "minecraft:player") return;

  // Block attacking locked bosses until the player reaches the required stage
  if (BOSS_AND_AREA_GATES[target.typeId]) {
    const check = checkAreaAccess(attacker, target.typeId);
    if (!check.allowed) {
      emitDualDialogue(attacker, "§c[Area Locked]§r", check.reason, "sl.sfx.alarm_soft");
      try {
        const dx = attacker.location.x - target.location.x;
        const dz = attacker.location.z - target.location.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        attacker.applyKnockback({ x: dx / len, z: dz / len }, 0.85, 0.35);
      } catch {}
      return;
    }
  }

  const activeWeaponId = String(attacker.getDynamicProperty(PROP_ACTIVE_WEAPON) ?? "sl:broken_hunter_dagger");
  const weapon = getWeapon(activeWeaponId);
  if (!weapon?.onHitEffects) return;

  for (const eff of weapon.onHitEffects) {
    if (Math.random() <= (eff.chance ?? 1)) {
      try {
        target.addEffect(eff.id, eff.duration, { amplifier: eff.amplifier ?? 0, showParticles: true });
      } catch {}
    }
  }
});

function promptAriseButton(player, deadTypeId) {
  const now = system.currentTick;
  const cd = Number(player.getDynamicProperty(PROP_ARISE_COOLDOWN) ?? 0);
  if (now < cd) return;
  player.setDynamicProperty(PROP_ARISE_COOLDOWN, now + 60); // 3s cooldown so mobs don't spam popups

  const cap = Number(player.getDynamicProperty(PROP_SHADOW_CAP) ?? DEFAULT_SHADOW_CAP);
  const active = getPlayerShadows(player).length;
  if (active >= cap) return;

  const isNamedBoss = Boolean(BOSS_AND_AREA_GATES[deadTypeId]);
  const spawnId = isNamedBoss && (deadTypeId === "sl:igris" || deadTypeId === "sl:beru") ? deadTypeId : "sl:shadow_soldier";

  const form = new ActionFormData()
    .title("§5§lSHADOW EXTRACTION")
    .body(`Target fallen: §f${deadTypeId}§r\nActive Shadows: §e${active}/${cap}§r\nAttempt extraction?`)
    .button("§5§lARISE")
    .button("§7Dismiss");

  form.show(player).then((res) => {
    if (res.canceled || res.selection !== 0) return;
    summonShadow(player, spawnId);
  });
}

world.afterEvents.entityDie.subscribe((ev) => {
  const dead = ev.deadEntity;
  const killer = ev.damageSource?.damagingEntity;
  if (!dead || !killer || killer.typeId !== "minecraft:player") return;

  const bossScene = SCENES.find(
    (s) => s.triggerType === "boss_defeat" && s.triggerData?.bossId === dead.typeId
  );
  if (bossScene) {
    system.run(() => startScene(killer, bossScene.id));
  }

  // Show one-tap ARISE extraction button after enemy kills (no chat typing needed)
  if (!dead.hasTag("sl_shadow_minion")) {
    system.run(() => promptAriseButton(killer, dead.typeId));
  }
});

world.afterEvents.playerDimensionChange.subscribe((ev) => {
  const { player, toDimension } = ev;
  if (toDimension.id === "minecraft:the_end") {
    system.run(() => startScene(player, "scene_67"));
  }
});

export function logDailyTraining(player, type, amount = 10) {
  const keyMap = {
    pushup: [PROP_DAILY_PUSHUPS, DAILY_TARGETS.pushups, "Push-Ups"],
    pushups: [PROP_DAILY_PUSHUPS, DAILY_TARGETS.pushups, "Push-Ups"],
    situp: [PROP_DAILY_SITUPS, DAILY_TARGETS.situps, "Sit-Ups"],
    situps: [PROP_DAILY_SITUPS, DAILY_TARGETS.situps, "Sit-Ups"],
    squat: [PROP_DAILY_SQUATS, DAILY_TARGETS.squats, "Squats"],
    squats: [PROP_DAILY_SQUATS, DAILY_TARGETS.squats, "Squats"],
    run: [PROP_DAILY_RUN, DAILY_TARGETS.runMeters, "Run (m)"]
  };
  const entry = keyMap[String(type).toLowerCase()];
  if (!entry) {
    player.sendMessage("§e[Daily Quest]§r Use: pushup | situp | squat | run");
    return;
  }
  const [propKey, target, label] = entry;
  const nextVal = Math.min(target, Number(player.getDynamicProperty(propKey) ?? 0) + amount);
  player.setDynamicProperty(propKey, nextVal);
  emitDualDialogue(
    player,
    "§b[Daily Quest]§r",
    `${label}: §e${nextVal} / ${target}§r${nextVal >= target ? " §a(COMPLETE!)§r" : ""}`,
    nextVal >= target ? "sl.sfx.system_chime" : "sl.ui.system_blip"
  );

  // Check if all 4 Daily Training goals are complete
  const done =
    Number(player.getDynamicProperty(PROP_DAILY_PUSHUPS) ?? 0) >= DAILY_TARGETS.pushups &&
    Number(player.getDynamicProperty(PROP_DAILY_SITUPS) ?? 0) >= DAILY_TARGETS.situps &&
    Number(player.getDynamicProperty(PROP_DAILY_SQUATS) ?? 0) >= DAILY_TARGETS.squats &&
    Number(player.getDynamicProperty(PROP_DAILY_RUN) ?? 0) >= DAILY_TARGETS.runMeters;
  if (done) {
    awardXp(player, 250);
    player.sendMessage("§a[System]§r §lDaily Quest Complete!§r Full recovery + XP awarded.");
  }
}

// Safe scriptevent hooks for testing & command blocks:
// /scriptevent sl:scene scene_38
// /scriptevent sl:train pushup
// /scriptevent sl:pov
// /scriptevent sl:arise
// /scriptevent sl:recall
// /scriptevent sl:cap 6
// /scriptevent sl:weapon sl:kasaka_fang
// /scriptevent sl:menu
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  const src = ev.sourceEntity;
  if (!src || src.typeId !== "minecraft:player") return;
  const msg = (ev.message ?? "").trim();

  system.run(() => {
    switch (ev.id) {
      case "sl:scene":
        startScene(src, msg || "scene_01");
        break;
      case "sl:checkarea": {
        const check = checkAreaAccess(src, msg);
        src.sendMessage(check.allowed ? `§a[Unlocked]§r Ready to enter ${msg}.` : check.reason);
        break;
      }
      case "sl:gate_status": {
        const lines = Object.entries(BOSS_AND_AREA_GATES).map(([id, g]) => {
          const ok = checkAreaAccess(src, id).allowed;
          return `${ok ? "§a[OPEN]" : "§c[LOCKED]"}§r ${g.label}`;
        });
        src.sendMessage(`§b[System] Area Gates:§r\n${lines.join("\n")}`);
        break;
      }
      case "sl:barrier":
        dissolveNearbyBarriers(src, msg || "sl:kasaka", 5);
        break;
      case "sl:train": {
        const [ex, rawAmt] = msg.split(/\s+/);
        const amt = parseInt(rawAmt, 10) || (ex === "run" ? 500 : 10);
        logDailyTraining(src, ex || "pushup", amt);
        break;
      }
      case "sl:creative": {
        const val = msg.toLowerCase();
        const enable =
          val === "on" || val === "true" || val === "1"
            ? true
            : val === "off" || val === "false" || val === "0"
              ? false
              : !Boolean(src.getDynamicProperty(PROP_CREATIVE_EXPLORE));
        src.setDynamicProperty(PROP_CREATIVE_EXPLORE, enable);
        src.sendMessage(
          enable
            ? "§a[Free Explore]§r ON — Boss & area progression gates bypassed."
            : "§e[Free Explore]§r OFF — Boss & area progression gates active."
        );
        break;
      }
      case "sl:pov":
        togglePlayerPov(src, msg || null);
        break;
      case "sl:arise":
        summonShadow(src, msg || "sl:shadow_soldier");
        break;
      case "sl:recall":
        recallAllShadows(src);
        break;
      case "sl:cap":
        setShadowCap(src, parseInt(msg, 10) || DEFAULT_SHADOW_CAP);
        break;
      case "sl:weapon": {
        const res = switchPlayerWeapon(src, msg || "sl:broken_hunter_dagger");
        src.sendMessage(res.message);
        break;
      }
      case "sl:menu":
        openSystemMenu(src);
        break;
      case "sl:titles":
        openChronicleMenu(src);
        break;
      case "sl:spawn_gate":
        buildFirstSceneStreetAndGate(src, true);
        break;
    }
  });
});

// ============================================================================
// THROTTLED LOOPS (10-TICK DIALOGUE & 20-TICK PASSIVES/DAILY QUEST)
// ============================================================================
/**
 * Cinematic third-person FRONT camera for anime-style inner monologues.
 * Positions the camera ~2.8 blocks in front of the player looking at their face,
 * and restores normal gameplay camera once the thought finishes.
 */
function setThirdPersonFrontCamera(player) {
  try {
    const view = player.getViewDirection();
    const head = player.getHeadLocation();
    const dist = 2.8;
    const camPos = {
      x: head.x + view.x * dist,
      y: head.y + 0.12,
      z: head.z + view.z * dist
    };
    player.camera.setCamera("minecraft:free", {
      location: camPos,
      facingLocation: { x: head.x, y: head.y - 0.08, z: head.z },
      easeOptions: { easeTime: 0.35, easeType: "OutCubic" }
    });
  } catch {
    // Graceful fallback if camera API is restricted during transition.
  }
}

function clearMonologueCamera(player) {
  try {
    player.camera.clear();
  } catch {}
}

function advanceDialogueLine(player) {
  const queue = dialogueQueues.get(player.id);
  if (!queue) return false;
  const entry = queue.lines[queue.index];
  if (!entry) {
    dialogueQueues.delete(player.id);
    clearMonologueCamera(player);
    updateHudFallback(player);
    return false;
  }

  if (String(entry.speaker ?? "").includes("[Thought:")) {
    setThirdPersonFrontCamera(player);
  } else {
    clearMonologueCamera(player);
  }

  emitDualDialogue(player, entry.speaker, entry.text, entry.sound);
  queue.index += 1;
  queue.waitingForTap = true;
  if (queue.index >= queue.lines.length) {
    dialogueQueues.delete(player.id);
    clearMonologueCamera(player);
    updateHudFallback(player);
  } else {
    try {
      player.onScreenDisplay.setActionBar(`${entry.speaker} §7[Tap character to continue]`);
    } catch {}
  }
  return true;
}

// Advance conversation ONLY when the player taps/interacts with a character (NPC/entity)
world.afterEvents.playerInteractWithEntity.subscribe((ev) => {
  const player = ev.player;
  if (player && dialogueQueues.has(player.id)) {
    system.run(() => advanceDialogueLine(player));
  }
});

// Show the first line automatically when a scene starts, then wait for tap
system.runInterval(() => {
  for (const player of world.getPlayers()) {
    const queue = dialogueQueues.get(player.id);
    if (!queue || queue.waitingForTap) continue;
    advanceDialogueLine(player);
  }
}, DIALOGUE_LOOP_TICKS);

system.runInterval(() => {
  if (povTransitionActive) return; // Keep mobile frame pacing smooth during POV cuts.

  for (const player of world.getPlayers()) {
    // Keep active weapon passive effects topped up
    const weaponId = String(player.getDynamicProperty(PROP_ACTIVE_WEAPON) ?? "sl:broken_hunter_dagger");
    applyWeaponPassives(player, weaponId);

    // Lightweight Daily Quest running tracker (no 1-tick world scans)
    const cur = player.location;
    const prev = lastPlayerPos.get(player.id);
    if (prev) {
      const dx = cur.x - prev.x;
      const dz = cur.z - prev.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 0.5 && dist < 25) {
        const mult = Boolean(player.getDynamicProperty(PROP_RUN_SCALE_10X)) ? 10 : 1;
        const total = Number(player.getDynamicProperty(PROP_DAILY_RUN) ?? 0) + dist * mult;
        player.setDynamicProperty(PROP_DAILY_RUN, Math.min(DAILY_TARGETS.runMeters, Math.floor(total)));
      }
    }
    lastPlayerPos.set(player.id, { x: cur.x, y: cur.y, z: cur.z });

    // Trigger Scene 02 when the player walks down the starting street into the first D-Rank Gate
    const gateRaw = world.getDynamicProperty(PROP_GATE_POS);
    if (gateRaw && !hasCompletedScene(player, "scene_02")) {
      try {
        const g = JSON.parse(String(gateRaw));
        const distToGate = Math.hypot(cur.x - g.x, cur.z - g.z);
        if (distToGate <= 2.4) {
          startScene(player, "scene_02");
        }
      } catch {}
    }

    updateHudFallback(player);
  }
}, PASSIVE_LOOP_TICKS);
