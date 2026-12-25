import { system } from "@minecraft/server";

// Seoul Skyline Generator — Modern City Skyscrapers for Solo Leveling
// Trigger: /scriptevent sl:city

function buildSkyscraper(dim, ox, oy, oz, width, depth, height, wallBlock, glassBlock) {
    for (let dy = 0; dy < height; dy++) {
        for (let dx = 0; dx < width; dx++) {
            for (let dz = 0; dz < depth; dz++) {
                const isEdge = dx === 0 || dx === width - 1 || dz === 0 || dz === depth - 1;
                const isCorner = (dx === 0 || dx === width - 1) && (dz === 0 || dz === depth - 1);
                const isFloorBand = dy === 0 || dy === height - 1 || dy % 4 === 0;
                const blk = dim.getBlock({ x: ox + dx, y: oy + dy, z: oz + dz });
                if (!blk) continue;

                if (isEdge) {
                    if (isCorner || isFloorBand) {
                        blk.setType(wallBlock);
                    } else {
                        blk.setType(glassBlock);
                    }
                } else if (dy === height - 1) {
                    blk.setType("minecraft:polished_deepslate");
                }
            }
        }
    }
    // Rooftop aviation beacon
    try {
        dim.getBlock({
            x: ox + Math.floor(width / 2),
            y: oy + height,
            z: oz + Math.floor(depth / 2),
        })?.setType("minecraft:sea_lantern");
    } catch {}
}

function buildSeoulDistrict(player) {
    const dim = player.dimension;
    const px = Math.floor(player.location.x) + 18;
    const py = Math.floor(player.location.y);
    const pz = Math.floor(player.location.z) + 10;

    try {
        // Paved avenue between the buildings
        for (let z = 0; z < 26; z++) {
            for (let x = -2; x <= 2; x++) {
                dim.getBlock({ x: px + x, y: py - 1, z: pz + z })?.setType(
                    x === 0 ? "minecraft:yellow_concrete" : "minecraft:gray_concrete"
                );
            }
            if (z % 8 === 0) {
                dim.getBlock({ x: px - 3, y: py, z: pz + z })?.setType("minecraft:lantern");
                dim.getBlock({ x: px + 3, y: py, z: pz + z })?.setType("minecraft:lantern");
            }
        }

        // 3 modern skyscrapers framing the avenue
        buildSkyscraper(dim, px - 13, py, pz + 2, 9, 9, 28, "minecraft:light_gray_concrete", "minecraft:light_blue_stained_glass");
        buildSkyscraper(dim, px + 5, py, pz + 4, 10, 10, 38, "minecraft:gray_concrete", "minecraft:cyan_stained_glass");
        buildSkyscraper(dim, px - 11, py, pz + 15, 8, 8, 22, "minecraft:white_concrete", "minecraft:blue_stained_glass");

        player.sendMessage("§b[Solo Leveling]§r §aSeoul Skyline generated nearby! §7(Try flying between the towers with your Star Reactor Jetpack!)");
    } catch {}
}

system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id === "sl:city" && ev.sourceEntity?.typeId === "minecraft:player") {
        buildSeoulDistrict(ev.sourceEntity);
    }
});
