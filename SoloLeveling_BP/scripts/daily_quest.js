import { world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

// Daily Training Quest (Capped to 1 Level Up per Minecraft Day!)
// + Hunger Cost, Exercise Animation Feedback, and Monster-Kill XP Quests.
// Commands:
//   /scriptevent sl:daily   -> Open Daily Quest Training Menu

const DAILY_EXERCISES = [
    { id: "pushups", label: "Push-Ups", prop: "sl:dailyPushups", target: 100, step: 10, hungerAmp: 1 },
    { id: "situps", label: "Sit-Ups", prop: "sl:dailySitups", target: 100, step: 10, hungerAmp: 1 },
    { id: "squats", label: "Squats", prop: "sl:dailySquats", target: 100, step: 10, hungerAmp: 1 },
    { id: "run", label: "10km Run", prop: "sl:dailyRunMeters", target: 10000, step: 1000, hungerAmp: 2 },
];

function getToday() {
    try {
        return world.getDay();
    } catch {
        return 0;
    }
}

function resetIfNewDay(player) {
    const today = getToday();
    const lastDay = Number(player.getDynamicProperty("sl:dailyResetDay") ?? -1);
    if (lastDay !== today) {
        player.setDynamicProperty("sl:dailyResetDay", today);
        player.setDynamicProperty("sl:dailyPushups", 0);
        player.setDynamicProperty("sl:dailySitups", 0);
        player.setDynamicProperty("sl:dailySquats", 0);
        player.setDynamicProperty("sl:dailyRunMeters", 0);
        player.setDynamicProperty("sl:dailyRewardClaimedToday", false);
    }
}

function checkDailyCompletion(player) {
    if (Boolean(player.getDynamicProperty("sl:dailyRewardClaimedToday"))) return;
    const done = DAILY_EXERCISES.every(
        (ex) => Number(player.getDynamicProperty(ex.prop) ?? 0) >= ex.target
    );
    if (!done) return;

    player.setDynamicProperty("sl:dailyRewardClaimedToday", true);
    const curLevel = Number(player.getDynamicProperty("sl:playerLevel") ?? 1);
    const newLevel = Math.min(100, curLevel + 1);
    player.setDynamicProperty("sl:playerLevel", newLevel);
    player.sendMessage(`§b[System]§r §aDaily Quest Complete!§r Level Up → §eLv.${newLevel}§r §7(Next daily reward resets tomorrow).`);
    try {
        player.playSound("solo.ui.system_chime", { volume: 0.9, pitch: 1.0 });
    } catch {}
}

function playExerciseFeedback(player, ex, newVal) {
    // Deplete hunger so player must eat before training hard
    try {
        player.addEffect("hunger", 60, { amplifier: ex.hungerAmp, showParticles: false });
        player.addEffect("slowness", 20, { amplifier: 1, showParticles: false });
    } catch {}

    // Subtle visual animation feedback (camera tilt/particles/sound)
    try {
        const loc = player.location;
        player.dimension.spawnParticle("minecraft:basic_smoke_particle", {
            x: loc.x,
            y: loc.y + 0.3,
            z: loc.z,
        });
        player.playSound("random.pop", { volume: 0.6, pitch: 0.9 });
        player.onScreenDisplay.setActionBar(`§b[${ex.label}] §e${Math.min(ex.target, newVal)}/${ex.target} §7(-Hunger)`);
    } catch {}
}

export function openDailyQuestMenu(player) {
    resetIfNewDay(player);
    const claimed = Boolean(player.getDynamicProperty("sl:dailyRewardClaimedToday"));

    const form = new ActionFormData()
        .title("§b[System] Daily Quest")
        .body(
            claimed
                ? "§aCompleted for today! Come back tomorrow for your next Daily Level Up."
                : "§fComplete all exercises to earn §e+1 Level§f today.\n§7Training depletes your hunger bar."
        );

    for (const ex of DAILY_EXERCISES) {
        const val = Number(player.getDynamicProperty(ex.prop) ?? 0);
        const status = val >= ex.target ? "§aDONE" : `§e${val}/${ex.target}`;
        form.button(`§b${ex.label} §7[${status}§7]\n§7Do +${ex.step} (uses hunger)`);
    }

    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined) return;
        const ex = DAILY_EXERCISES[res.selection];
        if (!ex) return;

        const cur = Number(player.getDynamicProperty(ex.prop) ?? 0);
        if (cur >= ex.target) {
            player.sendMessage(`§b[System]§r ${ex.label} is already complete for today!`);
            return;
        }
        const next = Math.min(ex.target, cur + ex.step);
        player.setDynamicProperty(ex.prop, next);
        playExerciseFeedback(player, ex, next);
        checkDailyCompletion(player);
    }).catch(() => {});
}

// Command trigger
system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id === "sl:daily" && ev.sourceEntity?.typeId === "minecraft:player") {
        openDailyQuestMenu(ev.sourceEntity);
    }
});

// Monster-kill XP quest system (any hostile mob awards XP and can level up the player!)
const HOSTILE_XP = {
    "minecraft:zombie": 20,
    "minecraft:skeleton": 25,
    "minecraft:spider": 20,
    "minecraft:creeper": 35,
    "minecraft:enderman": 50,
    "minecraft:blaze": 40,
    "minecraft:witch": 35,
    "minecraft:pillager": 30,
};

world.afterEvents.entityDie.subscribe((ev) => {
    const dead = ev.deadEntity;
    const killer = ev.damageSource?.damagingEntity;
    if (!dead || !killer || killer.typeId !== "minecraft:player") return;

    const xpGain = HOSTILE_XP[dead.typeId];
    if (!xpGain) return;

    let xp = Number(killer.getDynamicProperty("sl:playerXp") ?? 0) + xpGain;
    let level = Number(killer.getDynamicProperty("sl:playerLevel") ?? 1);
    const needed = () => level * 150;

    while (xp >= needed() && level < 100) {
        xp -= needed();
        level += 1;
        killer.sendMessage(`§b[System]§r §lLEVEL UP!§r Monster hunt raised you to §eLv.${level}§r!`);
    }
    killer.setDynamicProperty("sl:playerXp", xp);
    killer.setDynamicProperty("sl:playerLevel", level);
});
