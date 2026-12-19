#!/usr/bin/env python3
"""End-to-end Playwright UI verification for KnowledgeAtlas (VidyaVishwa) v2.0.

Works with both `python3 tests/test_ui_playwright.py` (unittest) and
`pytest -v tests/test_ui_playwright.py`.

Serves `site/` from an ephemeral localhost HTTP server, verifies:
1. Desktop 1440x900 `#universe`:
   - Default theme is Luminous Deep Cosmos (`data-theme="night"`).
   - Zero console errors, zero page errors, zero failed/external requests.
   - Immersive viewport fill: SVG stage height >= 65% of viewport (>= 585px).
   - Frame-1 landmark label clarity: >= 15 visible `.ka-node-label` elements
     with zero screen-space overlaps!
   - SVG node count >= 130, zero horizontal overflow.
   - Regenerates `site/og-card.png` (1200x630 Luminous Deep Cosmos hero).
2. Layouts (`river`/Stream, `radial`/Cosmos, `force`/Galaxy), 3 Guided Story
   Chips (`Alien's First Step`, `Class 10 -> 11 Cliff`, `Beyond Schooling`),
   collapsible Filters popover, Student Persona spotlight, and Global Median Aura.
3. Inspector Drawer: prereqs/unlocks/boards/sources/5Q quiz + wrong-answer
   remediation jump.
4. i18n switching (`hi`, `mr`, `ta`, `ja`), Bilingual Term Bridge, and toggling
   between Luminous Deep Cosmos (`night`) and Radiant Daylight Atlas (`mineral`).
5. Tabs `#compare`, `#harness`, `#audit`, `#sources`: charts, S0 5Q gate,
   Alien Path, source links table, 12-language matrix, zero errors & overflow.
6. Mobile 390x844: zero overflow across all 5 tabs + readable node bottom-sheet.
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
import threading
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright, Page, ConsoleMessage, Response

REPO_ROOT = Path(__file__).resolve().parent.parent
SITE_DIR = REPO_ROOT / "site"
OG_CARD_PATH = SITE_DIR / "og-card.png"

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
        failure = req.failure or "failed"
        if "net::ERR_ABORTED" in str(failure):
            return
        self.failed_requests.append(f"FAILED({failure}) {url}")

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
        page.wait_for_timeout(600)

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
                const nodes = panel.querySelectorAll('svg .ka-node, svg g[data-node-id]');
                return nodes.length;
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
                        return rx.test(txt) || rx.test(title) || rx.test(aria);
                    });
                    if (hit) { hit.click(); return true; }
                }
                return false;
            }""",
            {"patterns": patterns, "scope": scope},
        )

    def test_01_desktop_cosmos_load_viewport_labels_and_og_card(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            # Default theme MUST be Luminous Deep Cosmos ("night")
            self.assertEqual(
                page.evaluate("() => document.documentElement.getAttribute('data-theme')"),
                "night",
                "Expected default v2.0 theme to be data-theme='night' (Luminous Deep Cosmos)",
            )
            self.assertEqual(page.evaluate("() => window.KA.theme"), "night")

            # Confirm fonts/vendor/data loaded cleanly with zero errors & zero external requests
            self._assert_no_errors(tracker, "desktop #universe initial load")
            self.assertEqual(tracker.external_requests, [], f"Unexpected external requests: {tracker.external_requests}")

            # Confirm dataset & SVG node count >= 130
            data_nodes = page.evaluate("() => window.KA.data.nodes.length")
            svg_nodes = self._count_rendered_svg_nodes(page)
            self.assertGreaterEqual(data_nodes, 130, f"Expected >=130 dataset nodes, got {data_nodes}")
            self.assertGreaterEqual(svg_nodes, 130, f"Expected >=130 rendered SVG nodes, got {svg_nodes}")

            # Immersive viewport fill: SVG stage height >= 65% of 900px (>= 585px)
            svg_height = page.evaluate(
                """() => {
                    const svgs = Array.from(document.querySelectorAll('#panel-universe svg'));
                    return Math.max(0, ...svgs.map(s => s.getBoundingClientRect().height));
                }"""
            )
            self.assertGreaterEqual(svg_height, 585, f"Expected immersive #universe canvas >=585px tall (65% of 900px), got {svg_height:.1f}px")

            # Frame-1 landmark label clarity: >= 15 visible .ka-node-label with zero overlaps
            label_metrics = page.evaluate(
                """() => {
                    const labels = Array.from(document.querySelectorAll('#panel-universe svg .ka-node-label'));
                    const visible = [];
                    for (const el of labels) {
                        const style = getComputedStyle(el);
                        const op = parseFloat(style.opacity || '1');
                        if (style.display === 'none' || style.visibility === 'hidden' || op <= 0.05) continue;
                        const r = el.getBoundingClientRect();
                        if (r.width < 4 || r.height < 4) continue;
                        visible.push({
                            text: (el.textContent || '').trim(),
                            l: r.left, r: r.right, t: r.top, b: r.bottom,
                        });
                    }
                    const overlaps = [];
                    for (let i = 0; i < visible.length; i++) {
                        for (let j = i + 1; j < visible.length; j++) {
                            const a = visible[i], b = visible[j];
                            const xOverlap = Math.min(a.r, b.r) - Math.max(a.l, b.l);
                            const yOverlap = Math.min(a.b, b.b) - Math.max(a.t, b.t);
                            if (xOverlap > 1.5 && yOverlap > 1.5) {
                                overlaps.push([a.text, b.text, Math.round(xOverlap), Math.round(yOverlap)]);
                            }
                        }
                    }
                    return { total: labels.length, visibleCount: visible.length, overlaps };
                }"""
            )
            self.assertGreaterEqual(
                label_metrics["visibleCount"],
                15,
                f"Expected >=15 visible landmark labels on Frame 1, got {label_metrics['visibleCount']}",
            )
            self.assertEqual(
                label_metrics["overlaps"],
                [],
                f"Overlapping Frame-1 landmark labels detected: {label_metrics['overlaps'][:8]}",
            )

            self._assert_no_overflow(page, "desktop #universe Cosmos (1440x900)")
            self._save_shot(page, "01_desktop_cosmos_stream.png")

            # Generate exact 1200x630 Luminous Deep Cosmos OG card
            og_ctx = self.browser.new_context(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
            og_page = og_ctx.new_page()
            og_page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(og_page)
            og_page.wait_for_timeout(450)
            og_page.screenshot(path=str(OG_CARD_PATH), full_page=False)
            og_ctx.close()

            w, h = _png_dimensions(OG_CARD_PATH)
            self.assertEqual((w, h), (1200, 630), f"og-card.png must be 1200x630, got {w}x{h}")
        finally:
            ctx.close()

    def test_02_layouts_stories_filters_and_daylight_theme(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            # Switch to Cosmos (radial) layout
            page.locator('#panel-universe [data-layout="radial"]').click()
            page.wait_for_timeout(650)
            self._assert_no_overflow(page, "desktop #universe cosmos/radial")
            self._save_shot(page, "02_desktop_cosmos_cosmos.png")

            # Switch to Galaxy (force) layout
            page.locator('#panel-universe [data-layout="force"]').click()
            page.wait_for_timeout(1200)
            self._assert_no_overflow(page, "desktop #universe galaxy/force")
            self._save_shot(page, "03_desktop_cosmos_galaxy.png")

            # Back to Stream (river)
            page.locator('#panel-universe [data-layout="river"]').click()
            page.wait_for_timeout(650)

            # Test collapsible Filters popover opens and closes cleanly
            page.locator("#ka-filters-toggle").click()
            page.wait_for_timeout(250)
            self.assertFalse(
                page.evaluate("() => Boolean(document.querySelector('#ka-filters-popover')?.hidden)"),
                "Filters popover did not open",
            )
            page.locator("#ka-filters-close").click()
            page.wait_for_timeout(200)
            self.assertTrue(
                page.evaluate("() => Boolean(document.querySelector('#ka-filters-popover')?.hidden)"),
                "Filters popover did not close",
            )

            # Test all 3 Guided Story Chips
            story_chips = page.locator("#panel-universe .story-chip")
            self.assertGreaterEqual(story_chips.count(), 3, "Expected 3 Guided Story Chips")
            story_ids = page.evaluate(
                "() => Array.from(document.querySelectorAll('#panel-universe .story-chip')).map(el => el.getAttribute('data-story'))"
            )
            for sid in story_ids:
                page.locator(f'#panel-universe .story-chip[data-story="{sid}"]').click()
                page.wait_for_timeout(550)
                active = page.evaluate(
                    "(sid) => document.querySelector(`.story-chip[data-story='${sid}']`)?.classList.contains('active')",
                    sid,
                )
                self.assertTrue(active, f"Story chip '{sid}' did not activate")
                if "cliff" in (sid or "").lower() or "mh" in (sid or "").lower():
                    # Verify persona banner appears for Cliff story
                    banner_txt = page.evaluate("() => (document.querySelector('#ka-persona-banner')?.textContent || '').trim()")
                    self.assertRegex(banner_txt, r"(%|unlock|taught|frontier|syllabus)", f"Cliff story missing persona banner: {banner_txt!r}")
                    self._save_shot(page, "04_desktop_cosmos_cliff_story.png")

            # Deactivate story / reset to Stream cleanly for Daylight shot
            page.evaluate(
                """() => {
                    const clr = document.querySelector('#ka-persona-clear');
                    if (clr) clr.click();
                    const rst = Array.from(document.querySelectorAll('#panel-universe button')).find(b => /reset/i.test(b.getAttribute('title') || b.textContent || ''));
                    if (rst) rst.click();
                }"""
            )
            page.wait_for_timeout(500)

            # Toggle Median Aura button
            median_ok = self._click_button_matching(page, [r"median"], scope="#panel-universe")
            self.assertTrue(median_ok, "Could not find Global Median Aura toggle")
            page.wait_for_timeout(300)
            # Toggle back off for crisp Daylight default shot
            self._click_button_matching(page, [r"median"], scope="#panel-universe")
            page.wait_for_timeout(250)

            # Toggle to Radiant Daylight Atlas (data-theme="mineral")
            page.locator("#theme-toggle").click()
            page.wait_for_timeout(450)
            self.assertEqual(page.evaluate("() => document.documentElement.getAttribute('data-theme')"), "mineral")
            self.assertEqual(page.evaluate("() => window.KA.theme"), "mineral")
            self._assert_no_overflow(page, "desktop #universe Daylight")
            self._save_shot(page, "05_desktop_daylight_stream.png")

            # Toggle back to Cosmos
            page.locator("#theme-toggle").click()
            page.wait_for_timeout(300)
            self.assertEqual(page.evaluate("() => document.documentElement.getAttribute('data-theme')"), "night")
            self._assert_no_errors(tracker, "desktop layouts/stories/filters/theme")
        finally:
            ctx.close()

    def test_03_inspector_drawer_quiz_and_remediation_jump(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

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
                        remId,
                        remTitle: remNode ? remNode.title : remId,
                    };
                }"""
            )
            self.assertIsNotNone(picked, "No node with remediation_node_id found")
            page.wait_for_timeout(500)

            drawer_info = page.evaluate(
                """() => {
                    const drawer = document.querySelector('#node-drawer');
                    if (!drawer || drawer.hidden) return { visible: false, text: '' };
                    const r = drawer.getBoundingClientRect();
                    return { visible: r.width > 100 && r.height > 100, text: drawer.textContent || '' };
                }"""
            )
            self.assertTrue(drawer_info["visible"], "Inspector Drawer did not open")
            self.assertIn(picked["title"], drawer_info["text"])
            for kw in ["prereq", "unlock", "source"]:
                self.assertIn(kw, drawer_info["text"].lower())

            self._save_shot(page, "06_desktop_inspector_quiz_remediation.png")

            answered = page.evaluate(
                """({ qIdx, wrongIdx, wrongOption }) => {
                    const drawer = document.querySelector('#node-drawer');
                    const qBlocks = Array.from(drawer.querySelectorAll('[data-q-idx], .quiz-card'));
                    if (qBlocks.length > qIdx) {
                        const opts = Array.from(qBlocks[qIdx].querySelectorAll('[data-quiz-opt], button'));
                        if (opts.length >= wrongIdx + 1) { opts[wrongIdx].click(); return true; }
                    }
                    const match = Array.from(drawer.querySelectorAll('button, label')).find(el => (el.textContent || '').includes(wrongOption.slice(0, 28)));
                    if (match) { match.click(); return true; }
                    return false;
                }""",
                picked,
            )
            self.assertTrue(answered, "Could not click wrong option in drawer 5Q quiz")
            page.wait_for_timeout(350)

            drawer_after = page.evaluate("() => document.querySelector('#node-drawer')?.textContent || ''")
            self.assertIn(picked["remTitle"], drawer_after, "Missing remediation link after wrong answer")

            jumped = page.evaluate(
                """({ remId, remTitle }) => {
                    const drawer = document.querySelector('#node-drawer');
                    const byJump = drawer.querySelector(`[data-jump-node="${remId}"]`);
                    if (byJump) { byJump.click(); return true; }
                    const byText = Array.from(drawer.querySelectorAll('button, a')).find(b => (b.textContent || '').includes(remTitle));
                    if (byText) { byText.click(); return true; }
                    return false;
                }""",
                picked,
            )
            self.assertTrue(jumped, "Could not click remediation link")
            page.wait_for_timeout(450)
            new_heading = page.evaluate("() => document.querySelector('#drawer-title')?.textContent || ''")
            self.assertIn(picked["remTitle"], new_heading)
            self._assert_no_errors(tracker, "desktop inspector drawer & remediation jump")
        finally:
            ctx.close()

    def test_04_i18n_and_bilingual_bridge_cosmos(self) -> None:
        ctx, page, tracker = self._new_desktop_page()
        try:
            page.goto(f"{self.base_url}/#universe", wait_until="domcontentloaded")
            self._wait_ready(page)

            en_text = page.evaluate("() => document.body.innerText")

            def _set_lang(code: str) -> None:
                page.select_option("#lang-select", code)
                page.wait_for_timeout(350)

            for code in ["hi", "mr", "ta", "ja"]:
                _set_lang(code)
                self.assertEqual(page.evaluate("() => window.KA.lang"), code)
                body_text = page.evaluate("() => document.body.innerText")
                self.assertNotEqual(body_text[:400], en_text[:400])
                self.assertRegex(body_text, SCRIPT_PATTERNS[code])
                sample_term = page.evaluate("() => window.KA.term(window.KA.data.nodes[0])")
                self.assertRegex(sample_term, SCRIPT_PATTERNS[code])
                self._assert_no_overflow(page, f"desktop #universe lang={code}")

            _set_lang("hi")
            page.evaluate(
                """() => {
                    const btn = document.querySelector('#bilingual-toggle');
                    if (btn && btn.getAttribute('aria-pressed') !== 'true') btn.click();
                }"""
            )
            page.wait_for_timeout(350)
            self.assertTrue(page.evaluate("() => Boolean(window.KA.bilingualBridge)"))
            bridged = page.evaluate("() => window.KA.term(window.KA.data.nodes[0])")
            self.assertRegex(bridged, r"[A-Za-z]")
            self.assertRegex(bridged, SCRIPT_PATTERNS["hi"])
            self._save_shot(page, "07_desktop_lang_hi_cosmos.png")

            _set_lang("en")
            self.assertEqual(page.evaluate("() => window.KA.lang"), "en")
            self._assert_no_errors(tracker, "desktop i18n/bilingual bridge")
        finally:
            ctx.close()

    def test_05_tabs_compare_harness_audit_sources_cosmos(self) -> None:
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
                    const svgs = Array.from(p.querySelectorAll('svg')).filter(s => {
                        const r = s.getBoundingClientRect();
                        return r.width > 120 && r.height > 80;
                    });
                    return { textLen: (p.innerText || '').trim().length, svgCount: svgs.length };
                }"""
            )
            self.assertGreater(cmp_stats["textLen"], 200)
            self.assertGreaterEqual(cmp_stats["svgCount"], 1)
            self._assert_no_overflow(page, "desktop #compare")
            self._save_shot(page, "08_desktop_tab_compare.png")

            # ---- HARNESS ----
            page.evaluate("() => window.KA.navigateTab('harness')")
            page.wait_for_timeout(600)
            self.assertGreater(page.evaluate("() => (document.querySelector('#panel-harness')?.innerText || '').trim().length"), 200)
            page.locator('#panel-harness [data-start-stage="S0"]').click()
            page.wait_for_timeout(400)
            s0_answered = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-harness');
                    const stage = window.KA.stageMap['S0'];
                    let clicked = 0;
                    for (const q of stage.alien_gate_5q) {
                        const optText = q.options[q.answer_idx];
                        const match = Array.from(p.querySelectorAll('button, label')).find(el => (el.textContent || '').trim().includes(optText.slice(0, 24)));
                        if (match) { match.click(); clicked++; }
                    }
                    return clicked;
                }"""
            )
            self.assertGreaterEqual(s0_answered, 3)
            page.wait_for_timeout(300)
            self._click_button_matching(page, [r"submit", r"grade", r"finish", r"check"], scope="#panel-harness")
            page.wait_for_timeout(400)
            self._assert_no_overflow(page, "desktop #harness")
            self._save_shot(page, "09_desktop_tab_harness.png")

            # ---- AUDIT ----
            page.evaluate("() => window.KA.navigateTab('audit')")
            page.wait_for_timeout(600)
            audit_stats = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-audit');
                    const svgs = Array.from(p.querySelectorAll('svg')).filter(s => {
                        const r = s.getBoundingClientRect();
                        return r.width > 120 && r.height > 80;
                    });
                    return {
                        textLen: (p.innerText || '').trim().length,
                        svgCount: svgs.length,
                        essays: p.querySelectorAll('.essay-card, article').length,
                        rows: p.querySelectorAll('table tbody tr').length,
                    };
                }"""
            )
            self.assertGreater(audit_stats["textLen"], 400)
            self.assertGreaterEqual(audit_stats["svgCount"], 1)
            self.assertGreaterEqual(audit_stats["essays"], 3)
            self.assertGreaterEqual(audit_stats["rows"], 10)
            self._assert_no_overflow(page, "desktop #audit")
            self._save_shot(page, "10_desktop_tab_audit.png")

            # ---- SOURCES ----
            page.evaluate("() => window.KA.navigateTab('sources')")
            page.wait_for_timeout(600)
            src_stats = page.evaluate(
                """() => {
                    const p = document.querySelector('#panel-sources');
                    const links = p.querySelectorAll('a[href^="http"]').length;
                    const text = p.innerText || '';
                    const langs = ['en','hi','mr','ta','bn','te','kn','gu','ml','zh','ja','ko'];
                    const nativeNames = ['English','हिन्दी','मराठी','தமிழ்','বাংলা','తెలుగు','ಕನ್ನಡ','ગુજરાતી','മലയാളം','中文','日本語','한국어'];
                    let langHits = 0;
                    for (let i = 0; i < langs.length; i++) {
                        if (text.includes(nativeNames[i]) || new RegExp('\\\\b' + langs[i] + '\\\\b', 'i').test(text)) langHits++;
                    }
                    return { textLen: text.trim().length, links, langHits };
                }"""
            )
            self.assertGreater(src_stats["textLen"], 400)
            self.assertGreaterEqual(src_stats["links"], 10)
            self.assertEqual(src_stats["langHits"], 12)
            self._assert_no_overflow(page, "desktop #sources")
            self._save_shot(page, "11_desktop_tab_sources.png")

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
                    self._save_shot(page, "12_mobile_cosmos_universe.png")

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
                        right: Math.round(r.right),
                        text: (drawer.textContent || '').slice(0, 300),
                    };
                }"""
            )
            self.assertTrue(sheet["visible"], f"Mobile bottom-sheet not readable: {sheet}")
            self.assertLessEqual(sheet["right"], 391, f"Mobile bottom-sheet overflows right: {sheet}")
            self.assertIn(node_title, sheet["text"])
            self._assert_no_overflow(page, "mobile 390x844 bottom-sheet")
            self._assert_no_errors(tracker, "mobile 390x844 all tabs + bottom-sheet")
            self._save_shot(page, "13_mobile_bottom_sheet.png")
        finally:
            ctx.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
