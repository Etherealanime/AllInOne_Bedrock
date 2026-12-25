package net.minecraft.entity;

import net.minecraft.world.World;

/** Compile-check stub only: mirrors Yarn 1.20.2 EntityType + EntityType.Builder. */
public class EntityType<T extends Entity> {
    public interface EntityFactory<T extends Entity> {
        T create(EntityType<T> type, World world);
    }

    public static class Builder<T extends Entity> {
        private Builder() {
        }

        public static <T extends Entity> Builder<T> create(
            EntityFactory<T> factory, SpawnGroup group) {
            return new Builder<T>();
        }

        /** Yarn 1.20.2 name (Mojang mappings call this {@code dimensions}). */
        public Builder<T> setDimensions(float width, float height) {
            return this;
        }

        public Builder<T> maxTrackingRange(int range) {
            return this;
        }

        public EntityType<T> build(String id) {
            return new EntityType<T>();
        }
    }
}
