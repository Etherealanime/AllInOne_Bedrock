//! Off-game validators for the Solo Leveling Bedrock packs.
//!
//! All checks are pure/inspect-only and never touch the packs:
//! * `audit_manifest_bytes` — UTF-8/BOM, JSON, mojibake and Bedrock v2 schema.
//! * `audit_lang_bytes` — UTF-8/BOM, mojibake, syntax, duplicates, required +
//!   expected translation keys (`item.*`, `tile.*.name`, `entity.*.name`).
//! * `audit_png_bytes` / `audit_png_dir` — PNG signature/IHDR integrity and a
//!   report of sub-1 KB PNGs (informational).
//! * `audit_text_tree` — BOM / UTF-8 / mojibake scan over a pack directory.
//! * `audit_reference_map` — Pinterest reference-log coverage + link checks.
//!
//! Every report is a JSON object under the shared `sololeveling.validator.v1`
//! contract: `{ contract, ok, errors, warnings, details }`.

use serde_json::{json, Value};
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

pub const VALIDATOR_CONTRACT: &str = "sololeveling.validator.v1";
pub const SUB_1KB_THRESHOLD: usize = 1024;
/// Markers of UTF-8 text that was decoded as Latin-1/CP1252 somewhere upstream.
pub const MOJIBAKE_MARKERS: [&str; 5] = ["Ã", "Â", "â€", "ðŸ", "\u{FFFD}"];
pub const TEXT_EXTENSIONS: [&str; 6] = ["json", "lang", "js", "mcfunction", "txt", "md"];
pub const REQUIRED_LANG_KEYS: [&str; 2] = ["pack.name", "pack.description"];

fn report(errors: Vec<String>, warnings: Vec<String>, details: Value) -> Value {
    json!({
        "contract": VALIDATOR_CONTRACT,
        "ok": errors.is_empty(),
        "errors": errors,
        "warnings": warnings,
        "details": details,
    })
}

/// `true` when a report has no errors.
pub fn is_ok(report: &Value) -> bool {
    report.get("ok").and_then(Value::as_bool).unwrap_or(false)
}

