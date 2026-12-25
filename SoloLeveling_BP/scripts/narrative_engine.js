/**
 * SoloLeveling_BP/scripts/narrative_engine.js
 * Conditional Narrative Engine, Dialogue Sequencer & Ambient World Chatter.
 *
 * Commands:
 *   /scriptevent sl:story_next          -> Advance active story dialogue
 *   /scriptevent sl:story_play <id>     -> Trigger a specific dialogue_id
 *   /scriptevent sl:bark <category>     -> Show ambient chatter (citizens|recruiters|clerks|shadows)
 */

import { world, system } from "@minecraft/server";
import { DIALOGUES, AMBIENT_BARKS, ARC_ORDER } from "./narrative_data.js";

const activeSequences = new Map(); // player.id -> { dialogue, lineIndex }

function getPlayerState(player) {
  const arc = String(player.getDynamicProperty("sl:storyArc") ?? "ARC_01_WEAKEST");
  const rank = String(player.getDynamicProperty("sl:hunterRank") ?? "E_RANK");
  const level = Number(player.getDynamicProperty("sl:playerLevel") ?? 1);
  let hpPct = 100;
  try {
    const hp = player.getComponent("minecraft:health");
    if (hp && hp.effectiveMax > 0) {
      hpPct = (hp.currentValue / hp.effectiveMax) * 100;
    }
  } catch {}
  return { arc, rank, level, hpPct };
}

function matchesConditions(dialogue, state) {
  const c = dialogue.conditions;
  if (!c) return true;
  if (c.arc && c.arc !== state.arc) return false;
  if (c.rank && c.rank !== state.rank) return false;
  if (c.minLevel && state.level < c.minLevel) return false;
  if (c.hpBelowPct && state.hpPct > c.hpBelowPct) return false;
  return true;
}

function applyTriggers(player, triggers) {
  if (!triggers) return;
  if (triggers.advanceArc && ARC_ORDER.includes(triggers.advanceArc)) {
    player.setDynamicProperty("sl:storyArc", triggers.advanceArc);
  }
  if (triggers.setRank) {
    player.setDynamicProperty("sl:hunterRank", triggers.setRank);
  }
  if (triggers.xpReward && triggers.xpReward > 0) {
    const curXp = Number(player.getDynamicProperty("sl:playerXp") ?? 0);
    player.setDynamicProperty("sl:playerXp", curXp + triggers.xpReward);
  }
  if (triggers.systemNotice) {
    player.sendMessage(`§b${triggers.systemNotice}`);
  }
}

export function playDialogueById(player, dialogueId) {
  const d = DIALOGUES.find((item) => item.dialogue_id === dialogueId);
  if (!d) {
    player.sendMessage(`§e[Story]§r Dialogue not found: ${dialogueId}`);
    return false;
  }
  activeSequences.set(player.id, { dialogue: d, lineIndex: 0 });
  advanceNarrative(player);
  return true;
}

export function playNextConditionalDialogue(player) {
  if (activeSequences.has(player.id)) {
    advanceNarrative(player);
    return true;
  }
  const state = getPlayerState(player);
  const candidate =
    DIALOGUES.find((d) => d.arc_id === state.arc && matchesConditions(d, state)) ??
    DIALOGUES.find((d) => d.arc_id === state.arc);
  if (!candidate) {
    player.sendMessage("§b[Story]§r All story arcs complete.");
    return false;
  }
  activeSequences.set(player.id, { dialogue: candidate, lineIndex: 0 });
  advanceNarrative(player);
  return true;
}

function advanceNarrative(player) {
  const seq = activeSequences.get(player.id);
  if (!seq) return;
  const line = seq.dialogue.lines[seq.lineIndex];
  if (!line) {
    const finished = seq.dialogue;
    activeSequences.delete(player.id);
    applyTriggers(player, finished.triggers_after);
    return;
  }

  const moodTag = line.mood ? ` §8(${line.mood})` : "";
  player.sendMessage(`§f${line.speaker}${moodTag}:§r "${line.text}"`);
  seq.lineIndex += 1;

  if (seq.lineIndex >= seq.dialogue.lines.length) {
    const finished = seq.dialogue;
    activeSequences.delete(player.id);
    applyTriggers(player, finished.triggers_after);
  }
}

export function triggerAmbientBark(player, category = "citizens") {
  const list = AMBIENT_BARKS[category] ?? AMBIENT_BARKS.citizens;
  const pick = list[Math.floor(Math.random() * list.length)];
  player.sendMessage(`§7${pick}`);
}

system.afterEvents.scriptEventReceive.subscribe((ev) => {
  const player = ev.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;
  const msg = (ev.message ?? "").trim();

  if (ev.id === "sl:story_next") {
    playNextConditionalDialogue(player);
  } else if (ev.id === "sl:story_play" && msg) {
    playDialogueById(player, msg);
  } else if (ev.id === "sl:bark") {
    triggerAmbientBark(player, msg || "citizens");
  }
});

// Lightweight ambient chatter every 240 ticks (12 seconds)
system.runInterval(() => {
  const players = world.getAllPlayers();
  if (players.length === 0) return;
  const p = players[Math.floor(Math.random() * players.length)];
  if (!activeSequences.has(p.id) && Math.random() < 0.25) {
    triggerAmbientBark(p, "shadows");
  }
}, 240);
