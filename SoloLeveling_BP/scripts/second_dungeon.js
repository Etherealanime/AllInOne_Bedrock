import { world, system } from "@minecraft/server";

// Level 100 Milestone: Second Double Dungeon (Return to Cartenon Temple — The Architect)
// Automatically triggers once when a player reaches Level 100,
// or manually via: /scriptevent sl:architect_dungeon

function spawnSecondDoubleDungeon(player) {
    const dim = player.dimension;
    const px = Math.floor(player.location.x) + 14;
    const py = Math.floor(player.location.y);
    const pz = Math.floor(player.location.z) + 14;

    const cx = px + 250;
    const cy = -58;
    const cz = pz + 250;

    try {
        // 1. Solid platform + Second Double Dungeon chamber at Y = -58
        for (let dx = -7; dx <= 7; dx++) {
            for (let dy = 0; dy <= 5; dy++) {
                for (let dz = -7; dz <= 7; dz++) {
                    const isFloor = dy === 0;
                    const isCeil = dy === 5;
                    const isWall = dx === -7 || dx === 7 || dz === -7 || dz === 7;
                    const blk = dim.getBlock({ x: cx + dx, y: cy + dy, z: cz + dz });
                    if (!blk) continue;
                    if (isFloor) {
                        blk.setType("minecraft:polished_blackstone_bricks");
                    } else if (isCeil || isWall) {
                        blk.setType(isCeil ? "minecraft:crying_obsidian" : "minecraft:deepslate_tiles");
                    } else {
                        blk.setType("minecraft:air");
                    }
                }
            }
        }
        // Corner soul lanterns
        for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
            dim.getBlock({ x: cx + lx, y: cy + 1, z: cz + lz })?.setType("minecraft:soul_lantern");
        }
        // Spawn The Architect inside the chamber
        dim.spawnEntity("sl:architect", { x: cx, y: cy + 1, z: cz + 3 });

        // Teleport player right into the Second Double Dungeon
        player.teleport({ x: cx + 0.5, y: cy + 1, z: cz - 4 }, { dimension: dim });
        player.sendMessage("§5[System]§r §lLEVEL 100 ACHIEVED!§r The §dSecond Double Dungeon§r has opened—defeat §cThe Architect§r to claim the True Shadow Monarch's power!");
    } catch {}
}

// Check once every 40 ticks (2 seconds) for any player hitting Level 100
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        const level = Number(player.getDynamicProperty("sl:playerLevel") ?? 1);
        const already = Boolean(player.getDynamicProperty("sl:secondDungeonSpawned"));
        if (level >= 100 && !already) {
            player.setDynamicProperty("sl:secondDungeonSpawned", true);
            spawnSecondDoubleDungeon(player);
        }
    }
}, 40);

// Manual trigger for testing
system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id === "sl:architect_dungeon" && ev.sourceEntity?.typeId === "minecraft:player") {
        spawnSecondDoubleDungeon(ev.sourceEntity);
    }
});
