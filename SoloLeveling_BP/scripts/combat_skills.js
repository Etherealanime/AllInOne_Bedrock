/**
 * SoloLeveling_BP/scripts/combat_skills.js
 * ------------------------------------------------------------------
 * Lightweight active combat skills & cooldowns for Sung Jin-Woo:
 *   /scriptevent sl:skill mutilate  -> Dash + cyan/violet AoE slash
 *   /scriptevent sl:skill ruler     -> Ruler's Authority shockwave knockback
 *   /scriptevent sl:skill domain    -> Domain of the Monarch buff pulse
 */

import { world, system } from "@minecraft/server";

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

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "sl:skill") return;
  const player = ev.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;

  const skill = (ev.message || "mutilate").trim().toLowerCase();
  const dim = player.dimension;
  const lv = Number(player.getDynamicProperty("sl:playerLevel") ?? 1);
  const scaleDmg = Math.min(24, 8 + Math.floor(lv * 0.4));

  if (skill === "mutilate") {
    if (!checkCooldown(player, "Mutilate", 80)) return;
    const dir = player.getViewDirection();
    try {
      player.applyImpulse({ x: dir.x * 1.1, y: 0.18, z: dir.z * 1.1 });
      dim.spawnParticle("minecraft:soul_fire_flame", { x: player.location.x, y: player.location.y + 1, z: player.location.z });
      dim.spawnParticle("minecraft:endrod", { x: player.location.x + dir.x * 2, y: player.location.y + 1, z: player.location.z + dir.z * 2 });
    } catch {}
    const targets = dim.getEntities({ location: player.location, maxDistance: 6, families: ["monster"] });
    for (const t of targets) {
      try { t.applyDamage(scaleDmg, { damagingEntity: player }); } catch {}
    }
    player.sendMessage(`§b[Mutilate] §7Hit ${targets.length} target(s) (${scaleDmg} DMG)`);
  } else if (skill === "ruler") {
    if (!checkCooldown(player, "Ruler's Authority", 120)) return;
    try {
      dim.spawnParticle("minecraft:portal", { x: player.location.x, y: player.location.y + 1, z: player.location.z });
    } catch {}
    const targets = dim.getEntities({ location: player.location, maxDistance: 8, families: ["monster"] });
    for (const t of targets) {
      try {
        const dx = t.location.x - player.location.x;
        const dz = t.location.z - player.location.z;
        const len = Math.max(0.5, Math.sqrt(dx * dx + dz * dz));
        t.applyImpulse({ x: (dx / len) * 1.4, y: 0.45, z: (dz / len) * 1.4 });
        t.applyDamage(Math.floor(scaleDmg * 0.6), { damagingEntity: player });
      } catch {}
    }
    player.sendMessage(`§d[Ruler's Authority] §7Pushed ${targets.length} target(s)!`);
  } else if (skill === "domain") {
    if (!checkCooldown(player, "Domain of the Monarch", 240)) return;
    try {
      player.addEffect("speed", 200, { amplifier: 1, showParticles: false });
      player.addEffect("strength", 200, { amplifier: 1, showParticles: false });
      dim.spawnParticle("minecraft:dragon_breath_trail", { x: player.location.x, y: player.location.y + 0.5, z: player.location.z });
    } catch {}
    player.sendMessage("§5[Domain of the Monarch] §aShadow surge active for 10s!");
  }
});
