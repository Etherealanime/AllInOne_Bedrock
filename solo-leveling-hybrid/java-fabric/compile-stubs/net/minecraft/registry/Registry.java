package net.minecraft.registry;

import net.minecraft.util.Identifier;

/** Compile-check stub only: mirrors Yarn 1.20.2 Registry.register. */
public interface Registry<T> {
    static <V, T extends V> T register(Registry<V> registry, Identifier id, T value) {
        return value;
    }
}
