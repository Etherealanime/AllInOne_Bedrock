package com.sololeveling.hybrid.client.hud;

import com.sololeveling.hybrid.nativebridge.NativeBridge;
import com.sololeveling.hybrid.shadow.ShadowArmyService;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.util.Identifier;

/**
 * In-game HUD glue drawn from {@code InGameHudMixin}.
 *
 * <p>Reuses the original UI textures shipped by the Bedrock pack
 * ({@code SoloLeveling_RP/textures/ui/sl_hud_panel.png} 128x64 and
 * {@code sl_hud_divider.png} 128x4). Those textures are original template art
 * mapped to Pinterest UI references (see {@code PINTEREST_REFS.md}).
 */
public final class SlHudOverlay {
    public static final Identifier PANEL_TEXTURE =
        new Identifier("sl", "textures/ui/sl_hud_panel.png");
    public static final Identifier DIVIDER_TEXTURE =
        new Identifier("sl", "textures/ui/sl_hud_divider.png");

    private static final int PANEL_X = 10;
    private static final int PANEL_Y = 10;
    private static final int PANEL_WIDTH = 128;
    private static final int PANEL_HEIGHT = 64;

    private SlHudOverlay() {
    }

    public static void render(DrawContext context, float tickDelta) {
        MinecraftClient client = MinecraftClient.getInstance();
        if (client.player == null) {
            return;
        }

        // 1.20.2 Yarn: u/v are floats and the 9-arg overload takes explicit
        // texture dimensions (panel is 128x64, divider is 128x4).
        context.drawTexture(
            PANEL_TEXTURE, PANEL_X, PANEL_Y, 0.0F, 0.0F,
            PANEL_WIDTH, PANEL_HEIGHT, PANEL_WIDTH, PANEL_HEIGHT);
        context.drawTexture(
            DIVIDER_TEXTURE, PANEL_X + 16, PANEL_Y + 20, 0.0F, 0.0F, 96, 4, 128, 4);

        TextRenderer textRenderer = client.textRenderer;
        context.drawTextWithShadow(
            textRenderer, "\u00a7b[SYSTEM] Shadow Army", PANEL_X + 12, PANEL_Y + 7, 0x66D9FF);

        String cap = NativeBridge.isLoaded()
            ? Integer.toString(ShadowArmyService.shadowCap(SlHudState.upgrades()))
            : "n/a";
        String summary = "Shadows " + SlHudState.activeShadows() + "/" + cap
            + "  |  " + SlHudState.dungeonLabel();
        context.drawTextWithShadow(
            textRenderer, summary, PANEL_X + 12, PANEL_Y + 30, 0xE0E8FF);
    }
}
