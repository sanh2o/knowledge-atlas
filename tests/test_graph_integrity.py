"""Integrity tests for KnowledgeAtlas (VidyaVishwa) compiled dataset."""

from __future__ import annotations

import json
import statistics
from collections import deque
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SITE_DATA = ROOT / "site" / "data"

REQUIRED_TERM_LANGS = ("hi", "mr", "ta", "bn", "te", "kn", "gu", "ml", "zh", "ja", "ko")
REQUIRED_UI_LANGS = ("en", *REQUIRED_TERM_LANGS)
EXPECTED_DOMAINS = {"math", "physics", "chem", "bio", "cs", "econ", "soc", "lang", "meta"}
EXPECTED_STAGES = {f"S{i}" for i in range(10)}
EXPECTED_CURRICULA = {
    "IN_NCERT_CBSE", "IN_CISCE", "IN_MH", "IN_TN", "IN_KA", "IN_KL", "IN_WB", "IN_UP", "IN_NIOS",
    "IN_AICTE_NPTEL", "IN_IGNOU_UGC", "IN_STATE_UNIV", "IN_PRO_BODIES",
    "GL_KHAN", "GL_MIT_OCW", "GL_SG", "GL_CN", "GL_KR", "GL_JP", "GL_IB",
}
VALID_TRANSPARENCY = {"OPEN_FULL", "OPEN_PARTIAL", "FRAGMENTED", "PROPRIETARY_ESTIMATED"}
VALID_ISSUE_TYPES = {
    "SYLLABUS_CLIFF", "ROTE_OVER_CONCEPT", "OMITTED_ESSENTIAL",
    "OUTDATED_CONTENT", "OPAQUE_OR_PROPRIETARY", "LAB_PRACTICAL_GAP",
}


@pytest.fixture(scope="module")
def universe() -> dict:
    path = SITE_DATA / "universe.json"
    assert path.exists(), "site/data/universe.json missing; run scripts/build_dataset.py"
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def summary() -> dict:
    path = SITE_DATA / "summary_stats.json"
    assert path.exists(), "site/data/summary_stats.json missing; run scripts/build_dataset.py"
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def i18n() -> dict:
    path = SITE_DATA / "i18n.json"
    assert path.exists(), "site/data/i18n.json missing; run scripts/build_dataset.py"
    return json.loads(path.read_text(encoding="utf-8"))


def test_scale_and_canonical_sets(universe: dict) -> None:
    nodes = universe["nodes"]
    assert len(nodes) >= 140, f"Expected >=140 nodes, got {len(nodes)}"
    assert {d["id"] for d in universe["domains"]} == EXPECTED_DOMAINS
    assert {s["id"] for s in universe["stages"]} == EXPECTED_STAGES
    assert {c["id"] for c in universe["curricula"]} == EXPECTED_CURRICULA
    assert len(universe["edges"]) > len(nodes)
    assert sum(1 for e in universe["edges"] if e["kind"] == "cross") >= 50
    assert len(universe["alien_paths"]) == 6
    assert len(universe["audit_essays"]) == 5


def test_unique_ids_and_valid_enums(universe: dict) -> None:
    nodes = universe["nodes"]
    ids = [n["id"] for n in nodes]
    assert len(ids) == len(set(ids)), "Duplicate node IDs found"

    for c in universe["curricula"]:
        assert c["transparency"] in VALID_TRANSPARENCY

    for n in nodes:
        assert n["domain"] in EXPECTED_DOMAINS
        assert n["stage"] in EXPECTED_STAGES
        assert n["est_hours"] > 0
        for bid in n["boards"]:
            assert bid in EXPECTED_CURRICULA
        for iss in n["issues"]:
            assert iss["type"] in VALID_ISSUE_TYPES
            assert iss["severity"] in {"high", "medium", "low"}
            for bid in iss["boards"]:
                assert bid in EXPECTED_CURRICULA
        for src in n["sources"]:
            assert src["transparency"] in VALID_TRANSPARENCY
            assert src["url"].startswith(("http://", "https://"))


def test_dag_acyclicity_and_no_orphans(universe: dict) -> None:
    nodes = universe["nodes"]
    node_map = {n["id"]: n for n in nodes}
    id_set = set(node_map)

    # Full DAG acyclicity via Kahn's algorithm
    indegree = {nid: 0 for nid in id_set}
    children: dict[str, list[str]] = {nid: [] for nid in id_set}
    for e in universe["edges"]:
        assert e["from"] in id_set and e["to"] in id_set
        indegree[e["to"]] += 1
        children[e["from"]].append(e["to"])

    q = deque(nid for nid, deg in indegree.items() if deg == 0)
    visited = 0
    while q:
        cur = q.popleft()
        visited += 1
        for nxt in children[cur]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                q.append(nxt)
    assert visited == len(id_set), "Cycle detected in compiled graph"

    # No orphan S1-S9 nodes (intra-domain prereqs required)
    for n in nodes:
        if n["stage"] != "S0":
            assert len(n["prereqs"]) >= 1, f"{n['id']} ({n['stage']}) has no intra-domain prereq"
            for p in n["prereqs"]:
                assert p in id_set
                assert node_map[p]["domain"] == n["domain"]

    # Every domain spans S0..S9
    for d in EXPECTED_DOMAINS:
        stages_present = {n["stage"] for n in nodes if n["domain"] == d}
        assert stages_present == EXPECTED_STAGES, f"Domain {d} missing {EXPECTED_STAGES - stages_present}"

    # All alien_paths topologically ordered
    for path in universe["alien_paths"]:
        seq = path["ordered_node_ids"]
        assert len(seq) >= 6
        assert path["target_node_id"] == seq[-1]
        pos = {nid: idx for idx, nid in enumerate(seq)}
        for nid in seq:
            for pre in node_map[nid]["all_prereqs"]:
                if pre in pos:
                    assert pos[pre] < pos[nid], f"Path {path['id']}: {pre} appears after {nid}"


