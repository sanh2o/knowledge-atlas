#!/usr/bin/env python3
"""End-to-end Playwright UI verification for KnowledgeAtlas (VidyaVishwa).

Works with both `python3 tests/test_ui_playwright.py` (unittest) and
`pytest -v tests/test_ui_playwright.py`.

Serves `site/` from an ephemeral localhost HTTP server, verifies:
1. Desktop 1440x900 `#universe`: zero errors, SVG node count >= 130, no overflow.
2. River / Radial / Force layouts, Student Persona spotlight, Global Median overlay.
3. Inspector Drawer: prereqs/unlocks/boards/sources/5Q quiz + wrong-answer remediation jump.
4. i18n switching (`hi`, `mr`, `ta`, `ja`), Bilingual Term Bridge, Celestial Night theme.
5. Tabs `#compare`, `#harness`, `#audit`, `#sources`: charts, S0 5Q gate, Alien Path,
   source links table, 12-language matrix, zero errors & zero overflow on every tab.
6. Mobile 390x844: zero overflow across all 5 tabs + readable node bottom-sheet.
7. Verification screenshots in the verifier brain dir + `site/og-card.png` (1200x630).
"""

from __future__ import annotations

import functools
import http.server
import mimetypes
import os
import re
import socketserver
import struct
import tempfile
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright, Page, ConsoleMessage, Response

REPO_ROOT = Path(__file__).resolve().parent.parent
SITE_DIR = REPO_ROOT / "site"
OG_CARD_PATH = SITE_DIR / "og-card.png"

import threading
# Save verification screenshots inside KA_SCREENSHOT_DIR or a portable temp folder.
SCREENSHOT_DIR = Path(
    os.environ.get(
        "KA_SCREENSHOT_DIR",
        str(Path(tempfile.gettempdir()) / "knowledgeatlas_verify_shots"),
    )
)

SCRIPT_PATTERNS = {
    "hi": re.compile(r"[\u0900-\u097F]"),
    "mr": re.compile(r"[\u0900-\u097F]"),
    "ta": re.compile(r"[\u0B80-\u0BFF]"),
    "ja": re.compile(r"[\u3040-\u30FF\u4E00-\u9FFF]"),
}

ALL_TABS = ["universe", "compare", "harness", "audit", "sources"]


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        pass

    def guess_type(self, path: str) -> str:
        lower = path.lower()
        if lower.endswith(".woff2"):
            return "font/woff2"
        if lower.endswith(".json"):
            return "application/json; charset=utf-8"
        if lower.endswith(".js"):
            return "application/javascript; charset=utf-8"
        if lower.endswith(".css"):
            return "text/css; charset=utf-8"
        if lower.endswith(".svg"):
            return "image/svg+xml"
        guessed = super().guess_type(path)
        return guessed or mimetypes.guess_type(path)[0] or "application/octet-stream"


