package com.sololeveling.hybrid.client.render;

import com.sololeveling.hybrid.entity.DemonKingBaranEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.client.render.entity.model.EntityModelLayers;
import net.minecraft.util.Identifier;

/**
 * Renders {@code sl:baran} with the vanilla humanoid model layer and the
 * original {@code sl:textures/entity/baran.png} texture.
 */
public class DemonKingBaranRenderer
    extends MobEntityRenderer<DemonKingBaranEntity, BipedEntityModel<DemonKingBaranEntity>> {
    private static final Identifier TEXTURE =
        new Identifier("sl", "textures/entity/baran.png");

    public DemonKingBaranRenderer(EntityRendererFactory.Context context) {
        super(context, new BipedEntityModel<>(context.getPart(EntityModelLayers.HUSK)), 0.7F);
    }

    @Override
    public Identifier getTexture(DemonKingBaranEntity entity) {
        return TEXTURE;
    }
}
