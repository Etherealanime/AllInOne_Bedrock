/**
 * SoloLeveling_BP/scripts/story_v104.js
 * ------------------------------------------------------------------
 * A) 5-Stage Sung Jin-Woo Evolution Auras & Buffs (Lv 1 -> 50+)
 * B) Sequential 12-Boss Progression Chain inside the 3x4 Dungeon Gate
 * C) Shadow Army ARISE Summons (Igris, Tank, Iron, Tusk, Beru)
 *
 * Designed for smooth 60 FPS on Android Bedrock (throttled loops).
 */

import { world, system } from "@minecraft/server";
import {
  SHADOW_ENTITY, summonShadow, getPlayerShadows, getShadowCap,
} from "./shadow_legion.js";

export const BOSS_CHAIN = [
  { id: "sl:statue_of_god",        name: "Statue of God",                  arena: "Cartenon Double Dungeon", minLv: 1,  xp: 120 },
  { id: "sl:kasaka",               name: "Blue Venom-Fanged Kasaka",       arena: "Hapjeong Subway Hall",    minLv: 2,  xp: 150 },
  { id: "sl:kang_taeshik",         name: "Assassin Kang Taeshik",          arena: "C-Rank Dungeon Junction", minLv: 5,  xp: 180 },
  { id: "sl:igris",                name: "Blood-Red Commander Igris",      arena: "Job Change Cathedral",    minLv: 10, xp: 240 },
  { id: "sl:baruka",               name: "Ice Elf Leader Baruka",          arena: "Red Gate Frozen Wastes",  minLv: 14, xp: 280 },
  { id: "sl:baran",                name: "Demon King Baran",               arena: "Demon Castle Floor 100",  minLv: 18, xp: 340 },
  { id: "sl:tusk",                 name: "High Orc Shaman Tusk",           arena: "High Orc Citadel",        minLv: 22, xp: 380 },
  { id: "sl:beru",                 name: "Ant King Beru",                  arena: "Jeju Island Queen Hive",  minLv: 26, xp: 450 },
  { id: "sl:architect",            name: "The Architect (Kandiaru)",       arena: "Cartenon Return",         minLv: 30, xp: 520 },
  { id: "sl:thomas_andre",         name: "Thomas Andre (Goliath)",         arena: "Scavenger Guild Arena",   minLv: 35, xp: 600 },
  { id: "sl:itarim_avatar",        name: "Itarim Avatar",                  arena: "Celestial Void Rift",     minLv: 45, xp: 750 },
  { id: "sl:antares_ender_dragon", name: "Antares, Monarch of Destruction",arena: "Volcanic Island Finale",  minLv: 50, xp: 1000 },
];

export const EVOLUTION_STAGES = [
  { minLv: 1,  maxLv: 9,  title: "§7E-Rank Hunter",         particle: null,                            speed: 0, str: 0, res: 0 },
  { minLv: 10, maxLv: 19, title: "§bAwakened Hunter",       particle: "minecraft:soul_fire_flame",     speed: 0, str: 0, res: 0 },
  { minLv: 20, maxLv: 34, title: "§5Shadow Monarch",        particle: "minecraft:portal",              speed: 1, str: 1, res: 0 },
  { minLv: 35, maxLv: 49, title: "§dTrue Shadow Sovereign", particle: "minecraft:endrod",              speed: 1, str: 1, res: 1 },
  { minLv: 50, maxLv: 999,title: "§6Cosmic Sovereign",      particle: "minecraft:dragon_breath_trail", speed: 2, str: 2, res: 1 },
];

export const SHADOW_SUMMONS = {
  igris: { label: "§5Shadow Commander Igris", hp: 220, dmg: 14 },
  tank:  { label: "§5Shadow Tank (Alpha Bear)", hp: 260, dmg: 12 },
  iron:  { label: "§5Shadow Iron (Vanguard)", hp: 280, dmg: 13 },
  tusk:  { label: "§dShadow Tusk (Shaman)",   hp: 200, dmg: 16 },
  beru:  { label: "§bShadow Beru (Marshal)",  hp: 340, dmg: 20 },
};

const PROP_BOSS_INDEX = "sl:bossChainIndex";
const PROP_LEVEL = "sl:playerLevel";

export function getPlayerStage(level) {
  for (const s of EVOLUTION_STAGES) {
    if (level >= s.minLv && level <= s.maxLv) return s;
  }
  return EVOLUTION_STAGES[0];
}

export function getCurrentBossStep(player) {
  const idx = Math.max(0, Math.min(BOSS_CHAIN.length - 1, Number(player.getDynamicProperty(PROP_BOSS_INDEX) ?? 0)));
  return { idx, boss: BOSS_CHAIN[idx] };
}

