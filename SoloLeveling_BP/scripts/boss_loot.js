import { world } from "@minecraft/server";
import { awardXp } from "./main.js";

// Automated Boss Loot Drops for Solo Leveling bosses
// Gives canon weapons & level-aware XP rewards when a boss is defeated.
// Shadow minions (sl_shadow_minion) never drop boss loot.

const BOSS_REWARDS = {
    "sl:statue_of_god":      { item: "sl:system_tablet",       name: "System Tablet",        xp: 150 },
    "sl:kasaka":             { item: "sl:kasaka_fang",         name: "Kasaka's Venom Fang",  xp: 200 },
    "sl:kang_taeshik":       { item: "sl:broken_hunter_dagger",name: "Broken Hunter Dagger", xp: 180 },
    "sl:igris":              { item: "sl:knight_killer",       name: "Knight Killer",        xp: 350 },
    "sl:baruka":             { item: "sl:baruka_dagger",       name: "Baruka's Dagger",      xp: 400 },
    "sl:baran":              { item: "sl:demon_king_daggers",  name: "Demon King's Daggers", xp: 500 },
    "sl:tusk":               { item: "sl:demon_king_longsword",name: "Demon King's Longsword",xp: 380 },
    "sl:beru":               { item: "sl:kamish_wrath",        name: "Kamish's Wrath",       xp: 600 },
    "sl:architect":          { item: "sl:orb_of_avarice",      name: "Orb of Avarice",       xp: 520 },
    "sl:thomas_andre":       { item: "sl:igris_greatsword",    name: "Igris Greatsword",     xp: 600 },
    "sl:itarim_avatar":      { item: "sl:instant_dungeon_key", name: "Instant Dungeon Key",  xp: 750 },
    "sl:antares_ender_dragon":{item: "sl:kamish_wrath",        name: "Kamish's Wrath",       xp: 1000 },
    "sl:cerberus":           { item: "sl:knight_killer",       name: "Knight Killer",        xp: 250 },
    "sl:rakan":              { item: "sl:demon_king_daggers",  name: "Demon King's Daggers", xp: 450 },
    "sl:sillad":             { item: "sl:baruka_dagger",       name: "Baruka's Dagger",      xp: 450 },
    "sl:goto_ryuji":         { item: "sl:sprint_tracker_ring", name: "Sprint Tracker Ring",  xp: 350 },
    "sl:hwang_dongsoo":      { item: "sl:training_mat",        name: "Training Mat",         xp: 300 },
};

world.afterEvents.entityDie.subscribe((ev) => {
    const dead = ev.deadEntity;
    if (!dead) return;
    // Never reward killing your own shadows.
    if (dead.hasTag("sl_shadow_minion")) return;

    const reward = BOSS_REWARDS[dead.typeId];
    if (!reward) return;

    const killer = ev.damageSource?.damagingEntity;
    if (!killer || killer.typeId !== "minecraft:player") return;

    try {
        killer.runCommandAsync?.(`give @s ${reward.item} 1`);
        awardXp(killer, reward.xp);
        killer.sendMessage(`§b[System]§r Boss Defeated! Reward: §e${reward.name}§r + §a${reward.xp} XP§r.`);
    } catch {}
});
