package net.minecraft.block;

import java.util.function.ToIntFunction;

/** Compile-check stub only: mirrors Yarn 1.20.2 AbstractBlock.Settings.builders. */
public abstract class AbstractBlock {
    public static class Settings {
        private Settings() {
        }

        public static Settings create() {
            return new Settings();
        }

        public Settings strength(float hardness, float resistance) {
            return this;
        }

        public Settings luminance(ToIntFunction<BlockState> luminance) {
            return this;
        }
    }
}
