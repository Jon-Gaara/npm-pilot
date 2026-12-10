use tauri::AppHandle;
use tauri::State;
use crate::npm;
use crate::state::AppState;
use crate::types::PersistedConfig;

pub fn validate_registry_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return Err("Registry URL cannot be empty".into());
    }
    if trimmed.len() > 256 {
        return Err("Registry URL too long (max 256 chars)".into());
    }
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Registry URL must start with http:// or https://".into());
    }
    let after_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .unwrap_or("");
    if after_scheme.is_empty() || after_scheme.starts_with('/') {
        return Err("Registry URL must include a valid host".into());
    }
    // 严格校验允许的 Registry URL 字符，避免 Windows cmd /C 下的命令注入或环境变量展开（禁止空白、%、!、$、;、&、|、引号、重定向等）
    let valid = trimmed.chars().all(|c| {
        c.is_ascii_alphanumeric()
            || matches!(c, '-' | '.' | '_' | '~' | ':' | '/' | '@')
    });
    if !valid {
        return Err(format!("Registry URL contains invalid characters: {:?}", trimmed));
    }
    Ok(trimmed.to_string())
}

#[tauri::command]
pub fn set_mode(
    app: AppHandle,
    state: State<'_, AppState>,
    mode: String,
) -> Result<(), String> {
    if mode != "local" && mode != "global" {
        return Err(format!("Invalid mode: {}", mode));
    }

    *state.mode.lock().unwrap() = mode.clone();

    let mut config = PersistedConfig::load(&app);
    config.last_mode = Some(mode);
    config.save(&app)?;
    *state.config.lock().unwrap() = config;

    Ok(())
}

#[tauri::command]
pub fn save_preferences(
    app: AppHandle,
    state: State<'_, AppState>,
    theme: Option<String>,
    custom_registry: Option<String>,
    confirm_before_uninstall: Option<bool>,
    default_save_exact: Option<bool>,
    auto_expand_terminal: Option<bool>,
) -> Result<PersistedConfig, String> {
    if let Some(ref t) = theme {
        if !matches!(t.as_str(), "graphite" | "daylight" | "obsidian") {
            return Err(format!("Invalid theme: {}", t));
        }
    }

    let normalized_registry = match &custom_registry {
        Some(r) if !r.trim().is_empty() => Some(validate_registry_url(r)?),
        Some(_) => None,
        None => None,
    };

    let mut config = PersistedConfig::load(&app);
    let old_registry = config.custom_registry.clone();

    if let Some(t) = theme {
        config.theme = Some(t);
    }
    if custom_registry.is_some() {
        config.custom_registry = normalized_registry;
    }
    if let Some(v) = confirm_before_uninstall {
        config.confirm_before_uninstall = Some(v);
    }
    if let Some(v) = default_save_exact {
        config.default_save_exact = Some(v);
    }
    if let Some(v) = auto_expand_terminal {
        config.auto_expand_terminal = Some(v);
    }

    config.save(&app)?;
    let registry_changed = old_registry != config.custom_registry;
    *state.config.lock().unwrap() = config.clone();

    if registry_changed {
        state.script_check_cache.lock().unwrap().clear();
    }

    Ok(config)
}

#[tauri::command]
pub async fn get_system_registry(state: State<'_, AppState>) -> Result<String, String> {
    let npm_cmd = state.npm_cmd.lock().unwrap().clone();
    let mut cmd = tokio::process::Command::new("cmd");
    cmd.args(["/C", &npm_cmd, "config", "get", "registry"]);
    npm::hide_console(&mut cmd);

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Failed to read system npm registry: {}", e))?;

    let value = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if value.is_empty() || value == "undefined" {
        Ok("https://registry.npmjs.org/".to_string())
    } else {
        Ok(value)
    }
}

#[tauri::command]
pub async fn set_system_registry(
    state: State<'_, AppState>,
    registry: String,
) -> Result<(), String> {
    let validated = validate_registry_url(&registry)?;
    let npm_cmd = state.npm_cmd.lock().unwrap().clone();

    let mut cmd = tokio::process::Command::new("cmd");
    cmd.args(["/C", &npm_cmd, "config", "set", "registry", &validated, "--location=user"]);
    npm::hide_console(&mut cmd);

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Failed to set system npm registry: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("npm config set registry failed: {}", stderr.trim()));
    }

    state.script_check_cache.lock().unwrap().clear();
    Ok(())
}

#[tauri::command]
pub fn clear_recent_projects(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut config = PersistedConfig::load(&app);
    config.recent_projects.clear();
    config.save(&app)?;
    *state.config.lock().unwrap() = config;
    Ok(())
}

#[tauri::command]
pub async fn clean_npm_cache(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let cwd = state.get_cwd();
    let npm_cmd = state.npm_cmd.lock().unwrap().clone();
    npm::run_npm_streamed(&app, &npm_cmd, &cwd, &["cache", "clean", "--force"]).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_validate_registry_url_valid() {
        assert_eq!(
            validate_registry_url("https://registry.npmjs.org/").unwrap(),
            "https://registry.npmjs.org/"
        );
        assert_eq!(
            validate_registry_url("  https://registry.npmmirror.com  ").unwrap(),
            "https://registry.npmmirror.com"
        );
        assert_eq!(
            validate_registry_url("http://localhost:4873/").unwrap(),
            "http://localhost:4873/"
        );
    }

    #[test]
    fn test_validate_registry_url_rejects_invalid_and_injection() {
        assert!(validate_registry_url("").is_err());
        assert!(validate_registry_url("registry.npmjs.org").is_err());
        assert!(validate_registry_url("ftp://registry.npmjs.org").is_err());
        assert!(validate_registry_url("https://").is_err());
        assert!(validate_registry_url("https://registry.npmjs.org & whoami").is_err());
        assert!(validate_registry_url("https://registry.npmjs.org;rm").is_err());
        assert!(validate_registry_url("https://registry.npmjs.org|calc").is_err());
        assert!(validate_registry_url("https://registry.npmjs.org/%PATH%").is_err());
        assert!(validate_registry_url("https://registry.npmjs.org/!VAR!").is_err());
    }
}
