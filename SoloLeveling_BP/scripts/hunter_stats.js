import { world, system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

// Hunter Awakening & Stat Allocation System
// Command: /scriptevent sl:stats

const STAT_KEYS = [
    { key: "str", label: "STR (Strength)", prop: "sl:stat_str", desc: "+Melee Damage" },
    { key: "agi", label: "AGI (Agility)", prop: "sl:stat_agi", desc: "+Movement Speed" },
    { key: "vit", label: "VIT (Vitality)", prop: "sl:stat_vit", desc: "+Health & Resilience" },
    { key: "int", label: "INT (Intelligence)", prop: "sl:stat_int", desc: "+Shadow Capacity" },
    { key: "per", label: "PER (Perception)", prop: "sl:stat_per", desc: "+Night Vision & Sense" },
];

function getStat(player, prop) {
    return Number(player.getDynamicProperty(prop) ?? 0);
}

function getAvailablePoints(player) {
    const level = Number(player.getDynamicProperty("sl:playerLevel") ?? 1);
    const totalEarned = Math.max(0, (level - 1) * 3);
    const spent = STAT_KEYS.reduce((sum, s) => sum + getStat(player, s.prop), 0);
    return Math.max(0, totalEarned - spent);
}

function applyStatPassives(player) {
    const str = getStat(player, "sl:stat_str");
    const agi = getStat(player, "sl:stat_agi");
    const vit = getStat(player, "sl:stat_vit");
    const per = getStat(player, "sl:stat_per");

    try {
        if (str >= 3) {
            player.addEffect("strength", 60, { amplifier: Math.min(2, Math.floor(str / 5)), showParticles: false });
        }
        if (agi >= 3) {
            player.addEffect("speed", 60, { amplifier: Math.min(2, Math.floor(agi / 5)), showParticles: false });
        }
        if (vit >= 5) {
            player.addEffect("resistance", 60, { amplifier: Math.min(1, Math.floor(vit / 10)), showParticles: false });
        }
        if (per >= 5) {
            player.addEffect("night_vision", 260, { amplifier: 0, showParticles: false });
        }
    } catch {}
}

export function openStatsMenu(player) {
    const available = getAvailablePoints(player);
    const form = new ActionFormData()
        .title("§b[System] Hunter Stats")
        .body(`§fAvailable Stat Points: §e${available}\n§7Earn 3 points per Level Up.`);

    for (const s of STAT_KEYS) {
        const val = getStat(player, s.prop);
        form.button(`§b${s.label}: §e${val}\n§7${s.desc} (+1)`);
    }

    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined) return;
        const chosen = STAT_KEYS[res.selection];
        if (!chosen) return;

        if (getAvailablePoints(player) <= 0) {
            player.sendMessage("§b[System]§r No stat points available. Level up to earn more.");
            return;
        }
        const newVal = getStat(player, chosen.prop) + 1;
        player.setDynamicProperty(chosen.prop, newVal);
        applyStatPassives(player);
        player.sendMessage(`§b[System]§r Allocated +1 to §e${chosen.label}§r (now §a${newVal}§r).`);
    }).catch(() => {});
}

system.afterEvents.scriptEventReceive.subscribe((ev) => {
    const player = ev.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;
    if (ev.id === "sl:stats") {
        openStatsMenu(player);
    } else if (ev.id === "sl:gate_tp") {
        const raw = world.getDynamicProperty("sl:firstGatePos");
        if (!raw) {
            player.sendMessage("§b[System]§r No D-Rank Gate recorded yet. Use §e/scriptevent sl:gate§r to open one.");
            return;
        }
        try {
            const pos = JSON.parse(String(raw));
            player.teleport({ x: pos.x + 0.5, y: pos.y, z: pos.z - 2 }, { dimension: player.dimension });
            player.sendMessage("§b[System]§r Teleported to the D-Rank Gate. §7(Tip: Star Reactor Jetpack & Hover-Truck work great for exploring!)");
        } catch {}
    }
});

// Lightweight passive refresh every 40 ticks (2 seconds) — Android 60 FPS safe
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        applyStatPassives(player);
    }
}, 40);
