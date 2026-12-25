package net.minecraft.client.render.entity;

import net.minecraft.client.model.ModelPart;
import net.minecraft.client.render.entity.model.EntityModelLayer;
import net.minecraft.entity.Entity;

/** Compile-check stub only: mirrors Yarn 1.20.2 EntityRendererFactory + Context. */
@FunctionalInterface
public interface EntityRendererFactory<T extends Entity> {
    EntityRenderer<T> create(Context ctx);

    final class Context {
        private Context() {
        }

        public ModelPart getPart(EntityModelLayer layer) {
            return new ModelPart();
        }
    }
}
