package net.minecraft.client;

import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.network.ClientPlayerEntity;

/** Compile-check stub only: mirrors Yarn 1.20.2 MinecraftClient.getInstance + fields. */
public class MinecraftClient {
    public ClientPlayerEntity player = new ClientPlayerEntity();
    public TextRenderer textRenderer = new TextRenderer();

    private MinecraftClient() {
    }

    public static MinecraftClient getInstance() {
        return new MinecraftClient();
    }
}
