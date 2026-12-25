//! `sl-validator` — off-game validator CLI for the Solo Leveling Bedrock packs
//! and the Java/Rust hybrid reference pack.
//!
//! Commands:
//!   sl-validator all [repo-root]
//!   sl-validator manifest <manifest.json> [...]
//!   sl-validator lang <en_US.lang> [--bp <SoloLeveling_BP dir>]
//!   sl-validator png <textures-dir> [--json]
//!   sl-validator refs [repo-root]
//!   sl-validator --version
//!
//! Exit codes: 0 = no errors, 1 = validation errors, 2 = usage error.

use solo_leveling_core::validator::{
    audit_lang_bytes, audit_manifest_bytes, audit_png_dir, audit_reference_map, audit_text_tree,
    collect_expected_lang_keys, errors_of, TEXT_EXTENSIONS,
};
use std::fs;
use std::path::{Path, PathBuf};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    std::process::exit(run(&args));
}

fn run(args: &[String]) -> i32 {
    let Some(command) = args.first().map(String::as_str) else {
        print_usage();
        return 2;
    };
    match command {
        "--version" | "-V" | "version" => {
            println!(
                "sl-validator {} (crate {}, contract {})",
                env!("CARGO_PKG_VERSION"),
                solo_leveling_core::NATIVE_LIBRARY_NAME,
                solo_leveling_core::CONTRACT_VERSION
            );
            0
        }
        "--help" | "-h" | "help" => {
            print_usage();
            0
        }
        "all" => cmd_all(
            args.get(1)
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from(".")),
        ),
        "manifest" => cmd_manifest(&args[1..]),
        "lang" => cmd_lang(&args[1..]),
        "png" => cmd_png(&args[1..]),
        "refs" => cmd_refs(
            args.get(1)
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from(".")),
        ),
        other => {
            eprintln!("unknown command '{other}'");
            print_usage();
            2
        }
    }
}

fn print_usage() {
    println!(
        "sl-validator — off-game validators for SoloLeveling_BP / SoloLeveling_RP\n\
         \n\
         USAGE:\n\
         \x20 sl-validator all [repo-root]            manifests + lang + text scan + PNG report + Pinterest refs\n\
         \x20 sl-validator manifest <manifest.json>    one or more Bedrock manifests\n\
         \x20 sl-validator lang <en_US.lang> [--bp DIR] audit lang; with DIR derive expected keys from BP JSON\n\
         \x20 sl-validator png <dir> [--json]          PNG header integrity + sub-1 KB report (informational)\n\
         \x20 sl-validator refs [repo-root]            assets/pinterest_refs coverage + link audit\n\
         \x20 sl-validator --version | --help\n\
         \n\
         Exit codes: 0 = no errors, 1 = validation errors, 2 = usage error."
    );
}

fn read_or_fail(label: &str, path: &Path) -> Option<Vec<u8>> {
    match fs::read(path) {
        Ok(bytes) => Some(bytes),
        Err(err) => {
            println!("[FAIL] {label}: cannot read {}: {err}", path.display());
            None
        }
    }
}

fn report_manifest(label: &str, path: &Path, bytes: &[u8]) -> usize {
    let report = audit_manifest_bytes(bytes);
    let errors = errors_of(&report);
    if errors.is_empty() {
        let warnings = report["warnings"].as_array().map(Vec::len).unwrap_or(0);
        println!(
            "[ok] {label} ({}) format_version={} modules={} warnings={}",
            path.display(),
            report["details"]["format_version"],
            report["details"]["module_count"],
            warnings
        );
        0
    } else {
        println!("[FAIL] {label} ({}):", path.display());
        for error in &errors {
            println!("   - {error}");
        }
        errors.len()
    }
}

fn cmd_manifest(args: &[String]) -> i32 {
    if args.is_empty() {
        eprintln!("manifest needs at least one path");
        return 2;
    }
    let mut errors = 0usize;
    for arg in args {
        let path = PathBuf::from(arg);
        match read_or_fail("manifest", &path) {
            Some(bytes) => errors += report_manifest("manifest", &path, &bytes),
            None => errors += 1,
        }
    }
    finish(errors)
}

