package com.sololeveling.hybrid.registry;

import net.minecraft.item.Item;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

/**
 * Item registry mirroring the 15 items in {@code SoloLeveling_BP/items/*.json}.
 * Identifiers and {@code en_US.lang} names follow the Bedrock pack; art comes
 * from the original textures in {@code SoloLeveling_RP/textures/items/}.
 */
public final class ModItems {
    public static final String NAMESPACE = "sl";

    public static final Item BROKEN_HUNTER_DAGGER = register("broken_hunter_dagger");
    public static final Item KASAKA_FANG = register("kasaka_fang");
    public static final Item KNIGHT_KILLER = register("knight_killer");
    public static final Item BARUKA_DAGGER = register("baruka_dagger");
    public static final Item DEMON_KING_DAGGERS = register("demon_king_daggers");
    public static final Item DEMON_KING_LONGSWORD = register("demon_king_longsword");
    public static final Item KAMISH_WRATH = register("kamish_wrath");
    public static final Item IGRIS_GREATSWORD = register("igris_greatsword");
    public static final Item ORB_OF_AVARICE = register("orb_of_avarice");
    public static final Item INSTANT_DUNGEON_KEY = register("instant_dungeon_key");
    public static final Item ELIXIR_OF_LIFE = register("elixir_of_life");
    public static final Item POV_TOGGLE = register("pov_toggle");
    public static final Item SYSTEM_TABLET = register("system_tablet");
    public static final Item TRAINING_MAT = register("training_mat");
    public static final Item SPRINT_TRACKER_RING = register("sprint_tracker_ring");

    private ModItems() {
    }

    private static Item register(String path) {
        return Registry.register(
            Registries.ITEM, new Identifier(NAMESPACE, path), new Item(new Item.Settings()));
    }

    /** Force static initialisation from the mod entrypoint. */
    public static void init() {
        // Static field initialisers perform the registrations.
    }
}
