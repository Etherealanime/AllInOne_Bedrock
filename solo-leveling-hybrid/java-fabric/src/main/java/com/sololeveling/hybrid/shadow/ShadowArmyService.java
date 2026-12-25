package com.sololeveling.hybrid.shadow;

import com.sololeveling.hybrid.nativebridge.NativeBridge;
import com.sololeveling.hybrid.entity.ShadowSoldierEntity;
import net.minecraft.entity.LivingEntity;

/**
 * Java-side access to the Rust shadow/aggro math and the Arise mixin hook.
 */
public final class ShadowArmyService {
    /** Mirrors {@code DEFAULT_SHADOW_CAP} in {@code shadow_legion.js} / Rust. */
    public static final int BASE_CAP = 4;
    /** Mirrors {@code UPGRADED_SHADOW_CAP} in {@code shadow_legion.js} / Rust. */
    public static final int UPGRADED_CAP = 6;

    private ShadowArmyService() {
    }

    /** 4 by default, 6 once the Arise cap upgrade is owned. */
    public static int shadowCap(int upgrades) {
        return NativeBridge.shadowCap(upgrades);
    }

    public static boolean canSummon(int currentShadows, int upgrades) {
        return NativeBridge.canSummonShadow(currentShadows, upgrades);
    }

    public static double aggroPull(
        double baseAggro, double distance, int shadowCount, double commanderBonus) {
        return NativeBridge.shadowAggro(baseAggro, distance, shadowCount, commanderBonus);
    }

    public static double minionDamageMultiplier(int shadowCount) {
        return NativeBridge.shadowDamageMultiplier(shadowCount);
    }

    /**
     * Called from {@code MobEntityMixin} after a shadow minion selects a target:
     * draws the target's aggression onto the shadow using the Rust aggro formula.
     */
    public static void onShadowTargetChanged(ShadowSoldierEntity shadow, LivingEntity target) {
        if (!NativeBridge.isLoaded()) {
            return;
        }
        double pull = NativeBridge.shadowAggro(shadow.baseAggro(), 0.0, 1, 0.0);
        if (pull > 0.0) {
            target.setAttacker(shadow);
        }
    }
}
