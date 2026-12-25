package net.fabricmc.fabric.api.event.lifecycle.v1;

import net.minecraft.server.world.ServerWorld;

/** Compile-check stub only: mirrors fabric-api ServerTickEvents. */
public final class ServerTickEvents {
    private ServerTickEvents() {
    }

    @FunctionalInterface
    public interface EndWorldTick {
        void onEndTick(ServerWorld world);
    }

    public static final class Event<T> {
        public void register(T listener) {
        }
    }

    public static final Event<EndWorldTick> END_WORLD_TICK = new Event<>();
}