export function advanceBossChain(player) {
  const cur = Number(player.getDynamicProperty(PROP_BOSS_INDEX) ?? 0);
  const next = Math.min(BOSS_CHAIN.length - 1, cur + 1);
  player.setDynamicProperty(PROP_BOSS_INDEX, next);
  return BOSS_CHAIN[next];
}

// Summon a loyal Shadow Army soldier using the dedicated shadow entity (never a
// hostile boss or a vanilla iron_golem). Keys: igris | tank | iron | tusk | beru.
const KEY_TO_SHADOW = {
  igris: SHADOW_ENTITY.igris,
  tank: SHADOW_ENTITY.soldier,
  iron: SHADOW_ENTITY.soldier,
  tusk: SHADOW_ENTITY.tusk,
  beru: SHADOW_ENTITY.beru,
};

export function ariseShadowSoldier(player, key) {
  const entityId = KEY_TO_SHADOW[key] ?? SHADOW_ENTITY.soldier;
  const cap = getShadowCap(player);
  const active = getPlayerShadows(player).length;
  if (active >= cap) {
    player.sendMessage(
      `§5[Shadow Legion]§r Cap reached (§e${active}/${cap}§r). Recall a shadow first.`
    );
    return;
  }
  const mob = summonShadow(player, entityId);
  if (!mob) return;
  const spec = SHADOW_SUMMONS[key] ?? SHADOW_SUMMONS.igris;
  try {
    mob.nameTag = spec.label;
  } catch {}
  player.dimension.spawnParticle("minecraft:portal", { x: mob.location.x, y: mob.location.y + 1, z: mob.location.z });
  player.dimension.spawnParticle("minecraft:soul_fire_flame", { x: mob.location.x, y: mob.location.y + 0.5, z: mob.location.z });
  player.sendMessage(`§b[System]§r §5§lARISE! §r${spec.label} §7has joined your Shadow Legion.`);
}

// Script events for instant testing & story progression:
// - /scriptevent sl:nextboss -> advances boss chain & announces next arena
// - /scriptevent sl:arise igris|tank|iron|tusk|beru -> summons Shadow Army member
// - /scriptevent sl:stage -> prints current Jin-Woo evolution stage
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  const player = ev.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;

  if (ev.id === "sl:nextboss") {
    const next = advanceBossChain(player);
    player.sendMessage(`§b[System]§r §eNext Gate Boss: §c${next.name} §7(${next.arena})`);
  } else if (ev.id === "sl:stage") {
    const lv = Number(player.getDynamicProperty(PROP_LEVEL) ?? 1);
    const stage = getPlayerStage(lv);
    const { idx, boss } = getCurrentBossStep(player);
    player.sendMessage(`§b[System]§r Stage: ${stage.title} §7(Lv.${lv}) | Next Boss [${idx + 1}/${BOSS_CHAIN.length}]: §c${boss.name}`);
  }
  // Note: "sl:arise" is handled in main.js via shadow_legion (single source of truth).
});

// Track boss kills to auto-advance the 12-boss progression chain!
world.afterEvents.entityDie.subscribe((ev) => {
  const dead = ev.deadEntity;
  const killer = ev.damageSource?.damagingEntity;
  if (!dead || !killer || killer.typeId !== "minecraft:player") return;

  const { idx, boss } = getCurrentBossStep(killer);
  if (dead.typeId === boss.id) {
    const next = advanceBossChain(killer);
    killer.sendMessage(`§b[System]§r §aCleared §f${boss.name}§a! §e+${boss.xp} XP`);
    if (idx + 1 < BOSS_CHAIN.length) {
      killer.sendMessage(`§b[System]§r §dNext Boss Unlocked: §c${next.name} §7(${next.arena})! Run §f/scriptevent sl:gate`);
    } else {
      killer.sendMessage("§b[System]§r §6§lCONGRATULATIONS! You conquered all 12 bosses and became the Eternal Shadow Monarch!");
    }
  }
});

// Lightweight Evolution Aura loop (every 20 ticks = 1s for smooth 60 FPS on Android)
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const lv = Number(player.getDynamicProperty(PROP_LEVEL) ?? 1);
    const stage = getPlayerStage(lv);
    try {
      if (stage.speed > 0) player.addEffect("speed", 40, { amplifier: stage.speed - 1, showParticles: false });
      if (stage.str > 0) player.addEffect("strength", 40, { amplifier: stage.str - 1, showParticles: false });
      if (stage.res > 0) player.addEffect("resistance", 40, { amplifier: stage.res - 1, showParticles: false });
      if (stage.particle) {
        player.dimension.spawnParticle(stage.particle, {
          x: player.location.x,
          y: player.location.y + 0.4,
          z: player.location.z,
        });
      }
    } catch {}
  }
}, 20);
