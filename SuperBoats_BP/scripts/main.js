import { world, system, EquipmentSlot, ItemStack } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

const CAR_IDS = new Set([
  "superboats:offroad_car",
  "superboats:jeep",
  "superboats:monster_truck",
  "superboats:atv",
  "superboats:dirt_bike",
  "superboats:dune_buggy",
  "superboats:hovercraft",
]);

const STAR_POWERED_VEHICLES = new Set([
  "superboats:atv",
  "superboats:dirt_bike",
  "superboats:dune_buggy",
  "superboats:hovercraft",
]);

function isAnyCar(entity) {
  return entity && CAR_IDS.has(entity.typeId);
}

const BOAT_IDS = new Set([
  "minecraft:boat",
  "minecraft:chest_boat",
  "superboats:long_boat",
  "superboats:big_boat",
]);

const PADDLE_ITEMS = new Set([
  "superboats:paddle",
  "minecraft:wooden_shovel",
  "minecraft:stone_shovel",
  "minecraft:iron_shovel",
  "minecraft:golden_shovel",
  "minecraft:diamond_shovel",
  "minecraft:netherite_shovel",
]);

const PADDLE_TAG = "superboats:has_paddle";
const PUFFER_TAG = "superboats:has_puffer_booster";
const INFINITE_FUEL_TAG = "superboats:infinite_fuel";
const BOOSTER_ENTITY_TAG = "superboats:booster_visual";
const STAR_ELYTRA_NAME = "§d§lStarlight Elytra";

const FUEL_TICKS = {
  "minecraft:blaze_powder": 600,   // 30s turbo
  "minecraft:magma": 1200,         // 60s turbo
  "minecraft:lava_bucket": 1800,   // 90s turbo
  "minecraft:nether_star": -1,     // Infinite turbo
};

// Track temporary turbo fuel per player/boat id -> expiration tick
const entityFuelUntil = new Map();
const playerFuelUntil = new Map();
const playerInfiniteFuel = new Set();

function isFuelItem(typeId) {
  return Object.prototype.hasOwnProperty.call(FUEL_TICKS, typeId);
}

function consumeFuelWithBucketReturn(player, itemStack) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return;
  const slot = player.selectedSlotIndex;
  const current = inv.getItem(slot);
  if (!current || current.typeId !== itemStack.typeId) return;
  if (current.typeId === "minecraft:lava_bucket") {
    inv.setItem(slot, new ItemStack("minecraft:bucket", 1));
    return;
  }
  if (current.amount > 1) {
    current.amount -= 1;
    inv.setItem(slot, current);
  } else {
    inv.setItem(slot, undefined);
  }
}

function applyFuelToBoat(player, boat, itemStack) {
  const ticks = FUEL_TICKS[itemStack.typeId];
  if (ticks === undefined) return false;
  consumeFuelWithBucketReturn(player, itemStack);
  if (ticks === -1) {
    boat.addTag(INFINITE_FUEL_TAG);
    player.sendMessage("§d§lNether Star installed! §r§eBoat now has INFINITE turbo fuel!");
  } else {
    const prev = entityFuelUntil.get(boat.id) ?? system.currentTick;
    const base = Math.max(prev, system.currentTick);
    entityFuelUntil.set(boat.id, base + ticks);
    player.sendMessage(`§6Fuel added! §e+${Math.round(ticks / 20)}s turbo boost.`);
  }
  return true;
}

function applyFuelToJetpack(player, itemStack) {
  const ticks = FUEL_TICKS[itemStack.typeId];
  if (ticks === undefined) return false;
  consumeFuelWithBucketReturn(player, itemStack);
  if (ticks === -1) {
    playerInfiniteFuel.add(player.id);
    player.sendMessage("§d§lNether Star installed! §r§eJetpack now has INFINITE turbo fuel!");
  } else {
    const prev = playerFuelUntil.get(player.id) ?? system.currentTick;
    const base = Math.max(prev, system.currentTick);
    playerFuelUntil.set(player.id, base + ticks);
    player.sendMessage(`§6Jetpack fuel added! §e+${Math.round(ticks / 20)}s turbo boost.`);
  }
  return true;
}

function isAnyBoat(entity) {
  if (!entity) return false;
  if (BOAT_IDS.has(entity.typeId)) return true;
  // Support any vanilla or custom entity with boat family/id
  return entity.typeId.includes("boat");
}

