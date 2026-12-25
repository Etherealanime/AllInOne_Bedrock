package com.sololeveling.hybrid.client.render;

import com.sololeveling.hybrid.entity.ShadowSoldierEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.client.render.entity.model.EntityModelLayers;
import net.minecraft.util.Identifier;

/**
 * Renders {@code sl:shadow_soldier} with the vanilla humanoid model layer and
 * the original {@code sl:textures/entity/shadow_soldier.png} texture.
 */
public class ShadowSoldierRenderer
    extends MobEntityRenderer<ShadowSoldierEntity, BipedEntityModel<ShadowSoldierEntity>> {
    private static final Identifier TEXTURE =
        new Identifier("sl", "textures/entity/shadow_soldier.png");

    public ShadowSoldierRenderer(EntityRendererFactory.Context context) {
        super(context, new BipedEntityModel<>(context.getPart(EntityModelLayers.ZOMBIE)), 0.5F);
    }

    @Override
    public Identifier getTexture(ShadowSoldierEntity entity) {
        return TEXTURE;
    }
}
