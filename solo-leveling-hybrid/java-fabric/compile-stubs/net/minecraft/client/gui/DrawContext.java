package net.minecraft.client.gui;

import net.minecraft.client.font.TextRenderer;
import net.minecraft.util.Identifier;

/** Compile-check stub only: mirrors the Yarn 1.20.2 DrawContext overloads we call. */
public class DrawContext {
    /** 9-arg overload: (Identifier, int x, int y, float u, float v, int width, int height, int textureWidth, int textureHeight). */
    public void drawTexture(
        Identifier texture, int x, int y, float u, float v,
        int width, int height, int textureWidth, int textureHeight) {
    }

    public int drawTextWithShadow(
        TextRenderer textRenderer, String text, int x, int y, int color) {
        return 0;
    }
}
