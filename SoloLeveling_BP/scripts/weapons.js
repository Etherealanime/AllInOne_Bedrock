/**
 * SoloLeveling_BP/scripts/weapons.js
 * ------------------------------------------------------------
 * Full switchable weapon & artifact registry for Sung Jinwoo
 * and Sung Suho. Compatible with @minecraft/server 2.14.0-beta.
 *
 * Append-only rule: never delete or rename an existing weapon ID;
 * add new weapons to the bottom of WEAPONS so saved worlds stay safe.
 */

export const WEAPONS = Object.freeze({
  "sl:broken_hunter_dagger": {
    id: "sl:broken_hunter_dagger",
    name: "Broken Hunter Dagger",
    rank: "E",
    baseDamage: 4,
    attackSpeedBonus: 0,
    textureRes: "64x64",
    unlockScene: "scene_01",
    passive: "Desperation",
    passiveDesc: "Grants brief Haste I when below 40% HP.",
    effects: [{ id: "haste", duration: 60, amplifier: 0 }],
    colorTag: "§7",
    dualWield: false,
    owner: "jinwoo"
  },
  "sl:kasaka_fang": {
    id: "sl:kasaka_fang",
    name: "Kasaka's Venom Fang",
    rank: "C",
    baseDamage: 9,
    attackSpeedBonus: 0.15,
    textureRes: "128x128",
    unlockScene: "scene_09",
    passive: "Paralyze & Bleed",
    passiveDesc: "35% chance on hit to apply Poison II + Slowness I (3s).",
    onHitEffects: [
      { id: "poison", duration: 60, amplifier: 1, chance: 0.35 },
      { id: "slowness", duration: 60, amplifier: 0, chance: 0.35 }
    ],
    effects: [{ id: "speed", duration: 240, amplifier: 0 }],
    colorTag: "§3",
    dualWield: false,
    owner: "jinwoo"
  },
  "sl:knight_killer": {
    id: "sl:knight_killer",
    name: "Knight Killer",
    rank: "B",
    baseDamage: 12,
    attackSpeedBonus: 0.2,
    textureRes: "128x128",
    unlockScene: "scene_11",
    passive: "Armor Pierce",
    passiveDesc: "+30% bonus damage vs. armored bosses (Igris, Knights, Statues).",
    effects: [{ id: "strength", duration: 240, amplifier: 0 }],
    colorTag: "§c",
    dualWield: false,
    owner: "jinwoo"
  },
  "sl:baruka_dagger": {
    id: "sl:baruka_dagger",
    name: "Baruka's Dagger",
    rank: "A",
    baseDamage: 14,
    attackSpeedBonus: 0.3,
    textureRes: "128x128",
    unlockScene: "scene_15",
    passive: "Ice Elf Swiftness",
    passiveDesc: "Passive Speed II while equipped; chills targets briefly.",
    onHitEffects: [{ id: "slowness", duration: 40, amplifier: 1, chance: 0.45 }],
    effects: [{ id: "speed", duration: 240, amplifier: 1 }],
    colorTag: "§b",
    dualWield: false,
    owner: "jinwoo"
  },
  "sl:demon_king_daggers": {
    id: "sl:demon_king_daggers",
    name: "Demon King's Daggers",
    rank: "S",
    baseDamage: 19,
    attackSpeedBonus: 0.4,
    textureRes: "128x128",
    unlockScene: "scene_16",
    passive: "Lightning Twin Slash",
    passiveDesc: "Dual-wield synergy: Haste II + Speed II + chain shock.",
    onHitEffects: [{ id: "weakness", duration: 40, amplifier: 0, chance: 0.3 }],
    effects: [
      { id: "speed", duration: 240, amplifier: 1 },
      { id: "haste", duration: 240, amplifier: 1 }
    ],
    colorTag: "§5",
    dualWield: true,
    owner: "jinwoo"
  },
  "sl:demon_king_longsword": {
    id: "sl:demon_king_longsword",
    name: "Demon King's Longsword",
    rank: "S",
    baseDamage: 22,
    attackSpeedBonus: 0.05,
    textureRes: "128x128",
    unlockScene: "scene_16",
    passive: "Storm of White Flames",
    passiveDesc: "High cleave reach; triggers storm burst on sneak-use.",
    effects: [
      { id: "strength", duration: 240, amplifier: 1 },
      { id: "resistance", duration: 240, amplifier: 0 }
    ],
    colorTag: "§9",
    dualWield: false,
    owner: "jinwoo"
  },
  "sl:kamish_wrath": {
    id: "sl:kamish_wrath",
    name: "Kamish's Wrath",
    rank: "SS",
    baseDamage: 30,
    attackSpeedBonus: 0.45,
    textureRes: "128x128",
    unlockScene: "scene_32",
    passive: "Dragon's Authority",
    passiveDesc: "Forged from Kamish's fang. Massive single-target Monarch damage.",
    onHitEffects: [{ id: "wither", duration: 50, amplifier: 0, chance: 0.4 }],
    effects: [
      { id: "strength", duration: 240, amplifier: 2 },
      { id: "speed", duration: 240, amplifier: 1 },
      { id: "haste", duration: 240, amplifier: 1 }
    ],
    colorTag: "§6",
    dualWield: true,
    owner: "both"
  },
  "sl:igris_greatsword": {
    id: "sl:igris_greatsword",
    name: "Igris' Greatsword",
    rank: "S",
    baseDamage: 24,
    attackSpeedBonus: 0.1,
    textureRes: "128x128",
    unlockScene: "scene_14",
    passive: "Knight's Honor",
    passiveDesc: "Reduces incoming damage & empowers nearby Shadow soldiers.",
    effects: [
      { id: "resistance", duration: 240, amplifier: 1 },
      { id: "strength", duration: 240, amplifier: 1 }
    ],
    colorTag: "§c",
    dualWield: false,
    owner: "both"
  },
  "sl:orb_of_avarice": {
    id: "sl:orb_of_avarice",
    name: "Orb of Avarice",
    rank: "A",
    baseDamage: 6,
    attackSpeedBonus: 0,
    textureRes: "128x128",
    unlockScene: "scene_20",
    passive: "Magic Amplification",
    passiveDesc: "Off-hand artifact: +100% Shadow & magic cue potency, Fire Resist.",
    effects: [
      { id: "fire_resistance", duration: 240, amplifier: 0 },
      { id: "night_vision", duration: 280, amplifier: 0 }
    ],
    colorTag: "§d",
    dualWield: false,
    isArtifact: true,
    owner: "both"
  }
});

