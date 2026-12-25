/**
 * SoloLeveling_BP/scripts/dungeon_builder.js
 * ------------------------------------------------------------------
 * Modular, deferred dungeon structure builders for Solo Leveling.
 * Each builder runs once from a deferred runInterval tick so block placement
 * is offloaded from the scriptevent handler. Builders are single-pass (not
 * sliced across ticks): the 13x7x13 .. 25x5x25 shells are small enough for one
 * tick on low-end/Android devices, and the interval clears itself on completion.
 *
 * Triggers:
 *   /scriptevent sl:dungeon e_rank        -> E-Rank gate (small stone chamber)
 *   /scriptevent sl:dungeon carthenon     -> Cartenon Temple / Double Dungeon hall
 *   /scriptevent sl:dungeon redgate       -> Red Gate ice cavern
 *   /scriptevent sl:dungeon demon_castle  -> Demon Castle tier hall
 *   /scriptevent sl:dungeon monarch       -> Monarch arena
 *
 * Uses sl:gate_barrier blocks for sealable doors, fog push/pop for
 * atmosphere (sl:dungeon_fog / sl:monarch_fog), and sound cues.
 */

import { world, system } from "@minecraft/server";

const FOG_DUNGEON = "sl:dungeon_fog";
const FOG_MONARCH = "sl:monarch_fog";
const BARRIER = "sl:gate_barrier";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function setBlocks(dim, cx, cy, cz, sx, sy, sz, typeId, excludeAir = true) {
  for (let x = 0; x < sx; x++) {
    for (let y = 0; y < sy; y++) {
      for (let z = 0; z < sz; z++) {
        const blk = dim.getBlock({ x: cx + x, y: cy + y, z: cz + z });
        if (!blk) continue;
        if (excludeAir && blk.typeId === "minecraft:air") continue;
        blk.setType(typeId);
      }
    }
  }
}

function hollowBox(dim, cx, cy, cz, sx, sy, sz, wall, floor, ceil) {
  for (let x = 0; x < sx; x++) {
    for (let y = 0; y < sy; y++) {
      for (let z = 0; z < sz; z++) {
        const blk = dim.getBlock({ x: cx + x, y: cy + y, z: cz + z });
        if (!blk) continue;
        const onWall = x === 0 || x === sx - 1 || z === 0 || z === sz - 1;
        const onFloor = y === 0;
        const onCeil = y === sy - 1;
        if (onCeil && ceil) blk.setType(ceil);
        else if (onFloor && floor) blk.setType(floor);
        else if (onWall && wall) blk.setType(wall);
        else blk.setType("minecraft:air");
      }
    }
  }
}

function fogPush(player, fogId, tag) {
  try { player.runCommandAsync(`fog @s push ${fogId} ${tag}`); } catch {}
}
function fogPop(player, tag) {
  try { player.runCommandAsync(`fog @s pop ${tag}`); } catch {}
}

function playSound(player, soundId, vol = 1.0) {
  try { player.playSound(soundId, { volume: vol, pitch: 1.0 }); } catch {}
}

const activeDungeons = new Map(); // player.id -> { dim, tag, cx, cy, cz, tick, done }

// ---------------------------------------------------------------------------
// E-Rank gate — small stone chamber with a sealable barrier door
// ---------------------------------------------------------------------------
function buildERank(dim, cx, cy, cz, onComplete) {
  // 13x7x13 chamber
  hollowBox(dim, cx, cy, cz, 13, 7, 13,
    "minecraft:deepslate_bricks", "minecraft:polished_deepslate", "minecraft:deepslate_tiles");
  // Barrier door at the front (z = cz)
  for (let y = 1; y <= 3; y++) {
    for (let x = 5; x <= 7; x++) {
      dim.getBlock({ x: cx + x, y: cy + y, z: cz }).setType(BARRIER);
    }
  }
  // Torches
  for (const [dx, dz] of [[2, 2], [10, 2], [2, 10], [10, 10]]) {
    dim.getBlock({ x: cx + dx, y: cy + 1, z: cz + dz })?.setType("minecraft:torch");
  }
  onComplete();
}

