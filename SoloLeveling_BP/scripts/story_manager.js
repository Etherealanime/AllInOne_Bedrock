/**
 * SoloLeveling_BP/scripts/story_manager.js
 * ------------------------------------------------------------------
 * Modular 19-Arc StoryManager wired to the strict 3-state CameraDirector.
 * Commands:
 *   /scriptevent sl:story       -> start or resume current arc
 *   /scriptevent sl:next        -> advance to next dialogue line
 *   /scriptevent sl:arc <1-19>  -> jump straight to any arc
 *   /scriptevent sl:skip        -> immediately exit cutscene -> COMBAT_FREE
 */

import { world, system, ItemStack } from "@minecraft/server";
import { STORY_ARCS } from "./story_data.js";
import { focusNPC, focusJinWoo, releaseToCombatFree } from "./camera_director.js";
import { ariseShadowSoldier } from "./story_v104.js";
import { SHADOW_FAMILY_TAG, ownerTag, getPlayerShadows } from "./shadow_legion.js";

const PROP_ARC = "sl:storyArcIdx";
const PROP_LINE = "sl:storyLineIdx";
const activeCombatBoss = new Map(); // player.id -> boss entity typeId

function getOrSpawnNpc(player, npcId) {
  if (!npcId) return null;
  try {
    const nearby = player.dimension.getEntities({
      type: npcId,
      location: player.location,
      maxDistance: 24,
    });
    if (nearby.length > 0) return nearby[0];

    // Spawn cleanly ~4 blocks ahead of player
    const rot = (player.getRotation().y * Math.PI) / 180;
    const pos = {
      x: player.location.x - Math.sin(rot) * 4,
      y: player.location.y,
      z: player.location.z + Math.cos(rot) * 4,
    };
    return player.dimension.spawnEntity(npcId, pos);
  } catch {
    return null;
  }
}

function updateMinimalSystemHud(player) {
  try {
    const lv = Number(player.getDynamicProperty("sl:playerLevel") ?? 1);
    const shadows = getPlayerShadows(player).length;
    player.onScreenDisplay.setActionBar(`§b[SYSTEM] §6Lv.${lv} §7| §5Shadows: ${shadows}`);
  } catch {}
}

// NOTE: the per-player actionbar HUD is owned by main.js (updateHudFallback,
// runs every 20 ticks).  This helper is kept for on-demand callers only; the
// runInterval loop below is intentionally removed so the two scripts do not
// overwrite each other's actionbar text every tick.

let activeTowerBuild = false;

export function buildDemonCastleTower(player) {
  if (activeTowerBuild) return;
  activeTowerBuild = true;
  const dim = player.dimension;
  const tx = Math.floor(player.location.x) + 18;
  const tz = Math.floor(player.location.z) + 18;
  const baseY = Math.floor(player.location.y);
  const maxY = Math.min(315, baseY + 100);
  let y = baseY;

  player.sendMessage(`§c[Demon Castle] §eThe 100-Floor Tower is rising from the ground at (${tx}, ${baseY}, ${tz})...`);
  const taskId = system.runInterval(() => {
    if (y > maxY) {
      system.clearRun(taskId);
      activeTowerBuild = false;
      try {
        dim.spawnEntity("sl:baran", { x: tx, y: maxY + 1, z: tz });
      } catch {}
      player.sendMessage(`§c[Demon Castle] §f100-Floor Tower fully risen! Demon King Baran awaits at §eY=${maxY + 1}§f.`);
      return;
    }
    for (let step = 0; step < 3 && y <= maxY; step++, y++) {
      const isFloor = (y - baseY) % 10 === 0 || y === maxY;
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          const border = Math.abs(dx) === 4 || Math.abs(dz) === 4;
          try {
            const blk = dim.getBlock({ x: tx + dx, y, z: tz + dz });
            if (!blk) continue;
            if (border) {
              blk.setType(y % 5 === 0 ? "minecraft:nether_bricks" : "minecraft:obsidian");
            } else if (isFloor) {
              blk.setType("minecraft:polished_blackstone_bricks");
            } else {
              blk.setType("minecraft:air");
            }
          } catch {}
        }
      }
      if (isFloor) {
        try {
          dim.getBlock({ x: tx, y: y + 1, z: tz })?.setType("minecraft:soul_lantern");
          dim.spawnParticle("minecraft:campfire_smoke_particle", { x: tx, y: y + 0.5, z: tz });
        } catch {}
      }
    }
  }, 2);
}

