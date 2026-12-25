package com.sololeveling.hybrid.entity;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.mob.HostileEntity;
import net.minecraft.world.World;

/**
 * Player-summoned shadow minion ({@code sl:shadow_soldier}).
 *
 * <p>The Bedrock pack tracks ownership with the {@code sl_owner_<playerId>} and
 * {@code sl_shadow_minion} tags; the Java scaffold represents the same concept
 * as its own entity type. Cap enforcement and aggro math are delegated to the
 * Rust core through {@code ShadowArmyService}.
 */
public class ShadowSoldierEntity extends HostileEntity {
    /** Baseline aggro weight passed to the Rust aggro formula. */
    private static final double BASE_AGGRO = 1.0;

    public ShadowSoldierEntity(EntityType<? extends ShadowSoldierEntity> entityType, World world) {
        super(entityType, world);
    }

    public double baseAggro() {
        return BASE_AGGRO;
    }
}
