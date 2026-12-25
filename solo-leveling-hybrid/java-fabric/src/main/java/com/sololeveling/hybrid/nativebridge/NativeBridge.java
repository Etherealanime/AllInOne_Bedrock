package com.sololeveling.hybrid.nativebridge;

/**
 * JNI declarations and typed wrappers for the Rust crate in
 * {@code solo-leveling-hybrid/rust} (crate {@code solo_leveling_core}).
 *
 * <p>Contract (see {@code solo-leveling-hybrid/docs/CONTRACT.md}):
 * <ul>
 *   <li>Library base name: {@value #LIBRARY_NAME} ({@code solo_leveling_core.dll} /
 *       {@code libsolo_leveling_core.so} / {@code libsolo_leveling_core.dylib}).</li>
 *   <li>Every Rust export wraps its body in {@code catch_unwind}; on a Rust panic the
 *       native call returns a safe fallback ({@code null} string, {@code -1} score,
 *       {@code 0}/{@code 0.0}/{@code false}).</li>
 *   <li>Gameplay string calls return JSON under the contracts documented in
 *       {@code docs/CONTRACT.md}; {@link #scoreDungeonLayout(String)} returns
 *       {@code -1} for malformed input.</li>
 *   <li>{@link #load()} is idempotent. Callers must check {@link #isLoaded()} before
 *       using gameplay methods when the native library may be missing.</li>
 * </ul>
 */
public final class NativeBridge {
    public static final String LIBRARY_NAME = "solo_leveling_core";
    public static final String CONTRACT_VERSION = "1.0.0";

    private static boolean loadAttempted;
    private static boolean loaded;

    private NativeBridge() {
    }

    /**
     * Load {@code solo_leveling_core} from {@code java.library.path}.
     *
     * @return {@code true} if the library is loaded (or was already loaded)
     */
    public static synchronized boolean load() {
        if (loadAttempted) {
            return loaded;
        }
        loadAttempted = true;
        try {
            System.loadLibrary(LIBRARY_NAME);
            loaded = true;
        } catch (UnsatisfiedLinkError error) {
            loaded = false;
        }
        return loaded;
    }

    public static synchronized boolean isLoaded() {
        return loaded;
    }

    private static void requireLoaded() {
        if (!loaded && !load()) {
            throw new IllegalStateException(
                "Native library '" + LIBRARY_NAME + "' is not loaded; build rust/ and pass "
                    + "-Djava.library.path=<solo-leveling-hybrid/rust/target/release>");
        }
    }

    // ------------------------------------------------------------------
    // Raw JNI declarations (symbols: Java_com_sololeveling_hybrid_nativebridge_NativeBridge_*)
    // ------------------------------------------------------------------

    private static native String nativeContractVersion();

    private static native String nativeGenerateDungeonLayout(
        long seed, String tier, int width, int depth, int height);

    private static native int nativeScoreDungeonLayout(String layoutJson);

    private static native int nativeShadowCap(int upgrades);

    private static native boolean nativeCanSummonShadow(int currentShadows, int upgrades);

    private static native double nativeShadowAggro(
        double baseAggro, double distance, int shadowCount, double commanderBonus);

    private static native double nativeShadowDamageMultiplier(int shadowCount);

    private static native int nativeXpThreshold(int level);

    private static native int nativeXpForEntity(String entityId);

    private static native String nativeApplyXpGain(int level, int xp, int amount);

    private static native String nativeAuditManifest(String manifestJson);

    private static native String nativeAuditLang(String langText);

    private static native String nativePngMeta(byte[] pngBytes);

    // ------------------------------------------------------------------
    // Typed wrappers
    // ------------------------------------------------------------------

    /** Rust crate contract version, e.g. {@code "1.0.0"}. */
    public static String contractVersion() {
        requireLoaded();
        String version = nativeContractVersion();
        return version == null ? CONTRACT_VERSION : version;
    }

