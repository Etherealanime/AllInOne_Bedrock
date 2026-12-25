import { world, system } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import {
    SHADOW_ENTITY, BOSS_TO_SHADOW, SHADOW_FAMILY_TAG, ownerTag,
    getPlayerShadows, getShadowCap, summonShadow, recallAllShadows,
    setShadowCap, UPGRADED_SHADOW_CAP,
} from "./shadow_legion.js";

// ARISE Shadow Extraction Menu with Mana Cost & Shadow Soldier Quantity Selector
// Triggered by:
//   - /scriptevent sl:arise_menu
//   - (The System Tablet itemUse handler lives in main.js to avoid duplicates.)

const COMMANDERS = [
    { id: "igris", name: "Shadow Commander Igris", entity: SHADOW_ENTITY.igris, cost: 45, desc: "Knight · High melee damage" },
    { id: "tank", name: "Shadow Soldier", entity: SHADOW_ENTITY.soldier, cost: 25, desc: "Bear · Frontline guard" },
    { id: "tusk", name: "Shadow Tusk", entity: SHADOW_ENTITY.tusk, cost: 50, desc: "Mage · Fire & range" },
    { id: "beru", name: "Shadow Marshal Beru", entity: SHADOW_ENTITY.beru, cost: 65, desc: "General · High speed & regen" },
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
    const cap = getShadowCap(player);
    const active = getPlayerShadows(player).length;
    const room = cap - active;

    const modal = new ModalFormData()
        .title("§5[ARISE] §bShadow Soldiers")
        .textField(
            `§bMana: §e${currentMana}/${maxMana} §7(${SOLDIER_COST} MP each)\n§fShadows: §e${active}/${cap}§f (room for ${room})\nHow many Shadow Soldiers? (1–${Math.min(MAX_SOLDIERS_PER_CAST, room)})`,
            "e.g. 3",
            String(Math.min(3, maxAffordable, room))
        );

    modal.show(player).then((res) => {
        if (res.canceled || !res.formValues) return;
        const rawInput = String(res.formValues[0] ?? "1").trim();
        const count = Math.max(1, Math.min(MAX_SOLDIERS_PER_CAST, room, Math.floor(Number(rawInput) || 1)));
        if (count < 1) {
            player.sendMessage("§c[ARISE]§r Shadow cap full — recall a shadow first.");
            return;
        }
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
            const mob = summonShadow(player, SHADOW_ENTITY.soldier);
            if (mob) {
                player.dimension.spawnParticle("minecraft:soul_fire_flame", spawnPos);
                spawned++;
            }
        }

        if (spawned > 0) {
            const spent = spawned * SOLDIER_COST;
            const remaining = Math.max(0, getMana(player) - spent);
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
    const cap = getShadowCap(player);
    const active = getPlayerShadows(player).length;

    const form = new ActionFormData()
        .title("§5[ARISE] §bShadow Legion")
        .body(`§bMana: §e${mana}/${maxMana}\n§5Shadows: §e${active}/${cap}\n§fSelect a commander or Shadow Soldiers:`);

    for (const s of COMMANDERS) {
        const canAfford = mana >= s.cost;
        const costTag = canAfford ? `§b${s.cost} MP` : `§c${s.cost} MP`;
        form.button(`§5${s.name} §7(${costTag}§7)\n§7${s.desc}`);
    }

    const canAffordOne = mana >= SOLDIER_COST && active < cap;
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

        const mob = summonShadow(player, chosen.entity);
        if (!mob) return; // cap full message already sent by summonShadow

        const remaining = currentMana - chosen.cost;
        player.setDynamicProperty("sl:mana", remaining);
        player.dimension.spawnParticle("minecraft:soul_fire_flame", mob.location);
        player.sendMessage(
            `§5[ARISE]§r Awakened §b${chosen.name}§r (-§e${chosen.cost} MP§r | §b${remaining}/${getMaxMana(player)} MP§r left).`
        );
    }).catch(() => {});
}

// Allow triggering via scriptevent (no itemUse handler here — main.js owns the tablet).
system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id === "sl:arise_menu" && ev.sourceEntity?.typeId === "minecraft:player") {
        system.run(() => openAriseMenu(ev.sourceEntity));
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
