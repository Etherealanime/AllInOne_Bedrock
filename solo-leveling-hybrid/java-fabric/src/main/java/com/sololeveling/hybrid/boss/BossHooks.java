package com.sololeveling.hybrid.boss;

import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.server.world.ServerWorld;

/**
 * Server tick hook that drives phase-2 transitions for Java bosses.
 *
 * <p>Runs at the end of every world tick and checks each loaded entity that
 * implements {@link SoloBoss}. {@link SoloBoss#enterPhaseTwo()} is idempotent,
 * so the HP threshold is only acted on once per boss instance.
 */
public final class BossHooks {
    private static boolean registered;

    private BossHooks() {
    }

    public static void register() {
        if (registered) {
            return;
        }
        registered = true;
        ServerTickEvents.END_WORLD_TICK.register(BossHooks::onWorldTick);
    }

    private static void onWorldTick(ServerWorld world) {
        for (Entity entity : world.iterateEntities()) {
            if (entity instanceof SoloBoss boss && entity instanceof LivingEntity living && living.isAlive()) {
                if (boss.shouldEnterPhaseTwo()) {
                    boss.enterPhaseTwo();
                }
            }
        }
    }
}
