import { system } from "@minecraft/server";

// Adaptive Performance Watchdog for Minecraft Bedrock
// Monitors 20-tick wall-clock intervals to detect mobile slowdowns / FPS dips.
// Note: Bedrock Script API cannot read GPU FPS directly, so TPS lag is used as a proxy.

const SAMPLE_TICKS = 20;
const EXPECTED_MS = SAMPLE_TICKS * 50; // 1000ms at 20 TPS
const THROTTLE_THRESHOLD_MS = 1300;    // ~15 TPS or worse -> shed non-essential FX
const RECOVER_THRESHOLD_MS = 1120;     // Healthy again -> restore FX

let lastTimestamp = Date.now();
let lowPerfMode = false;
let healthyStreak = 0;

system.runInterval(() => {
    const now = Date.now();
    const elapsed = now - lastTimestamp;
    lastTimestamp = now;

    // Ignore huge pauses (e.g. world pause / backgrounding app)
    if (elapsed > 10000) {
        return;
    }

    if (elapsed >= THROTTLE_THRESHOLD_MS) {
        if (!lowPerfMode) {
            lowPerfMode = true;
        }
        healthyStreak = 0;
    } else if (lowPerfMode && elapsed <= RECOVER_THRESHOLD_MS) {
        healthyStreak++;
        if (healthyStreak >= 3) {
            lowPerfMode = false;
            healthyStreak = 0;
        }
    }
}, SAMPLE_TICKS);

/**
 * Returns true when non-essential particles/FX should be paused to protect framerate.
 */
export function isLowPerfMode() {
    return lowPerfMode;
}

/**
 * Returns true when it is safe to run ambient or extra decorative particles.
 */
export function shouldSpawnAmbientFX() {
    return !lowPerfMode;
}
