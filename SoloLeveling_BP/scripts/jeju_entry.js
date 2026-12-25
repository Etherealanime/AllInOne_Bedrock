import { system } from "@minecraft/server";

// Sung Jin-Woo's Iconic Jeju Island Raid Entry ("Shadow Exchange!")
// Trigger: /scriptevent sl:jeju_entry

function triggerJejuEntry(player) {
    const dim = player.dimension;
    const loc = player.location;

    // 1. Ensure camera is completely free for combat
    try {
        player.camera.clear();
    } catch {}

    // 2. Shadow Exchange flash & dramatic sound
    try {
        player.playSound("ambient.weather.thunder", { volume: 0.9, pitch: 0.85 });
        player.onScreenDisplay.setTitle("§5[SHADOW EXCHANGE]", {
            subtitle: "§bJeju Island Raid",
            fadeInDuration: 4,
            stayDuration: 35,
            fadeOutDuration: 10,
        });
    } catch {}

    // 3. Burst of soul-fire & portal particles around Jin-Woo
    try {
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 * i) / 8;
            dim.spawnParticle("minecraft:soul_fire_flame", {
                x: loc.x + Math.cos(angle) * 2.5,
                y: loc.y + 0.5,
                z: loc.z + Math.sin(angle) * 2.5,
            });
            dim.spawnParticle("minecraft:portal", {
                x: loc.x + Math.cos(angle) * 1.5,
                y: loc.y + 1.0,
                z: loc.z + Math.sin(angle) * 1.5,
            });
        }
    } catch {}

    // 4. Spawn Shadow Vanguard flanking you + Ant King Beru ahead
    try {
        const offsets = [[-3, 1], [3, 1], [-2, -2], [2, -2]];
        for (const [ox, oz] of offsets) {
            const s = dim.spawnEntity("sl:shadow_soldier", {
                x: loc.x + ox,
                y: loc.y,
                z: loc.z + oz,
            });
            s.addTag("sl_shadow_minion");
            s.addTag(`sl_owner_${player.id}`);
        }
        dim.spawnEntity("sl:beru", { x: loc.x, y: loc.y, z: loc.z + 10 });
    } catch {}

    player.sendMessage("§5[Shadow Exchange]§r §fYou arrived at the §dJeju Island Raid§f! §cAnt King Beru§f stands ahead.");
}

system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id === "sl:jeju_entry" && ev.sourceEntity?.typeId === "minecraft:player") {
        triggerJejuEntry(ev.sourceEntity);
    }
});
