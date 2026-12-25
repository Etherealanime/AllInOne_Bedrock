package com.sololeveling.hybrid.client;

import com.sololeveling.hybrid.client.render.DemonKingBaranRenderer;
import com.sololeveling.hybrid.client.render.ShadowSoldierRenderer;
import com.sololeveling.hybrid.registry.ModEntities;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;

/**
 * Client entrypoint: binds entity renderers to the registered entity types.
 * The HUD overlay is injected by {@code InGameHudMixin} (see mixins config).
 */
public final class SoloLevelingHybridClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        EntityRendererRegistry.register(ModEntities.SHADOW_SOLDIER, ShadowSoldierRenderer::new);
        EntityRendererRegistry.register(ModEntities.BARAN, DemonKingBaranRenderer::new);
    }
}
