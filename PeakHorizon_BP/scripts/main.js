import { world, system } from "@minecraft/server";
import "./sky_waypoints.js";

const BUILD_MAX_Y = 319;
let activeBuild = null;

function startSkyPeak(player) {
  if (activeBuild) {
    player.sendMessage("§e[Peak Horizon] A Sky Peak is already generating—please wait a moment!");
    return;
  }
  const cx = Math.floor(player.location.x) + 96;
  const cz = Math.floor(player.location.z) + 96;
  const startY = Math.max(64, Math.floor(player.location.y) - 2);
  activeBuild = {
    dim: player.dimension,
    cx,
    cz,
    y: startY,
    startY,
    maxY: BUILD_MAX_Y,
    baseRadius: 48,
  };
  player.sendMessage(`§b[Peak Horizon] §aBuilding Sky Peak up to §fY=${BUILD_MAX_Y} §aat (§e${cx}, ${cz}§a)!`);
}

// Build 2 layers every 2 ticks so Android stays smooth with zero freeze
system.runInterval(() => {
  if (!activeBuild) return;
  const b = activeBuild;
  for (let step = 0; step < 2; step++) {
    if (b.y > b.maxY) {
      world.sendMessage(`§b[Peak Horizon] §aSky Peak summit reached §dY=${b.maxY}§a!`);
      activeBuild = null;
      return;
    }
    const progress = (b.y - b.startY) / Math.max(1, b.maxY - b.startY);
    const radius = Math.max(1, Math.round(b.baseRadius * (1 - progress * 0.94)));
    const blockType = progress > 0.72 ? "minecraft:snow_block" : progress > 0.52 ? "minecraft:packed_ice" : "minecraft:stone";

    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist <= radius) {
          try {
            const blk = b.dim.getBlock({ x: b.cx + dx, y: b.y, z: b.cz + dz });
            if (blk && blk.typeId === "minecraft:air") {
              blk.setType(blockType);
            }
          } catch {}
        }
      }
    }
    b.y += 1;
  }
}, 2);

// Auto-generate ONE wide Sky Peak the first time a player joins a new world
world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  try {
    if (world.getDynamicProperty("peak:initialPeakBuilt")) return;
    world.setDynamicProperty("peak:initialPeakBuilt", true);
    system.runTimeout(() => startSkyPeak(ev.player), 40);
  } catch {}
});

// Trigger anytime with: /scriptevent peak:summit
system.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "peak:summit") return;
  const src = ev.sourceEntity;
  if (src && src.typeId === "minecraft:player") {
    startSkyPeak(src);
  }
});

// Lightweight altitude HUD
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const y = Math.round(player.location.y);
    if (y >= 305) {
      try {
        player.onScreenDisplay.setActionBar(`§b[Peak Horizon] §fY: ${y} §7| §dSky Limit Summit!`);
      } catch {}
    } else if (y >= 192 && player.isOnGround) {
      try {
        player.onScreenDisplay.setActionBar(`§b[Peak Horizon] §fY: ${y} §7| §eAbove the Clouds!`);
      } catch {}
    }
  }
}, 40);