function consumeHeldItem(player, itemStack) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return;
  const slot = player.selectedSlotIndex;
  const current = inv.getItem(slot);
  if (!current || current.typeId !== itemStack.typeId) return;
  if (current.amount > 1) {
    current.amount -= 1;
    inv.setItem(slot, current);
  } else {
    inv.setItem(slot, undefined);
  }
}

const PADDLE_VISUAL_TAG = "superboats:paddle_visual";

function getBoatCount(boat, key) {
  for (const tag of boat.getTags()) {
    if (tag.startsWith(`sb:${key}:`)) {
      return parseInt(tag.slice(`sb:${key}:`.length), 10) || 0;
    }
  }
  return 0;
}

function setBoatCount(boat, key, val) {
  for (const tag of boat.getTags()) {
    if (tag.startsWith(`sb:${key}:`)) {
      boat.removeTag(tag);
    }
  }
  boat.addTag(`sb:${key}:${val}`);
}

function ensurePaddleVisual(boat) {
  const existing = boat.dimension.getEntities({
    tags: [PADDLE_VISUAL_TAG, `owner:${boat.id}`],
  });
  if (existing.length > 0) return;
  try {
    const pv = boat.dimension.spawnEntity("superboats:boat_paddle_visual", boat.location);
    pv.addTag(PADDLE_VISUAL_TAG);
    pv.addTag(`owner:${boat.id}`);
  } catch {}
}

function attachPufferFace(player, boat, face, itemStack) {
  const cur = getBoatCount(boat, `pf_${face}`);
  setBoatCount(boat, `pf_${face}`, cur + 1);
  boat.addTag(PUFFER_TAG);
  if (itemStack) consumeHeldItem(player, itemStack);
  // Spawn visual pufferfish behind/under/around up to 4 per boat for 60 FPS Android performance
  const existing = boat.dimension.getEntities({
    tags: [BOOSTER_ENTITY_TAG, `owner:${boat.id}`],
  });
  if (existing.length < 4) {
    try {
      const pos = face === "bottom"
        ? { x: boat.location.x, y: boat.location.y - 0.35, z: boat.location.z }
        : getRearPosition(boat, 1.25);
      const visual = boat.dimension.spawnEntity("minecraft:pufferfish", pos);
      visual.addTag(BOOSTER_ENTITY_TAG);
      visual.addTag(`owner:${boat.id}`);
      visual.nameTag = `${face.toUpperCase()} Booster`;
    } catch {}
  }
  player.sendMessage(`§eMounted Pufferfish on §b${face.toUpperCase()}§e! (Count: ${cur + 1})`);
}

function attachPaddleToBoat(player, boat, itemStack) {
  const left = getBoatCount(boat, "oar_l");
  const right = getBoatCount(boat, "oar_r");
  const side = left <= right ? "oar_l" : "oar_r";
  setBoatCount(boat, side, (side === "oar_l" ? left : right) + 1);
  boat.addTag(PADDLE_TAG);
  if (itemStack) consumeHeldItem(player, itemStack);
  ensurePaddleVisual(boat);
  try {
    boat.dimension.spawnParticle("minecraft:happy_villager", {
      x: boat.location.x,
      y: boat.location.y + 0.8,
      z: boat.location.z,
    });
  } catch {}
  player.sendMessage(`§aMounted Shovel Oar! §7(Left: ${getBoatCount(boat, "oar_l")} | Right: ${getBoatCount(boat, "oar_r")})`);
}

function attachPufferToBoat(player, boat, itemStack) {
  attachPufferFace(player, boat, "back", itemStack);
}

const NV_CAP_TIERS = {
  "superboats:night_vision_goggles": { chunks: 2, resistance: 0 },
  "superboats:copper_nv_cap": { chunks: 2, resistance: 0 },
  "superboats:iron_nv_cap": { chunks: 4, resistance: 0 },
  "superboats:gold_nv_cap": { chunks: 6, resistance: 0 },
  "superboats:netherite_nv_cap": { chunks: 8, resistance: 1 },
};

const JETPACK_TIERS = {
  "superboats:copper_jetpack": { fwd: 0.22, up: 0.13, resistance: 0 },
  "superboats:iron_jetpack": { fwd: 0.30, up: 0.17, resistance: 0 },
  "superboats:gold_jetpack": { fwd: 0.40, up: 0.22, resistance: 1 },
  "superboats:netherite_jetpack": { fwd: 0.52, up: 0.28, resistance: 1 },
  "superboats:star_jetpack": { fwd: 0.62, up: 0.38, resistance: 2 },
};

