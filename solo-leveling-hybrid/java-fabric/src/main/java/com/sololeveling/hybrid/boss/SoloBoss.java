package com.sololeveling.hybrid.boss;

/**
 * Implemented by Java boss entities that have a phase-2 transition.
 */
public interface SoloBoss {
    boolean isPhaseTwo();

    /** True once when the boss has crossed into phase 2 and has not transitioned yet. */
    boolean shouldEnterPhaseTwo();

    /** Apply the one-time phase-2 transition (idempotent). */
    void enterPhaseTwo();
}