fn cmd_lang(args: &[String]) -> i32 {
    let mut lang_path: Option<PathBuf> = None;
    let mut bp_dir: Option<PathBuf> = None;
    let mut iter = args.iter();
    while let Some(arg) = iter.next() {
        if arg == "--bp" {
            match iter.next() {
                Some(dir) => bp_dir = Some(PathBuf::from(dir)),
                None => {
                    eprintln!("--bp needs a directory");
                    return 2;
                }
            }
        } else if lang_path.is_none() {
            lang_path = Some(PathBuf::from(arg));
        } else {
            eprintln!("unexpected argument '{arg}'");
            return 2;
        }
    }
    let Some(lang_path) = lang_path else {
        eprintln!("lang needs an en_US.lang path");
        return 2;
    };

    let mut errors = 0usize;
    let expected = match &bp_dir {
        Some(dir) => match collect_expected_lang_keys(dir) {
            Ok(keys) => keys,
            Err(err) => {
                println!("[FAIL] lang: cannot derive expected keys: {err}");
                errors += 1;
                Vec::new()
            }
        },
        None => Vec::new(),
    };
    match read_or_fail("lang", &lang_path) {
        Some(bytes) => {
            let report = audit_lang_bytes(&bytes, &expected);
            let report_errors = errors_of(&report);
            if report_errors.is_empty() {
                println!(
                    "[ok] lang ({}) key_count={} expected={} warnings={}",
                    lang_path.display(),
                    report["details"]["key_count"],
                    report["details"]["expected_count"],
                    report["warnings"].as_array().map(Vec::len).unwrap_or(0)
                );
                if let Some(warnings) = report["warnings"].as_array() {
                    for warning in warnings {
                        println!("[warn] lang: {warning}");
                    }
                }
            } else {
                println!("[FAIL] lang ({}):", lang_path.display());
                for error in &report_errors {
                    println!("   - {error}");
                }
                errors += report_errors.len();
            }
        }
        None => errors += 1,
    }
    finish(errors)
}

fn cmd_png(args: &[String]) -> i32 {
    let mut dir: Option<PathBuf> = None;
    let mut as_json = false;
    for arg in args {
        match arg.as_str() {
            "--json" => as_json = true,
            other if dir.is_none() => dir = Some(PathBuf::from(other)),
            other => {
                eprintln!("unexpected argument '{other}'");
                return 2;
            }
        }
    }
    let Some(dir) = dir else {
        eprintln!("png needs a directory");
        return 2;
    };
    let report = audit_png_dir(&dir);
    if as_json {
        println!("{}", report.to_json());
    } else {
        println!(
            "[info] png scan {}: scanned={} total_bytes={} sub_1kb={} invalid={}",
            dir.display(),
            report.scanned,
            report.total_bytes,
            report.sub_1kb.len(),
            report.invalid.len()
        );
        for info in &report.sub_1kb {
            println!(
                "[info] sub-1KB PNG {} ({}x{}, {} bytes)",
                info.path, info.width, info.height, info.bytes
            );
        }
        for (path, error) in &report.invalid {
            println!("[FAIL] png {path}: {error}");
        }
    }
    if report.ok() {
        0
    } else {
        1
    }
}

fn refs_summary(root: &Path) -> (usize, Option<serde_json::Value>) {
    let refs_dir = root.join("assets").join("pinterest_refs");
    let map_path = refs_dir.join("asset_map.json");
    let queries_path = refs_dir.join("queries.json");
    let map_text = match fs::read_to_string(&map_path) {
        Ok(text) => text,
        Err(err) => {
            println!("[FAIL] refs: cannot read {}: {err}", map_path.display());
            return (1, None);
        }
    };
    let queries_text = match fs::read_to_string(&queries_path) {
        Ok(text) => Some(text),
        Err(err) => {
            println!("[FAIL] refs: cannot read {}: {err}", queries_path.display());
            return (1, None);
        }
    };
    let rp = root.join("SoloLeveling_RP");
    let report = audit_reference_map(&map_text, queries_text.as_deref(), |asset| {
        rp.join(asset).exists()
    });
    let errors = errors_of(&report);
    if errors.is_empty() {
        println!(
            "[ok] pinterest refs: assets={} mapped={} stubs={} pin_refs={} sub_1kb={} queries={}",
            report["details"]["asset_count"],
            report["details"]["mapped"],
            report["details"]["stubs"],
            report["details"]["pin_refs"],
            report["details"]["sub_1kb_reported"],
            report["details"]["queries"]
        );
        if let Some(warnings) = report["warnings"].as_array() {
            for warning in warnings {
                println!("[warn] refs: {warning}");
            }
        }
        let count = 0usize;
        (count, Some(report))
    } else {
        println!("[FAIL] pinterest refs:");
        for error in &errors {
            println!("   - {error}");
        }
        (errors.len(), Some(report))
    }
}

