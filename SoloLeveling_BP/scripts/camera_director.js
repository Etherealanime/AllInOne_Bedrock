/**
 * SoloLeveling_BP/scripts/camera_director.js
 * ------------------------------------------------------------------
 * Strict 3-State Camera Director for Solo Leveling Bedrock:
 *   1. DIALOGUE_NPC    -> Lock camera facing speaking NPC's face/upper body.
 *   2. DIALOGUE_JINWOO -> Lock camera facing Sung Jin-Woo (player) front-3/4.
 *   3. COMBAT_FREE     -> Immediately release ALL camera locks (camera.clear()).
 */

export const CAM_STATES = Object.freeze({
  DIALOGUE_NPC: "DIALOGUE_NPC",
  DIALOGUE_JINWOO: "DIALOGUE_JINWOO",
  COMBAT_FREE: "COMBAT_FREE",
});

const playerStates = new Map();

function getForwardOffset(rotYDeg, dist, sideOffset = 0) {
  const rad = (rotYDeg * Math.PI) / 180;
  const fwdX = -Math.sin(rad);
  const fwdZ = Math.cos(rad);
  const rightX = Math.cos(rad);
  const rightZ = Math.sin(rad);
  return {
    x: fwdX * dist + rightX * sideOffset,
    z: fwdZ * dist + rightZ * sideOffset,
  };
}

export function getCameraState(player) {
  return playerStates.get(player.id) ?? CAM_STATES.COMBAT_FREE;
}

/**
 * STATE 1: DIALOGUE_NPC
 * Smoothly positions camera 2.8–3.4 blocks in front of the speaking NPC.
 */
export function focusNPC(player, npcEntity) {
  playerStates.set(player.id, CAM_STATES.DIALOGUE_NPC);
  // Suppress accidental damage during dialogue cutscenes
  try {
    player.addEffect("resistance", 120, { amplifier: 4, showParticles: false });
  } catch {}

  if (!npcEntity) {
    focusJinWoo(player);
    return;
  }

  try {
    const loc = npcEntity.location;
    const rot = npcEntity.getRotation();
    const off = getForwardOffset(rot.y, 3.0, 0.45);
    const camPos = {
      x: loc.x + off.x,
      y: loc.y + 1.55,
      z: loc.z + off.z,
    };
    player.camera.setCamera("minecraft:free", {
      location: camPos,
      facingEntity: npcEntity,
      easeOptions: { easeTime: 0.45, easeType: "InOutSine" },
    });
  } catch {
    // Safe fallback if camera API unavailable on older client
  }
}

/**
 * STATE 2: DIALOGUE_JINWOO
 * Smoothly positions camera 2.8 blocks in front-3/4 of Sung Jin-Woo (the player).
 */
export function focusJinWoo(player) {
  playerStates.set(player.id, CAM_STATES.DIALOGUE_JINWOO);
  try {
    player.addEffect("resistance", 120, { amplifier: 4, showParticles: false });
  } catch {}

  try {
    const loc = player.location;
    const rot = player.getRotation();
    const off = getForwardOffset(rot.y, 2.9, 0.65);
    const camPos = {
      x: loc.x + off.x,
      y: loc.y + 1.55,
      z: loc.z + off.z,
    };
    player.camera.setCamera("minecraft:free", {
      location: camPos,
      facingEntity: player,
      easeOptions: { easeTime: 0.45, easeType: "InOutSine" },
    });
  } catch {
    // Safe fallback
  }
}

/**
 * STATE 3: COMBAT_FREE (CRITICAL)
 * Immediately clears ALL camera locks & restores 100% free manual control.
 */
export function releaseToCombatFree(player) {
  playerStates.set(player.id, CAM_STATES.COMBAT_FREE);
  try {
    player.camera.clear();
  } catch {
    // Safe fallback
  }
  try {
    player.removeEffect("resistance");
  } catch {}
}