// ---------------------------------------------------------------------------
// Cartenon Temple / Double Dungeon hall — long hall with statues & a barrier
// ---------------------------------------------------------------------------
function buildCarthenon(dim, cx, cy, cz, onComplete) {
  // 31x11x13 hall
  hollowBox(dim, cx, cy, cz, 31, 11, 13,
    "minecraft:deepslate_bricks", "minecraft:polished_deepslate", "minecraft:obsidian");
  // Pillars down the center
  for (let i = 1; i <= 5; i++) {
    const px = cx + 5 * i;
    for (let y = 1; y <= 9; y++) {
      dim.getBlock({ x: px, y: cy + y, z: cz + 4 })?.setType("minecraft:polished_deepslate");
      dim.getBlock({ x: px, y: cy + y, z: cz + 5 })?.setType("minecraft:polished_deepslate");
    }
  }
  // Barrier gate at far end (z = cz + 12)
  for (let y = 1; y <= 5; y++) {
    for (let x = 13; x <= 17; x++) {
      dim.getBlock({ x: cx + x, y: cy + y, z: cz + 12 }).setType(BARRIER);
    }
  }
  // Soul lanterns
  for (let i = 0; i <= 6; i++) {
    const px = cx + 4 * i;
    dim.getBlock({ x: px, y: cy + 1, z: cz + 2 })?.setType("minecraft:soul_lantern");
    dim.getBlock({ x: px, y: cy + 1, z: cz + 10 })?.setType("minecraft:soul_lantern");
  }
  onComplete();
}

// ---------------------------------------------------------------------------
// Red Gate ice cavern — packed ice / blue ice, foggy
// ---------------------------------------------------------------------------
function buildRedGate(dim, cx, cy, cz, onComplete) {
  hollowBox(dim, cx, cy, cz, 21, 9, 21,
    "minecraft:packed_ice", "minecraft:blue_ice", "minecraft:packed_ice");
  // Icicle pillars
  for (const [dx, dz] of [[4, 4], [16, 4], [4, 16], [16, 16]]) {
    for (let y = 1; y <= 5; y++) {
      dim.getBlock({ x: cx + dx, y: cy + y, z: cz + dz })?.setType("minecraft:ice");
    }
  }
  // Barrier at the back
  for (let y = 1; y <= 3; y++) {
    for (let x = 8; x <= 12; x++) {
      dim.getBlock({ x: cx + x, y: cy + y, z: cz + 20 }).setType(BARRIER);
    }
  }
  onComplete();
}

// ---------------------------------------------------------------------------
// Demon Castle tier hall — red/black stone, barrier tiers
// ---------------------------------------------------------------------------
function buildDemonCastle(dim, cx, cy, cz, tier, onComplete) {
  const size = 15 + tier * 4;
  hollowBox(dim, cx, cy, cz, size, 9, size,
    "minecraft:blackstone", "minecraft:polished_blackstone", "minecraft:blackstone");
  // Redstone accent lines along the top edge
  for (let i = 0; i < size; i += 3) {
    dim.getBlock({ x: cx + i, y: cy + 8, z: cz })?.setType("minecraft:redstone_block");
    dim.getBlock({ x: cx + i, y: cy + 8, z: cz + size - 1 })?.setType("minecraft:redstone_block");
  }
  // Tier barrier door at front
  const doorH = 3 + Math.min(tier, 3);
  for (let y = 1; y <= doorH; y++) {
    for (let x = Math.floor(size / 2) - 1; x <= Math.floor(size / 2) + 1; x++) {
      dim.getBlock({ x: cx + x, y: cy + y, z: cz }).setType(BARRIER);
    }
  }
  onComplete();
}

// ---------------------------------------------------------------------------
// Monarch arena — obsidian platform + monarch fog
// ---------------------------------------------------------------------------
function buildMonarchArena(dim, cx, cy, cz, onComplete) {
  // 25x5x25 obsidian platform floating above void
  hollowBox(dim, cx, cy, cz, 25, 5, 25,
    "minecraft:obsidian", "minecraft:obsidian", "minecraft:obsidian");
  // Crimson accents
  for (let i = 0; i < 25; i += 5) {
    dim.getBlock({ x: cx + i, y: cy + 1, z: cz })?.setType("minecraft:crimson_nylium");
    dim.getBlock({ x: cx + i, y: cy + 1, z: cz + 24 })?.setType("minecraft:crimson_nylium");
  }
  onComplete();
}

