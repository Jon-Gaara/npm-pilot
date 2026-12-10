use std::path::PathBuf;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tauri::{AppHandle, Emitter};
use crate::types::LogPayload;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[cfg(windows)]
pub fn hide_console(cmd: &mut Command) {
    cmd.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
pub fn hide_console(_cmd: &mut Command) {}

#[cfg(windows)]
pub fn hide_console_std(cmd: &mut std::process::Command) {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
pub fn hide_console_std(_cmd: &mut std::process::Command) {}

/// 补齐桌面端（尤其是 macOS 从 Finder 启动时）缺失的常见 Node/npm PATH 目录。
pub fn augmented_path() -> String {
    let current = std::env::var("PATH").unwrap_or_default();

    #[cfg(windows)]
    {
        return current;
    }

    #[cfg(not(windows))]
    {
        let mut extras: Vec<PathBuf> = vec![
            PathBuf::from("/opt/homebrew/bin"),
            PathBuf::from("/usr/local/bin"),
        ];

        if let Ok(home) = std::env::var("HOME") {
            let home_path = PathBuf::from(&home);
            extras.push(home_path.join(".volta/bin"));
            extras.push(home_path.join(".fnm/current/bin"));
            extras.push(home_path.join(".local/share/mise/shims"));
            extras.push(home_path.join(".asdf/shims"));
            extras.push(home_path.join(".npm-global/bin"));

            // 探测 ~/.nvm/versions/node 下最新安装版本目录
            let nvm_versions = home_path.join(".nvm/versions/node");
            if let Ok(entries) = std::fs::read_dir(&nvm_versions) {
                let mut dirs: Vec<PathBuf> = entries
                    .flatten()
                    .map(|e| e.path().join("bin"))
                    .filter(|p| p.is_dir())
                    .collect();
                dirs.sort();
                if let Some(latest) = dirs.pop() {
                    extras.push(latest);
                }
            }
        }

        let existing: Vec<&str> = current.split(':').filter(|s| !s.is_empty()).collect();
        let mut merged: Vec<String> = existing.iter().map(|s| s.to_string()).collect();

        for dir in extras {
            if dir.is_dir() {
                let s = dir.to_string_lossy().to_string();
                if !merged.iter().any(|m| m == &s) {
                    merged.push(s);
                }
            }
        }

        merged.join(":")
    }
}

/// 跨平台构造异步 npm 命令：Windows 通过 cmd /C 调用以兼容 .cmd，macOS/Linux 直接执行。
pub fn build_npm_tokio_command(npm_cmd: &str, args: &[&str]) -> Command {
    #[cfg(windows)]
    {
        let mut cmd = Command::new("cmd");
        cmd.args(["/C", npm_cmd]).args(args);
        hide_console(&mut cmd);
        cmd
    }

    #[cfg(not(windows))]
    {
        let mut cmd = Command::new(npm_cmd);
        cmd.args(args).env("PATH", augmented_path());
        cmd
    }
}

/// 跨平台构造同步 npm 命令。
pub fn build_npm_std_command(npm_cmd: &str, args: &[&str]) -> std::process::Command {
    #[cfg(windows)]
    {
        let mut cmd = std::process::Command::new(npm_cmd);
        cmd.args(args);
        hide_console_std(&mut cmd);
        cmd
    }

    #[cfg(not(windows))]
    {
        let mut cmd = std::process::Command::new(npm_cmd);
        cmd.args(args).env("PATH", augmented_path());
        cmd
    }
}

pub fn find_npm_executable() -> Result<String, String> {
    let search_path = augmented_path();
    let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));

    #[cfg(windows)]
    let candidates = ["npm.cmd", "npm"];
    #[cfg(not(windows))]
    let candidates = ["npm"];

    for candidate in &candidates {
        if let Ok(path) = which::which_in(candidate, Some(&search_path), &cwd) {
            return Ok(path.to_string_lossy().to_string());
        }
    }

    #[cfg(windows)]
    if let Ok(nvm_home) = std::env::var("NVM_HOME") {
        let p = format!(r"{}\npm.cmd", nvm_home);
        if std::path::Path::new(&p).exists() {
            return Ok(p);
        }
    }

    Err("npm not found. Please install Node.js and add it to PATH.".to_string())
}

fn should_emit(line: &str) -> bool {
    if line.trim().is_empty() { return false; }
    if line.starts_with('\r') { return false; }
    true
}

pub async fn run_npm_streamed(
    app: &AppHandle,
    npm_cmd: &str,
    cwd: &str,
    args: &[&str],
) -> Result<(), String> {
    let mut child = build_npm_tokio_command(npm_cmd, args);
    child
        .current_dir(cwd)
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .env("NO_COLOR", "1");

    let mut child = child.spawn()
        .map_err(|e| format!("Cannot start npm: {}", e))?;

    let stdout = child.stdout.take().unwrap();
    let stderr = child.stderr.take().unwrap();

    let app1 = app.clone();
    let out_task = tokio::spawn(async move {
        let mut reader = BufReader::new(stdout).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            if should_emit(&line) {
                let _ = app1.emit("npm-log", LogPayload {
                    stream: "stdout".into(),
                    text: line,
                });
            }
        }
    });

    let app2 = app.clone();
    let err_task = tokio::spawn(async move {
        let mut reader = BufReader::new(stderr).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            if should_emit(&line) {
                let _ = app2.emit("npm-log", LogPayload {
                    stream: "stderr".into(),
                    text: line,
                });
            }
        }
    });

    let _ = tokio::join!(out_task, err_task);
    let status = child.wait().await
        .map_err(|e| format!("npm process wait failed: {}", e))?;

    let _ = app.emit("npm-log", LogPayload {
        stream: "status".into(),
        text: if status.success() { "exit:0".into() } else { "exit:1".into() },
    });

    if status.success() { Ok(()) }
    else { Err("npm command failed".into()) }
}

#[allow(dead_code)]
pub async fn run_npm_json(
    npm_cmd: &str,
    cwd: &str,
    args: &[&str],
) -> Result<serde_json::Value, String> {
    let mut cmd = build_npm_tokio_command(npm_cmd, args);
    cmd.current_dir(cwd).env("NO_COLOR", "1");

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Cannot execute npm: {}", e))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    serde_json::from_str(&stdout)
        .map_err(|_| {
            let stderr = String::from_utf8_lossy(&output.stderr);
            format!("npm output is not valid JSON: {}", stderr)
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_should_emit_normal_output() {
        assert!(should_emit("added 57 packages in 3s"));
    }

    #[test]
    fn test_should_emit_error_output() {
        assert!(should_emit("npm ERR! code ERESOLVE"));
    }

    #[test]
    fn test_should_not_emit_empty_line() {
        assert!(!should_emit(""));
    }

    #[test]
    fn test_should_not_emit_whitespace() {
        assert!(!should_emit("   "));
    }

    #[test]
    fn test_should_not_emit_carriage_return() {
        assert!(!should_emit("\rProgress: 50%"));
    }
}