const lastPlayerPos = new Map();
const wasOnGround = new Map();

function applyForwardImpulse(entity, strength) {
  const rot = entity.getRotation();
  const yawRad = (rot.y * Math.PI) / 180;
  const dx = -Math.sin(yawRad) * strength;
  const dz = Math.cos(yawRad) * strength;
  try {
    entity.applyImpulse({ x: dx, y: 0, z: dz });
  } catch {
    // Entity may be unloaded or invalid
  }
}

function getRearPosition(boat, distance = 1.25) {
  const rot = boat.getRotation();
  const yawRad = (rot.y * Math.PI) / 180;
  return {
    x: boat.location.x + Math.sin(yawRad) * distance,
    y: boat.location.y + 0.15,
    z: boat.location.z - Math.cos(yawRad) * distance,
  };
}

function isStarElytra(item) {
  return (
    item &&
    item.typeId === "minecraft:elytra" &&
    item.nameTag === STAR_ELYTRA_NAME
  );
}

function spawnTwinJetTrails(player, dir, upgraded = false) {
  const sideX = -dir.z * 0.38;
  const sideZ = dir.x * 0.38;
  const baseX = player.location.x - dir.x * 0.75;
  const baseY = player.location.y + 0.65 - dir.y * 0.35;
  const baseZ = player.location.z - dir.z * 0.75;

  const leftJet = { x: baseX + sideX, y: baseY, z: baseZ + sideZ };
  const rightJet = { x: baseX - sideX, y: baseY, z: baseZ - sideZ };

  try {
    player.dimension.spawnParticle("minecraft:soul_fire_flame", leftJet);
    player.dimension.spawnParticle("minecraft:soul_fire_flame", rightJet);
    if (upgraded) {
      player.dimension.spawnParticle("minecraft:endrod", leftJet);
      player.dimension.spawnParticle("minecraft:endrod", rightJet);
    }
  } catch {
    // Ignore particle spawn failure
  }
}

function findAndConsumeMatching(player, matcher) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) return false;
  for (let i = 0; i < inv.size; i++) {
    const it = inv.getItem(i);
    if (it && matcher(it.typeId)) {
      if (it.amount > 1) {
        it.amount -= 1;
        inv.setItem(i, it);
      } else {
        inv.setItem(i, undefined);
      }
      return true;
    }
  }
  return false;
}

