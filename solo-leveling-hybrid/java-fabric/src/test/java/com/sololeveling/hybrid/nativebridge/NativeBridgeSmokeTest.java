package com.sololeveling.hybrid.nativebridge;

import java.nio.charset.StandardCharsets;

/**
 * Dependency-free JNI smoke test. Compiled against only {@code NativeBridge}
 * and run with {@code -Djava.library.path=<rust/target/release>} after building
 * the Rust cdylib. See {@code solo-leveling-hybrid/scripts/check-java.ps1}.
 */
public final class NativeBridgeSmokeTest {
    private static int checks;

    private NativeBridgeSmokeTest() {
    }

    private static void check(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
        checks++;
    }

    private static void checkEquals(Object expected, Object actual, String label) {
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(label + ": expected " + expected + " but got " + actual);
        }
        checks++;
    }

    private static double round3(double value) {
        return Math.round(value * 1000.0) / 1000.0;
    }

    private static byte[] fakePng(int width, int height, int totalLength) {
        byte[] bytes = new byte[Math.max(33, totalLength)];
        byte[] signature = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
        System.arraycopy(signature, 0, bytes, 0, 8);
        bytes[8] = 0;
        bytes[9] = 0;
        bytes[10] = 0;
        bytes[11] = 13;
        bytes[12] = 'I';
        bytes[13] = 'H';
        bytes[14] = 'D';
        bytes[15] = 'R';
        bytes[16] = (byte) (width >>> 24);
        bytes[17] = (byte) (width >>> 16);
        bytes[18] = (byte) (width >>> 8);
        bytes[19] = (byte) width;
        bytes[20] = (byte) (height >>> 24);
        bytes[21] = (byte) (height >>> 16);
        bytes[22] = (byte) (height >>> 8);
        bytes[23] = (byte) height;
        bytes[24] = 8;
        bytes[25] = 6;
        return bytes;
    }

    public static void main(String[] args) {
        check(NativeBridge.load(), "native library should load from java.library.path");
        check(NativeBridge.isLoaded(), "isLoaded should be true");
        checkEquals("1.0.0", NativeBridge.contractVersion(), "contractVersion");

        // Dungeon layout + scoring
        String layout = NativeBridge.generateDungeonLayout(42L, "monarch", 0, 0, 0);
        check(layout.contains("\"contract\":\"sololeveling.dungeon.v1\""), "layout contract: " + layout);
        check(layout.contains("\"tier\":\"monarch\""), "layout tier: " + layout);
        check(layout.contains("\"quality\""), "layout quality present");
        int score = NativeBridge.scoreDungeonLayout(layout);
        check(score >= 0 && score <= 100, "score should be 0..100, got " + score);
        String deterministic = NativeBridge.generateDungeonLayout(42L, "monarch", 0, 0, 0);
        checkEquals(layout, deterministic, "layout determinism");
        check(NativeBridge.scoreDungeonLayout("not json") == -1, "malformed layout scores -1");
        String unknownTier = NativeBridge.generateDungeonLayout(1L, "nope", 0, 0, 0);
        check(unknownTier.contains("\"error\":\"unknown dungeon tier"), "unknown tier error JSON: " + unknownTier);

        // Shadow cap / aggro / damage
        checkEquals(4, NativeBridge.shadowCap(0), "base shadow cap");
        checkEquals(6, NativeBridge.shadowCap(1), "upgraded shadow cap");
        check(NativeBridge.canSummonShadow(3, 0), "4th shadow allowed");
        check(!NativeBridge.canSummonShadow(4, 0), "5th shadow refused without upgrade");
        check(NativeBridge.canSummonShadow(5, 1), "6th shadow allowed with upgrade");
        check(!NativeBridge.canSummonShadow(6, 1), "7th shadow refused");
        checkEquals(16.694, round3(NativeBridge.shadowAggro(20.0, 8.0, 4, 0.25)), "aggro formula");
        checkEquals(2.0, round3(NativeBridge.shadowAggro(-50.0, -5.0, 99, 99.0)), "aggro sanitizing");
        checkEquals(1.32, round3(NativeBridge.shadowDamageMultiplier(4)), "damage multiplier");
        checkEquals(1.48, round3(NativeBridge.shadowDamageMultiplier(99)), "damage multiplier clamp");

        // XP tables — all 17 boss entries cross-checked against
        // SoloLeveling_BP/scripts/boss_loot.js BOSS_REWARDS[*].xp
        checkEquals(150, NativeBridge.xpThreshold(1), "xp threshold level 1");
        checkEquals(300, NativeBridge.xpThreshold(2), "xp threshold level 2");
        String[] bossIds = {
            "sl:statue_of_god", "sl:kasaka", "sl:kang_taeshik", "sl:igris",
            "sl:baruka", "sl:baran", "sl:tusk", "sl:beru",
            "sl:architect", "sl:thomas_andre", "sl:itarim_avatar",
            "sl:antares_ender_dragon", "sl:cerberus", "sl:rakan",
            "sl:sillad", "sl:goto_ryuji", "sl:hwang_dongsoo",
        };
        int[] bossXp = {150, 200, 180, 350, 400, 500, 380, 600, 520, 600,
                        750, 1000, 250, 450, 450, 350, 300};
        for (int i = 0; i < bossIds.length; i++) {
            checkEquals(bossXp[i], NativeBridge.xpForEntity(bossIds[i]),
                "boss xp " + bossIds[i]);
        }
        checkEquals(0, NativeBridge.xpForEntity("sl:not_a_boss"), "unknown entity xp");
        checkEquals(0, NativeBridge.xpForEntity("sl:shadow_soldier"), "shadow minion xp");
        String gain = NativeBridge.applyXpGain(1, 100, 250);
        check(
            gain.contains("\"level\":2") && gain.contains("\"xp\":200") && gain.contains("\"levels_gained\":1"),
            "applyXpGain result: " + gain);

        // Off-game validators through JNI
        String cleanManifest = "{"
            + "\"format_version\":2,"
            + "\"header\":{\"name\":\"Pack\",\"description\":\"d\","
            + "\"uuid\":\"6fd761ac-6821-4c57-a661-80cb162c8f6a\",\"version\":[1,0,0],"
            + "\"min_engine_version\":[1,20,0]},"
            + "\"modules\":[{\"type\":\"resources\",\"description\":\"r\","
            + "\"uuid\":\"3c5b64a4-4f45-4cb9-938d-d6a67891af05\",\"version\":[1,0,0]}]"
            + "}";
        String manifestReport = NativeBridge.auditManifest(cleanManifest);
        check(manifestReport.contains("\"ok\":true"), "clean manifest accepted: " + manifestReport);
        String bomReport = NativeBridge.auditManifest(((char) 0xFEFF) + cleanManifest);
        check(bomReport.contains("\"ok\":false") && bomReport.contains("BOM"), "BOM manifest rejected: " + bomReport);

        String cleanLang = "pack.name=Pack\npack.description=Desc\nitem.sl:test=Test\n";
        String langReport = NativeBridge.auditLang(cleanLang);
        check(langReport.contains("\"ok\":true") && langReport.contains("\"key_count\":3"), "clean lang: " + langReport);
        String brokenLang = "pack.name=A\npack.name=B\npack.description=D\nitem.sl:x=Bad \u00e2\u20ac\u201d dash\nbroken\n";
        String brokenLangReport = NativeBridge.auditLang(brokenLang);
        check(
            brokenLangReport.contains("duplicate key")
                && brokenLangReport.contains("missing '=' separator")
                && brokenLangReport.contains("mojibake"),
            "lang findings: " + brokenLangReport);

        String pngMeta = NativeBridge.pngMeta(fakePng(64, 64, 740));
        check(
            pngMeta.contains("\"ok\":true") && pngMeta.contains("\"width\":64") && pngMeta.contains("\"sub_1kb\":true"),
            "png meta: " + pngMeta);
        String badPng = NativeBridge.pngMeta("not a png".getBytes(StandardCharsets.US_ASCII));
        check(badPng.contains("\"ok\":false"), "bad png rejected: " + badPng);

        System.out.println("NativeBridge JNI smoke test OK: " + checks + " checks");
    }
}