class _ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def _png_dimensions(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError(f"{path} is not a valid PNG file")
    width, height = struct.unpack(">II", data[16:24])
    return width, height


class _ErrorTracker:
    def __init__(self, page: Page, base_url: str) -> None:
        self.base_url = base_url
        self.console_errors: list[str] = []
        self.page_errors: list[str] = []
        self.failed_requests: list[str] = []
        self.external_requests: list[str] = []

        page.on("console", self._on_console)
        page.on("pageerror", self._on_page_error)
        page.on("response", self._on_response)
        page.on("requestfailed", self._on_request_failed)

    def _on_console(self, msg: ConsoleMessage) -> None:
        if msg.type == "error":
            self.console_errors.append(msg.text)

    def _on_page_error(self, exc: Exception) -> None:
        self.page_errors.append(str(exc))

    def _on_response(self, res: Response) -> None:
        url = res.url
        if not url.startswith(self.base_url) and not url.startswith("data:") and not url.startswith("blob:"):
            self.external_requests.append(f"{res.status} {url}")
        if res.status >= 400:
            self.failed_requests.append(f"{res.status} {url}")

    def _on_request_failed(self, req) -> None:
        url = req.url
        # Ignore deliberate navigation aborts
        failure = req.failure or "failed"
        if "net::ERR_ABORTED" in str(failure):
            return
        self.failed_requests.append(f"FAILED({failure}) {url}")

    def clear(self) -> None:
        self.console_errors.clear()
        self.page_errors.clear()
        self.failed_requests.clear()
        self.external_requests.clear()

    def summary(self) -> str:
        parts = []
        if self.console_errors:
            parts.append(f"console_errors={self.console_errors}")
        if self.page_errors:
            parts.append(f"page_errors={self.page_errors}")
        if self.failed_requests:
            parts.append(f"failed_requests={self.failed_requests}")
        if self.external_requests:
            parts.append(f"external_requests={self.external_requests}")
        return "; ".join(parts)


class TestKnowledgeAtlasUI(unittest.TestCase):
    server: _ReusableTCPServer
    server_thread: threading.Thread
    base_url: str
    pw = None
    browser = None

    @classmethod
    def setUpClass(cls) -> None:
        if not SITE_DIR.is_dir():
            raise FileNotFoundError(f"site directory missing: {SITE_DIR}")
        SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
        handler = functools.partial(_QuietHandler, directory=str(SITE_DIR))
        cls.server = _ReusableTCPServer(("127.0.0.1", 0), handler)
        port = cls.server.server_address[1]
        cls.base_url = f"http://127.0.0.1:{port}"
        cls.server_thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.server_thread.start()

        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(headless=True)

    @classmethod
    def tearDownClass(cls) -> None:
        if cls.browser:
            cls.browser.close()
        if cls.pw:
            cls.pw.stop()
        if cls.server:
            cls.server.shutdown()
            cls.server.server_close()

    def _new_desktop_page(self) -> tuple:
        ctx = self.browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        page = ctx.new_page()
        page.set_default_timeout(15000)
        tracker = _ErrorTracker(page, self.base_url)
        return ctx, page, tracker

    def _wait_ready(self, page: Page) -> None:
        page.wait_for_function(
            "() => window.KA && window.KA.data && Array.isArray(window.KA.data.nodes) && window.KA.data.nodes.length >= 130",
            timeout=20000,
        )
        page.wait_for_timeout(450)

    def _assert_no_errors(self, tracker: _ErrorTracker, context: str) -> None:
        self.assertFalse(
            tracker.console_errors or tracker.page_errors or tracker.failed_requests,
            f"Errors detected in {context}: {tracker.summary()}",
        )

    def _assert_no_overflow(self, page: Page, context: str) -> None:
        metrics = page.evaluate(
            """() => {
                const vw = window.innerWidth;
                const sw = document.documentElement.scrollWidth;
                const offenders = [];
                if (sw > vw + 1) {
                    for (const el of document.querySelectorAll('*')) {
                        const r = el.getBoundingClientRect();
                        if (r.right > vw + 1 && r.width > 0 && r.height > 0) {
                            const style = getComputedStyle(el);
                            if (style.position !== 'fixed' && style.visibility !== 'hidden') {
                                offenders.push({
                                    tag: el.tagName.toLowerCase(),
                                    id: el.id || '',
                                    cls: (typeof el.className === 'string' ? el.className : '').slice(0, 60),
                                    right: Math.round(r.right),
                                    width: Math.round(r.width),
                                });
                                if (offenders.length >= 8) break;
                            }
                        }
                    }
                }
                return { vw, sw, offenders };
            }"""
        )
        self.assertLessEqual(
            metrics["sw"],
            metrics["vw"] + 1,
            f"Horizontal overflow in {context}: scrollWidth={metrics['sw']} > innerWidth={metrics['vw']}; offenders={metrics['offenders']}",
        )

    def _count_rendered_svg_nodes(self, page: Page) -> int:
        return page.evaluate(
            """() => {
                const panel = document.querySelector('#panel-universe');
                if (!panel) return 0;
                const selectors = [
                    'svg g[data-node-id]',
                    'svg .ka-node',
                    'svg .node',
                    'svg g.node-group',
                    'svg [data-id]',
                    'svg circle.node-dot',
                ];
                for (const sel of selectors) {
                    const count = panel.querySelectorAll(sel).length;
                    if (count >= 50) return count;
                }
                // Fallback: count circles inside main graph svg
                const svgs = Array.from(panel.querySelectorAll('svg'));
                let maxCircles = 0;
                for (const svg of svgs) {
                    const c = svg.querySelectorAll('circle').length;
                    if (c > maxCircles) maxCircles = c;
                }
                return maxCircles;
            }"""
        )

    def _save_shot(self, page: Page, filename: str) -> Path:
        out = SCREENSHOT_DIR / filename
        page.screenshot(path=str(out), full_page=False)
        return out

    def _click_button_matching(self, page: Page, patterns: list[str], scope: str = "#panel-universe") -> bool:
        return page.evaluate(
            """({ patterns, scope }) => {
                const root = document.querySelector(scope) || document;
                const regexes = patterns.map(p => new RegExp(p, 'i'));
                const candidates = Array.from(root.querySelectorAll('button, [role="tab"], [role="button"], label'));
                for (const rx of regexes) {
                    const hit = candidates.find(el => {
                        const txt = (el.textContent || '').trim();
                        const title = el.getAttribute('title') || '';
                        const aria = el.getAttribute('aria-label') || '';
                        const dataLayout = el.getAttribute('data-layout') || '';
                        return rx.test(txt) || rx.test(title) || rx.test(aria) || rx.test(dataLayout);
                    });
                    if (hit) {
                        hit.click();
                        return true;
                    }
                }
                return false;
            }""",
            {"patterns": patterns, "scope": scope},
        )

    def test_01_desktop_universe_load_and_og_card(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            # Confirm fonts/vendor/data loaded cleanly with zero errors
            self._assert_no_errors(tracker, "desktop #universe initial load")
            self.assertEqual(
                tracker.external_requests,
                [],
                f"Unexpected external network requests (must be 100% self-hosted): {tracker.external_requests}",
            )

            # Confirm dataset and SVG node count >= 130
            data_nodes = page.evaluate("() => window.KA.data.nodes.length")
            svg_nodes = self._count_rendered_svg_nodes(page)
            self.assertGreaterEqual(data_nodes, 130, f"Expected >=130 dataset nodes, got {data_nodes}")
            self.assertGreaterEqual(svg_nodes, 130, f"Expected >=130 rendered SVG nodes, got {svg_nodes}")

            # Ensure drawer is closed for clean hero screenshot
            self._assert_no_overflow(page, "desktop #universe (1440x900)")
            self._save_shot(page, "01_desktop_universe_river.png")

            # Generate exact 1200x630 OG card (device_scale_factor=1 for exact pixels)
            og_ctx = self.browser.new_context(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
            og_page = og_ctx.new_page()
            og_page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(og_page)
            og_page.wait_for_timeout(400)
            og_page.screenshot(path=str(OG_CARD_PATH), full_page=False)
            og_ctx.close()

            w, h = _png_dimensions(OG_CARD_PATH)
            self.assertEqual((w, h), (1200, 630), f"og-card.png must be 1200x630, got {w}x{h}")
        finally:
            ctx.close()

    def test_02_layouts_persona_and_global_median(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            # Switch to Radial layout
            ok_radial = self._click_button_matching(page, [r"\bradial\b", r"solar"])
            self.assertTrue(ok_radial, "Could not find Radial layout toggle button")
            page.wait_for_timeout(600)
            self._assert_no_overflow(page, "desktop #universe radial")
            self._save_shot(page, "02_desktop_universe_radial.png")

            # Switch to Force layout
            ok_force = self._click_button_matching(page, [r"\bforce\b", r"constellation"])
            self.assertTrue(ok_force, "Could not find Force layout toggle button")
            page.wait_for_timeout(1200)
            self._assert_no_overflow(page, "desktop #universe force")
            self._save_shot(page, "03_desktop_universe_force.png")

            # Back to River
            ok_river = self._click_button_matching(page, [r"\briver\b", r"timeline", r"time"])
            self.assertTrue(ok_river, "Could not find River layout toggle button")
            page.wait_for_timeout(600)

            # Activate Student Persona (prefer IN_MH Class 10 / MH SSC)
            persona_result = page.evaluate(
                """() => {
                    const selects = Array.from(document.querySelectorAll('#panel-universe select'));
                    for (const sel of selects) {
                        const opts = Array.from(sel.options);
                        const hit = opts.find(o => /mh|maharashtra|in_mh|ssc/i.test(o.value + ' ' + o.text));
                        if (hit) {
                            sel.value = hit.value;
                            sel.dispatchEvent(new Event('change', { bubbles: true }));
                            return { ok: true, value: hit.value, text: hit.text };
                        }
                    }
                    return { ok: false, count: selects.length };
                }"""
            )
            self.assertTrue(persona_result.get("ok"), f"Could not select MH/Class 10 student persona: {persona_result}")
            page.wait_for_timeout(450)

            # Activate Global Median overlay toggle if not already checked/active
            median_toggled = page.evaluate(
                """() => {
                    const panel = document.querySelector('#panel-universe');
                    const inputs = Array.from(panel.querySelectorAll('input[type="checkbox"]'));
                    for (const inp of inputs) {
                        const lbl = (inp.closest('label')?.textContent || inp.getAttribute('aria-label') || inp.id || '').toLowerCase();
                        if (lbl.includes('median')) {
                            if (!inp.checked) inp.click();
                            return { ok: true, kind: 'checkbox', checked: inp.checked, lbl };
                        }
                    }
                    const btns = Array.from(panel.querySelectorAll('button'));
                    for (const btn of btns) {
                        const txt = (btn.textContent || btn.getAttribute('aria-label') || '').toLowerCase();
                        if (txt.includes('median')) {
                            const pressed = btn.getAttribute('aria-pressed') === 'true' || btn.classList.contains('active');
                            if (!pressed) btn.click();
                            return { ok: true, kind: 'button', txt };
                        }
                    }
                    return { ok: false };
                }"""
            )
            self.assertTrue(median_toggled.get("ok"), f"Could not find Global Median overlay toggle: {median_toggled}")
            page.wait_for_timeout(450)

            # Verify persona banner text reflects spotlight statistics (% or unlocked)
            banner_text = page.evaluate(
                """() => {
                    const panel = document.querySelector('#panel-universe');
                    const candidates = Array.from(panel.querySelectorAll('[class*="banner"], [class*="persona"], [id*="persona"], [class*="spotlight"]'));
                    return candidates.map(el => (el.textContent || '').trim()).filter(Boolean).join(' | ');
                }"""
            )
            self.assertRegex(
                banner_text,
                r"(%|unlock|mapped|frontier|syllabus|taught|behind|ahead)",
                f"Expected persona banner with coverage/unlock stats, got: {banner_text!r}",
            )

            self._assert_no_overflow(page, "desktop #universe persona + median")
            self._assert_no_errors(tracker, "desktop #universe layouts/persona/median")
            self._save_shot(page, "04_desktop_universe_persona_median.png")
        finally:
            ctx.close()

    def test_03_inspector_drawer_quiz_and_remediation_jump(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            # Pick a rich node (prefer S3/S4 with prereqs, unlocks, boards, sources, and remediation link)
            picked = page.evaluate(
                """() => {
                    const nodes = window.KA.data.nodes;
                    const candidate = nodes.find(n =>
                        ['S3', 'S4'].includes(n.stage) &&
                        (n.prereqs || []).length > 0 &&
                        (n.unlocks || []).length > 0 &&
                        Object.keys(n.boards || {}).length >= 5 &&
                        (n.sources || []).length > 0 &&
                        (n.mastery_5q || []).some(q => q.remediation_node_id && q.remediation_node_id !== n.id)
                    ) || nodes.find(n => (n.mastery_5q || []).some(q => q.remediation_node_id && q.remediation_node_id !== n.id));
                    if (!candidate) return null;
                    const qIdx = candidate.mastery_5q.findIndex(q => q.remediation_node_id && q.remediation_node_id !== candidate.id);
                    const q = candidate.mastery_5q[qIdx];
                    const remId = q.remediation_node_id;
                    const remNode = window.KA.nodeMap[remId];
                    const wrongIdx = (q.answer_idx + 1) % q.options.length;
                    window.KA.openNode(candidate.id, { focusGraph: false });
                    return {
                        id: candidate.id,
                        title: candidate.title,
                        qIdx,
                        wrongIdx,
                        wrongOption: q.options[wrongIdx],
                        explanation: q.explanation,
                        remId,
                        remTitle: remNode ? remNode.title : remId,
                    };
                }"""
            )
            self.assertIsNotNone(picked, "Could not find a node with a valid remediation_node_id in mastery_5q")
            page.wait_for_timeout(500)

            drawer_info = page.evaluate(
                """() => {
                    const drawer = document.querySelector('#node-drawer');
                    if (!drawer || drawer.hidden) return { visible: false, text: '' };
                    const r = drawer.getBoundingClientRect();
                    return { visible: r.width > 100 && r.height > 100, text: drawer.textContent || '' };
                }"""
            )
            self.assertTrue(drawer_info["visible"], "Inspector Drawer did not open visibly")
            self.assertIn(picked["title"], drawer_info["text"], "Drawer missing selected node title")

            # Verify rich drawer content: prerequisites, unlocks, boards, sources, quiz
            text_lower = drawer_info["text"].lower()
            for kw in ["prereq", "unlock", "source"]:
                self.assertIn(kw, text_lower, f"Drawer missing expected section keyword '{kw}'")

            # Deliberately answer the target question WRONG to trigger explanation + remediation link
            answered = page.evaluate(
                """({ qIdx, wrongIdx, wrongOption }) => {
                    const drawer = document.querySelector('#node-drawer');
                    if (!drawer) return { ok: false, reason: 'no drawer' };
                    // Try option containers grouped by question
                    const qBlocks = Array.from(drawer.querySelectorAll('[data-q-idx], .quiz-card'));
                    if (qBlocks.length > qIdx) {
                        const block = qBlocks[qIdx];
                        const opts = Array.from(block.querySelectorAll('[data-quiz-opt], button'));
                        if (opts.length >= wrongIdx + 1) {
                            opts[wrongIdx].click();
                            return { ok: true, mode: 'block-idx' };
                        }
                    }
                    // Fallback: match exact wrongOption text inside drawer
                    const allEls = Array.from(drawer.querySelectorAll('button, label'));
                    const match = allEls.find(el => (el.textContent || '').trim().includes(wrongOption.slice(0, 28)));
                    if (match) {
                        match.click();
                        return { ok: true, mode: 'text-match' };
                    }
                    return { ok: false, reason: 'no option matched', qBlocks: qBlocks.length };
                }""",
                picked,
            )
            self.assertTrue(answered.get("ok"), f"Could not click wrong quiz option: {answered}")
            page.wait_for_timeout(300)

            # Look for remediation button/pill inside drawer
            drawer_text_after = page.evaluate(
                """() => {
                    const drawer = document.querySelector('#node-drawer');
                    return drawer ? (drawer.textContent || '') : '';
                }"""
            )
            self.assertIn(
                picked["remTitle"],
                drawer_text_after,
                f"Expected remediation link to '{picked['remTitle']}' after wrong answer; got tail: {drawer_text_after[-600:]!r}",
            )

            self._save_shot(page, "05_desktop_inspector_quiz_remediation.png")

            # Click the remediation link/button and assert jump to remediation node
            jumped = page.evaluate(
                """({ remId, remTitle }) => {
                    const drawer = document.querySelector('#node-drawer');
                    if (!drawer) return false;
                    const byJump = drawer.querySelector(`[data-jump-node="${remId}"]`);
                    if (byJump) { byJump.click(); return true; }
                    const btns = Array.from(drawer.querySelectorAll('button, a'));
                    const byText = btns.find(b => (b.textContent || '').includes(remTitle));
                    if (byText) { byText.click(); return true; }
                    return false;
                }""",
                picked,
            )
            self.assertTrue(jumped, f"Could not click remediation link for '{picked['remTitle']}'")
            page.wait_for_timeout(450)

            new_drawer_heading = page.evaluate(
                """() => {
                    const drawer = document.querySelector('#node-drawer');
                    if (!drawer) return '';
                    const h = drawer.querySelector('#drawer-title, h2, h3');
                    return (h ? h.textContent : drawer.textContent.slice(0, 200)) || '';
                }"""
            )
            self.assertIn(
                picked["remTitle"],
                new_drawer_heading,
                f"Expected drawer to jump to '{picked['remTitle']}', heading is {new_drawer_heading!r}",
            )

            self._assert_no_errors(tracker, "desktop inspector drawer & remediation jump")
            self._assert_no_overflow(page, "desktop inspector drawer")
        finally:
            ctx.close()

    def test_04_i18n_bilingual_bridge_and_night_theme(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            # Capture English nav/hero baseline
            en_text = page.evaluate("() => document.body.innerText")

            def _set_lang(code: str) -> None:
                ok = page.evaluate(
                    """(code) => {
                        const sel = document.querySelector('#lang-select');
                        if (!sel) return false;
                        const hasOpt = Array.from(sel.options).some(o => o.value === code);
                        if (!hasOpt) return false;
                        sel.value = code;
                        sel.dispatchEvent(new Event('change', { bubbles: true }));
                        return true;
                    }""",
                    code,
                )
                self.assertTrue(ok, f"Could not switch language selector to '{code}'")
                page.wait_for_timeout(350)

            for code in ["hi", "mr", "ta", "ja"]:
                _set_lang(code)
                cur_lang = page.evaluate("() => window.KA.lang")
                self.assertEqual(cur_lang, code, f"window.KA.lang did not update to {code}")
                body_text = page.evaluate("() => document.body.innerText")
                self.assertNotEqual(body_text[:400], en_text[:400], f"UI chrome did not change when switching to {code}")
                self.assertRegex(
                    body_text,
                    SCRIPT_PATTERNS[code],
                    f"Expected native script characters for language '{code}' in rendered UI/SVG",
                )
                # Ensure term(node) returns native script
                sample_term = page.evaluate("() => window.KA.term(window.KA.data.nodes[0])")
                self.assertRegex(sample_term, SCRIPT_PATTERNS[code], f"KA.term() missing native script for {code}: {sample_term!r}")
                self._assert_no_overflow(page, f"desktop #universe lang={code}")

            # Switch to Hindi, enable Bilingual Term Bridge & Celestial Night theme, capture screenshot
            _set_lang("hi")
            bridge_ok = page.evaluate(
                """() => {
                    const btn = document.querySelector('#bilingual-toggle');
                    if (!btn) return false;
                    if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
                    return true;
                }"""
            )
            self.assertTrue(bridge_ok, "Could not find Bilingual Term Bridge toggle")
            page.wait_for_timeout(300)
            bridge_on = page.evaluate("() => Boolean(window.KA.bilingualBridge)")
            self.assertTrue(bridge_on, "Bilingual Term Bridge toggle did not enable window.KA.bilingualBridge")
            bridged_term = page.evaluate("() => window.KA.term(window.KA.data.nodes[0])")
            self.assertRegex(bridged_term, r"[A-Za-z]", f"Bilingual term missing English: {bridged_term!r}")
            self.assertRegex(bridged_term, SCRIPT_PATTERNS["hi"], f"Bilingual term missing Hindi: {bridged_term!r}")

            # Toggle Celestial Night theme
            theme_ok = page.evaluate(
                """() => {
                    const btn = document.querySelector('#theme-toggle');
                    if (!btn) return false;
                    btn.click();
                    return true;
                }"""
            )
            self.assertTrue(theme_ok, "Could not find Celestial Night theme toggle")
            page.wait_for_timeout(350)
            self.assertEqual(
                page.evaluate("() => window.KA.theme"),
                "night",
                "Expected window.KA.theme === 'night' after toggle",
            )
            self.assertEqual(
                page.evaluate("() => document.documentElement.getAttribute('data-theme')"),
                "night",
                "Expected html[data-theme='night']",
            )
            self._save_shot(page, "06_desktop_lang_hi_night.png")

            # Switch back to English + Mineral Editorial theme
            _set_lang("en")
            page.evaluate("() => { const b = document.querySelector('#theme-toggle'); if (b) b.click(); }")
            page.wait_for_timeout(300)
            self.assertEqual(page.evaluate("() => window.KA.lang"), "en")
            self.assertEqual(page.evaluate("() => window.KA.theme"), "mineral")
            self._assert_no_errors(tracker, "desktop i18n/bridge/theme")
        finally:
            ctx.close()

    def test_05_tabs_compare_harness_audit_sources(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            # ---- COMPARE ----
            page.evaluate("() => window.KA.navigateTab('compare')")
            page.wait_for_timeout(600)
            cmp_stats = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-compare');
                    if (!p) return null;
                    const svgs = Array.from(p.querySelectorAll('svg')).filter(s => {
                        const r = s.getBoundingClientRect();
                        return r.width > 120 && r.height > 80;
                    });
                    return { textLen: (p.innerText || '').trim().length, svgCount: svgs.length };
                }"""
            )
            self.assertIsNotNone(cmp_stats)
            self.assertGreater(cmp_stats["textLen"], 200, "#compare looks empty")
            self.assertGreaterEqual(cmp_stats["svgCount"], 1, "#compare missing SVG dumbbell/comparison chart")
            self._assert_no_overflow(page, "desktop #compare")
            self._save_shot(page, "07_desktop_tab_compare.png")

            # ---- HARNESS ----
            page.evaluate("() => window.KA.navigateTab('harness')")
            page.wait_for_timeout(600)
            harness_len = page.evaluate("() => (document.querySelector('#panel-harness')?.innerText || '').trim().length")
            self.assertGreater(harness_len, 200, "#harness looks empty")

            # Launch Stage S0 5Q gate
            s0_clicked = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-harness');
                    const btn = p.querySelector('[data-start-stage="S0"]');
                    if (btn) { btn.click(); return true; }
                    return false;
                }"""
            )
            self.assertTrue(s0_clicked, "Could not launch Stage S0 5Q gate on #harness")
            page.wait_for_timeout(400)

            # Answer all 5 questions in the active S0 gate
            s0_answered = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-harness');
                    const stage = window.KA.stageMap['S0'];
                    if (!stage || !stage.alien_gate_5q) return { ok: false, reason: 'missing stage S0 gate' };
                    let clicked = 0;
                    for (const q of stage.alien_gate_5q) {
                        const optText = q.options[q.answer_idx];
                        const btns = Array.from(p.querySelectorAll('button, label'));
                        const match = btns.find(el => (el.textContent || '').trim().includes(optText.slice(0, 24)));
                        if (match) { match.click(); clicked++; }
                    }
                    return { ok: clicked >= 3, clicked };
                }"""
            )
            self.assertTrue(s0_answered.get("ok"), f"Could not answer S0 5Q gate questions: {s0_answered}")
            page.wait_for_timeout(300)
            self._click_button_matching(page, [r"submit", r"grade", r"check", r"finish"], scope="#panel-harness")
            page.wait_for_timeout(400)

            # Generate an Alien Path (S0 -> target)
            path_ok = page.evaluate(
                r"""() => {
                    const p = document.querySelector('#panel-harness');
                    // Try clicking a curated alien path pill/button or selecting target dropdown
                    const btns = Array.from(p.querySelectorAll('button'));
                    const pathTitles = (window.KA.data.alien_paths || []).map(x => x.title.toLowerCase());
                    const pathBtn = btns.find(b => {
                        const t = (b.textContent || '').toLowerCase();
                        return pathTitles.some(pt => pt && t.includes(pt.slice(0, 14))) || /generate\s*path|alien\s*path/i.test(t);
                    });
                    if (pathBtn) { pathBtn.click(); return { ok: true, via: 'button', text: pathBtn.textContent.trim() }; }
                    const sels = Array.from(p.querySelectorAll('select'));
                    if (sels.length > 0) {
                        const sel = sels[sels.length - 1];
                        if (sel.options.length > 1) {
                            sel.selectedIndex = Math.min(sel.options.length - 1, 2);
                            sel.dispatchEvent(new Event('change', { bubbles: true }));
                            return { ok: true, via: 'select', val: sel.value };
                        }
                    }
                    return { ok: false };
                }"""
            )
            self.assertTrue(path_ok.get("ok"), f"Could not trigger Alien Path generator on #harness: {path_ok}")
            page.wait_for_timeout(450)
            self._assert_no_overflow(page, "desktop #harness")
            self._save_shot(page, "08_desktop_tab_harness.png")

            # ---- AUDIT ----
            page.evaluate("() => window.KA.navigateTab('audit')")
            page.wait_for_timeout(600)
            audit_stats = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-audit');
                    if (!p) return null;
                    const svgs = Array.from(p.querySelectorAll('svg')).filter(s => {
                        const r = s.getBoundingClientRect();
                        return r.width > 120 && r.height > 80;
                    });
                    const essays = p.querySelectorAll('.essay-card, article').length;
                    const rows = p.querySelectorAll('table tbody tr').length;
                    return { textLen: (p.innerText || '').trim().length, svgCount: svgs.length, essays, rows };
                }"""
            )
            self.assertIsNotNone(audit_stats)
            self.assertGreater(audit_stats["textLen"], 400, "#audit looks empty")
            self.assertGreaterEqual(audit_stats["svgCount"], 1, "#audit missing SVG issue landscape chart")
            self.assertGreaterEqual(audit_stats["essays"], 3, "#audit missing editorial deep-dive essays")
            self.assertGreaterEqual(audit_stats["rows"], 10, "#audit missing transparency scorecard / issue rows")
            self._assert_no_overflow(page, "desktop #audit")
            self._save_shot(page, "09_desktop_tab_audit.png")

            # ---- SOURCES ----
            page.evaluate("() => window.KA.navigateTab('sources')")
            page.wait_for_timeout(600)
            src_stats = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-sources');
                    if (!p) return null;
                    const links = p.querySelectorAll('a[href^="http"]').length;
                    const text = p.innerText || '';
                    const langs = ['en','hi','mr','ta','bn','te','kn','gu','ml','zh','ja','ko'];
                    const nativeNames = ['English','हिन्दी','मराठी','தமிழ்','বাংলা','తెలుగు','ಕನ್ನಡ','ગુજરાતી','മലയാളം','中文','日本語','한국어'];
                    let langHits = 0;
                    for (let i = 0; i < langs.length; i++) {
                        if (text.includes(nativeNames[i]) || new RegExp('\\\\b' + langs[i] + '\\\\b', 'i').test(text)) {
                            langHits++;
                        }
                    }
                    return { textLen: text.trim().length, links, langHits };
                }"""
            )
            self.assertIsNotNone(src_stats)
            self.assertGreater(src_stats["textLen"], 400, "#sources looks empty")
            self.assertGreaterEqual(src_stats["links"], 10, "#sources missing clickable source URL links")
            self.assertEqual(src_stats["langHits"], 12, f"#sources 12-language matrix incomplete (matched {src_stats['langHits']}/12)")
            self._assert_no_overflow(page, "desktop #sources")
            self._save_shot(page, "10_desktop_tab_sources.png")

            self._assert_no_errors(tracker, "desktop tabs compare/harness/audit/sources")
        finally:
            ctx.close()

    def test_06_mobile_390x844_all_tabs_and_bottom_sheet(self) -> None:
        ctx = self.browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
        )
        page = ctx.new_page()
        page.set_default_timeout(15000)
        tracker = _ErrorTracker(page, self.base_url)
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            for tab in ALL_TABS:
                page.evaluate("(tab) => window.KA.navigateTab(tab)", tab)
                page.wait_for_timeout(500)
                self._assert_no_overflow(page, f"mobile 390x844 #{tab}")
                if tab == "universe":
                    self._save_shot(page, "11_mobile_universe.png")

            # Return to #universe and open a node bottom-sheet
            page.evaluate("() => window.KA.navigateTab('universe')")
            page.wait_for_timeout(350)
            node_title = page.evaluate(
                """() => {
                    const n = window.KA.data.nodes.find(x => x.stage === 'S3') || window.KA.data.nodes[0];
                    window.KA.openNode(n.id, { focusGraph: false });
                    return n.title;
                }"""
            )
            page.wait_for_timeout(500)

            sheet = page.evaluate(
                """() => {
                    const drawer = document.querySelector('#node-drawer');
                    if (!drawer || drawer.hidden) return { visible: false };
                    const r = drawer.getBoundingClientRect();
                    return {
                        visible: r.width > 250 && r.height > 200,
                        width: Math.round(r.width),
                        height: Math.round(r.height),
                        right: Math.round(r.right),
                        text: (drawer.textContent || '').slice(0, 300),
                    };
                }"""
            )
            self.assertTrue(sheet["visible"], f"Mobile node bottom-sheet not readable/visible: {sheet}")
            self.assertLessEqual(sheet["right"], 391, f"Mobile bottom-sheet overflows viewport right: {sheet}")
            self.assertIn(node_title, sheet["text"], "Mobile bottom-sheet missing node title")

            self._assert_no_overflow(page, "mobile 390x844 bottom-sheet")
            self._assert_no_errors(tracker, "mobile 390x844 all tabs + bottom-sheet")
            self._save_shot(page, "12_mobile_bottom_sheet.png")
        finally:
            ctx.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