function openBoatMenu(player, boat) {
  const oarL = getBoatCount(boat, "oar_l");
  const oarR = getBoatCount(boat, "oar_r");
  const pfBack = getBoatCount(boat, "pf_back");
  const pfBtm = getBoatCount(boat, "pf_bottom");
  const pfSide = getBoatCount(boat, "pf_left") + getBoatCount(boat, "pf_right") + getBoatCount(boat, "pf_front");
  const hasInf = boat.hasTag(INFINITE_FUEL_TAG);

  const form = new ActionFormData()
    .title("Modular Boat Builder")
    .body(`Oars — Left: ${oarL} | Right: ${oarR}\nPufferfish — Back: ${pfBack} | Bottom (Hover): ${pfBtm} | Sides: ${pfSide}`)
    .button("Get into Boat")
    .button("Add Shovel / Oar (Visible Side Paddles)")
    .button("Add Pufferfish: BACK (Forward Jet)")
    .button("Add Pufferfish: BOTTOM (Hover / Fly)")
    .button("Add Pufferfish: SIDE / FRONT (Extra Thrust)")
    .button(hasInf ? "Fuel (INFINITE)" : "Add Fuel (Blaze/Magma/Lava/Star)");

  form.show(player).then((res) => {
    if (res.canceled) return;
    if (res.selection === 0) {
      const rideable = boat.getComponent("minecraft:rideable");
      if (rideable) {
        try {
          rideable.addRider(player);
        } catch {}
      }
    } else if (res.selection === 1) {
      if (!findAndConsumeMatching(player, (id) => PADDLE_ITEMS.has(id))) {
        player.sendMessage("§cYou need a Shovel or Boat Paddle in your inventory!");
        return;
      }
      attachPaddleToBoat(player, boat, undefined);
    } else if (res.selection === 2) {
      if (!findAndConsumeMatching(player, (id) => id === "minecraft:pufferfish")) {
        player.sendMessage("§cYou need a Pufferfish in your inventory!");
        return;
      }
      attachPufferFace(player, boat, "back", undefined);
    } else if (res.selection === 3) {
      if (!findAndConsumeMatching(player, (id) => id === "minecraft:pufferfish")) {
        player.sendMessage("§cYou need a Pufferfish in your inventory!");
        return;
      }
      attachPufferFace(player, boat, "bottom", undefined);
    } else if (res.selection === 4) {
      if (!findAndConsumeMatching(player, (id) => id === "minecraft:pufferfish")) {
        player.sendMessage("§cYou need a Pufferfish in your inventory!");
        return;
      }
      attachPufferFace(player, boat, "left", undefined);
    } else if (res.selection === 5) {
      const inv = player.getComponent("minecraft:inventory")?.container;
      if (!inv) return;
      for (let i = 0; i < inv.size; i++) {
        const it = inv.getItem(i);
        if (it && isFuelItem(it.typeId)) {
          const ticks = FUEL_TICKS[it.typeId];
          if (it.typeId === "minecraft:lava_bucket") {
            inv.setItem(i, new ItemStack("minecraft:bucket", 1));
          } else if (it.amount > 1) {
            it.amount -= 1;
            inv.setItem(i, it);
          } else {
            inv.setItem(i, undefined);
          }
          if (ticks === -1) {
            boat.addTag(INFINITE_FUEL_TAG);
            player.sendMessage("§d§lNether Star installed! §r§eBoat now has INFINITE turbo fuel!");
          } else {
            const prev = entityFuelUntil.get(boat.id) ?? system.currentTick;
            entityFuelUntil.set(boat.id, Math.max(prev, system.currentTick) + ticks);
            player.sendMessage(`§6Fuel added! §e+${Math.round(ticks / 20)}s turbo boost.`);
          }
          return;
        }
      }
      player.sendMessage("§cNeed Blaze Powder, Magma Block, Lava Bucket, or Nether Star!");
    }
  }).catch(() => {});
}

// Interact with boat or off-road car:
// - Sneak + tap boat -> opens the Boat Menu (Board / Pufferfish / Shovel / Fuel)
// - Holding shovel/paddle/pufferfish/fuel + tap boat -> attaches/refuels directly
// - Holding fuel + tap car -> refuels car for turbo speed
world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
  const { player, target, itemStack } = event;

  if (isAnyCar(target) && itemStack && isFuelItem(itemStack.typeId)) {
    event.cancel = true;
    system.run(() => applyFuelToBoat(player, target, itemStack));
    return;
  }

  if (!isAnyBoat(target)) return;

  if (player.isSneaking) {
    event.cancel = true;
    system.run(() => openBoatMenu(player, target));
    return;
  }

  if (!itemStack) return;
  if (PADDLE_ITEMS.has(itemStack.typeId)) {
    event.cancel = true;
    system.run(() => attachPaddleToBoat(player, target, itemStack));
  } else if (itemStack.typeId === "minecraft:pufferfish") {
    event.cancel = true;
    system.run(() => attachPufferToBoat(player, target, itemStack));
  } else if (isFuelItem(itemStack.typeId)) {
    event.cancel = true;
    system.run(() => applyFuelToBoat(player, target, itemStack));
  }
});

// When a pufferfish dies, guarantee it drops a pufferfish item
world.afterEvents.entityDie.subscribe((event) => {
  const dead = event.deadEntity;
  if (!dead || dead.typeId !== "minecraft:pufferfish") return;
  try {
    dead.dimension.spawnItem(new ItemStack("minecraft:pufferfish", 1), dead.location);
  } catch {}
});

