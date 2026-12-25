package com.sololeveling.hybrid.client.hud;

/**
 * Lightweight client HUD state rendered by {@link SlHudOverlay}.
 * Values are pushed by gameplay code (shadow summons, dungeon builder results).
 */
public final class SlHudState {
    private static volatile int activeShadows;
    private static volatile int upgrades;
    private static volatile int lastDungeonQuality = -1;

    private SlHudState() {
    }

    public static void setShadowState(int active, int upgradesOwned) {
        activeShadows = Math.max(0, active);
        upgrades = Math.max(0, upgradesOwned);
    }

    public static void setDungeonQuality(int quality) {
        lastDungeonQuality = quality;
    }

    public static int activeShadows() {
        return activeShadows;
    }

    public static int upgrades() {
        return upgrades;
    }

    public static int lastDungeonQuality() {
        return lastDungeonQuality;
    }

    public static String dungeonLabel() {
        return lastDungeonQuality >= 0 ? "Gate Q" + lastDungeonQuality : "No gate";
    }
}