/// Extract the error list from a report (empty when missing/malformed).
pub fn errors_of(report: &Value) -> Vec<String> {
    report
        .get("errors")
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .filter_map(Value::as_str)
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default()
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

pub fn has_utf8_bom(bytes: &[u8]) -> bool {
    bytes.starts_with(&[0xEF, 0xBB, 0xBF])
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MojibakeHit {
    pub line: usize,
    pub column: usize,
    pub marker: String,
}

/// Find mojibake marker occurrences (1-based line / char column, first hit
/// per marker per line).
pub fn find_mojibake(text: &str) -> Vec<MojibakeHit> {
    let mut hits = Vec::new();
    for (idx, line) in text.lines().enumerate() {
        for marker in MOJIBAKE_MARKERS {
            if let Some(byte_col) = line.find(marker) {
                hits.push(MojibakeHit {
                    line: idx + 1,
                    column: line[..byte_col].chars().count() + 1,
                    marker: marker.to_string(),
                });
            }
        }
    }
    hits
}

// ---------------------------------------------------------------------------
// Manifest audit
// ---------------------------------------------------------------------------

fn is_uuid(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 36 {
        return false;
    }
    for (idx, byte) in bytes.iter().enumerate() {
        if matches!(idx, 8 | 13 | 18 | 23) {
            if *byte != b'-' {
                return false;
            }
        } else if !byte.is_ascii_hexdigit() {
            return false;
        }
    }
    true
}

fn require_non_empty_string(
    obj: &serde_json::Map<String, Value>,
    key: &str,
    path: &str,
    errors: &mut Vec<String>,
) -> Option<String> {
    match obj.get(key) {
        Some(Value::String(text)) if !text.trim().is_empty() => Some(text.clone()),
        Some(Value::String(_)) => {
            errors.push(format!("{path}{key} must not be empty"));
            None
        }
        Some(_) => {
            errors.push(format!("{path}{key} must be a string"));
            None
        }
        None => {
            errors.push(format!("missing {path}{key}"));
            None
        }
    }
}

fn require_uuid(
    obj: &serde_json::Map<String, Value>,
    key: &str,
    path: &str,
    errors: &mut Vec<String>,
) -> Option<String> {
    let value = require_non_empty_string(obj, key, path, errors)?;
    if !is_uuid(&value) {
        errors.push(format!(
            "{path}{key} is not a valid UUID (expected 8-4-4-4-12 hex): {value}"
        ));
    }
    Some(value)
}

fn require_version_array(
    obj: &serde_json::Map<String, Value>,
    key: &str,
    path: &str,
    min_len: usize,
    errors: &mut Vec<String>,
) -> Option<Vec<i64>> {
    match obj.get(key) {
        Some(Value::Array(items)) => {
            if items.len() < min_len {
                errors.push(format!(
                    "{path}{key} needs at least {min_len} version numbers"
                ));
            }
            let mut out = Vec::with_capacity(items.len());
            for (idx, item) in items.iter().enumerate() {
                match item.as_i64() {
                    Some(number) if number >= 0 => out.push(number),
                    _ => errors.push(format!(
                        "{path}{key}[{idx}] must be a non-negative integer"
                    )),
                }
            }
            Some(out)
        }
        Some(_) => {
            errors.push(format!("{path}{key} must be an array of integers"));
            None
        }
        None => {
            errors.push(format!("missing {path}{key}"));
            None
        }
    }
}

/// Audit Bedrock `manifest.json` bytes: clean UTF-8 without BOM, no mojibake,
/// valid JSON and the required v2 header/modules/dependencies shape.
pub fn audit_manifest_bytes(bytes: &[u8]) -> Value {
    let mut errors: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();
    let bom = has_utf8_bom(bytes);
    if bom {
        errors.push("UTF-8 BOM present; manifest must be clean UTF-8 without BOM".to_string());
    }
    let body = if bom { &bytes[3..] } else { bytes };
    let text = match std::str::from_utf8(body) {
        Ok(text) => text,
        Err(err) => {
            let offset = err.valid_up_to() + if bom { 3 } else { 0 };
            errors.push(format!("invalid UTF-8 at byte offset {offset}"));
            return report(
                errors,
                warnings,
                json!({"kind": "manifest", "bom": bom, "error_count": 1}),
            );
        }
    };

    for hit in find_mojibake(text) {
        errors.push(format!(
            "mojibake marker '{}' on line {} col {}",
            hit.marker, hit.line, hit.column
        ));
    }

    let parsed: Value = match serde_json::from_str(text) {
        Ok(value) => value,
        Err(err) => {
            errors.push(format!("invalid JSON: {err}"));
            return report(
                errors,
                warnings,
                json!({"kind": "manifest", "bom": bom}),
            );
        }
    };

    let Some(root) = parsed.as_object() else {
        errors.push("manifest root must be a JSON object".to_string());
        return report(
            errors,
            warnings,
            json!({"kind": "manifest", "bom": bom}),
        );
    };

    match root.get("format_version") {
        Some(Value::Number(number)) if number.as_f64().map(|v| v > 0.0).unwrap_or(false) => {}
        Some(_) => errors.push("format_version must be a positive number".to_string()),
        None => errors.push("missing format_version".to_string()),
    }

    let mut header_name: Option<String> = None;
    match root.get("header") {
        Some(Value::Object(header)) => {
            header_name = require_non_empty_string(header, "name", "header.", &mut errors);
            require_non_empty_string(header, "description", "header.", &mut errors);
            require_uuid(header, "uuid", "header.", &mut errors);
            require_version_array(header, "version", "header.", 3, &mut errors);
            require_version_array(header, "min_engine_version", "header.", 2, &mut errors);
        }
        Some(_) => errors.push("header must be an object".to_string()),
        None => errors.push("missing header".to_string()),
    }

    let mut module_types: Vec<String> = Vec::new();
    let mut module_count = 0usize;
    match root.get("modules") {
        Some(Value::Array(modules)) if !modules.is_empty() => {
            module_count = modules.len();
            for (idx, module) in modules.iter().enumerate() {
                let path = format!("modules[{idx}].");
                match module.as_object() {
                    Some(obj) => {
                        if let Some(kind) = require_non_empty_string(obj, "type", &path, &mut errors) {
                            module_types.push(kind);
                        }
                        require_non_empty_string(obj, "description", &path, &mut errors);
                        require_uuid(obj, "uuid", &path, &mut errors);
                        require_version_array(obj, "version", &path, 3, &mut errors);
                    }
                    None => errors.push(format!("modules[{idx}] must be an object")),
                }
            }
        }
        Some(Value::Array(_)) => errors.push("modules must not be empty".to_string()),
        Some(_) => errors.push("modules must be an array".to_string()),
        None => errors.push("missing modules".to_string()),
    }

    match root.get("dependencies") {
        Some(Value::Array(dependencies)) => {
            for (idx, dependency) in dependencies.iter().enumerate() {
                let path = format!("dependencies[{idx}].");
                match dependency.as_object() {
                    Some(obj) => {
                        // Bedrock allows two dependency shapes:
                        //  * pack dependency: {"uuid": "<uuid>", "version": [1, 3, 0]}
                        //  * script module:   {"module_name": "@minecraft/server", "version": "1.13.0"}
                        if obj.contains_key("module_name") {
                            require_non_empty_string(obj, "module_name", &path, &mut errors);
                            match obj.get("version") {
                                Some(Value::String(version)) if !version.trim().is_empty() => {}
                                Some(Value::String(_)) => errors.push(format!(
                                    "{path}version must not be empty for a script module dependency"
                                )),
                                Some(Value::Array(_)) => {
                                    require_version_array(obj, "version", &path, 1, &mut errors);
                                }
                                Some(_) => errors.push(format!(
                                    "{path}version must be a version string or version array"
                                )),
                                None => errors.push(format!("missing {path}version")),
                            }
                        } else {
                            require_uuid(obj, "uuid", &path, &mut errors);
                            require_version_array(obj, "version", &path, 1, &mut errors);
                        }
                    }
                    None => errors.push(format!("dependencies[{idx}] must be an object")),
                }
            }
        }
        Some(_) => errors.push("dependencies must be an array".to_string()),
        None => {}
    }

    match root.get("metadata") {
        Some(Value::Object(metadata)) => {
            if let Some(authors) = metadata.get("authors") {
                let valid = authors
                    .as_array()
                    .map(|list| {
                        !list.is_empty() && list.iter().all(|author| author.is_string())
                    })
                    .unwrap_or(false);
                if !valid {
                    errors.push("metadata.authors must be a non-empty array of strings".to_string());
                }
            }
            if let Some(license) = metadata.get("license") {
                if !license.is_string() {
                    errors.push("metadata.license must be a string".to_string());
                }
            }
        }
        Some(_) => errors.push("metadata must be an object".to_string()),
        None => {}
    }

    // Manifest-level affordance: a dependency list is optional, but a warning
    // keeps single-pack manifests honest.
    if !root.contains_key("dependencies") {
        warnings.push("no dependencies declared".to_string());
    }

    let ok = errors.is_empty();
    let details = json!({
        "kind": "manifest",
        "bom": bom,
        "ok": ok,
        "format_version": parsed.get("format_version").cloned().unwrap_or(Value::Null),
        "header_name": header_name,
        "module_count": module_count,
        "module_types": module_types,
        "error_count": errors.len(),
    });
    report(errors, warnings, details)
}

// ---------------------------------------------------------------------------
// en_US.lang audit
// ---------------------------------------------------------------------------

/// Audit `texts/en_US.lang` bytes. `expected_keys` is the key set derived from
/// the BP definitions (see `collect_expected_lang_keys`); pass `&[]` for a
/// structural check only.
pub fn audit_lang_bytes(bytes: &[u8], expected_keys: &[String]) -> Value {
    let mut errors: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();
    let bom = has_utf8_bom(bytes);
    if bom {
        errors.push("UTF-8 BOM present; en_US.lang must be clean UTF-8 without BOM".to_string());
    }
    let body = if bom { &bytes[3..] } else { bytes };
    let text = match std::str::from_utf8(body) {
        Ok(text) => text,
        Err(err) => {
            let offset = err.valid_up_to() + if bom { 3 } else { 0 };
            errors.push(format!("invalid UTF-8 at byte offset {offset}"));
            return report(
                errors,
                warnings,
                json!({"kind": "lang", "bom": bom, "error_count": 1}),
            );
        }
    };

    for hit in find_mojibake(text) {
        errors.push(format!(
            "mojibake marker '{}' on line {} col {}",
            hit.marker, hit.line, hit.column
        ));
    }

    let mut keys: BTreeSet<String> = BTreeSet::new();
    let mut duplicates: Vec<String> = Vec::new();
    let mut entry_count = 0usize;
    for (idx, raw_line) in text.lines().enumerate() {
        let line_no = idx + 1;
        let line = raw_line.trim_end_matches('\r');
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let Some(eq) = line.find('=') else {
            errors.push(format!("line {line_no}: missing '=' separator"));
            continue;
        };
        let key = line[..eq].trim();
        let value = line[eq + 1..].trim();
        if key.is_empty() {
            errors.push(format!("line {line_no}: empty translation key"));
            continue;
        }
        if value.is_empty() {
            errors.push(format!(
                "line {line_no}: empty translation value for '{key}'"
            ));
        }
        if !keys.insert(key.to_string()) {
            duplicates.push(key.to_string());
            errors.push(format!("line {line_no}: duplicate key '{key}'"));
        }
        entry_count += 1;
    }

    for required in REQUIRED_LANG_KEYS {
        if !keys.contains(required) {
            errors.push(format!("missing required key '{required}'"));
        }
    }

    let mut missing_expected: Vec<String> = Vec::new();
    for key in expected_keys {
        if !keys.contains(key) {
            missing_expected.push(key.clone());
            errors.push(format!("missing translation key '{key}'"));
        }
    }

    let expected_set: BTreeSet<&str> = expected_keys.iter().map(String::as_str).collect();
    let unreferenced: Vec<String> = keys
        .iter()
        .filter(|key| {
            !REQUIRED_LANG_KEYS.contains(&key.as_str()) && !expected_set.contains(key.as_str())
        })
        .cloned()
        .collect();
    if !unreferenced.is_empty() {
        warnings.push(format!(
            "{} translation keys have no matching BP definition",
            unreferenced.len()
        ));
    }

    let ok = errors.is_empty();
    let details = json!({
        "kind": "lang",
        "bom": bom,
        "ok": ok,
        "entry_count": entry_count,
        "key_count": keys.len(),
        "duplicates": duplicates,
        "missing_expected": missing_expected,
        "expected_count": expected_keys.len(),
        "unreferenced": unreferenced,
        "error_count": errors.len(),
    });
    report(errors, warnings, details)
}

/// Build the expected `en_US.lang` key list from BP item/block/entity JSON.
///
/// * items: `item.<identifier>`
/// * blocks: `tile.<identifier>.name`
/// * entities: `entity.<identifier>.name`
pub fn collect_expected_lang_keys(bp_root: &Path) -> Result<Vec<String>, String> {
    fn read_identifier(path: &Path, wrapper: &str) -> Result<String, String> {
        let text = fs::read_to_string(path).map_err(|err| format!("{}: {err}", path.display()))?;
        let value: Value = serde_json::from_str(&text)
            .map_err(|err| format!("{}: invalid JSON: {err}", path.display()))?;
        value
            .get(wrapper)
            .and_then(|section| section.get("description"))
            .and_then(|description| description.get("identifier"))
            .and_then(Value::as_str)
            .map(str::to_string)
            .ok_or_else(|| {
                format!(
                    "{}: missing {wrapper}.description.identifier",
                    path.display()
                )
            })
    }

    let mut keys: BTreeSet<String> = BTreeSet::new();
    for (subdir, wrapper, template) in [
        ("items", "minecraft:item", "item.{id}"),
        ("blocks", "minecraft:block", "tile.{id}.name"),
        ("entities", "minecraft:entity", "entity.{id}.name"),
    ] {
        let dir = bp_root.join(subdir);
        let mut files: Vec<PathBuf> = fs::read_dir(&dir)
            .map_err(|err| format!("{}: {err}", dir.display()))?
            .filter_map(|entry| entry.ok().map(|entry| entry.path()))
            .filter(|path| path.extension().and_then(|ext| ext.to_str()) == Some("json"))
            .collect();
        files.sort();
        for path in files {
            let identifier = read_identifier(&path, wrapper)?;
            keys.insert(template.replace("{id}", &identifier));
        }
    }
    Ok(keys.into_iter().collect())
}

// ---------------------------------------------------------------------------
// PNG audit
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PngMeta {
    pub width: u32,
    pub height: u32,
    pub bytes: usize,
    pub sub_1kb: bool,
}

/// Validate a PNG signature + IHDR header and return dimensions/size flags.
/// A file under 1 KB is reported (`sub_1kb = true`) but is not an error.
pub fn audit_png_bytes(bytes: &[u8]) -> Result<PngMeta, String> {
    const SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
    if bytes.len() < 33 {
        return Err(format!(
            "truncated PNG ({} bytes, need at least 33)",
            bytes.len()
        ));
    }
    if bytes[..8] != SIGNATURE {
        return Err("bad PNG signature".to_string());
    }
    let chunk_len = u32::from_be_bytes([bytes[8], bytes[9], bytes[10], bytes[11]]);
    if chunk_len != 13 {
        return Err(format!(
            "first chunk length is {chunk_len}, expected 13 (IHDR)"
        ));
    }
    if &bytes[12..16] != b"IHDR" {
        return Err("first chunk is not IHDR".to_string());
    }
    let width = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
    let height = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
    if width == 0 || height == 0 {
        return Err(format!("invalid PNG dimensions {width}x{height}"));
    }
    if width > 16384 || height > 16384 {
        return Err(format!("PNG dimensions {width}x{height} exceed 16384"));
    }
    Ok(PngMeta {
        width,
        height,
        bytes: bytes.len(),
        sub_1kb: bytes.len() < SUB_1KB_THRESHOLD,
    })
}

fn walk_files(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(read_dir) = fs::read_dir(dir) else {
        return;
    };
    let mut entries: Vec<PathBuf> = read_dir
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .collect();
    entries.sort();
    for path in entries {
        if path.is_dir() {
            walk_files(&path, out);
        } else if path.is_file() {
            out.push(path);
        }
    }
}

fn rel_path(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('\\', "/")
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PngFileInfo {
    pub path: String,
    pub width: u32,
    pub height: u32,
    pub bytes: usize,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PngDirReport {
    pub root: String,
    pub scanned: usize,
    pub total_bytes: usize,
    pub sub_1kb: Vec<PngFileInfo>,
    pub invalid: Vec<(String, String)>,
}

impl PngDirReport {
    pub fn ok(&self) -> bool {
        self.invalid.is_empty()
    }

    pub fn to_json(&self) -> String {
        let sub: Vec<Value> = self
            .sub_1kb
            .iter()
            .map(|info| {
                json!({
                    "path": info.path,
                    "width": info.width,
                    "height": info.height,
                    "bytes": info.bytes
                })
            })
            .collect();
        let invalid: Vec<Value> = self
            .invalid
            .iter()
            .map(|(path, error)| json!({"path": path, "error": error}))
            .collect();
        json!({
            "contract": VALIDATOR_CONTRACT,
            "ok": self.invalid.is_empty(),
            "details": {
                "kind": "png-report",
                "root": self.root,
                "scanned": self.scanned,
                "total_bytes": self.total_bytes,
                "sub_1kb_count": self.sub_1kb.len(),
                "sub_1kb_threshold": SUB_1KB_THRESHOLD,
                "sub_1kb": sub,
                "invalid": invalid
            }
        })
        .to_string()
    }
}

/// Walk `root` for `.png` files, validate each header, and report every file
/// below `SUB_1KB_THRESHOLD` bytes (informational) plus invalid PNGs.
pub fn audit_png_dir(root: &Path) -> PngDirReport {
    let mut report = PngDirReport {
        root: root.to_string_lossy().to_string(),
        scanned: 0,
        total_bytes: 0,
        sub_1kb: Vec::new(),
        invalid: Vec::new(),
    };
    if !root.is_dir() {
        report
            .invalid
            .push((root.to_string_lossy().to_string(), "not a directory".to_string()));
        return report;
    }
    let mut files: Vec<PathBuf> = Vec::new();
    walk_files(root, &mut files);
    for path in files {
        let is_png = path
            .extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| ext.eq_ignore_ascii_case("png"))
            .unwrap_or(false);
        if !is_png {
            continue;
        }
        report.scanned += 1;
        let rel = rel_path(root, &path);
        match fs::read(&path) {
            Ok(bytes) => match audit_png_bytes(&bytes) {
                Ok(meta) => {
                    report.total_bytes += meta.bytes;
                    if meta.sub_1kb {
                        report.sub_1kb.push(PngFileInfo {
                            path: rel,
                            width: meta.width,
                            height: meta.height,
                            bytes: meta.bytes,
                        });
                    }
                }
                Err(err) => report.invalid.push((rel, err)),
            },
            Err(err) => report.invalid.push((rel, format!("unreadable: {err}"))),
        }
    }
    report
}

// ---------------------------------------------------------------------------
// Pack text scan
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TextFinding {
    pub path: String,
    pub issue: String,
}

/// Scan text files under `root` (by extension) for BOM, invalid UTF-8 and
/// mojibake. Returns `(scanned_file_count, findings)`.
pub fn audit_text_tree(root: &Path, extensions: &[&str]) -> (usize, Vec<TextFinding>) {
    let exts: Vec<String> = extensions
        .iter()
        .map(|ext| ext.trim_start_matches('.').to_ascii_lowercase())
        .collect();
    let mut files: Vec<PathBuf> = Vec::new();
    walk_files(root, &mut files);
    let mut scanned = 0usize;
    let mut findings: Vec<TextFinding> = Vec::new();
    for path in files {
        let ext = path
            .extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| ext.to_ascii_lowercase())
            .unwrap_or_default();
        if !exts.iter().any(|wanted| *wanted == ext) {
            continue;
        }
        scanned += 1;
        let rel = rel_path(root, &path);
        let bytes = match fs::read(&path) {
            Ok(bytes) => bytes,
            Err(err) => {
                findings.push(TextFinding {
                    path: rel,
                    issue: format!("unreadable: {err}"),
                });
                continue;
            }
        };
        let bom = has_utf8_bom(&bytes);
        if bom {
            findings.push(TextFinding {
                path: rel.clone(),
                issue: "UTF-8 BOM present".to_string(),
            });
        }
        let body = if bom { &bytes[3..] } else { &bytes[..] };
        match std::str::from_utf8(body) {
            Ok(text) => {
                let mut markers: Vec<String> = Vec::new();
                for hit in find_mojibake(text) {
                    let tag = format!("'{}'@{}:{}", hit.marker, hit.line, hit.column);
                    if !markers.contains(&tag) {
                        markers.push(tag);
                    }
                }
                if !markers.is_empty() {
                    findings.push(TextFinding {
                        path: rel,
                        issue: format!("mojibake markers: {}", markers.join(", ")),
                    });
                }
            }
            Err(err) => findings.push(TextFinding {
                path: rel,
                issue: format!(
                    "invalid UTF-8 at byte {} (body)",
                    err.valid_up_to()
                ),
            }),
        }
    }
    (scanned, findings)
}

// ---------------------------------------------------------------------------
// Pinterest reference-pack audit
// ---------------------------------------------------------------------------

/// Audit `assets/pinterest_refs/asset_map.json` (+ optional `queries.json`).
///
/// `asset_exists` resolves an asset path relative to `SoloLeveling_RP/`.
pub fn audit_reference_map(
    map_text: &str,
    queries_text: Option<&str>,
    asset_exists: impl Fn(&str) -> bool,
) -> Value {
    let mut errors: Vec<String> = Vec::new();
    let warnings: Vec<String> = Vec::new();

    for hit in find_mojibake(map_text) {
        errors.push(format!(
            "asset_map.json: mojibake marker '{}' on line {} col {}",
            hit.marker, hit.line, hit.column
        ));
    }

    let parsed: Value = match serde_json::from_str(map_text) {
        Ok(value) => value,
        Err(err) => {
            errors.push(format!("asset_map.json invalid JSON: {err}"));
            return report(
                errors,
                warnings,
                json!({"kind": "pinterest_refs", "error_count": 1}),
            );
        }
    };
    let Some(assets) = parsed.get("assets").and_then(Value::as_array) else {
        errors.push("asset_map.json missing assets array".to_string());
        return report(
            errors,
            warnings,
            json!({"kind": "pinterest_refs", "error_count": 1}),
        );
    };

    let mut seen: BTreeSet<String> = BTreeSet::new();
    let mut mapped = 0usize;
    let mut stubs = 0usize;
    let mut pin_refs = 0usize;
    let mut sub_1kb_reported = 0usize;

    for (idx, entry) in assets.iter().enumerate() {
        let Some(obj) = entry.as_object() else {
            errors.push(format!("assets[{idx}] must be an object"));
            continue;
        };
        let Some(asset) = obj
            .get("asset")
            .and_then(Value::as_str)
            .filter(|asset| !asset.is_empty())
        else {
            errors.push(format!("assets[{idx}] missing asset path"));
            continue;
        };
        if asset.contains("..") || asset.starts_with('/') || asset.contains('\\') {
            errors.push(format!("{asset}: unsafe asset path"));
        }
        if !seen.insert(asset.to_string()) {
            errors.push(format!("{asset}: duplicate asset entry"));
        }
        if !asset_exists(asset) {
            errors.push(format!("{asset}: file not found under SoloLeveling_RP"));
        }
        if obj.get("sub_1kb").and_then(Value::as_bool) == Some(true) {
            sub_1kb_reported += 1;
        }
        match obj.get("status").and_then(Value::as_str) {
            Some("mapped") => {
                mapped += 1;
                let pins = obj.get("pins").and_then(Value::as_array);
                match pins {
                    Some(list) if !list.is_empty() => {
                        for (pin_idx, pin) in list.iter().enumerate() {
                            let Some(pin_obj) = pin.as_object() else {
                                errors.push(format!("{asset}: pins[{pin_idx}] must be an object"));
                                continue;
                            };
                            for key in ["query_slug", "query", "pin_id", "url", "element_taken"] {
                                let present = pin_obj
                                    .get(key)
                                    .and_then(Value::as_str)
                                    .map(str::trim)
                                    .filter(|text| !text.is_empty())
                                    .is_some();
                                if !present {
                                    errors.push(format!(
                                        "{asset}: pins[{pin_idx}] missing {key}"
                                    ));
                                }
                            }
                            if let Some(url) = pin_obj.get("url").and_then(Value::as_str) {
                                if !url.starts_with("https://www.pinterest.com/pin/") {
                                    errors.push(format!(
                                        "{asset}: pins[{pin_idx}] bad Pinterest URL '{url}'"
                                    ));
                                }
                            }
                            let pin_number_ok = pin_obj
                                .get("pin_number")
                                .and_then(Value::as_i64)
                                .map(|number| number >= 1)
                                .unwrap_or(false);
                            if !pin_number_ok {
                                errors.push(format!(
                                    "{asset}: pins[{pin_idx}] missing positive pin_number"
                                ));
                            }
                            pin_refs += 1;
                        }
                    }
                    Some(_) => errors.push(format!("{asset}: mapped entry has no pins")),
                    None => errors.push(format!("{asset}: mapped entry missing pins")),
                }
            }
            Some("stub") => {
                stubs += 1;
                let carries_pins = obj
                    .get("pins")
                    .and_then(Value::as_array)
                    .map(|pins| !pins.is_empty())
                    .unwrap_or(false);
                if carries_pins {
                    errors.push(format!("{asset}: stub entry must not carry mapped pins"));
                }
                let has_query = obj
                    .get("suggested_query")
                    .and_then(Value::as_str)
                    .map(str::trim)
                    .filter(|query| !query.is_empty())
                    .is_some();
                if !has_query {
                    errors.push(format!("{asset}: stub missing suggested_query"));
                }
            }
            other => errors.push(format!("{asset}: invalid status {other:?}")),
        }
    }

    let mut query_count = 0usize;
    let mut declared_queries = 0usize;
    if let Some(text) = queries_text {
        if has_utf8_bom(text.as_bytes()) {
            errors.push("queries.json: UTF-8 BOM present".to_string());
        }
        for hit in find_mojibake(text) {
            errors.push(format!(
                "queries.json: mojibake marker '{}' on line {} col {}",
                hit.marker, hit.line, hit.column
            ));
        }
        match serde_json::from_str::<Value>(text) {
            Ok(value) => {
                query_count = value
                    .get("queries")
                    .and_then(Value::as_array)
                    .map(Vec::len)
                    .unwrap_or(0);
                declared_queries = value
                    .get("total_queries")
                    .and_then(Value::as_u64)
                    .map(|count| count as usize)
                    .unwrap_or(query_count);
                if query_count == 0 {
                    errors.push("queries.json lists no queries".to_string());
                }
                if query_count != declared_queries {
                    errors.push(format!(
                        "queries.json lists {query_count} queries but declares {declared_queries}"
                    ));
                }
            }
            Err(err) => errors.push(format!("queries.json invalid JSON: {err}")),
        }
    }

    let details = json!({
        "kind": "pinterest_refs",
        "asset_count": assets.len(),
        "mapped": mapped,
        "stubs": stubs,
        "pin_refs": pin_refs,
        "sub_1kb_reported": sub_1kb_reported,
        "queries": query_count,
        "declared_queries": declared_queries,
        "error_count": errors.len(),
    });
    report(errors, warnings, details)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = std::env::temp_dir().join(format!(
            "sl_validator_test_{}_{}_{}",
            name,
            std::process::id(),
            nanos
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn valid_manifest() -> String {
        concat!(
            r#"{"format_version":2,"header":{"name":"Solo Leveling","description":"Test pack","#,
            r#""uuid":"6fd761ac-6821-4c57-a661-80cb162c8f6a","version":[1,3,0],"min_engine_version":[1,21,50]},"#,
            r#""modules":[{"description":"Resources","type":"resources","#,
            r#""uuid":"3c5b64a4-4f45-4cb9-938d-d6a67891af05","version":[1,3,0]}],"#,
            r#""dependencies":[{"uuid":"4b2f4b4e-0000-4000-8000-000000000001","version":[1,3,0]}],"#,
            r#""metadata":{"authors":["Etherealanime"],"license":"MIT"}}"#
        )
        .to_string()
    }

    fn fake_png(width: u32, height: u32, total_len: usize) -> Vec<u8> {
        let mut bytes = vec![0u8; total_len.max(33)];
        bytes[..8].copy_from_slice(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]);
        bytes[8..12].copy_from_slice(&13u32.to_be_bytes());
        bytes[12..16].copy_from_slice(b"IHDR");
        bytes[16..20].copy_from_slice(&width.to_be_bytes());
        bytes[20..24].copy_from_slice(&height.to_be_bytes());
        bytes[24..29].copy_from_slice(&[8, 6, 0, 0, 0]);
        bytes
    }

    #[test]
    fn manifest_accepts_clean_bedrock_manifest() {
        let report = audit_manifest_bytes(valid_manifest().as_bytes());
        assert!(is_ok(&report), "unexpected errors: {:?}", errors_of(&report));
        assert!(errors_of(&report).is_empty());
        assert_eq!(report["details"]["module_count"], 1);
        assert_eq!(report["details"]["module_types"][0], "resources");
        assert_eq!(report["details"]["header_name"], "Solo Leveling");
    }

    #[test]
    fn manifest_rejects_bom_mojibake_and_bad_utf8() {
        let mut with_bom = vec![0xEF, 0xBB, 0xBF];
        with_bom.extend_from_slice(valid_manifest().as_bytes());
        let report = audit_manifest_bytes(&with_bom);
        assert!(!is_ok(&report));
        assert!(errors_of(&report).iter().any(|e| e.contains("BOM")));

        let mojibake = valid_manifest().replace("Test pack", "Test pack â€” leveling");
        let report = audit_manifest_bytes(mojibake.as_bytes());
        assert!(!is_ok(&report));
        assert!(errors_of(&report).iter().any(|e| e.contains("mojibake")));

        let mut bad_utf8 = valid_manifest().into_bytes();
        bad_utf8.push(0xFF);
        let report = audit_manifest_bytes(&bad_utf8);
        assert!(!is_ok(&report));
        assert!(errors_of(&report).iter().any(|e| e.contains("invalid UTF-8")));
    }

    #[test]
    fn manifest_accepts_script_module_dependencies() {
        let manifest = concat!(
            r#"{"format_version":2,"header":{"name":"Solo Leveling","description":"Test pack","#,
            r#""uuid":"ea9db2f4-0664-4e1f-acc4-f33700d85b6e","version":[1,3,0],"min_engine_version":[1,21,50]},"#,
            r#""modules":[{"description":"Scripts","type":"script","language":"javascript","#,
            r#""uuid":"5c448a59-c9dd-43a4-b99f-3056af0b46d4","version":[1,3,0]}],"#,
            r#""dependencies":[{"module_name":"@minecraft/server","version":"1.13.0"},"#,
            r#"{"module_name":"@minecraft/server-ui","version":"1.3.0"},{"module_name":"","version":""}]}"#
        );
        let report = audit_manifest_bytes(manifest.as_bytes());
        assert!(!is_ok(&report));
        let errors = errors_of(&report);
        assert!(errors.iter().any(|e| e.contains("dependencies[2].module_name")));
        assert!(errors.iter().any(|e| e.contains("dependencies[2].version")));
        assert!(
            !errors.iter().any(|e| e.contains("dependencies[0]") || e.contains("dependencies[1]")),
            "valid script module deps should pass: {errors:?}"
        );

        let valid = manifest.replace(r#",{"module_name":"","version":""}"#, "");
        let report = audit_manifest_bytes(valid.as_bytes());
        assert!(is_ok(&report), "{:?}", errors_of(&report));
    }

    #[test]
    fn manifest_rejects_missing_and_malformed_fields() {
        let report = audit_manifest_bytes(b"{}");
        assert!(!is_ok(&report));
        let errors = errors_of(&report);
        for needle in ["missing format_version", "missing header", "missing modules"] {
            assert!(errors.iter().any(|e| e.contains(needle)), "missing {needle} in {errors:?}");
        }

        let bad = concat!(
            r#"{"format_version":2,"header":{"name":"Pack","description":"d","uuid":"not-a-uuid","#,
            r#""version":[1],"min_engine_version":[1]},"modules":[],"#,
            r#""dependencies":[{"uuid":"nope","version":[]}],"metadata":{"authors":[]}}"#
        );
        let report = audit_manifest_bytes(bad.as_bytes());
        assert!(!is_ok(&report));
        let errors = errors_of(&report);
        assert!(errors.iter().any(|e| e.contains("header.uuid is not a valid UUID")));
        assert!(errors.iter().any(|e| e.contains("header.version needs at least 3")));
        assert!(errors.iter().any(|e| e.contains("modules must not be empty")));
        assert!(errors.iter().any(|e| e.contains("dependencies[0].uuid is not a valid UUID")));
        assert!(errors.iter().any(|e| e.contains("metadata.authors")));

        let report = audit_manifest_bytes(b"{ not json");
        assert!(errors_of(&report).iter().any(|e| e.contains("invalid JSON")));
    }

    #[test]
    fn lang_accepts_clean_file_and_reports_missing_expected() {
        let lang = "## header\npack.name=Pack\npack.description=Desc\nitem.sl:x=X\n";
        let all = vec!["item.sl:x".to_string()];
        let report = audit_lang_bytes(lang.as_bytes(), &all);
        assert!(is_ok(&report), "{:?}", errors_of(&report));
        assert_eq!(report["details"]["key_count"], 3);
        assert!(report["warnings"].as_array().unwrap().is_empty());

        let expected = vec!["item.sl:x".to_string(), "item.sl:y".to_string()];
        let report = audit_lang_bytes(lang.as_bytes(), &expected);
        assert!(!is_ok(&report));
        assert!(errors_of(&report).iter().any(|e| e.contains("item.sl:y")));
        assert_eq!(report["details"]["missing_expected"][0], "item.sl:y");
    }

    #[test]
    fn lang_rejects_bom_mojibake_duplicates_and_syntax() {
        let mut bytes = vec![0xEF, 0xBB, 0xBF];
        bytes.extend_from_slice(
            "pack.name=Pack\npack.description=Desc\nitem.sl:x=One\nitem.sl:x=Two\nbroken line\nempty.sl:y= \nnote.sl:z=Bad â€” dash\n"
                .as_bytes(),
        );
        let report = audit_lang_bytes(&bytes, &[]);
        assert!(!is_ok(&report));
        let errors = errors_of(&report);
        let needles = [
            "BOM",
            "duplicate key 'item.sl:x'",
            "missing '=' separator",
            "empty translation value for 'empty.sl:y'",
            "mojibake marker",
        ];
        for needle in needles {
            assert!(errors.iter().any(|e| e.contains(needle)), "missing {needle} in {errors:?}");
        }
        // Unreferenced keys are warnings only.
        assert!(report["warnings"].as_array().unwrap().iter().any(|w| w.as_str().unwrap().contains("translation keys")));
    }

    #[test]
    fn lang_requires_pack_metadata_and_valid_utf8() {
        let report = audit_lang_bytes(b"item.sl:x=X\n", &[]);
        let errors = errors_of(&report);
        assert!(errors.iter().any(|e| e.contains("pack.name")));
        assert!(errors.iter().any(|e| e.contains("pack.description")));

        let report = audit_lang_bytes(&[b'p', b'a', 0xFF], &[]);
        assert!(errors_of(&report).iter().any(|e| e.contains("invalid UTF-8")));
    }

    #[test]
    fn png_meta_reads_ihdr_and_flags_sub_1kb() {
        let tiny = fake_png(64, 64, 740);
        let meta = audit_png_bytes(&tiny).unwrap();
        assert_eq!((meta.width, meta.height, meta.bytes), (64, 64, 740));
        assert!(meta.sub_1kb);

        let big = fake_png(128, 128, 2048);
        let meta = audit_png_bytes(&big).unwrap();
        assert_eq!((meta.width, meta.height, meta.sub_1kb), (128, 128, false));

        assert!(audit_png_bytes(b"not a png").unwrap_err().contains("truncated"));
        let mut bad_sig = fake_png(8, 8, 64);
        bad_sig[0] = 0;
        assert!(audit_png_bytes(&bad_sig).unwrap_err().contains("signature"));
        let mut zero = fake_png(0, 8, 64);
        zero[16..20].copy_from_slice(&0u32.to_be_bytes());
        assert!(audit_png_bytes(&zero).unwrap_err().contains("dimensions"));
    }

    #[test]
    fn png_dir_report_lists_sub_1kb_and_invalid() {
        let dir = temp_dir("png_dir");
        fs::create_dir_all(dir.join("nested")).unwrap();
        fs::write(dir.join("nested").join("tiny.png"), fake_png(64, 64, 400)).unwrap();
        fs::write(dir.join("big.png"), fake_png(128, 128, 1500)).unwrap();
        fs::write(dir.join("broken.png"), b"nope").unwrap();
        fs::write(dir.join("ignore.txt"), b"not a png").unwrap();

        let report = audit_png_dir(&dir);
        assert_eq!(report.scanned, 3);
        assert!(!report.ok());
        assert_eq!(report.sub_1kb.len(), 1);
        assert_eq!(report.sub_1kb[0].path, "nested/tiny.png");
        assert_eq!(report.invalid.len(), 1);
        assert_eq!(report.invalid[0].0, "broken.png");
        let parsed: Value = serde_json::from_str(&report.to_json()).unwrap();
        assert_eq!(parsed["details"]["sub_1kb_count"], 1);
        assert_eq!(parsed["details"]["invalid"][0]["path"], "broken.png");

        let missing = audit_png_dir(&dir.join("does_not_exist"));
        assert!(!missing.ok());
        assert_eq!(missing.invalid.len(), 1);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn text_tree_flags_bom_and_mojibake() {
        let dir = temp_dir("text_tree");
        fs::write(dir.join("clean.txt"), b"hello world\n").unwrap();
        let mut bom = vec![0xEF, 0xBB, 0xBF];
        bom.extend_from_slice(b"bom file\n");
        fs::write(dir.join("bom.json"), bom).unwrap();
        fs::write(dir.join("moji.js"), "const dash = 'â€”';\n".as_bytes()).unwrap();
        fs::write(dir.join("bad.lang"), [b'a', 0xFF]).unwrap();
        fs::write(dir.join("skip.bin"), [0u8, 0xFF, 0xFE]).unwrap();

        let exts = ["txt", "json", "js", "lang"];
        let (scanned, findings) = audit_text_tree(&dir, &exts);
        assert_eq!(scanned, 4);
        assert_eq!(findings.len(), 3);
        assert!(findings.iter().any(|f| f.path == "bom.json" && f.issue.contains("BOM")));
        assert!(findings.iter().any(|f| f.path == "moji.js" && f.issue.contains("mojibake")));
        assert!(findings.iter().any(|f| f.path == "bad.lang" && f.issue.contains("invalid UTF-8")));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn expected_lang_keys_derived_from_bp_json() {
        let dir = temp_dir("bp_keys");
        for sub in ["items", "blocks", "entities"] {
            fs::create_dir_all(dir.join(sub)).unwrap();
        }
        fs::write(
            dir.join("items").join("a.json"),
            r#"{"minecraft:item":{"description":{"identifier":"sl:a"}}}"#,
        )
        .unwrap();
        fs::write(
            dir.join("blocks").join("b.json"),
            r#"{"minecraft:block":{"description":{"identifier":"sl:b"}}}"#,
        )
        .unwrap();
        fs::write(
            dir.join("entities").join("c.json"),
            r#"{"minecraft:entity":{"description":{"identifier":"sl:c"}}}"#,
        )
        .unwrap();
        fs::write(dir.join("entities").join("notes.txt"), "ignored").unwrap();

        let keys = collect_expected_lang_keys(&dir).unwrap();
        assert_eq!(keys, vec!["entity.sl:c.name", "item.sl:a", "tile.sl:b.name"]);

        fs::write(dir.join("items").join("bad.json"), "{ nope").unwrap();
        assert!(collect_expected_lang_keys(&dir).unwrap_err().contains("invalid JSON"));
        let _ = fs::remove_dir_all(&dir);
    }

    fn sample_reference_map() -> String {
        json!({
            "assets": [
                {
                    "asset": "textures/items/a.png",
                    "category": "item-icon",
                    "status": "mapped",
                    "sub_1kb": false,
                    "pins": [{
                        "query_slug": "solo_leveling_test",
                        "query": "solo leveling test",
                        "pin_number": 2,
                        "pin_id": "e1_abc",
                        "url": "https://www.pinterest.com/pin/e1_abc/",
                        "title": "Test pin",
                        "description": "",
                        "element_taken": "blade silhouette and palette"
                    }]
                },
                {
                    "asset": "textures/entity/b.png",
                    "category": "entity-texture",
                    "status": "stub",
                    "sub_1kb": true,
                    "pins": [],
                    "suggested_query": "solo leveling test shade",
                    "notes": "stub"
                }
            ]
        })
        .to_string()
    }

    #[test]
    fn reference_map_accepts_valid_and_rejects_bad_entries() {
        let queries = json!({
            "total_queries": 1,
            "queries": [{"slug": "solo_leveling_test", "selected_pins": [{"pin_id": "e1_abc"}]}]
        })
        .to_string();
        let exists = |asset: &str| matches!(asset, "textures/items/a.png" | "textures/entity/b.png");
        let report = audit_reference_map(&sample_reference_map(), Some(&queries), exists);
        assert!(is_ok(&report), "{:?}", errors_of(&report));
        assert_eq!(report["details"]["mapped"], 1);
        assert_eq!(report["details"]["stubs"], 1);
        assert_eq!(report["details"]["pin_refs"], 1);

        let broken = json!({
            "assets": [
                {
                    "asset": "textures/items/missing.png",
                    "status": "mapped",
                    "pins": [{
                        "query_slug": "s",
                        "query": "q",
                        "pin_number": 0,
                        "pin_id": "x",
                        "url": "https://example.com/pin/x",
                        "element_taken": ""
                    }]
                },
                {"asset": "textures/entity/c.png", "status": "stub", "pins": []},
                {"asset": "textures/entity/c.png", "status": "weird"},
                "not an object"
            ]
        })
        .to_string();
        let report = audit_reference_map(&broken, Some("{bad"), |_| false);
        assert!(!is_ok(&report));
        let errors = errors_of(&report);
        let needles = [
            "file not found under SoloLeveling_RP",
            "bad Pinterest URL",
            "missing element_taken",
            "missing positive pin_number",
            "stub missing suggested_query",
            "duplicate asset entry",
            "invalid status",
            "must be an object",
        ];
        for needle in needles {
            assert!(errors.iter().any(|e| e.contains(needle)), "missing {needle} in {errors:?}");
        }
        let malformed = audit_reference_map("{nope", None, |_| true);
        assert!(errors_of(&malformed).iter().any(|e| e.contains("invalid JSON")));
    }
}
