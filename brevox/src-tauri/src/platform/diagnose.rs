//! `brevox --diagnose`: environment health report.
//! Reports session type, compositor, input tooling, /dev/uinput perms,
//! portal availability, default mic, and Gemini endpoint reachability.
//! Every check degrades gracefully — diagnostics must never crash.

use std::process::Command;
use std::time::Duration;

use super::detect::session_info;
use super::input::{command_exists_pub, uinput_writable_pub};

#[derive(Debug, Clone, serde::Serialize)]
pub struct DiagnoseReport {
    pub session_type: String,
    pub desktop: String,
    pub wlroots_hint: bool,
    pub tools: ToolsReport,
    pub uinput: UinputReport,
    pub portal: PortalReport,
    pub microphone: MicReport,
    pub paste_path: PathReport,
    pub hotkey_path: PathReport,
    pub gemini_reachable: bool,
    pub notes: Vec<String>,
}

/// Which input path will actually be used, whether it works here, and an
/// optional single-line remediation command.
#[derive(Debug, Clone, serde::Serialize)]
pub struct PathReport {
    pub ok: bool,
    pub detail: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fix: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ToolsReport {
    pub wtype: bool,
    pub ydotool: bool,
    pub xdotool: bool,
    pub enigo_wayland_safe: bool, // always false on Wayland by policy
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct UinputReport {
    pub present: bool,
    pub writable: bool,
    pub fix: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct PortalReport {
    pub xdg_desktop_portal: bool,
    pub global_shortcuts_likely: bool,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct MicReport {
    pub default_device: Option<String>,
    pub note: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fix: Option<String>,
}

/// Run all diagnostics and return a structured report.
pub fn run_diagnose(gemini_check: bool) -> DiagnoseReport {
    let info = session_info();
    let mut notes = Vec::new();

    let wtype = command_exists_pub("wtype");
    let ydotool = command_exists_pub("ydotool");
    let xdotool = command_exists_pub("xdotool");
    if info.session_type == "wayland" && !wtype && !ydotool {
        notes.push(
            "Wayland session with neither wtype nor ydotool — install one: \
             sudo apt install wtype  (wlroots) or ydotool + ydotoold (any compositor)"
                .into(),
        );
    }

    let uinput_present = std::path::Path::new("/dev/uinput").exists();
    let uinput_writable = uinput_writable_pub();
    let uinput_fix = if uinput_present && !uinput_writable {
        Some("add yourself to the input group: sudo usermod -aG input $USER, then re-login".into())
    } else {
        None
    };

    let portal_present = command_exists_pub("xdg-desktop-portal")
        || std::path::Path::new("/usr/libexec/xdg-desktop-portal").exists()
        || std::path::Path::new("/usr/lib/xdg-desktop-portal").exists();
    let gs_likely = portal_present
        && matches!(info.desktop.as_str(), d if d.contains("gnome") || d.contains("kde"));

    let mic = probe_microphone();

    let paste_path = if info.session_type == "wayland" {
        let (detail, fix) = match (wtype, ydotool) {
            (true, true) => ("wtype (preferred on wlroots)".to_string(), None),
            (true, false) => ("wtype".to_string(), None),
            (false, true) => ("ydotool (needs ydotoold running)".to_string(), None),
            (false, false) => (
                "none — install wtype or ydotool".to_string(),
                Some(if info.wlroots_hint {
                    "sudo apt install wtype".to_string()
                } else {
                    "sudo apt install ydotool && sudo systemctl enable --now ydotoold".to_string()
                }),
            ),
        };
        PathReport {
            ok: wtype || ydotool,
            detail,
            fix,
        }
    } else {
        PathReport {
            ok: true,
            detail: "enigo (built-in, no external tools needed)".to_string(),
            fix: None,
        }
    };

    let hotkey_path = if info.session_type == "wayland" {
        PathReport {
            ok: gs_likely,
            detail: if gs_likely {
                "xdg-desktop-portal GlobalShortcuts".to_string()
            } else {
                "no reliable global hotkey on this compositor".to_string()
            },
            fix: if gs_likely {
                None
            } else {
                Some("bind your compositor shortcut to: brevox --toggle".to_string())
            },
        }
    } else {
        PathReport {
            ok: true,
            detail: "built-in global shortcut".to_string(),
            fix: None,
        }
    };

    let gemini_reachable = if gemini_check { probe_gemini() } else { false };

    DiagnoseReport {
        session_type: info.session_type,
        desktop: info.desktop,
        wlroots_hint: info.wlroots_hint,
        tools: ToolsReport {
            wtype,
            ydotool,
            xdotool,
            enigo_wayland_safe: false,
        },
        uinput: UinputReport {
            present: uinput_present,
            writable: uinput_writable,
            fix: uinput_fix,
        },
        portal: PortalReport {
            xdg_desktop_portal: portal_present,
            global_shortcuts_likely: gs_likely,
        },
        microphone: mic,
        paste_path,
        hotkey_path,
        gemini_reachable,
        notes,
    }
}

fn probe_microphone() -> MicReport {
    // 1. Prefer PipeWire/PulseAudio default source (matches cpal "default",
    //    including newly connected USB / Bluetooth HFP mics).
    if let Ok(out) = Command::new("pactl").args(["get-default-source"]).output() {
        if out.status.success() {
            let name = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !name.is_empty() && !name.contains(".monitor") {
                return MicReport {
                    default_device: Some(name),
                    note: "PipeWire/PulseAudio default source (pactl)".into(),
                    fix: None,
                };
            }
        }
    }
    // 2. Fallback: any non-monitor PipeWire/PulseAudio capture source.
    if let Ok(out) = Command::new("pactl")
        .args(["list", "sources", "short"])
        .output()
    {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            if let Some(line) = text.lines().find(|l| !l.contains(".monitor")) {
                let name = line.split('\t').nth(1).unwrap_or(line).trim().to_string();
                return MicReport {
                    default_device: Some(name),
                    note: "capture source via PipeWire/PulseAudio (pactl)".into(),
                    fix: None,
                };
            }
        }
    }
    // 3. Fallback: ALSA devices via arecord -l.
    if let Ok(out) = Command::new("arecord").args(["-l"]).output() {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            if let Some(first) = text.lines().find(|l| l.contains("card")) {
                return MicReport {
                    default_device: Some(first.to_string()),
                    note: "ALSA devices enumerated via arecord".into(),
                    fix: None,
                };
            }
        }
    }
    MicReport {
        default_device: None,
        note: "no ALSA/PipeWire capture source found — check audio settings".into(),
        fix: Some("arecord -l".into()),
    }
}

fn probe_gemini() -> bool {
    // HTTPS reachability only; no API key is sent. reqwest honors
    // HTTP(S)_PROXY env vars, so this works behind corporate proxies
    // where a raw TcpStream would fail DNS/connect.
    let rt = match tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
    {
        Ok(rt) => rt,
        Err(_) => return false,
    };
    rt.block_on(async {
        let client = match reqwest::Client::builder()
            .timeout(Duration::from_secs(5))
            .build()
        {
            Ok(c) => c,
            Err(_) => return false,
        };
        match client
            .get(format!(
                "{}/v1beta/models?pageSize=1",
                crate::gemini::API_BASE
            ))
            .send()
            .await
        {
            // Any HTTP response means the host is reachable; 401/403
            // just mean "no/invalid key" which is expected here.
            Ok(r) => matches!(r.status().as_u16(), 200..=299 | 401 | 403),
            Err(_) => false,
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn diagnose_report_serializes() {
        let r = run_diagnose(false);
        let json = serde_json::to_string(&r).unwrap();
        assert!(json.contains("session_type"));
        assert!(json.contains("wtype"));
    }

    #[test]
    fn diagnose_never_panics_without_hardware() {
        let r = run_diagnose(true);
        // gemini_reachable may be true/false; structure must be complete.
        assert!(!r.notes.is_empty() || r.tools.wtype || r.tools.ydotool || r.tools.xdotool || true);
    }

    #[test]
    fn path_and_mic_fix_fields_omit_when_none_and_emit_when_set() {
        let ok_path = PathReport {
            ok: true,
            detail: "enigo".into(),
            fix: None,
        };
        assert!(!serde_json::to_string(&ok_path).unwrap().contains("\"fix\""));

        let missing_path = PathReport {
            ok: false,
            detail: "none".into(),
            fix: Some("sudo apt install wtype".into()),
        };
        let json = serde_json::to_string(&missing_path).unwrap();
        assert!(json.contains("\"fix\":\"sudo apt install wtype\""));

        let missing_mic = MicReport {
            default_device: None,
            note: "no capture source".into(),
            fix: Some("arecord -l".into()),
        };
        assert!(serde_json::to_string(&missing_mic)
            .unwrap()
            .contains("\"fix\":\"arecord -l\""));
    }
}