    /**
     * Generate a deterministic dungeon layout JSON ({@code sololeveling.dungeon.v1}).
     * Unknown tiers return an error JSON object instead of throwing.
     */
    public static String generateDungeonLayout(
        long seed, String tier, int width, int depth, int height) {
        requireLoaded();
        String json = nativeGenerateDungeonLayout(
            seed, tier == null ? "" : tier, width, depth, height);
        if (json == null) {
            throw new IllegalStateException("nativeGenerateDungeonLayout returned null");
        }
        return json;
    }

    /**
     * Score a layout JSON payload (0-100), recomputing quality from rooms/bounds when
     * the {@code quality} field is absent.
     *
     * @return 0-100, or {@code -1} when the JSON is malformed
     */
    public static int scoreDungeonLayout(String layoutJson) {
        requireLoaded();
        return nativeScoreDungeonLayout(layoutJson == null ? "" : layoutJson);
    }

    /** Shadow cap: 4 by default, 6 with at least one Arise cap upgrade. */
    public static int shadowCap(int upgrades) {
        requireLoaded();
        return nativeShadowCap(upgrades);
    }

    /** Whether another shadow may be summoned at {@code currentShadows}. */
    public static boolean canSummonShadow(int currentShadows, int upgrades) {
        requireLoaded();
        return nativeCanSummonShadow(currentShadows, upgrades);
    }

    /** Aggro pull of a shadow pack (sanitizing non-finite/negative inputs). */
    public static double shadowAggro(
        double baseAggro, double distance, int shadowCount, double commanderBonus) {
        requireLoaded();
        return nativeShadowAggro(baseAggro, distance, shadowCount, commanderBonus);
    }

    /** Shadow minion damage multiplier: {@code 1 + 0.08 * shadows}, shadows clamped 0-6. */
    public static double shadowDamageMultiplier(int shadowCount) {
        requireLoaded();
        return nativeShadowDamageMultiplier(shadowCount);
    }

    /** XP required to advance from {@code level} to {@code level + 1} ({@code level * 150}). */
    public static int xpThreshold(int level) {
        requireLoaded();
        return nativeXpThreshold(level);
    }

    /** Boss XP reward from the Bedrock boss-loot table, or 0 for non-boss entities. */
    public static int xpForEntity(String entityId) {
        requireLoaded();
        return nativeXpForEntity(entityId == null ? "" : entityId);
    }

    /**
     * Apply an XP gain and return the {@code sololeveling.xp.v1} JSON result.
     * Inputs are sanitized in Rust (negative amounts are no-ops).
     */
    public static String applyXpGain(int level, int xp, int amount) {
        requireLoaded();
        String json = nativeApplyXpGain(level, xp, amount);
        if (json == null) {
            throw new IllegalStateException("nativeApplyXpGain returned null");
        }
        return json;
    }

    /** Audit Bedrock {@code manifest.json} text; returns a validator report JSON. */
    public static String auditManifest(String manifestJson) {
        requireLoaded();
        String json = nativeAuditManifest(manifestJson == null ? "" : manifestJson);
        if (json == null) {
            throw new IllegalStateException("nativeAuditManifest returned null");
        }
        return json;
    }

    /** Audit {@code en_US.lang} text (structural checks); returns a validator report JSON. */
    public static String auditLang(String langText) {
        requireLoaded();
        String json = nativeAuditLang(langText == null ? "" : langText);
        if (json == null) {
            throw new IllegalStateException("nativeAuditLang returned null");
        }
        return json;
    }

    /** Check PNG signature/IHDR and report dimensions + sub-1 KB flag as JSON. */
    public static String pngMeta(byte[] pngBytes) {
        requireLoaded();
        String json = nativePngMeta(pngBytes == null ? new byte[0] : pngBytes);
        if (json == null) {
            throw new IllegalStateException("nativePngMeta returned null");
        }
        return json;
    }
}
