#!/usr/bin/env python3
"""Compile and validate KnowledgeAtlas (VidyaVishwa) dataset.

Merges:
  - data_src/curricula.json
  - data_src/stages.json
  - data_src/domains/*.json
  - data_src/cross_edges.json
  - data_src/i18n_ui.json

Outputs:
  - site/data/universe.json
  - site/data/summary_stats.json
  - site/data/i18n.json
"""

from __future__ import annotations

import json
import statistics
import sys
from collections import Counter, defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_SRC = ROOT / "data_src"
DOMAINS_DIR = DATA_SRC / "domains"
SITE_DATA = ROOT / "site" / "data"

VALID_TRANSPARENCY = {
    "OPEN_FULL",
    "OPEN_PARTIAL",
    "FRAGMENTED",
    "PROPRIETARY_ESTIMATED",
}
VALID_ISSUE_TYPES = {
    "SYLLABUS_CLIFF",
    "ROTE_OVER_CONCEPT",
    "OMITTED_ESSENTIAL",
    "OUTDATED_CONTENT",
    "OPAQUE_OR_PROPRIETARY",
    "LAB_PRACTICAL_GAP",
}
VALID_SEVERITIES = {"high", "medium", "low"}
VALID_BOARD_STATUSES = {"covered", "partial", "omitted", "estimated"}
REQUIRED_TERM_LANGS = ("hi", "mr", "ta", "bn", "te", "kn", "gu", "ml", "zh", "ja", "ko")
REQUIRED_UI_LANGS = ("en", *REQUIRED_TERM_LANGS)


def load_json(path: Path) -> Any:
    if not path.exists():
        raise FileNotFoundError(f"Missing required input file: {path}")
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def kahn_toposort(node_ids: list[str], prereq_map: dict[str, list[str]], label: str) -> list[str]:
    """Return topological order or raise ValueError listing cycle nodes."""
    id_set = set(node_ids)
    indegree: dict[str, int] = {nid: 0 for nid in node_ids}
    children: dict[str, list[str]] = defaultdict(list)

    for nid in node_ids:
        seen = set()
        for pre in prereq_map.get(nid, []):
            if pre not in id_set:
                raise ValueError(f"[{label}] Node '{nid}' references unknown prereq '{pre}'")
            if pre == nid:
                raise ValueError(f"[{label}] Self-loop on node '{nid}'")
            if pre in seen:
                continue
            seen.add(pre)
            indegree[nid] += 1
            children[pre].append(nid)

    q = deque(sorted(nid for nid in node_ids if indegree[nid] == 0))
    order: list[str] = []
    while q:
        cur = q.popleft()
        order.append(cur)
        for nxt in children.get(cur, []):
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                q.append(nxt)

    if len(order) != len(node_ids):
        cyclic = sorted(nid for nid in node_ids if indegree[nid] > 0)
        raise ValueError(f"[{label}] Cycle detected involving nodes: {cyclic}")
    return order