def test_mastery_5q_completeness(universe: dict) -> None:
    node_ids = {n["id"] for n in universe["nodes"]}
    total_node_q = 0
    for n in universe["nodes"]:
        qs = n["mastery_5q"]
        assert len(qs) == 5, f"{n['id']} has {len(qs)} questions (expected 5)"
        total_node_q += len(qs)
        for q in qs:
            assert q["q"].strip()
            assert len(q["options"]) == 4
            assert len({o.strip() for o in q["options"]}) == 4
            assert isinstance(q["answer_idx"], int) and 0 <= q["answer_idx"] <= 3
            assert isinstance(q["level"], int) and 1 <= q["level"] <= 5
            assert q["explanation"].strip()
            rem = q["remediation_node_id"]
            if n["stage"] == "S0":
                assert rem is None or rem in node_ids
            else:
                assert rem in node_ids, f"{n['id']}: invalid remediation_node_id {rem!r}"

    total_stage_q = 0
    for s in universe["stages"]:
        qs = s["alien_gate_5q"]
        assert len(qs) == 5, f"Stage {s['id']} has {len(qs)} gate questions (expected 5)"
        total_stage_q += len(qs)
        for q in qs:
            assert len(q["options"]) == 4
            assert 0 <= q["answer_idx"] <= 3
            assert q["domain"] in EXPECTED_DOMAINS

    assert total_node_q >= 700, f"Expected >=700 node questions, got {total_node_q}"
    assert total_stage_q == 50, f"Expected 50 stage gate questions, got {total_stage_q}"


def test_all_curricula_referenced(universe: dict) -> None:
    referenced = set()
    for n in universe["nodes"]:
        referenced.update(n["boards"].keys())
    assert referenced == EXPECTED_CURRICULA, f"Unreferenced curricula: {EXPECTED_CURRICULA - referenced}"


def test_multilingual_terms_and_i18n_parity(universe: dict, i18n: dict) -> None:
    for n in universe["nodes"]:
        terms = n["terms"]
        assert set(REQUIRED_TERM_LANGS).issubset(terms.keys()), f"{n['id']} missing native terms"
        for lang in REQUIRED_TERM_LANGS:
            assert isinstance(terms[lang], str) and terms[lang].strip(), f"{n['id']} empty term for {lang}"

    assert {l["code"] for l in i18n["languages"]} == set(REQUIRED_UI_LANGS)
    for section in ("ui", "domains", "stages", "issue_types"):
        en_keys = set(i18n[section]["en"].keys())
        assert len(en_keys) > 0
        for lang in REQUIRED_UI_LANGS:
            assert set(i18n[section][lang].keys()) == en_keys, f"i18n.{section}.{lang} key parity mismatch"
            for k, v in i18n[section][lang].items():
                assert isinstance(v, str) and v.strip(), f"Empty i18n.{section}.{lang}.{k}"
    assert len(i18n["ui"]["en"]) >= 65


def test_global_median_and_scorecards_math(universe: dict, summary: dict) -> None:
    global_ids = {c["id"] for c in universe["curricula"] if c["is_global_benchmark"]}
    assert len(global_ids) == 7

    for n in universe["nodes"]:
        ages = [
            float(b["age"])
            for bid, b in n["boards"].items()
            if bid in global_ids and b["status"] != "omitted" and isinstance(b.get("age"), (int, float))
        ]
        expected_age = round(float(statistics.median(ages)), 2) if ages else None
        assert n["global_median_age"] == expected_age

        depths = [
            float(b["depth"])
            for bid, b in n["boards"].items()
            if bid in global_ids and b["status"] != "omitted" and isinstance(b.get("depth"), (int, float))
        ]
        expected_depth = round(float(statistics.median(depths)), 2) if depths else None
        assert n["global_median_depth"] == expected_depth

        for bid, delta in n["board_deltas"].items():
            b = n["boards"][bid]
            if b["status"] == "omitted":
                assert delta["status_vs_median"] == "omitted"
                assert delta["delta_years"] is None
            elif expected_age is not None and isinstance(b.get("age"), (int, float)):
                expected_dy = round(expected_age - float(b["age"]), 2)
                assert delta["delta_years"] == expected_dy
                if expected_dy > 0.5:
                    assert delta["status_vs_median"] == "ahead"
                elif expected_dy < -0.5:
                    assert delta["status_vs_median"] == "behind"
                else:
                    assert delta["status_vs_median"] == "at_median"

    # Scorecard consistency
    assert set(universe["board_scorecards"].keys()) == EXPECTED_CURRICULA
    assert summary["board_scorecards"] == universe["board_scorecards"]
    for bid, sc in universe["board_scorecards"].items():
        assert sc["covered"] + sc["partial"] + sc["omitted"] + sc["estimated"] == sc["mapped_nodes"]
        assert sc["ahead"] + sc["at_median"] + sc["behind"] + sc["no_benchmark"] == (
            sc["covered"] + sc["partial"] + sc["estimated"]
        )
