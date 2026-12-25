package net.minecraft.client.render.entity;

import net.minecraft.client.render.entity.model.EntityModel;
import net.minecraft.entity.LivingEntity;

/** Compile-check stub only: mirrors Yarn 1.20.2 LivingEntityRenderer ctor. */
public abstract class LivingEntityRenderer<T extends LivingEntity, M extends EntityModel<T>>
    extends EntityRenderer<T> {
    protected LivingEntityRenderer(EntityRendererFactory.Context ctx, M model, float shadowRadius) {
    }
}
