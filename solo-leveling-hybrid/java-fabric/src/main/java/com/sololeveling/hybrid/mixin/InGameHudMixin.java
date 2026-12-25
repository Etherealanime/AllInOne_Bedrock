package com.sololeveling.hybrid.mixin;

import com.sololeveling.hybrid.client.hud.SlHudOverlay;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.hud.InGameHud;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Client HUD glue: draws the Solo Leveling system panel after the vanilla HUD.
 */
@Mixin(InGameHud.class)
public abstract class InGameHudMixin {
    @Inject(method = "render", at = @At("TAIL"))
    private void sololeveling$renderSystemHud(DrawContext context, float tickDelta, CallbackInfo ci) {
        SlHudOverlay.render(context, tickDelta);
    }
}
