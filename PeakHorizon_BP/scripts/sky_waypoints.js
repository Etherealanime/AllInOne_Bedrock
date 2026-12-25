import { system } from "@minecraft/server";

// Peak Horizon Sky-Base & Fast-Travel Checkpoints
// Commands:
//   /scriptevent peak:waypoint   -> Saves your current location as a return waypoint
//   /scriptevent peak:home       -> Teleports back to your saved waypoint
//   /scriptevent peak:summit_tp  -> Teleports to the Sky Peak summit (6 chunks / +96, +96, Y=319)

system.afterEvents.scriptEventReceive.subscribe((ev) => {
    const player = ev.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;

    if (ev.id === "peak:waypoint") {
        const loc = player.location;
        player.setDynamicProperty("ph:waypoint", JSON.stringify({
            x: Math.floor(loc.x),
            y: Math.floor(loc.y),
            z: Math.floor(loc.z),
        }));
        player.sendMessage(`§b[Peak Horizon]§r Waypoint saved at §e${Math.floor(loc.x)}, ${Math.floor(loc.y)}, ${Math.floor(loc.z)}§r.`);
    } else if (ev.id === "peak:home") {
        const raw = player.getDynamicProperty("ph:waypoint");
        if (!raw) {
            player.sendMessage("§b[Peak Horizon]§r No waypoint saved yet. Use §e/scriptevent peak:waypoint§r first.");
            return;
        }
        try {
            const wp = JSON.parse(String(raw));
            player.teleport({ x: wp.x + 0.5, y: wp.y + 1, z: wp.z + 0.5 }, { dimension: player.dimension });
            player.sendMessage("§b[Peak Horizon]§r Returned to saved waypoint.");
        } catch {}
    } else if (ev.id === "peak:summit_tp") {
        player.teleport({ x: 96.5, y: 319, z: 96.5 }, { dimension: player.dimension });
        player.sendMessage("§b[Peak Horizon]§r Teleported to the Sky Peak Summit (Y=319).");
    }
});