def validate_mcq_list(
    questions: Any,
    context: str,
    valid_node_ids: set[str] | None = None,
    require_remediation: bool = False,
    allow_null_remediation: bool = False,
) -> list[str]:
    errors: list[str] = []
    if not isinstance(questions, list) or len(questions) != 5:
        errors.append(f"{context}: must have exactly 5 MCQs (found {len(questions) if isinstance(questions, list) else type(questions).__name__})")
        return errors

    levels: list[int] = []
    for idx, q in enumerate(questions):
        qctx = f"{context}.q[{idx}]"
        if not isinstance(q, dict):
            errors.append(f"{qctx}: must be an object")
            continue
        for key in ("q", "options", "answer_idx", "explanation", "level"):
            if key not in q:
                errors.append(f"{qctx}: missing '{key}'")
        if not isinstance(q.get("q"), str) or not q["q"].strip():
            errors.append(f"{qctx}: empty question text")
        opts = q.get("options")
        if not isinstance(opts, list) or len(opts) != 4 or any(not isinstance(o, str) or not o.strip() for o in opts):
            errors.append(f"{qctx}: 'options' must be 4 non-empty strings")
        elif len(set(o.strip() for o in opts)) < 4:
            errors.append(f"{qctx}: 'options' contains duplicate entries")
        ans = q.get("answer_idx")
        if not isinstance(ans, int) or isinstance(ans, bool) or not (0 <= ans <= 3):
            errors.append(f"{qctx}: 'answer_idx' must be int in 0..3 (got {ans!r})")
        if not isinstance(q.get("explanation"), str) or not q["explanation"].strip():
            errors.append(f"{qctx}: empty explanation")
        lvl = q.get("level")
        if not isinstance(lvl, int) or isinstance(lvl, bool) or not (1 <= lvl <= 5):
            errors.append(f"{qctx}: 'level' must be int in 1..5 (got {lvl!r})")
        else:
            levels.append(lvl)
        if require_remediation:
            if "remediation_node_id" not in q:
                errors.append(f"{qctx}: missing 'remediation_node_id'")
            else:
                rem = q["remediation_node_id"]
                if rem is None:
                    if not allow_null_remediation:
                        errors.append(f"{qctx}: 'remediation_node_id' is null on non-S0 node")
                elif not isinstance(rem, str) or (valid_node_ids is not None and rem not in valid_node_ids):
                    errors.append(f"{qctx}: invalid remediation_node_id {rem!r}")
    return errors


def validate_i18n(i18n: dict[str, Any], domain_ids: set[str], stage_ids: set[str]) -> list[str]:
    errors: list[str] = []
    langs = i18n.get("languages")
    if not isinstance(langs, list):
        return ["i18n_ui.json: missing 'languages' list"]
    lang_codes = [l.get("code") for l in langs if isinstance(l, dict)]
    if set(lang_codes) != set(REQUIRED_UI_LANGS) or len(lang_codes) != len(REQUIRED_UI_LANGS):
        errors.append(f"i18n_ui.json: expected exactly languages {REQUIRED_UI_LANGS}, got {lang_codes}")

    for section, expected_keys in (
        ("ui", None),
        ("domains", domain_ids),
        ("stages", stage_ids),
        ("issue_types", VALID_ISSUE_TYPES),
    ):
        sec = i18n.get(section)
        if not isinstance(sec, dict):
            errors.append(f"i18n_ui.json: missing '{section}' object")
            continue
        en_map = sec.get("en")
        if not isinstance(en_map, dict) or not en_map:
            errors.append(f"i18n_ui.json.{section}.en: missing or empty")
            continue
        ref_keys = set(en_map.keys())
        if expected_keys is not None and ref_keys != expected_keys:
            errors.append(
                f"i18n_ui.json.{section}.en: keys mismatch (missing={sorted(expected_keys - ref_keys)}, extra={sorted(ref_keys - expected_keys)})"
            )
        for code in REQUIRED_UI_LANGS:
            lmap = sec.get(code)
            if not isinstance(lmap, dict):
                errors.append(f"i18n_ui.json.{section}.{code}: missing")
                continue
            lkeys = set(lmap.keys())
            if lkeys != ref_keys:
                errors.append(
                    f"i18n_ui.json.{section}.{code}: key mismatch (missing={sorted(ref_keys - lkeys)}, extra={sorted(lkeys - ref_keys)})"
                )
            empty = [k for k, v in lmap.items() if not isinstance(v, str) or not v.strip()]
            if empty:
                errors.append(f"i18n_ui.json.{section}.{code}: empty values for {empty[:5]}")
    return errors


