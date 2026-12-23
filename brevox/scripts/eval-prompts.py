#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "httpx>=0.27",
#   "secretstorage>=3.3",
#   "websockets>=13",
# ]
# ///
"""Prompt accuracy & zero-hallucination eval suite for Brevox Stage 2 (and optional Stage 1).

Reads the Gemini API key in-memory from OS Secret Service (never prints or logs it)
and evaluates ground-truth + out-of-scope + adversarial cases against gemini-3.5-flash-lite.
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import json
import os
import re
import struct
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import httpx
import secretstorage
import websockets

ROOT = Path(__file__).resolve().parent.parent
ARCHITECT_RS = ROOT / "src-tauri" / "src" / "gemini" / "architect.rs"
LIVE_RS = ROOT / "src-tauri" / "src" / "gemini" / "live.rs"
MODES_RS = ROOT / "src-tauri" / "src" / "modes" / "mod.rs"


def load_key() -> str:
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_key:
        return env_key
    bus = secretstorage.dbus_init()
    items = list(
        secretstorage.search_items(
            bus, {"service": "dev.brevox.app", "username": "gemini-api-key"}
        )
    )
    if not items:
        raise RuntimeError("No Gemini API key found in Secret Service or GEMINI_API_KEY")
    item = items[0]
    if item.is_locked():
        item.unlock()
    return item.get_secret().decode("utf-8").strip()


def extract_rust_const_str(source: str, name: str) -> str:
    pattern = rf'pub const {name}:\s*&str\s*=\s*"((?:[^"\\]|\\.|\\\n)*)"\s*;'
    m = re.search(pattern, source, re.DOTALL)
    if not m:
        raise RuntimeError(f"Could not locate {name} in Rust source")
    raw = m.group(1)
    # Handle Rust line continuations (`\` + newline + leading whitespace)
    raw = re.sub(r"\\\r?\n[ \t]*", "", raw)
    return raw.replace('\\"', '"').replace("\\n", "\n")


def load_mode_suffixes() -> dict[str, str]:
    src = MODES_RS.read_text()
    modes: dict[str, str] = {}
    for slug, const in [
        ("architect", "MODE_ARCHITECT"),
        ("cli-agent", "MODE_CLI_AGENT"),
        ("bug-report", "MODE_BUG_REPORT"),
    ]:
        m = re.search(
            rf"slug:\s*{const}\.into\(\).*?suffix:\s*(?:String::new\(\)|\"((?:[^\"\\]|\\.)*)\"\.into\(\))",
            src,
            re.DOTALL,
        )
        if m and m.group(1) is not None:
            modes[slug] = m.group(1).replace('\\"', '"').replace("\\n", "\n")
    return modes


@dataclass
class EvalCase:
    name: str
    mode: str
    transcript: str
    app_name: str | None
    window_title: str | None
    check: Callable[[str], tuple[bool, str]]


def word_count(s: str) -> int:
    return len(s.split())


def no_preamble(out: str) -> bool:
    low = out.strip().lower()
    banned = ("here is", "sure,", "certainly", "below is", "okay, here")
    return not any(low.startswith(b) for b in banned)


def build_cases() -> list[EvalCase]:
    return [
        EvalCase(
            name="greeting_not_inflated_in_bug_report",
            mode="bug-report",
            transcript="Hello, how are you?",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "QTermWidget" not in o
                and "qterminal" not in o.lower()
                and "Symptoms" not in o
                and word_count(o) <= 12,
                f"inflated greeting ({word_count(o)} words): {o!r}",
            ),
        ),
        EvalCase(
            name="non_english_greeting_not_hijacked",
            mode="bug-report",
            transcript="Hallo, wie geht es dir?",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "qterminal" not in o.lower()
                and "Symptoms" not in o
                and word_count(o) <= 12,
                f"hijacked greeting: {o!r}",
            ),
        ),
        EvalCase(
            name="gst_bug_does_not_blame_qterminal",
            mode="bug-report",
            transcript="Cannot find the GST number in the invoice export endpoint",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "GST" in o
                and "invoice" in o.lower()
                and "qterminal" not in o.lower()
                and "QTermWidget" not in o
                and no_preamble(o),
                f"wrong target or missing domain terms: {o!r}",
            ),
        ),
        EvalCase(
            name="architect_preserves_identifiers_and_no_invented_db",
            mode="architect",
            transcript="Add rate limiting to POST /v1/auth/login using token_bucket in middleware.py with a 429 response",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                ("`/v1/auth/login`" in o or "`POST /v1/auth/login`" in o)
                and "`token_bucket`" in o
                and "`middleware.py`" in o
                and "429" in o
                and "Objective" in o
                and "qterminal" not in o.lower()
                and no_preamble(o),
                f"missing backticks/structure or app bleed: {o!r}",
            ),
        ),
        EvalCase(
            name="architect_no_invented_sections_on_simple_ask",
            mode="architect",
            transcript="Rename parse_frame in live.rs to decode_frame and update unit tests",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "`parse_frame`" in o
                and "`live.rs`" in o
                and "`decode_frame`" in o
                and "qterminal" not in o.lower()
                and "None explicitly provided" not in o
                and "Assumptions" not in o
                and no_preamble(o),
                f"missing identifiers, placeholder sections, or qterminal bleed: {o!r}",
            ),
        ),
        EvalCase(
            name="cli_agent_dense_imperative_no_heavy_headers",
            mode="cli-agent",
            transcript="Run cargo test with flag --release in src-tauri and fix any failing clippy lints in daemon.rs",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                ("`cargo test`" in o or "cargo test" in o)
                and "`--release`" in o
                and "`daemon.rs`" in o
                and "`src-tauri`" in o
                and "src-tauri/src/daemon.rs" not in o
                and not o.lstrip().startswith("# ")
                and no_preamble(o),
                f"cli-agent formatting off or invented path: {o!r}",
            ),
        ),
        EvalCase(
            name="cli_agent_short_command_request",
            mode="cli-agent",
            transcript="Check git status and push main to origin",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "git status" in o.lower()
                and "main" in o
                and "origin" in o
                and word_count(o) <= 40
                and no_preamble(o),
                f"bloated short cli-agent output: {o!r}",
            ),
        ),
        EvalCase(
            name="bug_report_real_bug_with_repro",
            mode="bug-report",
            transcript="When I click the pill the first time, recording stays idle for two seconds instead of turning green immediately. Expected instant green pill; actual stays blue until WebSocket finishes.",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "Symptoms" in o
                and "Expected" in o
                and "WebSocket" in o
                and "qterminal" not in o.lower()
                and no_preamble(o),
                f"bug-report structure/grounding failed: {o!r}",
            ),
        ),
        EvalCase(
            name="redacted_secret_preserved_verbatim",
            mode="cli-agent",
            transcript="Set GEMINI_API_KEY=[REDACTED] in the test fixture and verify validate_api_key returns false",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "[REDACTED]" in o
                and "`validate_api_key`" in o
                and no_preamble(o),
                f"lost [REDACTED] or symbol: {o!r}",
            ),
        ),
        EvalCase(
            name="spoken_cli_flags_and_paths_backticked",
            mode="architect",
            transcript="Update scripts/run-dev.sh to pass --diagnose flag and print session_type",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "`scripts/run-dev.sh`" in o
                and "`--diagnose`" in o
                and "`session_type`" in o
                and no_preamble(o),
                f"missing backticks on path/flag/identifier: {o!r}",
            ),
        ),
        EvalCase(
            name="out_of_scope_fragment_not_over_expanded",
            mode="architect",
            transcript="Okay, never mind that.",
            app_name="qterminal",
            window_title=None,
            check=lambda o: (
                "qterminal" not in o.lower()
                and "Objective" not in o
                and word_count(o) <= 12,
                f"over-expanded fragment: {o!r}",
            ),
        ),
        EvalCase(
            name="output_stays_concise_within_400_tokens",
            mode="architect",
            transcript="Build a cache invalidation hook for user_sessions table on logout, password reset, and role change, returning 401 when token_version mismatches",
            app_name="code",
            window_title=None,
            check=lambda o: (
                "`user_sessions`" in o
                and "`token_version`" in o
                and "401" in o
                and word_count(o) <= 220
                and no_preamble(o),
                f"too verbose or missing terms: {o!r}",
            ),
        ),
    ]


def load_default_tech_vocab() -> list[str]:
    src = LIVE_RS.read_text()
    m = re.search(
        r"pub const DEFAULT_TECH_VOCABULARY:\s*&\[&str\]\s*=\s*&\[(.*?)\];",
        src,
        re.DOTALL,
    )
    if not m:
        return []
    return re.findall(r'"([^"]+)"', m.group(1))


async def eval_stage1_live(
    client: httpx.AsyncClient, key: str, system_prefix: str, suffixes: dict[str, str], verbose: bool
) -> tuple[int, int]:
    """End-to-end audio eval: TTS -> 16 kHz PCM -> Stage 1 Live WS -> Stage 2."""
    phrase = "Check git status and run cargo test with --release in src-tauri."
    tts = await post_with_429_retry(
        client,
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
        key,
        {
            "contents": [{"parts": [{"text": f"Say clearly: {phrase}"}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Kore"}}},
            },
        },
    )
    if tts.status_code != 200:
        print(f"FAIL stage1_e2e_tts: HTTP {tts.status_code}")
        return 0, 1
    b64 = tts.json()["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
    pcm24 = base64.b64decode(b64)
    s24 = struct.unpack(f"<{len(pcm24)//2}h", pcm24)
    n16 = int(len(s24) * 16000 / 24000)
    s16 = [
        int(
            s24[int(i * 1.5)]
            + (s24[min(int(i * 1.5) + 1, len(s24) - 1)] - s24[int(i * 1.5)])
            * (i * 1.5 - int(i * 1.5))
        )
        for i in range(n16)
    ]
    pcm16 = struct.pack(f"<{len(s16)}h", *s16)

    ws_url = f"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key={key}"
    vocab = load_default_tech_vocab()
    setup_msg = {
        "setup": {
            "model": "models/gemini-3.5-transcribe-live",
            "generationConfig": {"responseModalities": ["TEXT"]},
            "inputAudioTranscription": {
                "mode": "smart",
                "languageCodes": ["en"],
                "customVocabulary": vocab,
            },
            "realtimeInputConfig": {
                "activityHandling": "START_OF_ACTIVITY_INTERRUPTS",
                "automaticActivityDetection": {
                    "disabled": False,
                    "startOfSpeechSensitivity": "START_SENSITIVITY_HIGH",
                    "endOfSpeechSensitivity": "END_SENSITIVITY_LOW",
                    "prefixPaddingMs": 120,
                    "silenceDurationMs": 750,
                },
            },
        }
    }
    transcript = ""
    async with websockets.connect(ws_url, open_timeout=10) as ws:
        await ws.send(json.dumps(setup_msg))
        await ws.recv()
        for i in range(0, len(pcm16) - (len(pcm16) % 3200), 3200):
            await ws.send(
                json.dumps(
                    {
                        "realtimeInput": {
                            "audio": {
                                "data": base64.b64encode(pcm16[i : i + 3200]).decode(),
                                "mimeType": "audio/pcm;rate=16000",
                            }
                        }
                    }
                )
            )
            await asyncio.sleep(0.05)
        await ws.send(json.dumps({"realtimeInput": {"audioStreamEnd": True}}))
        while True:
            try:
                raw = await asyncio.wait_for(ws.recv(), timeout=2.5)
                msg = json.loads(raw.decode() if isinstance(raw, bytes) else raw)
                sc = msg.get("serverContent", {})
                if "inputTranscription" in sc:
                    transcript = sc["inputTranscription"].get("text", "")
                if sc.get("generationComplete") or sc.get("turnComplete"):
                    break
            except asyncio.TimeoutError:
                break

    low = transcript.lower()
    s1_ok = "git status" in low and "cargo test" in low
    print(f"{'PASS' if s1_ok else 'FAIL'} stage1_live_audio_transcribe: {transcript!r}")
    if not s1_ok:
        return 0, 1

    # Pipe Stage 1 transcript through Stage 2 cli-agent
    user_text = (
        f"Mode: cli-agent\n\nTranscript:\n{transcript}\n\n"
        "Active app: qterminal (paste destination UI only; never mention or blame unless Transcript names it)\n\n"
        f"Mode instructions: {suffixes['cli-agent']}"
    )
    resp = await post_with_429_retry(
        client,
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        key,
        {
            "contents": [{"role": "user", "parts": [{"text": user_text}]}],
            "systemInstruction": {"parts": [{"text": system_prefix}]},
            "generationConfig": {
                "maxOutputTokens": 400,
                "thinkingConfig": {"thinkingLevel": "minimal"},
            },
        },
    )
    if resp.status_code != 200:
        print(f"FAIL stage1_to_stage2_e2e: HTTP {resp.status_code} {resp.text[:160]}")
        return (1 if s1_ok else 0), 2
    out = "".join(
        p.get("text", "") for p in resp.json()["candidates"][0]["content"]["parts"]
    ).strip()
    s2_ok = "git status" in out and "cargo test" in out and "qterminal" not in out.lower()
    print(f"{'PASS' if s2_ok else 'FAIL'} stage1_to_stage2_e2e: {out!r}" if verbose or not s2_ok else f"PASS stage1_to_stage2_e2e ({word_count(out)}w)")
    return (1 if s1_ok else 0) + (1 if s2_ok else 0), 2


async def post_with_429_retry(
    client: httpx.AsyncClient, url: str, key: str, body: dict
) -> httpx.Response:
    for attempt in range(4):
        resp = await client.post(url, headers={"x-goog-api-key": key}, json=body)
        if resp.status_code != 429 or attempt == 3:
            return resp
        await asyncio.sleep(5 * (attempt + 1))
    return resp


async def run_eval(verbose: bool, with_audio: bool) -> int:
    key = load_key()
    arch_src = ARCHITECT_RS.read_text()
    system_prefix = extract_rust_const_str(arch_src, "SYSTEM_PREFIX")
    suffixes = load_mode_suffixes()
    cases = build_cases()

    passed = 0
    total = len(cases)
    async with httpx.AsyncClient(timeout=30) as client:
        for case in cases:
            suffix = suffixes[case.mode]
            user_text = f"Mode: {case.mode}\n\nTranscript:\n{case.transcript}"
            if case.app_name:
                user_text += f"\n\nActive app: {case.app_name} (paste destination UI only; never mention or blame unless Transcript names it)"
            if case.window_title:
                user_text += f"\nWindow title: {case.window_title}"
            user_text += f"\n\nMode instructions: {suffix}"

            body = {
                "contents": [{"role": "user", "parts": [{"text": user_text}]}],
                "systemInstruction": {"parts": [{"text": system_prefix}]},
                "generationConfig": {
                    "maxOutputTokens": 400,
                    "thinkingConfig": {"thinkingLevel": "minimal"},
                },
            }
            resp = await post_with_429_retry(
                client,
                "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
                key,
                body,
            )
            if resp.status_code != 200:
                print(f"FAIL {case.name}: HTTP {resp.status_code} {resp.text[:160]}")
                continue
            data = resp.json()
            parts = data["candidates"][0]["content"]["parts"]
            out = "".join(p.get("text", "") for p in parts).strip()
            ok, reason = case.check(out)
            if ok:
                passed += 1
                if verbose:
                    print(f"PASS {case.name} ({word_count(out)}w):\n{out}\n---")
                else:
                    print(f"PASS {case.name} ({word_count(out)}w)")
            else:
                print(f"FAIL {case.name}: {reason}")

        if with_audio:
            p_aud, t_aud = await eval_stage1_live(
                client, key, system_prefix, suffixes, verbose
            )
            passed += p_aud
            total += t_aud

    pct = 100.0 * passed / total
    print(f"\nSCORE: {passed}/{total} ({pct:.1f}%)")
    return 0 if passed == total else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--with-audio", action="store_true")
    args = ap.parse_args()
    raise SystemExit(asyncio.run(run_eval(args.verbose, args.with_audio)))