// Use item:
// - While riding a boat with a shovel/paddle/pufferfish -> attach it directly (super reliable on Android touch!)
// - With a Nether Star while wearing an Elytra -> upgrade to Starlight Elytra
world.afterEvents.itemUse.subscribe((event) => {
  const { source: player, itemStack } = event;

  const riding = player.getComponent("minecraft:riding");
  const vehicle = riding?.entityRidingOn;
  if (vehicle && isAnyCar(vehicle) && isFuelItem(itemStack.typeId)) {
    applyFuelToBoat(player, vehicle, itemStack);
    return;
  }
  const boat = vehicle;
  if (boat && isAnyBoat(boat)) {
    if (PADDLE_ITEMS.has(itemStack.typeId)) {
      attachPaddleToBoat(player, boat, itemStack);
      return;
    }
    if (itemStack.typeId === "minecraft:pufferfish") {
      attachPufferToBoat(player, boat, itemStack);
      return;
    }
    if (isFuelItem(itemStack.typeId)) {
      applyFuelToBoat(player, boat, itemStack);
      return;
    }
  }

  const equip = player.getComponent("minecraft:equippable");
  const chest = equip?.getEquipment(EquipmentSlot.Chest);

  // Refuel worn Jetpack with Blaze Powder / Magma Block / Lava Bucket / Nether Star
  if (chest && JETPACK_TIERS[chest.typeId] && isFuelItem(itemStack.typeId)) {
    applyFuelToJetpack(player, itemStack);
    return;
  }

  if (itemStack.typeId !== "minecraft:nether_star") return;

  if (!chest || chest.typeId !== "minecraft:elytra") return;

  if (isStarElytra(chest)) {
    player.sendMessage("§dYour Elytra is already upgraded!");
    return;
  }

  chest.nameTag = STAR_ELYTRA_NAME;
  chest.setLore(["§bUnbreakable", "§eSmooth Jet Flight", "§7Powered by a Nether Star"]);
  const durability = chest.getComponent("minecraft:durability");
  if (durability) durability.damage = 0;
  equip.setEquipment(EquipmentSlot.Chest, chest);

  consumeHeldItem(player, itemStack);
  player.sendMessage("§d§lStarlight Elytra activated! §r§eUnbreakable jet flight unlocked.");
});