def compile_dataset() -> dict[str, Any]:
    errors: list[str] = []

    curricula_doc = load_json(DATA_SRC / "curricula.json")
    stages_doc = load_json(DATA_SRC / "stages.json")
    cross_doc = load_json(DATA_SRC / "cross_edges.json")
    i18n_doc = load_json(DATA_SRC / "i18n_ui.json")

    curricula = curricula_doc.get("curricula", [])
    stages = stages_doc.get("stages", [])
    domains = stages_doc.get("domains", [])

    curricula_map: dict[str, dict[str, Any]] = {}
    for c in curricula:
        cid = c.get("id")
        if not cid or cid in curricula_map:
            errors.append(f"Duplicate/empty curriculum id: {cid!r}")
            continue
        if c.get("transparency") not in VALID_TRANSPARENCY:
            errors.append(f"Curriculum {cid}: invalid transparency {c.get('transparency')!r}")
        curricula_map[cid] = c

    board_ids = set(curricula_map.keys())
    global_bench_ids = {cid for cid, c in curricula_map.items() if c.get("is_global_benchmark")}

    stage_map = {s["id"]: s for s in stages}
    stage_ids = set(stage_map.keys())
    stage_order = {s["id"]: s["order"] for s in stages}
    domain_map = {d["id"]: d for d in domains}
    domain_ids = set(domain_map.keys())

    # Validate stage 5Q gates
    for s in stages:
        errors.extend(validate_mcq_list(s.get("alien_gate_5q"), f"stages.{s['id']}.alien_gate_5q"))

    # Load all domain JSON files
    domain_files = sorted(DOMAINS_DIR.glob("*.json"))
    if not domain_files:
        raise FileNotFoundError(f"No domain JSON files found in {DOMAINS_DIR}")

    raw_nodes: list[dict[str, Any]] = []
    for df in domain_files:
        doc = load_json(df)
        dnodes = doc.get("nodes")
        if not isinstance(dnodes, list):
            errors.append(f"{df.name}: top-level 'nodes' must be a list")
            continue
        for n in dnodes:
            n["_source_file"] = df.name
        raw_nodes.extend(dnodes)

    # Check unique IDs & basic node schema
    node_map: dict[str, dict[str, Any]] = {}
    for n in raw_nodes:
        nid = n.get("id")
        srcf = n.pop("_source_file", "?")
        if not isinstance(nid, str) or not nid.strip():
            errors.append(f"{srcf}: node with missing/empty id")
            continue
        if nid in node_map:
            errors.append(f"Duplicate node id '{nid}' (seen in {srcf})")
            continue
        node_map[nid] = n

    all_node_ids = sorted(node_map.keys())
    id_set = set(all_node_ids)

    # Detailed per-node validation
    for nid in all_node_ids:
        n = node_map[nid]
        for req in ("title", "terms", "domain", "stage", "est_hours", "summary", "why_it_matters", "prereqs", "boards", "issues", "sources", "mastery_5q"):
            if req not in n:
                errors.append(f"node {nid}: missing required field '{req}'")
        if n.get("domain") not in domain_ids:
            errors.append(f"node {nid}: invalid domain {n.get('domain')!r}")
        if n.get("stage") not in stage_ids:
            errors.append(f"node {nid}: invalid stage {n.get('stage')!r}")
        if not isinstance(n.get("est_hours"), (int, float)) or n["est_hours"] <= 0:
            errors.append(f"node {nid}: est_hours must be positive number")

        terms = n.get("terms")
        if not isinstance(terms, dict):
            errors.append(f"node {nid}: 'terms' must be an object")
        else:
            missing_t = [l for l in REQUIRED_TERM_LANGS if not isinstance(terms.get(l), str) or not terms[l].strip()]
            if missing_t:
                errors.append(f"node {nid}: missing/empty terms for {missing_t}")

        prereqs = n.get("prereqs", [])
        if not isinstance(prereqs, list):
            errors.append(f"node {nid}: 'prereqs' must be a list")
        else:
            if n.get("stage") != "S0" and len(prereqs) == 0:
                errors.append(f"node {nid} ({n.get('stage')}): non-S0 node must have >=1 intra-domain prereq")
            for pre in prereqs:
                if pre not in id_set:
                    errors.append(f"node {nid}: unknown intra-domain prereq '{pre}'")
                elif node_map[pre].get("domain") != n.get("domain"):
                    errors.append(f"node {nid}: prereq '{pre}' crosses domain ({n.get('domain')} vs {node_map[pre].get('domain')})")

        boards = n.get("boards", {})
        if not isinstance(boards, dict):
            errors.append(f"node {nid}: 'boards' must be an object")
        else:
            for bid, bdata in boards.items():
                if bid not in board_ids:
                    errors.append(f"node {nid}: unknown board id '{bid}'")
                    continue
                if not isinstance(bdata, dict):
                    errors.append(f"node {nid}.boards.{bid}: must be an object")
                    continue
                if bdata.get("status") not in VALID_BOARD_STATUSES:
                    errors.append(f"node {nid}.boards.{bid}: invalid status {bdata.get('status')!r}")
                age = bdata.get("age")
                if age is not None and (not isinstance(age, (int, float)) or isinstance(age, bool) or age < 0):
                    errors.append(f"node {nid}.boards.{bid}: invalid age {age!r}")
                depth = bdata.get("depth")
                if depth is not None and (not isinstance(depth, (int, float)) or isinstance(depth, bool) or not (0 <= depth <= 3)):
                    errors.append(f"node {nid}.boards.{bid}: invalid depth {depth!r}")

        issues = n.get("issues", [])
        if not isinstance(issues, list):
            errors.append(f"node {nid}: 'issues' must be a list")
        else:
            for idx, iss in enumerate(issues):
                if not isinstance(iss, dict):
                    errors.append(f"node {nid}.issues[{idx}]: must be an object")
                    continue
                if iss.get("type") not in VALID_ISSUE_TYPES:
                    errors.append(f"node {nid}.issues[{idx}]: invalid type {iss.get('type')!r}")
                if iss.get("severity") not in VALID_SEVERITIES:
                    errors.append(f"node {nid}.issues[{idx}]: invalid severity {iss.get('severity')!r}")
                for bid in iss.get("boards", []):
                    if bid not in board_ids:
                        errors.append(f"node {nid}.issues[{idx}]: unknown board id '{bid}'")

        sources = n.get("sources", [])
        if not isinstance(sources, list) or len(sources) == 0:
            errors.append(f"node {nid}: 'sources' must be a non-empty list")
        else:
            for idx, src in enumerate(sources):
                if not isinstance(src, dict):
                    errors.append(f"node {nid}.sources[{idx}]: must be an object")
                    continue
                if src.get("transparency") not in VALID_TRANSPARENCY:
                    errors.append(f"node {nid}.sources[{idx}]: invalid transparency {src.get('transparency')!r}")
                if not isinstance(src.get("url"), str) or not src["url"].startswith(("http://", "https://")):
                    errors.append(f"node {nid}.sources[{idx}]: invalid url {src.get('url')!r}")

        errors.extend(
            validate_mcq_list(
                n.get("mastery_5q"),
                f"node.{nid}.mastery_5q",
                valid_node_ids=id_set,
                require_remediation=True,
                allow_null_remediation=(n.get("stage") == "S0"),
            )
        )

    # Validate cross_edges, alien_paths, audit_essays
    cross_edges_raw = cross_doc.get("cross_edges", [])
    alien_paths = cross_doc.get("alien_paths", [])
    audit_essays = cross_doc.get("audit_essays", [])

    if not isinstance(cross_edges_raw, list):
        errors.append("cross_edges.json: 'cross_edges' must be a list")
        cross_edges_raw = []
    for idx, ce in enumerate(cross_edges_raw):
        frm, to = ce.get("from"), ce.get("to")
        if frm not in id_set:
            errors.append(f"cross_edges[{idx}]: unknown 'from' node '{frm}'")
        if to not in id_set:
            errors.append(f"cross_edges[{idx}]: unknown 'to' node '{to}'")
        if frm in id_set and to in id_set and node_map[frm]["domain"] == node_map[to]["domain"]:
            errors.append(f"cross_edges[{idx}]: edge {frm}->{to} is intra-domain; belongs in domain file")

    for p in alien_paths:
        if p.get("target_node_id") not in id_set:
            errors.append(f"alien_paths.{p.get('id')}: unknown target_node_id {p.get('target_node_id')!r}")
        for nid in p.get("ordered_node_ids", []):
            if nid not in id_set:
                errors.append(f"alien_paths.{p.get('id')}: unknown node id '{nid}'")

    for e in audit_essays:
        for nid in e.get("related_node_ids", []):
            if nid not in id_set:
                errors.append(f"audit_essays.{e.get('id')}: unknown related_node_id '{nid}'")

    # Validate i18n
    errors.extend(validate_i18n(i18n_doc, domain_ids, stage_ids))

    # Check domain x stage coverage (every domain must span S0..S9)
    for did in sorted(domain_ids):
        present_stages = {n["stage"] for n in node_map.values() if n.get("domain") == did}
        missing_stages = sorted(stage_ids - present_stages, key=lambda s: stage_order[s])
        if missing_stages:
            errors.append(f"Domain '{did}' is missing stages: {missing_stages}")

    if errors:
        msg = "Dataset validation failed:\n  - " + "\n  - ".join(errors)
        raise ValueError(msg)

    # Check intra-domain acyclicity & build combined adjacency
    intra_prereqs = {nid: list(dict.fromkeys(node_map[nid]["prereqs"])) for nid in all_node_ids}
    kahn_toposort(all_node_ids, intra_prereqs, "intra-domain")

    # Verify S0->S9 intra-domain reachability from S0 roots
    intra_children: dict[str, list[str]] = defaultdict(list)
    for nid, plist in intra_prereqs.items():
        for p in plist:
            intra_children[p].append(nid)
    reachable_from_s0: set[str] = set()
    q = deque(nid for nid in all_node_ids if node_map[nid]["stage"] == "S0")
    while q:
        cur = q.popleft()
        if cur in reachable_from_s0:
            continue
        reachable_from_s0.add(cur)
        for nxt in intra_children.get(cur, []):
            if nxt not in reachable_from_s0:
                q.append(nxt)
    unreachable = sorted(id_set - reachable_from_s0)
    if unreachable:
        raise ValueError(f"Unreachable nodes from S0 intra-domain roots: {unreachable}")

    # Build combined edges (deduped)
    edges: list[dict[str, str]] = []
    edge_keys: set[tuple[str, str]] = set()
    combined_prereqs: dict[str, list[str]] = {nid: [] for nid in all_node_ids}
    unlocks_map: dict[str, list[str]] = {nid: [] for nid in all_node_ids}

    for nid in all_node_ids:
        for pre in intra_prereqs[nid]:
            key = (pre, nid)
            if key not in edge_keys:
                edge_keys.add(key)
                edges.append({"from": pre, "to": nid, "kind": "intra", "label": ""})
                combined_prereqs[nid].append(pre)
                unlocks_map[pre].append(nid)

    cross_edge_count = 0
    for ce in cross_edges_raw:
        frm, to = ce["from"], ce["to"]
        key = (frm, to)
        if key not in edge_keys:
            edge_keys.add(key)
            edges.append({"from": frm, "to": to, "kind": "cross", "label": ce.get("label", "")})
            combined_prereqs[to].append(frm)
            unlocks_map[frm].append(to)
            cross_edge_count += 1

    topo_order = kahn_toposort(all_node_ids, combined_prereqs, "combined-dag")

    # Compute topo_depth (longest path length from any root)
    topo_depth: dict[str, int] = {}
    for nid in topo_order:
        plist = combined_prereqs[nid]
        topo_depth[nid] = 0 if not plist else max(topo_depth[p] + 1 for p in plist)

    # Validate alien_paths are topologically ordered (every prereq inside the path appears earlier)
    for p in alien_paths:
        seq = p.get("ordered_node_ids", [])
        pos = {nid: i for i, nid in enumerate(seq)}
        for nid in seq:
            for pre in combined_prereqs[nid]:
                if pre in pos and pos[pre] >= pos[nid]:
                    raise ValueError(
                        f"alien_paths.{p['id']}: node '{pre}' must precede '{nid}' in ordered_node_ids"
                    )

    # Compute Global Median & board_deltas & board_scorecards
    scorecard_acc: dict[str, dict[str, Any]] = {
        bid: {
            "covered": 0,
            "partial": 0,
            "omitted": 0,
            "estimated": 0,
            "ahead": 0,
            "at_median": 0,
            "behind": 0,
            "no_benchmark": 0,
            "deltas": [],
            "depth_deltas": [],
            "issue_count": 0,
            "mapped_nodes": 0,
        }
        for bid in curricula_map
    }

    compiled_nodes: list[dict[str, Any]] = []
    issue_type_counts: Counter[str] = Counter()
    issue_sev_counts: Counter[str] = Counter()
    issue_matrix: dict[str, dict[str, int]] = {t: {"high": 0, "medium": 0, "low": 0} for t in VALID_ISSUE_TYPES}
    domain_counts: Counter[str] = Counter()
    stage_counts: Counter[str] = Counter()
    total_node_questions = 0
    total_sources = 0

    for nid in topo_order:
        n = dict(node_map[nid])
        boards = n["boards"]

        gl_ages = [
            float(b["age"])
            for bid, b in boards.items()
            if bid in global_bench_ids and b.get("status") != "omitted" and isinstance(b.get("age"), (int, float))
        ]
        gl_depths = [
            float(b["depth"])
            for bid, b in boards.items()
            if bid in global_bench_ids and b.get("status") != "omitted" and isinstance(b.get("depth"), (int, float))
        ]

        global_median_age = round(float(statistics.median(gl_ages)), 2) if gl_ages else None
        global_median_depth = round(float(statistics.median(gl_depths)), 2) if gl_depths else None

        board_deltas: dict[str, dict[str, Any]] = {}
        for bid, b in boards.items():
            status = b.get("status")
            acc = scorecard_acc[bid]
            acc["mapped_nodes"] += 1
            acc[status] += 1

            age = b.get("age")
            depth = b.get("depth")

            if status == "omitted":
                board_deltas[bid] = {
                    "delta_years": None,
                    "status_vs_median": "omitted",
                    "depth_delta": None,
                }
                continue

            depth_delta = None
            if global_median_depth is not None and isinstance(depth, (int, float)):
                depth_delta = round(float(depth) - global_median_depth, 2)
                acc["depth_deltas"].append(depth_delta)

            if global_median_age is not None and isinstance(age, (int, float)):
                delta_years = round(global_median_age - float(age), 2)
                if delta_years > 0.5:
                    svm = "ahead"
                elif delta_years < -0.5:
                    svm = "behind"
                else:
                    svm = "at_median"
                acc[svm] += 1
                acc["deltas"].append(delta_years)
            else:
                delta_years = None
                svm = "no_benchmark"
                acc["no_benchmark"] += 1

            board_deltas[bid] = {
                "delta_years": delta_years,
                "status_vs_median": svm,
                "depth_delta": depth_delta,
            }

        for iss in n["issues"]:
            it = iss["type"]
            sev = iss["severity"]
            issue_type_counts[it] += 1
            issue_sev_counts[sev] += 1
            issue_matrix[it][sev] += 1
            for bid in iss.get("boards", []):
                scorecard_acc[bid]["issue_count"] += 1

        n["all_prereqs"] = sorted(combined_prereqs[nid])
        n["unlocks"] = sorted(unlocks_map[nid])
        n["topo_depth"] = topo_depth[nid]
        n["global_median_age"] = global_median_age
        n["global_median_depth"] = global_median_depth
        n["board_deltas"] = board_deltas

        compiled_nodes.append(n)
        domain_counts[n["domain"]] += 1
        stage_counts[n["stage"]] += 1
        total_node_questions += len(n["mastery_5q"])
        total_sources += len(n["sources"])

    # Finalize board_scorecards
    board_scorecards: dict[str, dict[str, Any]] = {}
    for c in curricula:
        bid = c["id"]
        acc = scorecard_acc[bid]
        deltas = acc["deltas"]
        ddeltas = acc["depth_deltas"]
        board_scorecards[bid] = {
            "id": bid,
            "covered": acc["covered"],
            "partial": acc["partial"],
            "omitted": acc["omitted"],
            "estimated": acc["estimated"],
            "ahead": acc["ahead"],
            "at_median": acc["at_median"],
            "behind": acc["behind"],
            "no_benchmark": acc["no_benchmark"],
            "avg_delta_years": round(sum(deltas) / len(deltas), 2) if deltas else None,
            "avg_depth_delta": round(sum(ddeltas) / len(ddeltas), 2) if ddeltas else None,
            "issue_count": acc["issue_count"],
            "mapped_nodes": acc["mapped_nodes"],
            "transparency": c["transparency"],
        }

    total_stage_questions = sum(len(s["alien_gate_5q"]) for s in stages)
    unique_source_urls = sorted(
        {c["url"] for c in curricula if c.get("url")}
        | {s["url"] for n in compiled_nodes for s in n["sources"] if s.get("url")}
    )

    meta = {
        "title": "KnowledgeAtlas (VidyaVishwa)",
        "version": "1.0.0",
        "built_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "node_count": len(compiled_nodes),
        "edge_count": len(edges),
        "intra_edge_count": len(edges) - cross_edge_count,
        "cross_edge_count": cross_edge_count,
        "curricula_count": len(curricula),
        "india_curricula_count": sum(1 for c in curricula if c["region"] == "india"),
        "global_benchmark_count": len(global_bench_ids),
        "stage_count": len(stages),
        "domain_count": len(domains),
        "node_question_count": total_node_questions,
        "stage_question_count": total_stage_questions,
        "total_question_count": total_node_questions + total_stage_questions,
        "language_count": len(REQUIRED_UI_LANGS),
        "unique_source_url_count": len(unique_source_urls),
    }

    universe = {
        "meta": meta,
        "stages": stages,
        "domains": domains,
        "curricula": curricula,
        "nodes": compiled_nodes,
        "edges": edges,
        "alien_paths": alien_paths,
        "audit_essays": audit_essays,
        "board_scorecards": board_scorecards,
    }

    summary_stats = {
        "meta": meta,
        "domain_counts": dict(sorted(domain_counts.items())),
        "stage_counts": {s["id"]: stage_counts.get(s["id"], 0) for s in stages},
        "issue_type_counts": dict(sorted(issue_type_counts.items())),
        "issue_severity_counts": dict(sorted(issue_sev_counts.items())),
        "issue_matrix": issue_matrix,
        "board_scorecards": board_scorecards,
        "total_source_citations": total_sources,
        "max_topo_depth": max(topo_depth.values()) if topo_depth else 0,
    }

    write_json(SITE_DATA / "universe.json", universe)
    write_json(SITE_DATA / "summary_stats.json", summary_stats)
    write_json(SITE_DATA / "i18n.json", i18n_doc)

    return meta


def main() -> int:
    try:
        meta = compile_dataset()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    print(
        f"OK: built KnowledgeAtlas dataset — "
        f"{meta['node_count']} nodes, {meta['edge_count']} edges "
        f"({meta['intra_edge_count']} intra + {meta['cross_edge_count']} cross), "
        f"{meta['total_question_count']} questions "
        f"({meta['node_question_count']} node + {meta['stage_question_count']} stage), "
        f"{meta['curricula_count']} curricula, {meta['language_count']} languages."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