fn cmd_refs(root: PathBuf) -> i32 {
    let (errors, _) = refs_summary(&root);
    finish(errors)
}

fn cmd_all(root: PathBuf) -> i32 {
    let mut errors = 0usize;

    for (label, rel) in [
        ("BP manifest", "SoloLeveling_BP/manifest.json"),
        ("RP manifest", "SoloLeveling_RP/manifest.json"),
    ] {
        let path = root.join(rel);
        match read_or_fail(label, &path) {
            Some(bytes) => errors += report_manifest(label, &path, &bytes),
            None => errors += 1,
        }
    }

    let bp_dir = root.join("SoloLeveling_BP");
    let lang_path = root.join("SoloLeveling_RP").join("texts").join("en_US.lang");
    let expected = match collect_expected_lang_keys(&bp_dir) {
        Ok(keys) => Some(keys),
        Err(err) => {
            println!("[FAIL] lang: cannot derive expected keys from BP: {err}");
            errors += 1;
            None
        }
    };
    if let Some(expected) = expected {
        match read_or_fail("lang", &lang_path) {
            Some(bytes) => {
                let report = audit_lang_bytes(&bytes, &expected);
                let lang_errors = errors_of(&report);
                if lang_errors.is_empty() {
                    println!(
                        "[ok] lang ({}) key_count={} expected={} warnings={}",
                        lang_path.display(),
                        report["details"]["key_count"],
                        report["details"]["expected_count"],
                        report["warnings"].as_array().map(Vec::len).unwrap_or(0)
                    );
                } else {
                    println!("[FAIL] lang ({}):", lang_path.display());
                    for error in &lang_errors {
                        println!("   - {error}");
                    }
                    errors += lang_errors.len();
                }
            }
            None => errors += 1,
        }
    }

    for (label, dir) in [
        ("BP text scan", bp_dir.clone()),
        ("RP text scan", root.join("SoloLeveling_RP")),
    ] {
        let (scanned, findings) = audit_text_tree(&dir, &TEXT_EXTENSIONS);
        if findings.is_empty() {
            println!("[ok] {label}: {scanned} files clean UTF-8, no BOM/mojibake");
        } else {
            for finding in &findings {
                println!("[FAIL] {label} {}: {}", finding.path, finding.issue);
            }
            errors += findings.len();
        }
    }

    let png_dir = root.join("SoloLeveling_RP").join("textures");
    let png_report = audit_png_dir(&png_dir);
    if png_report.ok() {
        println!(
            "[ok] png scan: {} PNGs, {} sub-1 KB (informational), {} bytes total",
            png_report.scanned,
            png_report.sub_1kb.len(),
            png_report.total_bytes
        );
    } else {
        for (path, error) in &png_report.invalid {
            println!("[FAIL] png {path}: {error}");
        }
        errors += png_report.invalid.len();
    }
    for info in &png_report.sub_1kb {
        println!(
            "[info] sub-1KB PNG {} ({}x{}, {} bytes)",
            info.path, info.width, info.height, info.bytes
        );
    }

    let (ref_errors, _) = refs_summary(&root);
    errors += ref_errors;

    finish(errors)
}

fn finish(errors: usize) -> i32 {
    if errors == 0 {
        println!("[ok] no validation errors");
        0
    } else {
        println!("[FAIL] {errors} validation error(s)");
        1
    }
}
