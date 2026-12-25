package com.sololeveling.hybrid;

import com.sololeveling.hybrid.boss.BossHooks;
import com.sololeveling.hybrid.nativebridge.NativeBridge;
import com.sololeveling.hybrid.registry.ModBlocks;
import com.sololeveling.hybrid.registry.ModEntities;
import com.sololeveling.hybrid.registry.ModEntityAttributes;
import com.sololeveling.hybrid.registry.ModItems;
import net.fabricmc.api.ModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Main entrypoint for the Solo Leveling hybrid Fabric 1.20.2 mod.
 *
 * <p>Lifecycle order: registries -> entity attributes -> server tick hooks ->
 * native JNI core ({@code solo_leveling_core}). If the native library cannot
 * be loaded the Java registries and hooks still initialise, but gameplay code
 * must check {@link NativeBridge#isLoaded()} before calling native routines.
 */
public final class SoloLevelingHybridMod implements ModInitializer {
    public static final String MOD_ID = "solo_leveling_hybrid";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    @Override
    public void onInitialize() {
        ModItems.init();
        ModBlocks.init();
        ModEntities.init();
        ModEntityAttributes.init();
        BossHooks.register();

        if (NativeBridge.load()) {
            LOGGER.info(
                "Solo Leveling native core '{}' loaded (contract {})",
                NativeBridge.LIBRARY_NAME,
                NativeBridge.contractVersion());
        } else {
            LOGGER.error(
                "Solo Leveling native core '{}' failed to load; build solo-leveling-hybrid/rust and pass "
                    + "-Djava.library.path=<rust/target/release>. Native dungeon/shadow/XP calls are disabled.",
                NativeBridge.LIBRARY_NAME);
        }
    }
}
