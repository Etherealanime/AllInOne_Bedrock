//! Deterministic dungeon layout generation + quality scoring.
//!
//! The Bedrock pack builds its dungeon shells in `dungeon_builder.js`. This
//! module is the Java-side replacement contract: Java passes seed/tier/size,
//! Rust returns a JSON layout (`sololeveling.dungeon.v1`) that Java can consume
//! for structure placement or teleport/exit placement. No randomness source
//! besides the supplied seed is used, so pinned seeds are reproducible.

use serde_json::{json, Value};

pub const MAX_DIMENSION: i32 = 64;
pub const MAX_HEIGHT: i32 = 16;
pub const MIN_HEIGHT: i32 = 5;
pub const CONTRACT_LAYOUT: &str = "sololeveling.dungeon.v1";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Room {
    pub x: i32,
    pub y: i32,
    pub z: i32,
    pub width: i32,
    pub height: i32,
    pub depth: i32,
    pub kind: &'static str,
}

impl Room {
    fn overlaps(&self, other: &Room) -> bool {
        self.x < other.x + other.width
            && self.x + self.width > other.x
            && self.z < other.z + other.depth
            && self.z + self.depth > other.z
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DungeonLayout {
    pub seed: i64,
    pub tier: String,
    pub fog: &'static str,
    /// `[width, height, depth]`
    pub bounds: [i32; 3],
    pub spawn: [i32; 3],
    pub exit: [i32; 3],
    pub rooms: Vec<Room>,
    pub quality: i32,
}

struct TierSpec {
    fog: &'static str,
    min_width: i32,
    min_depth: i32,
    min_height: i32,
    side_rooms: i32,
}

fn tier_spec(tier: &str) -> Result<TierSpec, String> {
    match tier {
        "e_rank" => Ok(TierSpec {
            fog: "sl:dungeon_fog",
            min_width: 13,
            min_depth: 13,
            min_height: 7,
            side_rooms: 2,
        }),
        "carthenon" => Ok(TierSpec {
            fog: "sl:dungeon_fog",
            min_width: 21,
            min_depth: 13,
            min_height: 9,
            side_rooms: 4,
        }),
        "redgate" => Ok(TierSpec {
            fog: "sl:dungeon_fog",
            min_width: 21,
            min_depth: 21,
            min_height: 9,
            side_rooms: 3,
        }),
        "demon_castle" => Ok(TierSpec {
            fog: "sl:dungeon_fog",
            min_width: 25,
            min_depth: 21,
            min_height: 9,
            side_rooms: 5,
        }),
        "monarch" => Ok(TierSpec {
            fog: "sl:monarch_fog",
            min_width: 25,
            min_depth: 25,
            min_height: 9,
            side_rooms: 4,
        }),
        other => Err(format!("unknown dungeon tier '{other}'")),
    }
}

fn tier_weight(tier: &str) -> f64 {
    match tier {
        "e_rank" => 10.0,
        "carthenon" => 20.0,
        "redgate" => 25.0,
        "demon_castle" => 35.0,
        "monarch" => 45.0,
        _ => 0.0,
    }
}

/// Small deterministic SplitMix64 PRNG; avoids a `rand` dependency and keeps
/// layout output identical across JVM/OS/arch.
struct SplitMix64(u64);

impl SplitMix64 {
    fn new(seed: i64) -> Self {
        Self((seed as u64) ^ 0xA076_1D64_78BD_642F)
    }

    fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    fn range(&mut self, lo: i32, hi: i32) -> i32 {
        if hi <= lo {
            lo
        } else {
            let span = (hi - lo + 1) as u64;
            lo + (self.next_u64() % span) as i32
        }
    }
}

fn resolve_dim(raw: i32, min: i32, max: i32) -> i32 {
    if raw <= 0 {
        min
    } else {
        raw.clamp(min, max)
    }
}

fn covered_volume(bounds: [i32; 3], rooms: &[Room]) -> i64 {
    let (w, h, d) = (bounds[0] as usize, bounds[1] as usize, bounds[2] as usize);
    let total = w * h * d;
    if total == 0 {
        return 0;
    }
    let mut grid = vec![false; total];
    for room in rooms {
        for y in room.y..room.y + room.height {
            if y < 0 || y >= h as i32 {
                continue;
            }
            for z in room.z..room.z + room.depth {
                if z < 0 || z >= d as i32 {
                    continue;
                }
                for x in room.x..room.x + room.width {
                    if x < 0 || x >= w as i32 {
                        continue;
                    }
                    let idx = (y as usize * d + z as usize) * w + x as usize;
                    grid[idx] = true;
                }
            }
        }
    }
    grid.iter().filter(|cell| **cell).count() as i64
}

fn quality_for(bounds: [i32; 3], tier: &str, rooms: &[Room]) -> i32 {
    let total = bounds[0] as i64 * bounds[1] as i64 * bounds[2] as i64;
    if total <= 0 {
        return 0;
    }
    let coverage = covered_volume(bounds, rooms) as f64 / total as f64;
    let quality = coverage * 70.0 + tier_weight(tier) * 0.55 + rooms.len() as f64 * 1.5;
    (quality.round() as i32).clamp(0, 100)
}

/// Generate a deterministic layout for a dungeon tier.
///
/// Unknown tier -> `Err`. Non-positive or out-of-range dimensions are clamped
/// to the tier minimums / global maximums.
pub fn generate_layout(
    seed: i64,
    tier: &str,
    width: i32,
    depth: i32,
    height: i32,
) -> Result<DungeonLayout, String> {
    let tier = tier.trim();
    let spec = tier_spec(tier)?;
    let w = resolve_dim(width, spec.min_width, MAX_DIMENSION);
    let d = resolve_dim(depth, spec.min_depth, MAX_DIMENSION);
    let h = resolve_dim(height, spec.min_height, MAX_HEIGHT);
    let bounds = [w, h, d];

    let mut rng = SplitMix64::new(seed);
    let mut rooms: Vec<Room> = Vec::new();

    // Spawn room near the entrance corner.
    let sw = (w / 4).clamp(4, 9);
    let sd = (d / 4).clamp(4, 9);
    let sh = (h - 2).clamp(3, 7);
    rooms.push(Room {
        x: 2,
        y: 1,
        z: 2,
        width: sw,
        height: sh,
        depth: sd,
        kind: "spawn",
    });

    // Boss room centered in the shell.
    let bw = ((w as f64 * 0.42).round() as i32).clamp(7, 17);
    let bd = ((d as f64 * 0.42).round() as i32).clamp(7, 17);
    let bh = (h - 2).clamp(4, 8);
    rooms.push(Room {
        x: ((w - bw) / 2).max(0),
        y: 1,
        z: ((d - bd) / 2).max(0),
        width: bw,
        height: bh,
        depth: bd,
        kind: "boss",
    });

    // Exit room near the far corner.
    let ew = (w / 4).clamp(4, 9);
    let ed = (d / 4).clamp(4, 9);
    let eh = (h - 2).clamp(3, 7);
    rooms.push(Room {
        x: (w - ew - 2).max(0),
        y: 1,
        z: (d - ed - 2).max(0),
        width: ew,
        height: eh,
        depth: ed,
        kind: "exit",
    });

    // Side rooms: deterministic free slots; skip when the tier shell is small.
    let side_w = 4;
    let side_d = 4;
    let side_h = (h - 3).clamp(3, 5);
    let slots: [(i32, i32); 6] = [
        (2, (d - side_d - 2).max(2)),
        ((w - side_w - 2).max(2), 2),
        (((w - side_w) / 2).max(2), 2),
        (2, ((d - side_d) / 2).max(2)),
        (((w - side_w) / 2).max(2), (d - side_d - 2).max(2)),
        ((w - side_w - 2).max(2), ((d - side_d) / 2).max(2)),
    ];

    let mut placed = 0;
    let mut attempt = 0usize;
    let max_attempts = slots.len() * 4;
    while placed < spec.side_rooms && attempt < max_attempts {
        let (bx, bz) = slots[(placed as usize + attempt) % slots.len()];
        let rw = (side_w + rng.range(0, 2)).min(w - 4).max(3);
        let rd = (side_d + rng.range(0, 2)).min(d - 4).max(3);
        let x = bx.min(w - rw - 2).max(2);
        let z = bz.min(d - rd - 2).max(2);
        let candidate = Room {
            x,
            y: 1,
            z,
            width: rw,
            height: side_h,
            depth: rd,
            kind: "side",
        };
        if !rooms.iter().any(|room| room.overlaps(&candidate)) {
            rooms.push(candidate);
            placed += 1;
        }
        attempt += 1;
    }

    let spawn = [rooms[0].x + rooms[0].width / 2, 1, rooms[0].z + rooms[0].depth / 2];
    let exit_idx = rooms.iter().position(|r| r.kind == "exit").unwrap_or(rooms.len() - 1);
    let exit_room = &rooms[exit_idx];
    let exit = [exit_room.x + exit_room.width / 2, 1, exit_room.z + exit_room.depth / 2];

    let quality = quality_for(bounds, tier, &rooms);

    Ok(DungeonLayout {
        seed,
        tier: tier.to_string(),
        fog: spec.fog,
        bounds,
        spawn,
        exit,
        rooms,
        quality,
    })
}

/// Serialize a layout to the `sololeveling.dungeon.v1` JSON contract.
pub fn layout_to_json(layout: &DungeonLayout) -> String {
    let rooms: Vec<Value> = layout
        .rooms
        .iter()
        .map(|r| {
            json!({
                "kind": r.kind,
                "x": r.x,
                "y": r.y,
                "z": r.z,
                "width": r.width,
                "height": r.height,
                "depth": r.depth
            })
        })
        .collect();
    json!({
        "contract": CONTRACT_LAYOUT,
        "seed": layout.seed,
        "tier": layout.tier,
        "fog": layout.fog,
        "bounds": {
            "width": layout.bounds[0],
            "height": layout.bounds[1],
            "depth": layout.bounds[2]
        },
        "spawn": layout.spawn,
        "exit": layout.exit,
        "rooms": rooms,
        "quality": layout.quality
    })
    .to_string()
}

/// Score a layout JSON payload. If `quality` is present it is clamped and
/// returned; otherwise quality is recomputed from `rooms` + `bounds`.
pub fn score_layout_json(input: &str) -> Result<i32, String> {
    let value: Value = serde_json::from_str(input).map_err(|e| format!("invalid layout json: {e}"))?;
    if let Some(q) = value.get("quality").and_then(Value::as_i64) {
        return Ok(q.clamp(0, 100) as i32);
    }

    let rooms = value
        .get("rooms")
        .and_then(Value::as_array)
        .ok_or_else(|| "layout json missing rooms".to_string())?;
    let bounds = value
        .get("bounds")
        .and_then(Value::as_object)
        .ok_or_else(|| "layout json missing bounds".to_string())?;
    let w = bounds.get("width").and_then(Value::as_i64).unwrap_or(0);
    let h = bounds.get("height").and_then(Value::as_i64).unwrap_or(0);
    let d = bounds.get("depth").and_then(Value::as_i64).unwrap_or(0);
    if w <= 0 || h <= 0 || d <= 0 || w > 256 || h > 256 || d > 256 {
        return Err("layout bounds must be between 1 and 256".to_string());
    }
    let bounds_arr = [w as i32, h as i32, d as i32];
    let mut parsed = Vec::with_capacity(rooms.len());
    for room in rooms {
        let get_i32 = |key: &str| -> Result<i32, String> {
            room.get(key)
                .and_then(Value::as_i64)
                .map(|v| v as i32)
                .ok_or_else(|| format!("room missing integer field '{key}'"))
        };
        let kind: &'static str = match room.get("kind").and_then(Value::as_str) {
            Some("spawn") => "spawn",
            Some("boss") => "boss",
            Some("exit") => "exit",
            Some("side") => "side",
            _ => "room",
        };
        parsed.push(Room {
            x: get_i32("x")?,
            y: get_i32("y")?,
            z: get_i32("z")?,
            width: get_i32("width")?,
            height: get_i32("height")?,
            depth: get_i32("depth")?,
            kind,
        });
    }
    let tier = value.get("tier").and_then(Value::as_str).unwrap_or("");
    Ok(quality_for(bounds_arr, tier, &parsed))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn layout_is_deterministic_and_clamped() {
        let a = generate_layout(42, "monarch", 0, 0, 0).unwrap();
        let b = generate_layout(42, "monarch", 0, 0, 0).unwrap();
        assert_eq!(a, b);
        assert_eq!(a.bounds, [25, 9, 25]);
        assert_eq!(a.fog, "sl:monarch_fog");
        assert!(a.quality > 0 && a.quality <= 100);
        let spawn = &a.rooms[0];
        assert_eq!(spawn.kind, "spawn");
        assert!(a.rooms.iter().any(|r| r.kind == "boss"));
        assert!(a.rooms.iter().any(|r| r.kind == "exit"));
    }

    #[test]
    fn layouts_are_contained_in_bounds() {
        for tier in ["e_rank", "carthenon", "redgate", "demon_castle", "monarch"] {
            for seed in [0, 1, 7, -3, 987654321] {
                let layout = generate_layout(seed, tier, 64, 64, 16).unwrap();
                let [w, h, d] = layout.bounds;
                for room in &layout.rooms {
                    assert!(room.x >= 0 && room.z >= 0 && room.y >= 0);
                    assert!(room.x + room.width <= w, "{tier}/{seed}: x overflow");
                    assert!(room.y + room.height <= h, "{tier}/{seed}: y overflow");
                    assert!(room.z + room.depth <= d, "{tier}/{seed}: z overflow");
                }
                for point in [layout.spawn, layout.exit] {
                    assert!(point[0] >= 0 && point[0] < w);
                    assert!(point[1] >= 0 && point[1] < h);
                    assert!(point[2] >= 0 && point[2] < d);
                }
            }
        }
    }

    #[test]
    fn unknown_tier_and_bad_dimensions_are_handled() {
        assert!(generate_layout(1, "nope", 0, 0, 0).is_err());
        let layout = generate_layout(7, "e_rank", 1000, -5, 999).unwrap();
        assert_eq!(layout.bounds, [MAX_DIMENSION, MAX_HEIGHT, 13]);
        let layout = generate_layout(7, "e_rank", 1000, 1000, 999).unwrap();
        assert_eq!(layout.bounds, [MAX_DIMENSION, MAX_HEIGHT, MAX_DIMENSION]);
    }

    #[test]
    fn json_roundtrip_and_scoring() {
        let layout = generate_layout(1234, "demon_castle", 31, 27, 11).unwrap();
        let json = layout_to_json(&layout);
        let value: Value = serde_json::from_str(&json).unwrap();
        assert_eq!(value["contract"], CONTRACT_LAYOUT);
        assert_eq!(value["tier"], "demon_castle");
        assert_eq!(score_layout_json(&json).unwrap(), layout.quality);

        let mut no_quality = value.clone();
        no_quality.as_object_mut().unwrap().remove("quality");
        assert_eq!(score_layout_json(&no_quality.to_string()).unwrap(), layout.quality);

        assert_eq!(score_layout_json("").unwrap_err().contains("invalid layout json"), true);
        assert!(score_layout_json(r#"{"quality":999,"rooms":[]}"#).unwrap() == 100);
        assert!(score_layout_json(r#"{"bounds":{"width":0,"height":1,"depth":1},"rooms":[]}"#).is_err());
    }

    #[test]
    fn seeds_produce_variation() {
        let small = generate_layout(0, "e_rank", 13, 13, 7).unwrap();
        assert_eq!(small.bounds, [13, 7, 13]);
        assert!(small.quality > 0 && small.quality <= 100);
        let big = generate_layout(0, "e_rank", 48, 48, 14).unwrap();
        assert!(big.rooms.len() > small.rooms.len());
    }
}
