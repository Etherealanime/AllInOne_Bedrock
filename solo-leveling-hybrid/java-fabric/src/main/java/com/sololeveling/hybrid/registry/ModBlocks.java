package com.sololeveling.hybrid.registry;

import net.minecraft.block.AbstractBlock;
import net.minecraft.block.Block;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

/**
 * Block registry mirroring {@code SoloLeveling_BP/blocks/*.json}.
 * {@code sl:gate_barrier} is unbreakable, blast-resistant and glows (light 11).
 */
public final class ModBlocks {
    public static final String NAMESPACE = "sl";

    public static final Block GATE_BARRIER = register(
        "gate_barrier",
        new Block(AbstractBlock.Settings.create()
            .strength(-1.0F, 3600000.0F)
            .luminance(state -> 11)));

    private ModBlocks() {
    }

    private static Block register(String path, Block block) {
        return Registry.register(
            Registries.BLOCK, new Identifier(NAMESPACE, path), block);
    }

    /** Force static initialisation from the mod entrypoint. */
    public static void init() {
        // Static field initialisers perform the registrations.
    }
}