// ---------------------------------------------------------------------------
// Deferred builder dispatcher
// ---------------------------------------------------------------------------
const BUILDERS = {
  e_rank: buildERank,
  carthenon: buildCarthenon,
  redgate: buildRedGate,
  demon_castle: buildDemonCastle,
  monarch: buildMonarchArena,
};

const FOG_FOR = {
  e_rank: FOG_DUNGEON,
  carthenon: FOG_DUNGEON,
  redgate: FOG_DUNGEON,
  demon_castle: FOG_DUNGEON,
  monarch: FOG_MONARCH,
};

const SOUND_FOR = {
  e_rank: "sl.sfx.gate_hum",
  carthenon: "sl.sfx.gate_hum",
  redgate: "sl.sfx.wind_howl",
  demon_castle: "sl.sfx.stone_door",
  monarch: "sl.sfx.dragon_roar",
};

function startDungeon(player, tier) {
  const spec = BUILDERS[tier];
  if (!spec) {
    player.sendMessage(`§c[Dungeon]§r Unknown tier: ${tier}`);
    return false;
  }
  if (activeDungeons.has(player.id)) {
    player.sendMessage("§c[Dungeon]§r You already have an active dungeon build.");
    return false;
  }

  const dim = player.dimension;
  const cx = Math.floor(player.location.x) + 12;
  const cy = Math.floor(player.location.y);
  const cz = Math.floor(player.location.z) + 12;
  const tag = `sl_dungeon_${tier}`;

  fogPush(player, FOG_FOR[tier], tag);
  playSound(player, SOUND_FOR[tier]);

  activeDungeons.set(player.id, { dim, tag, cx, cy, cz, tick: 0, done: false });

  // Build on the next interval tick (deferred one-tick placement). The state
  // stays in activeDungeons after completion so sl:dungeon_exit can pop fog.
  const id = system.runInterval(() => {
    const state = activeDungeons.get(player.id);
    if (!state) {
      system.clearRun(id);
      return;
    }
    if (state.done) {
      system.clearRun(id);
      return;
    }
    state.tick += 1;

    try {
      const done = () => {};
      if (tier === "demon_castle") {
        spec(state.dim, state.cx, state.cy, state.cz, 0, done);
      } else {
        spec(state.dim, state.cx, state.cy, state.cz, done);
      }
    } catch (err) {
      system.clearRun(id);
      activeDungeons.delete(player.id);
      fogPop(player, tag);
      player.sendMessage(`§c[Dungeon]§r Build failed: ${err?.message ?? err}`);
      return;
    }

    state.done = true;
    system.clearRun(id);
    playSound(player, SOUND_FOR[tier], 0.7);
    player.sendMessage(`§a[Dungeon]§r §${tier === "monarch" ? "d" : "b"}${tier.replace("_", " ")}§r sector built. §7Use §f/scriptevent sl:dungeon_exit§r to leave and pop the fog.`);
  }, 1);
  return true;
}

function exitDungeon(player) {
  const state = activeDungeons.get(player.id);
  if (!state) {
    player.sendMessage("§7[Dungeon]§r No active dungeon sector.");
    return;
  }
  fogPop(player, state.tag);
  activeDungeons.delete(player.id);
  player.sendMessage("§a[Dungeon]§r Fog popped — returned to the surface.");
}

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  const src = ev.sourceEntity;
  if (!src || src.typeId !== "minecraft:player") return;
  const msg = (ev.message ?? "").trim();
  if (ev.id === "sl:dungeon") {
    system.run(() => startDungeon(src, msg));
  } else if (ev.id === "sl:dungeon_exit") {
    system.run(() => exitDungeon(src));
  }
});

export { startDungeon, exitDungeon };
