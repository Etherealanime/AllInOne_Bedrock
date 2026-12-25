package net.minecraft.client.render.entity;

import net.minecraft.client.render.entity.model.EntityModel;
import net.minecraft.entity.mob.MobEntity;

/** Compile-check stub only: mirrors Yarn 1.20.2 MobEntityRenderer ctor. */
public abstract class MobEntityRenderer<T extends MobEntity, M extends EntityModel<T>>
    extends LivingEntityRenderer<T, M> {
    protected MobEntityRenderer(EntityRendererFactory.Context ctx, M model, float shadowRadius) {
        super(ctx, model, shadowRadius);
    }
}
