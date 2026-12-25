package com.sololeveling.hybrid.registry;

import com.sololeveling.hybrid.entity.DemonKingBaranEntity;
import com.sololeveling.hybrid.entity.ShadowSoldierEntity;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.SpawnGroup;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

/**
 * Entity type registry for the hybrid scaffold's reference entities.
 *
 * <p>The full Bedrock roster has 28 entities; this scaffold wires one shadow
 * minion ({@code sl:shadow_soldier}) and one boss ({@code sl:baran}) end-to-end
 * to prove the entity + attribute + renderer + boss-hook pipeline. Remaining
 * entities are listed in {@code docs/BUILD_AND_TEST.md} as port work.
 */
public final class ModEntities {
    public static final String NAMESPACE = "sl";

    public static final EntityType<ShadowSoldierEntity> SHADOW_SOLDIER = Registry.register(
        Registries.ENTITY_TYPE,
        new Identifier(NAMESPACE, "shadow_soldier"),
        EntityType.Builder.<ShadowSoldierEntity>create(ShadowSoldierEntity::new, SpawnGroup.MONSTER)
            .setDimensions(0.6F, 1.8F)
            .maxTrackingRange(8)
            .build("sl:shadow_soldier"));

    public static final EntityType<DemonKingBaranEntity> BARAN = Registry.register(
        Registries.ENTITY_TYPE,
        new Identifier(NAMESPACE, "baran"),
        EntityType.Builder.<DemonKingBaranEntity>create(DemonKingBaranEntity::new, SpawnGroup.MONSTER)
            .setDimensions(0.7F, 2.1F)
            .maxTrackingRange(10)
            .build("sl:baran"));

    private ModEntities() {
    }

    /** Force static initialisation from the mod entrypoint. */
    public static void init() {
        // Static field initialisers perform the registrations.
    }
}
