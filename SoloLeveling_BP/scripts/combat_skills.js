/**
 * SoloLeveling_BP/scripts/combat_skills.js
 * ------------------------------------------------------------------
 * Active combat skills & cooldowns for Sung Jin-Woo:
 *   /scriptevent sl:skill mutilate  -> Dash + telegraph windup + AoE slash
 *   /scriptevent sl:skill ruler     -> Ruler's Authority shockwave (knockback respects KB resistance)
 *   /scriptevent sl:skill domain    -> Domain of the Monarch buff pulse
 *
 * All skills use a telegraph wind-up (system.runTimeout) so targets have a
 * readable cue, and knockback is scaled by the target's knockback resistance.
 * Particle loops are gated by perf_watchdog for mobile.
 */

import { world, system } from "@minecraft/server";
import { shouldSpawnAmbientFX } from "./perf_watchdog.js";
import { awardXp } from "./main.js";

const cooldowns = new Map(); // `${playerId}:${skill}` -> tick ready

function checkCooldown(player, skill, ticks) {
  const key = `${player.id}:${skill}`;
  const readyAt = cooldowns.get(key) ?? 0;
  if (system.currentTick < readyAt) {
    const left = ((readyAt - system.currentTick) / 20).toFixed(1);
    player.sendMessage(`§7[System] ${skill} recharging (${left}s)`);
    return false;
  }
  cooldowns.set(key, system.currentTick + ticks);
  return true;
}

/** Read an entity's knockback_resistance component value (0..1). Default 0. */
function knockbackResistance(entity) {
  try {
    const comp = entity.getComponent("minecraft:knockback_resistance");
    if (comp) return Number(comp.value ?? 0);
  } catch {}
  return 0;
}

/** Spawn a readable telegraph ring at a location for windupTicks, then run onHit. */
function telegraphThen(dim, center, radius, windupTicks, color, onHit) {
  const start = system.currentTick;
  const fx = shouldSpawnAmbientFX();
  const id = system.runInterval(() => {
    const elapsed = system.currentTick - start;
    if (elapsed >= windupTicks) {
      system.clearRun(id);
      onHit();
      return;
    }
    if (fx && elapsed % 4 === 0) {
      const angle = (elapsed / 10) * Math.PI;
      const r = radius * (0.6 + 0.4 * Math.sin(elapsed / 3));
      dim.spawnParticle("minecraft:soul_fire_flame", {
        x: center.x + Math.cos(angle) * r,
        y: center.y + 0.6,
        z: center.z + Math.sin(angle) * r,
      });
    }
  }, 1);
}

function getTargets(dim, center, maxDistance) {
  return dim.getEntities({ location: center, maxDistance, families: ["monster"] });
}

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "sl:skill") return;
  const player = ev.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;

  const skill = (ev.message || "mutilate").trim().toLowerCase();
  const dim = player.dimension;
  const center = player.location;
  const lv = Number(player.getDynamicProperty("sl:playerLevel") ?? 1);
  const scaleDmg = Math.min(24, 8 + Math.floor(lv * 0.4));

  if (skill === "mutilate") {
    if (!checkCooldown(player, "Mutilate", 80)) return;
    const dir = player.getViewDirection();
    // Dash impulse (short-range, high speed) — telegraph + strike
    try {
      dim.spawnParticle("minecraft:endrod", {
        x: center.x + dir.x * 1.5,
        y: center.y + 1,
        z: center.z + dir.z * 1.5,
      });
    } catch {}
    telegraphThen(dim, center, 6, 10, "cyan", () => {
      try {
        player.applyImpulse({ x: dir.x * 1.1, y: 0.18, z: dir.z * 1.1 });
        dim.spawnParticle("minecraft:soul_fire_flame", { x: center.x, y: center.y + 1, z: center.z });
      } catch {}
      const targets = getTargets(dim, center, 6);
      let hit = 0;
      for (const t of targets) {
        try { t.applyDamage(scaleDmg, { damagingEntity: player }); hit++; } catch {}
      }
      awardXp(player, hit * 4);
      player.sendMessage(`§b[Mutilate] §7Telegraph strike hit ${hit} target(s) (${scaleDmg} DMG)`);
    });
    player.sendMessage("§b[Mutilate] §7Wind-up... strike incoming!");

  } else if (skill === "ruler") {
    if (!checkCooldown(player, "Ruler's Authority", 120)) return;
    telegraphThen(dim, center, 8, 14, "purple", () => {
      const targets = getTargets(dim, center, 8);
      let pushed = 0;
      for (const t of targets) {
        try {
          const kbr = knockbackResistance(t);
          const knockStrength = 1.4 * (1 - kbr); // KB resistance reduces knockback
          if (knockStrength > 0.15) {
            const dx = t.location.x - center.x;
            const dz = t.location.z - center.z;
            const len = Math.max(0.5, Math.sqrt(dx * dx + dz * dz));
            t.applyImpulse({ x: (dx / len) * knockStrength, y: 0.35, z: (dz / len) * knockStrength });
          }
          t.applyDamage(Math.floor(scaleDmg * 0.6), { damagingEntity: player });
          pushed++;
        } catch {}
      }
      awardXp(player, pushed * 5);
      player.sendMessage(`§d[Ruler's Authority] §7Pushed ${pushed} target(s)!`);
    });
    player.sendMessage("§d[Ruler's Authority] §7Charging shockwave...");

  } else if (skill === "domain") {
    if (!checkCooldown(player, "Domain of the Monarch", 240)) return;
    telegraphThen(dim, center, 10, 20, "violet", () => {
      try {
        player.addEffect("speed", 200, { amplifier: 1, showParticles: false });
        player.addEffect("strength", 200, { amplifier: 1, showParticles: false });
        dim.spawnParticle("minecraft:dragon_breath_trail", { x: center.x, y: center.y + 0.5, z: center.z });
      } catch {}
      player.sendMessage("§5[Domain of the Monarch] §aShadow surge active for 10s!");
    });
    player.sendMessage("§5[Domain of the Monarch] §7Manifesting domain...");
  }
});