// Main lightweight tick loop (every 2 ticks for smooth 60 FPS Android performance)
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    // --- Boat & Off-Road Car logic ---
    const riding = player.getComponent("minecraft:riding");
    const boat = riding?.entityRidingOn;
    if (boat && isAnyCar(boat)) {
      const hasInfFuel = boat.hasTag(INFINITE_FUEL_TAG) || STAR_POWERED_VEHICLES.has(boat.typeId);
      const hasTempFuel = (entityFuelUntil.get(boat.id) ?? 0) > system.currentTick;
      if (hasInfFuel || hasTempFuel) {
        const boost = boat.typeId === "superboats:hovercraft" ? 0.34 : 0.28;
        applyForwardImpulse(boat, boost);
        try {
          const rear = getRearPosition(boat, 1.8);
          boat.dimension.spawnParticle("minecraft:soul_fire_flame", rear);
          boat.dimension.spawnParticle("minecraft:endrod", rear);
        } catch {}
      }
    } else if (boat && isAnyBoat(boat)) {
      const hasPaddle = boat.hasTag(PADDLE_TAG);
      const hasPuffer = boat.hasTag(PUFFER_TAG);
      const oarL = getBoatCount(boat, "oar_l");
      const oarR = getBoatCount(boat, "oar_r");
      const pfBack = getBoatCount(boat, "pf_back");
      const pfBtm = getBoatCount(boat, "pf_bottom");
      const pfSide = getBoatCount(boat, "pf_left") + getBoatCount(boat, "pf_right") + getBoatCount(boat, "pf_front");
      const totalOars = oarL + oarR;
      const totalPf = pfBack + pfBtm + pfSide;

      const hasInfFuel = boat.hasTag(INFINITE_FUEL_TAG);
      const hasTempFuel = (entityFuelUntil.get(boat.id) ?? 0) > system.currentTick;
      const fuelBonus = hasInfFuel || hasTempFuel ? 0.25 : 0;

      // Sync visible 3D shovel-paddles entity
      if (hasPaddle || totalOars > 0) {
        const pVisuals = boat.dimension.getEntities({
          tags: [PADDLE_VISUAL_TAG, `owner:${boat.id}`],
        });
        for (const pv of pVisuals) {
          try {
            pv.teleport(boat.location, { rotation: boat.getRotation() });
          } catch {}
        }
      }

      // Apply stacked forward boost from oars + back/side pufferfish + fuel
      const oarBoost = Math.min(0.35, totalOars * 0.08);
      const pfBoost = Math.min(0.50, (pfBack + pfSide * 0.6) * 0.14 + (hasPuffer && totalPf === 0 ? 0.30 : 0));
      const fwdTotal = oarBoost + pfBoost + fuelBonus;

      if (fwdTotal > 0) {
        applyForwardImpulse(boat, fwdTotal);
      }

      // Bottom pufferfish thrusters: hover / lift on a white cloud smoke plume!
      if (pfBtm > 0) {
        try {
          boat.applyImpulse({ x: 0, y: Math.min(0.28, 0.09 + pfBtm * 0.04), z: 0 });
          const under = { x: boat.location.x, y: boat.location.y - 0.4, z: boat.location.z };
          boat.dimension.spawnParticle("minecraft:campfire_smoke_particle", under);
          boat.dimension.spawnParticle("minecraft:basic_smoke_particle", under);
        } catch {}
      }

      // Sync visible pufferfish booster entities behind/under boat
      if (hasPuffer || totalPf > 0) {
        const visuals = boat.dimension.getEntities({
          tags: [BOOSTER_ENTITY_TAG, `owner:${boat.id}`],
        });
        const rearPos = getRearPosition(boat, 1.3);
        for (const v of visuals) {
          try {
            v.teleport(rearPos, { rotation: boat.getRotation() });
          } catch {}
        }
      }

      // Live Boat Stats HUD on actionbar (inspired by the reel's tooltip!)
      if ((totalOars > 0 || totalPf > 0) && system.currentTick % 20 === 0) {
        try {
          player.onScreenDisplay.setActionBar(
            `§b[Boat] §eL:${oarL} R:${oarR} §7| §6PF: Btm ${pfBtm} / Back ${pfBack} / Side ${pfSide}`
          );
        } catch {}
      }
    }

    // --- Night Vision Cap Helmet logic (Head slot) ---
    const equip = player.getComponent("minecraft:equippable");
    const head = equip?.getEquipment(EquipmentSlot.Head);
    if (head) {
      const nv = NV_CAP_TIERS[head.typeId];
      if (nv) {
        try {
          player.addEffect("night_vision", 260, { amplifier: 0, showParticles: false });
          if (nv.resistance > 0) {
            player.addEffect("resistance", 40, { amplifier: nv.resistance - 1, showParticles: false });
          }
          if (player.isSneaking && system.currentTick % 20 === 0) {
            const mobs = player.dimension.getEntities({
              location: player.location,
              maxDistance: nv.chunks * 16,
              families: ["monster"],
            });
            player.onScreenDisplay.setActionBar(`§aNV Scan (${nv.chunks} chunks): §e${mobs.length} hostile mob(s)`);
          }
        } catch {}
      }
    }

    // --- Tiered 3D Jetpack & Starlight Elytra logic ---
    const chest = equip?.getEquipment(EquipmentSlot.Chest);
    const legs = equip?.getEquipment(EquipmentSlot.Legs);
    const feet = equip?.getEquipment(EquipmentSlot.Feet);

    // --- Full Iron Man Suit Bonus + Lightweight JARVIS HUD ---
    const hasFullIronMan =
      head && NV_CAP_TIERS[head.typeId] &&
      chest && JETPACK_TIERS[chest.typeId] &&
      legs?.typeId === "superboats:ironman_leggings" &&
      feet?.typeId === "superboats:ironman_boots";

    if (hasFullIronMan) {
      try {
        player.addEffect("strength", 40, { amplifier: 0, showParticles: false });
        player.addEffect("speed", 40, { amplifier: 0, showParticles: false });
        player.addEffect("resistance", 40, { amplifier: 1, showParticles: false });
        player.addEffect("fire_resistance", 40, { amplifier: 0, showParticles: false });
        if (system.currentTick % 40 === 0) {
          const hp = Math.ceil(player.getComponent("minecraft:health")?.currentValue ?? 20);
          const scanChunks = NV_CAP_TIERS[head.typeId]?.chunks ?? 2;
          const threats = player.dimension.getEntities({
            location: player.location,
            maxDistance: scanChunks * 16,
            families: ["monster"],
          }).length;
          player.onScreenDisplay.setActionBar(`§b[JARVIS] §aSuit Online §7| §eHP: ${hp} §7| §cThreats (${scanChunks}c): ${threats}`);
        }
      } catch {}
    }

    if (!chest) continue;

    const tier = JETPACK_TIERS[chest.typeId];
    if (tier) {
      try {
        player.addEffect("resistance", 40, { amplifier: tier.resistance, showParticles: false });
      } catch {}

      const hasJetFuel = playerInfiniteFuel.has(player.id) || (playerFuelUntil.get(player.id) ?? 0) > system.currentTick;
      const fuelMult = hasJetFuel ? 1.35 : 1.0;

      const isStarJet = chest.typeId === "superboats:star_jetpack";
      const prevGround = wasOnGround.get(player.id) ?? true;
      wasOnGround.set(player.id, player.isOnGround);

      // Smooth glide landing: keep slow_falling active whenever airborne in a Jetpack
      if (!player.isOnGround) {
        try {
          player.addEffect("slow_falling", 60, { amplifier: 0, showParticles: false });
        } catch {}
      }

      // Star Reactor Jetpack: Jump-to-Launch rocket ignition + vapor-cone shockwave burst!
      let launchState = player.isOnGround ? "GROUND" : "GLIDE";
      if (isStarJet && player.isJumping && prevGround) {
        const dir = player.getViewDirection();
        launchState = "PUSH";
        try {
          player.applyImpulse({ x: dir.x * 0.55, y: 0.95, z: dir.z * 0.55 });
          const feetPos = { x: player.location.x, y: player.location.y + 0.1, z: player.location.z };
          // Vapor-cone shockwave burst (matching Mach Propulsion Unit reel)
          player.dimension.spawnParticle("minecraft:huge_explosion_emitter", feetPos);
          player.dimension.spawnParticle("minecraft:campfire_smoke_particle", feetPos);
          player.dimension.spawnParticle("minecraft:soul_fire_flame", feetPos);
          player.dimension.spawnParticle("minecraft:endrod", feetPos);
        } catch {}
      }

      // Fly while holding jump in mid-air (sneak or jump-glide)
      if (player.isJumping || player.isGliding) {
        const dir = player.getViewDirection();
        if (launchState !== "PUSH") launchState = "SUPERSONIC";
        try {
          player.applyImpulse({
            x: dir.x * tier.fwd * fuelMult,
            y: Math.max(tier.up * fuelMult, dir.y * tier.fwd * fuelMult),
            z: dir.z * tier.fwd * fuelMult,
          });
        } catch {}
        spawnTwinJetTrails(player, dir, isStarJet || hasJetFuel || chest.typeId === "superboats:gold_jetpack" || chest.typeId === "superboats:netherite_jetpack");
        if (isStarJet) {
          try {
            // Thick white contrail behind thruster nozzles
            const contrail = { x: player.location.x - dir.x * 1.1, y: player.location.y + 0.55, z: player.location.z - dir.z * 1.1 };
            player.dimension.spawnParticle("minecraft:campfire_smoke_particle", contrail);
          } catch {}
        }
      }

      // Live Mach / km/h / ALT Telemetry HUD for Star Reactor Jetpack (matching the reel!)
      if (isStarJet && system.currentTick % 6 === 0) {
        const prev = lastPlayerPos.get(player.id);
        let speedMs = 0;
        if (prev) {
          const dx = player.location.x - prev.x;
          const dy = player.location.y - prev.y;
          const dz = player.location.z - prev.z;
          speedMs = Math.sqrt(dx * dx + dy * dy + dz * dz) / 0.3;
        }
        lastPlayerPos.set(player.id, { x: player.location.x, y: player.location.y, z: player.location.z });
        if (!player.isOnGround || speedMs > 1.0) {
          const kmh = Math.round(speedMs * 3.6);
          const mach = (kmh / 1235).toFixed(2);
          const alt = Math.round(player.location.y);
          const modeLabel = kmh > 110 ? "§cOVERDRIVE" : `§a${launchState}`;
          try {
            player.onScreenDisplay.setActionBar(
              `§b[MACH UNIT] §f${kmh} km/h §7(${mach} M) §7| §eALT: ${alt}m §7| ${modeLabel}`
            );
          } catch {}
        }
      }
    } else if (isStarElytra(chest)) {
      const durability = chest.getComponent("minecraft:durability");
      if (durability && durability.damage > 0) {
        durability.damage = 0;
        equip.setEquipment(EquipmentSlot.Chest, chest);
      }
      try {
        player.addEffect("resistance", 40, { amplifier: 1, showParticles: false });
      } catch {}
      if (player.isGliding) {
        const dir = player.getViewDirection();
        try {
          player.applyImpulse({
            x: dir.x * 0.38,
            y: dir.y * 0.25,
            z: dir.z * 0.38,
          });
        } catch {}
        spawnTwinJetTrails(player, dir, true);
      }
    }
  }
}, 2);