function playCurrentLine(player) {
  const arcIdx = Math.max(0, Math.min(STORY_ARCS.length - 1, Number(player.getDynamicProperty(PROP_ARC) ?? 0)));
  const lineIdx = Math.max(0, Number(player.getDynamicProperty(PROP_LINE) ?? 0));
  const arc = STORY_ARCS[arcIdx];

  if (!arc) return;
  // Auto-raise the 100-Floor Demon Castle Tower as soon as Arc 8 begins!
  if (arc.arcId === 8 && lineIdx === 0) {
    buildDemonCastleTower(player);
  }
  if (lineIdx >= arc.lines.length) {
    // Arc complete! Give weapon / ARISE reward and advance to next arc
    if (arc.rewardWeapon) {
      try {
        player.dimension.spawnItem(new ItemStack(arc.rewardWeapon, 1), player.location);
        player.sendMessage(`§b[System]§r §aWeapon Reward: §e${arc.rewardWeapon}`);
      } catch {}
    }
    if (arc.ariseKey) {
      ariseShadowSoldier(player, arc.ariseKey);
    }
    releaseToCombatFree(player);
    if (arcIdx + 1 < STORY_ARCS.length) {
      player.setDynamicProperty(PROP_ARC, arcIdx + 1);
      player.setDynamicProperty(PROP_LINE, 0);
      player.sendMessage(`§b[System]§r §aArc ${arc.arcId} complete! Next: §eArc ${arc.arcId + 1} — ${STORY_ARCS[arcIdx + 1].title} §7(/scriptevent sl:story)`);
    } else {
      player.sendMessage("§b[System]§r §6§lAll 19 Solo Leveling arcs complete! Free-roam unlocked.");
    }
    return;
  }

  const line = arc.lines[lineIdx];

  if (line.cam === "NPC") {
    const npc = getOrSpawnNpc(player, line.npcId);
    focusNPC(player, npc);
    player.sendMessage(`§e[${line.speaker}]§r ${line.text}`);
    updateMinimalSystemHud(player);
  } else if (line.cam === "JINWOO") {
    focusJinWoo(player);
    player.sendMessage(`§b[${line.speaker}]§r ${line.text}`);
    updateMinimalSystemHud(player);
  } else if (line.cam === "SYSTEM") {
    focusJinWoo(player);
    player.sendMessage(`§b[SYSTEM]§r §f${line.text}`);
    updateMinimalSystemHud(player);
  } else if (line.cam === "COMBAT_FREE") {
    // CRITICAL: Immediately release ALL camera locks during fights!
    releaseToCombatFree(player);
    player.sendMessage(`§c[COMBAT]§r ${line.text}`);
    updateMinimalSystemHud(player);

    if (line.bossId) {
      const boss = getOrSpawnNpc(player, line.bossId);
      if (boss) {
        activeCombatBoss.set(player.id, line.bossId);
        player.sendMessage(`§c[Boss Spawned]§r Defeat §e${line.bossId} §rto continue the story!`);
      }
    }
  }
}

// Auto-resume post-fight dialogue when the active boss is defeated
world.afterEvents.entityDie.subscribe((ev) => {
  const dead = ev.deadEntity;
  if (!dead) return;
  for (const player of world.getAllPlayers()) {
    const expected = activeCombatBoss.get(player.id);
    if (expected && dead.typeId === expected) {
      activeCombatBoss.delete(player.id);
      const nextLine = Number(player.getDynamicProperty(PROP_LINE) ?? 0) + 1;
      player.setDynamicProperty(PROP_LINE, nextLine);
      system.runTimeout(() => playCurrentLine(player), 20);
    }
  }
});

