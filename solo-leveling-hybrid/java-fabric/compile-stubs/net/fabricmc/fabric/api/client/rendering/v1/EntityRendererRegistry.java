package net.fabricmc.fabric.api.client.rendering.v1;

import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.entity.Entity;
import net.minecraft.entity.EntityType;

/** Compile-check stub only: mirrors fabric-api EntityRendererRegistry. */
public final class EntityRendererRegistry {
    private EntityRendererRegistry() {
    }

    public static <T extends Entity> void register(
        EntityType<? extends T> entityType, EntityRendererFactory<T> factory) {
    }
}
