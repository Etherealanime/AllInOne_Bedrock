/**
 * shadow_legion.js — unified shadow summon module for SoloLeveling_BP.
 *
 * Exposes a single source of truth for:
 *   * shadow entity IDs (dedicated shadow commanders, never hostile bosses)
 *   * the sl_shadow_minion family tag and sl_owner_${player.id} ownership tag
 *   * the per-player shadow cap (default 4, upgraded 6)
 *   * summonShadow / recallAllShadows / getPlayerShadows / setShadowCap helpers
 *
 * Every script that summons shadows (main.js, arise_menu.js, story_v104.js,
 * story_manager.js, jeju_entry.js) should import from here instead of
 * duplicating spawn logic.  This fixes the duplicate-handler and
 * hostile-boss-summon bugs described in HANDOFF_NOTES.md.
 */
import { world, system } from "@minecraft/server";

// ---------------------------------------------------------------------------
// Shadow entity registry — dedicated shadow commanders only.
// Hostile boss IDs (sl:igris, sl:tusk, sl:beru) must NEVER be summoned as
// shadows; use their sl:shadow_* counterparts.
// ---------------------------------------------------------------------------
export const SHADOW_ENTITY = {
    soldier: "sl:shadow_soldier",
    igris: "sl:shadow_igris",
    tusk: "sl:shadow_tusk",
    beru: "sl:shadow_beru",
};

// Map a fallen boss/entity typeId to the shadow entity that arises from it.
// Unknown or non-boss targets default to shadow_soldier.
export const BOSS_TO_SHADOW = {
    "sl:igris": SHADOW_ENTITY.igris,
    "sl:beru": SHADOW_ENTITY.beru,
    "sl:tusk": SHADOW_ENTITY.tusk,
    "sl:kasaka": SHADOW_ENTITY.soldier,
    "sl:baruka": SHADOW_ENTITY.soldier,
    "sl:statue_of_god": SHADOW_ENTITY.soldier,
    "sl:architect": SHADOW_ENTITY.soldier,
    "sl:baran": SHADOW_ENTITY.soldier,
    "sl:sillad": SHADOW_ENTITY.soldier,
    "sl:rakan": SHADOW_ENTITY.soldier,
    "sl:cerberus": SHADOW_ENTITY.soldier,
    "sl:kang_taeshik": SHADOW_ENTITY.soldier,
    "sl:goto_ryuji": SHADOW_ENTITY.soldier,
    "sl:thomas_andre": SHADOW_ENTITY.soldier,
    "sl:itarim_avatar": SHADOW_ENTITY.soldier,
    "sl:antares_ender_dragon": SHADOW_ENTITY.soldier,
};

export const SHADOW_FAMILY_TAG = "sl_shadow_minion";
const DEFAULT_SHADOW_CAP = 4;
export const UPGRADED_SHADOW_CAP = 6;
const PROP_SHADOW_CAP = "sl:shadowCapMax";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export function ownerTag(playerId) {
    return `sl_owner_${playerId}`;
}

export function getPlayerShadows(player) {
    const tag = ownerTag(player.id);
    const out = [];
    for (const dimId of ["overworld", "nether", "the_end"]) {
        try {
            const dim = world.getDimension(dimId);
            out.push(...dim.getEntities({ tags: [SHADOW_FAMILY_TAG, tag] }));
        } catch {
            // dimension not loaded yet
        }
    }
    return out;
}

export function getShadowCap(player) {
    return Number(player.getDynamicProperty(PROP_SHADOW_CAP) ?? DEFAULT_SHADOW_CAP);
}

export function setShadowCap(player, newCap) {
    const clamped = newCap >= UPGRADED_SHADOW_CAP ? UPGRADED_SHADOW_CAP : DEFAULT_SHADOW_CAP;
    player.setDynamicProperty(PROP_SHADOW_CAP, clamped);
    return clamped;
}

// Summon one shadow for a player, respecting the cap. Returns the entity or null.
export function summonShadow(player, entityTypeId = SHADOW_ENTITY.soldier) {
    const cap = getShadowCap(player);
    const current = getPlayerShadows(player);
    if (current.length >= cap) {
        player.sendMessage(
            `§5[Shadow Legion]§r Cap reached (§e${current.length}/${cap}§r). Recall a shadow first.`
        );
        return null;
    }
    try {
        const loc = player.location;
        const spawnPos = { x: loc.x + 2, y: loc.y, z: loc.z + 2 };
        const mob = player.dimension.spawnEntity(entityTypeId, spawnPos);
        mob.addTag(SHADOW_FAMILY_TAG);
        mob.addTag(ownerTag(player.id));
        return mob;
    } catch (err) {
        player.sendMessage(
            `§e[Shadow Legion]§r Could not spawn ${entityTypeId} (${err?.message ?? "entity not registered"}).`
        );
        return null;
    }
}

// Summon shadows from a fallen boss typeId (ARISE extraction).
export function ariseFrom(player, deadTypeId) {
    const entityId = BOSS_TO_SHADOW[deadTypeId] ?? SHADOW_ENTITY.soldier;
    return summonShadow(player, entityId);
}

export function recallAllShadows(player) {
    const shadows = getPlayerShadows(player);
    for (const s of shadows) {
        try { s.remove(); } catch {}
    }
    return shadows.length;
}