export const WEAPON_IDS = Object.freeze(Object.keys(WEAPONS));

/**
 * Retrieve a weapon definition safely by item typeId.
 * @param {string} weaponId
 */
export function getWeapon(weaponId) {
  return WEAPONS[weaponId] ?? null;
}

/**
 * Check if the player has unlocked a weapon based on stored dynamic property CSV.
 * @param {import("@minecraft/server").Player} player
 * @param {string} weaponId
 */
export function isWeaponUnlocked(player, weaponId) {
  if (weaponId === "sl:broken_hunter_dagger") return true;
  const raw = String(player.getDynamicProperty("sl:unlockedWeapons") ?? "sl:broken_hunter_dagger");
  return raw.split(",").includes(weaponId);
}

/**
 * Unlock a weapon for a player (append-only save-safe).
 * @param {import("@minecraft/server").Player} player
 * @param {string} weaponId
 */
export function unlockWeapon(player, weaponId) {
  if (!WEAPONS[weaponId]) return false;
  const raw = String(player.getDynamicProperty("sl:unlockedWeapons") ?? "sl:broken_hunter_dagger");
  const set = new Set(raw.split(",").filter(Boolean));
  if (set.has(weaponId)) return false;
  set.add(weaponId);
  player.setDynamicProperty("sl:unlockedWeapons", Array.from(set).join(","));
  return true;
}

/**
 * Apply passive buffs for the currently held or active switched weapon.
 * Safe for @minecraft/server 2.14.0-beta (uses current addEffect options signature).
 * @param {import("@minecraft/server").Player} player
 * @param {string} weaponId
 */
export function applyWeaponPassives(player, weaponId) {
  const weapon = getWeapon(weaponId);
  if (!weapon || !Array.isArray(weapon.effects)) return;
  for (const eff of weapon.effects) {
    try {
      player.addEffect(eff.id, eff.duration, {
        amplifier: eff.amplifier ?? 0,
        showParticles: false
      });
    } catch {
      // Ignore invalid effect edge cases during dimension transitions.
    }
  }
}

/**
 * Switch the player's active logical weapon, give/announce item cue, and record it.
 * @param {import("@minecraft/server").Player} player
 * @param {string} weaponId
 * @returns {{ ok: boolean, message: string, weapon?: object }}
 */
export function switchPlayerWeapon(player, weaponId) {
  const weapon = getWeapon(weaponId);
  if (!weapon) {
    return { ok: false, message: `§c[System]§r Unknown weapon ID: ${weaponId}` };
  }
  if (!isWeaponUnlocked(player, weaponId)) {
    return {
      ok: false,
      message: `§e[System]§r ${weapon.colorTag}${weapon.name}§r is locked (unlocks at §f${weapon.unlockScene}§r).`
    };
  }

  player.setDynamicProperty("sl:activeWeapon", weapon.id);
  applyWeaponPassives(player, weapon.id);

  // Sync hotbar safely via command (avoids overwriting unrelated items).
  try {
    player.runCommandAsync?.(`replaceitem entity @s slot.weapon.mainhand 0 ${weapon.id} 1`);
  } catch {
    // Non-fatal in case custom item JSON is still being added to the world.
  }

  return {
    ok: true,
    weapon,
    message: `§b[System]§r Equipped ${weapon.colorTag}${weapon.name}§r §7(Rank ${weapon.rank} | ${weapon.baseDamage} DMG — ${weapon.passive})§r`
  };
}