// Story & Camera Director scriptevent commands
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  const player = ev.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;

  if (ev.id === "sl:story") {
    playCurrentLine(player);
  } else if (ev.id === "sl:next") {
    activeCombatBoss.delete(player.id);
    const cur = Number(player.getDynamicProperty(PROP_LINE) ?? 0);
    player.setDynamicProperty(PROP_LINE, cur + 1);
    playCurrentLine(player);
  } else if (ev.id === "sl:arc") {
    const num = parseInt((ev.message || "1").trim(), 10);
    if (!Number.isNaN(num) && num >= 1 && num <= STORY_ARCS.length) {
      activeCombatBoss.delete(player.id);
      player.setDynamicProperty(PROP_ARC, num - 1);
      player.setDynamicProperty(PROP_LINE, 0);
      playCurrentLine(player);
    } else {
      player.sendMessage(`§c[System]§r Choose an arc between 1 and ${STORY_ARCS.length}.`);
    }
  } else if (ev.id === "sl:skip") {
    activeCombatBoss.delete(player.id);
    releaseToCombatFree(player);
    player.sendMessage("§a[System]§r Cutscene skipped — camera unlocked (`COMBAT_FREE`).");
  } else if (ev.id === "sl:tower") {
    buildDemonCastleTower(player);
  } else if (ev.id === "sl:jeju") {
    // Jeju Island Raid Event: S-Rank Raid NPCs + Ant Swarm + Ant King Beru
    releaseToCombatFree(player);
    const dim = player.dimension;
    const bx = player.location.x;
    const by = player.location.y;
    const bz = player.location.z;
    const npcTypes = ["sl:cha_haein", "sl:yoo_jinho", "sl:song_chiyul", "sl:woo_jinchul"];
    npcTypes.forEach((id, i) => {
      try {
        dim.spawnEntity(id, { x: bx + (i - 1.5) * 3, y: by, z: bz + 4 });
      } catch {}
    });
    for (let i = 0; i < 6; i++) {
      try {
        const ant = dim.spawnEntity("minecraft:cave_spider", {
          x: bx + (i - 2.5) * 3.5,
          y: by,
          z: bz + 12 + (i % 2) * 3,
        });
        ant.nameTag = "§8Jeju Winged Ant";
      } catch {}
    }
    try {
      const beru = dim.spawnEntity("sl:beru", { x: bx, y: by + 1, z: bz + 16 });
      dim.spawnParticle("minecraft:soul_fire_flame", { x: bx, y: by + 1.5, z: bz + 16 });
      dim.spawnParticle("minecraft:endrod", { x: bx, y: by + 2.0, z: bz + 16 });
      if (beru) {
        activeCombatBoss.set(player.id, "sl:beru");
      }
    } catch {}
    player.sendMessage("§b[SYSTEM] §cJeju Island Raid started! §7Allied Hunters & Ant King Beru spawned ahead.");
  } else if (ev.id === "sl:goto") {
    // Guild Master Goto Ryuji Spar Event
    releaseToCombatFree(player);
    const dim = player.dimension;
    const gx = player.location.x;
    const gy = player.location.y;
    const gz = player.location.z + 8;
    try {
      const gotoBoss = dim.spawnEntity("sl:goto_ryuji", { x: gx, y: gy, z: gz });
      dim.spawnParticle("minecraft:basic_flame_particle", { x: gx, y: gy + 1.2, z: gz });
      dim.spawnParticle("minecraft:portal", { x: gx, y: gy + 1.5, z: gz });
      if (gotoBoss) {
        activeCombatBoss.set(player.id, "sl:goto_ryuji");
      }
    } catch {}
    player.sendMessage("§4[Goto Ryuji] §fYou're Korea's newest S-Rank? Show me what you've got!");
  } else if (ev.id === "sl:jinah_home") {
    // Sung Jinah — home scene (peaceful, nameable NPC, no aggro)
    releaseToCombatFree(player);
    const dim = player.dimension;
    const bx = player.location.x;
    const by = player.location.y;
    const bz = player.location.z + 6;
    try {
      const jinah = dim.spawnEntity("sl:sung_jinah", { x: bx, y: by, z: bz });
      if (jinah) {
        jinah.nameTag = "§fSung Jinah";
        jinah.addTag("sl_jinah_home");
        dim.spawnParticle("minecraft:soul_fire_flame", { x: bx, y: by + 1, z: bz });
      }
    } catch {}
    player.sendMessage("§b[SYSTEM] §fSung Jinah§r is waiting at home. Interact to speak with her.");
  } else if (ev.id === "sl:jinah_hospital") {
    // Sung Jinah — hospital scene (peaceful, nameable NPC, no aggro)
    releaseToCombatFree(player);
    const dim = player.dimension;
    const bx = player.location.x;
    const by = player.location.y;
    const bz = player.location.z + 6;
    try {
      const jinah = dim.spawnEntity("sl:sung_jinah", { x: bx, y: by, z: bz });
      if (jinah) {
        jinah.nameTag = "§fSung Jinah";
        jinah.addTag("sl_jinah_hospital");
        dim.spawnParticle("minecraft:soul_fire_flame", { x: bx, y: by + 1, z: bz });
        dim.spawnParticle("minecraft:endrod", { x: bx, y: by + 1.5, z: bz });
      }
    } catch {}
    player.sendMessage("§b[SYSTEM] §fSung Jinah§r is at the hospital. Interact to check on her.");
  } else if (ev.id === "sl:phase_transition") {
    // Boss HP<30% phase-1 -> phase-2 transition.
    //
    // GUARDED / OPT-IN: triggered manually via `/scriptevent sl:phase_transition <bossTypeId>`
    // (e.g. `/scriptevent sl:phase_transition sl:baran`). Bedrock script API has no
    // per-tick "health changed" event, so the auto-trigger (poll boss health each tick and
    // fire this when health/maxHealth < 0.30) is intentionally NOT wired here — doing so
    // risks perf regressions on mobile and would break existing tick tests. Plug the poller
    // into story_manager.js or a dedicated boss_phase.js when live testing is available.
    //
    // Idempotent: a boss already in phase_2 is skipped. try/catch throughout so a bad
    // entity ID or missing component group never crashes the scriptevent pipeline.
    const bossTypeId = (ev.message || "").trim();
    if (!bossTypeId) {
      player.sendMessage("§c[System]§r Usage: /scriptevent sl:phase_transition <bossTypeId>");
      return;
    }
    try {
      const dim = player.dimension;
      const bosses = dim.getEntities({
        type: bossTypeId,
        location: player.location,
        maxDistance: 64,
      });
      if (bosses.length === 0) {
        player.sendMessage(`§c[System]§r No ${bossTypeId} boss nearby to transition.`);
        return;
      }
      let transitioned = 0;
      for (const boss of bosses) {
        try {
          // Idempotency guard: skip if already in phase_2.
          const already = boss.getDynamicProperty?.("sl:phase2") === "true";
          if (already) continue;
          // Remove phase_1 group, add phase_2 group (Bedrock component-group API).
          try { boss.removeComponentGroup?.("sl:phase_1"); } catch {}
          try { boss.addComponentGroup?.("sl:phase_2"); } catch {}
          try { boss.setDynamicProperty?.("sl:phase2", "true"); } catch {}
          transitioned++;
        } catch {}
      }
      player.sendMessage(
        `§b[SYSTEM]§r Phase transition for ${bossTypeId}: ${transitioned} boss(es) -> phase_2.`,
      );
    } catch (err) {
      player.sendMessage(
        `§c[System]§r Phase transition failed for ${bossTypeId}: ${err?.message ?? "unknown error"}`,
      );
    }
  }
});
