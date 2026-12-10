use std::path::PathBuf;
use tauri::State;
use crate::state::AppState;
use crate::types::NpmEnv;
use crate::npm;

#[tauri::command]
pub async fn detect_environment(state: State<'_, AppState>) -> Result<NpmEnv, String> {
    let node_path = find_in_path("node").unwrap_or_default();
    let node_exec = if !node_path.is_empty() { node_path.as_str() } else { "node" };
    let node_version = run_cmd(node_exec, &["--version"]).unwrap_or_default();

    let npm_path = npm::find_npm_executable().unwrap_or_default();
    let npm_version = if !npm_path.is_empty() {
        run_cmd(&npm_path, &["--version"]).unwrap_or_default()
    } else {
        String::new()
    };
    let global_prefix = if !npm_path.is_empty() {
        run_cmd(&npm_path, &["prefix", "-g"]).unwrap_or_default()
    } else {
        String::new()
    };
    let version_manager = detect_version_manager();

    if !npm_path.is_empty() {
        *state.npm_cmd.lock().unwrap() = npm_path.clone();
    }

    let node_ok = node_version.starts_with('v');
    let npm_ok = !npm_version.is_empty();
    let global_prefix_writable = if !global_prefix.is_empty() {
        test_dir_writable(&global_prefix)
    } else {
        false
    };

    Ok(NpmEnv {
        node_version: if node_ok { node_version.trim_start_matches('v').to_string() } else { String::new() },
        npm_version: if npm_ok { npm_version.trim().to_string() } else { String::new() },
        npm_source: if version_manager != "none" { version_manager.clone() } else { "PATH".into() },
        node_path,
        npm_path,
        global_prefix: global_prefix.trim().to_string(),
        global_prefix_writable,
        version_manager,
    })
}

fn run_cmd(cmd: &str, args: &[&str]) -> Result<String, String> {
    let mut process = npm::build_npm_std_command(cmd, args);
    let output = process
        .output()
        .map_err(|e| format!("Failed to execute {}: {}", cmd, e))?;
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

fn find_in_path(name: &str) -> Option<String> {
    let search_path = npm::augmented_path();
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    which::which_in(name, Some(&search_path), &cwd)
        .ok()
        .map(|p| p.to_string_lossy().to_string())
}

fn detect_version_manager() -> String {
    if std::env::var("NVM_HOME").is_ok() { return "nvm-windows".into(); }
    if std::env::var("NVM_DIR").is_ok() { return "nvm".into(); }
    if std::env::var("FNM_DIR").is_ok() { return "fnm".into(); }
    if std::env::var("VOLTA_HOME").is_ok() { return "volta".into(); }
    if std::env::var("MISE_DATA_DIR").is_ok() { return "mise".into(); }
    if std::env::var("ASDF_DIR").is_ok() { return "asdf".into(); }

    #[cfg(not(windows))]
    if let Ok(home) = std::env::var("HOME") {
        let home_path = PathBuf::from(home);
        if home_path.join(".nvm").is_dir() { return "nvm".into(); }
        if home_path.join(".volta").is_dir() { return "volta".into(); }
        if home_path.join(".fnm").is_dir() { return "fnm".into(); }
    }

    "none".into()
}

fn test_dir_writable(path: &str) -> bool {
    let test_file = std::path::Path::new(path).join(".npm-pilot-write-test");
    match std::fs::write(&test_file, b"test") {
        Ok(_) => { let _ = std::fs::remove_file(&test_file); true }
        Err(_) => false,
    }
}
