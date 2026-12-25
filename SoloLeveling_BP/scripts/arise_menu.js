import { world, system } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";

// ARISE Shadow Extraction Menu with Mana Cost & Shadow Soldier Quantity Selector
// Triggered by:
//   - Using (tapping) the System Tablet (`sl:system_tablet`) in your hotbar
//   - Or running: /scriptevent sl:arise_menu

const COMMANDERS = [
    { id: "igris", name: "Shadow Commander Igris", entity: "sl:igris", cost: 45, desc: "Knight · High melee damage" },
    { id: "tank", name: "Shadow Tank", entity: "sl:shadow_soldier", cost: 25, desc: "Bear · Frontline guard" },
    { id: "iron", name: "Shadow Iron", entity: "sl:shadow_soldier", cost: 30, desc: "Knight · Heavy taunts" },
    { id: "tusk", name: "Shadow Tusk", entity: "sl:tusk", cost: 50, desc: "Mage · Fire & range" },
    { id: "beru", name: "Shadow Beru", entity: "sl:beru", cost: 65, desc: "General · High speed & regen" },
];

const SOLDIER_COST = 15;
const MAX_SOLDIERS_PER_CAST = 10;

export function getMaxMana(player) {
    const level = Math.min(100, Math.max(1, Number(player.getDynamicProperty("sl:playerLevel") ?? 1)));
    const intel = Number(player.getDynamicProperty("sl:stat_int") ?? 0);
    return 100 + (level - 1) * 15 + intel * 10;
}

export function getMana(player) {
    const raw = player.getDynamicProperty("sl:mana");
    if (raw === undefined) {
        const max = getMaxMana(player);
        player.setDynamicProperty("sl:mana", max);
        return max;
    }
    return Number(raw);
}

function openSoldierQuantityMenu(player) {
    const currentMana = getMana(player);
    const maxMana = getMaxMana(player);
    const maxAffordable = Math.min(MAX_SOLDIERS_PER_CAST, Math.max(1, Math.floor(currentMana / SOLDIER_COST)));

    const modal = new ModalFormData()
        .title("§5[ARISE] §bShadow Soldiers")
        .textField(
            `§bMana: §e${currentMana}/${maxMana} §7(${SOLDIER_COST} MP each)\n§fHow many Shadow Soldiers? (1–${MAX_SOLDIERS_PER_CAST})`,
            "e.g. 3",
            String(Math.min(3, maxAffordable))
        );

    modal.show(player).then((res) => {
        if (res.canceled || !res.formValues) return;
        const rawInput = String(res.formValues[0] ?? "1").trim();
        const count = Math.max(1, Math.min(MAX_SOLDIERS_PER_CAST, Math.floor(Number(rawInput) || 1)));
        const totalCost = count * SOLDIER_COST;

        const manaNow = getMana(player);
        if (manaNow < totalCost) {
            player.sendMessage(
                `§c[ARISE]§r Not enough Mana for §e${count}§r soldier(s)! Need §e${totalCost} MP§r (have §b${manaNow}/${getMaxMana(player)} MP§r).`
            );
            return;
        }

        let spawned = 0;
        const loc = player.location;
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count;
            const spawnPos = {
                x: loc.x + Math.cos(angle) * 2.5,
                y: loc.y,
                z: loc.z + Math.sin(angle) * 2.5,
            };
            try {
                const mob = player.dimension.spawnEntity("sl:shadow_soldier", spawnPos);
                mob.addTag("sl_shadow_minion");
                mob.addTag(`sl_owner_${player.id}`);
                player.dimension.spawnParticle("minecraft:soul_fire_flame", spawnPos);
                spawned++;
            } catch {}
        }

        if (spawned > 0) {
            const spent = spawned * SOLDIER_COST;
            const remaining = Math.max(0, manaNow - spent);
            player.setDynamicProperty("sl:mana", remaining);
            player.sendMessage(
                `§5[ARISE]§r Awakened §e${spawned}§r Shadow Soldier(s)! (-§e${spent} MP§r | §b${remaining}/${getMaxMana(player)} MP§r left).`
            );
        }
    }).catch(() => {});
}

export function openAriseMenu(player) {
    const mana = getMana(player);
    const maxMana = getMaxMana(player);

    const form = new ActionFormData()
        .title("§5[ARISE] §bShadow Legion")
        .body(`§bMana: §e${mana}/${maxMana}\n§fSelect a commander or Shadow Soldiers:`);

    for (const s of COMMANDERS) {
        const canAfford = mana >= s.cost;
        const costTag = canAfford ? `§b${s.cost} MP` : `§c${s.cost} MP`;
        form.button(`§5${s.name} §7(${costTag}§7)\n§7${s.desc}`);
    }

    const canAffordOne = mana >= SOLDIER_COST;
    const sTag = canAffordOne ? `§b${SOLDIER_COST} MP each` : `§c${SOLDIER_COST} MP each`;
    form.button(`§5Shadow Soldiers [Choose #] §7(${sTag}§7)\n§7Enter how many infantry to spawn (1–${MAX_SOLDIERS_PER_CAST})`);

    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined) return;

        // Last button = Shadow Soldiers quantity selector
        if (res.selection === COMMANDERS.length) {
            openSoldierQuantityMenu(player);
            return;
        }

        const chosen = COMMANDERS[res.selection];
        if (!chosen) return;

        const currentMana = getMana(player);
        if (currentMana < chosen.cost) {
            player.sendMessage(
                `§c[ARISE]§r Not enough Mana! Need §e${chosen.cost} MP§r (have §b${currentMana}/${getMaxMana(player)} MP§r).`
            );
            return;
        }

        try {
            const loc = player.location;
            const spawnPos = { x: loc.x + 2, y: loc.y, z: loc.z + 2 };
            const mob = player.dimension.spawnEntity(chosen.entity, spawnPos);
            mob.addTag("sl_shadow_minion");
            mob.addTag(`sl_owner_${player.id}`);
            const remaining = currentMana - chosen.cost;
            player.setDynamicProperty("sl:mana", remaining);
            player.dimension.spawnParticle("minecraft:soul_fire_flame", spawnPos);
            player.sendMessage(
                `§5[ARISE]§r Awakened §b${chosen.name}§r (-§e${chosen.cost} MP§r | §b${remaining}/${getMaxMana(player)} MP§r left).`
            );
        } catch {
            player.sendMessage(`§e[ARISE]§r Could not summon ${chosen.name}.`);
        }
    }).catch(() => {});
}

// Open the ARISE menu when tapping the System Tablet right in the hotbar
world.afterEvents.itemUse.subscribe((ev) => {
    if (ev.itemStack?.typeId === "sl:system_tablet") {
        openAriseMenu(ev.source);
    }
});

// Also allow triggering via scriptevent
system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id === "sl:arise_menu" && ev.sourceEntity?.typeId === "minecraft:player") {
        openAriseMenu(ev.sourceEntity);
    }
});

// Lightweight passive mana regeneration every 40 ticks (2 seconds)
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        const maxMana = getMaxMana(player);
        const cur = getMana(player);
        if (cur < maxMana) {
            const level = Math.min(100, Math.max(1, Number(player.getDynamicProperty("sl:playerLevel") ?? 1)));
            const intel = Number(player.getDynamicProperty("sl:stat_int") ?? 0);
            const regen = 5 + Math.floor(level / 5) + Math.floor(intel / 2);
            player.setDynamicProperty("sl:mana", Math.min(maxMana, cur + regen));
        }
    }
}, 40);
