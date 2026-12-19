# KnowledgeAtlas (VidyaVishwa)

**An unbroken evolutionary map of human knowledge — from Pre-School (Age 3) to Frontier Open Unknowns (Age 27+).**

KnowledgeAtlas compares **13 Indian curricula** (9 school boards + 4 higher-education & professional bodies) against **7 global benchmarks**, pairing every concept node and developmental stage with a **5-question mastery gate ("Alien Harness")** and **12-language native terminology**.

## What's Inside

- **Interactive Knowledge Universe (`#universe`)** — Switch between *Evolutionary River* (`S0`→`S9` domain swimlanes), *Radial Constellation*, and *Force Graph* layouts. Activate **Student Persona Spotlight** to see what a learner has been taught, what unlocks immediately next, and how vast the unseen frontier remains. Overlay **Global Median Age** lead/lag halos.
- **Board vs Global Median (`#compare`)** — Dual-board Horizon Dumbbell chart comparing any two of the 20 curricula against the 7-system `GL_*` median age and depth, plus a filterable stage × domain matrix.
- **Alien 5-Question Learning Harness (`#harness`)** — Thought experiment: *an alien arrives on Earth to learn all formal human education from scratch.* Take stage cross-disciplinary 5Q gates or any node's 5Q quiz, get automatic minimal prerequisite recovery paths, or generate a topologically sorted Age-3-to-Frontier syllabus. Progress persists locally (`localStorage`) with JSON export/import.
- **Fault Lines & Transparency Audit (`#audit`)** — Issue landscape chart (`SYLLABUS_CLIFF`, `ROTE_OVER_CONCEPT`, `OMITTED_ESSENTIAL`, `OUTDATED_CONTENT`, `OPAQUE_OR_PROPRIETARY`, `LAB_PRACTICAL_GAP`), 5 deep-dive audit essays, filterable issue ledger, and a 20-system transparency scorecard.
- **Sources, Methodology & Multilingual Bridge (`#sources`)** — Epistemic humility protocol (`OPEN_FULL`, `OPEN_PARTIAL`, `FRAGMENTED`, `PROPRIETARY_ESTIMATED`), global median math, deduplicated cited URL registry, and 12-language script coverage matrix (`en`, `hi`, `mr`, `ta`, `bn`, `te`, `kn`, `gu`, `ml`, `zh`, `ja`, `ko`).

## Curricula Compared (20)

| Group | IDs |
|---|---|
| **India School (9)** | `IN_NCERT_CBSE`, `IN_CISCE`, `IN_MH`, `IN_TN`, `IN_KA`, `IN_KL`, `IN_WB`, `IN_UP`, `IN_NIOS` |
| **India Higher Ed & Pro (4)** | `IN_AICTE_NPTEL`, `IN_IGNOU_UGC`, `IN_STATE_UNIV`, `IN_PRO_BODIES` |
| **Global Benchmarks (7)** | `GL_KHAN`, `GL_MIT_OCW`, `GL_SG`, `GL_CN`, `GL_KR`, `GL_JP`, `GL_IB` |

## Local Development & Verification

```bash
# Compile site/data/{universe,summary_stats,i18n}.json from data_src/
python3 scripts/build_dataset.py

# Run graph integrity, schema, median math, 5Q, and i18n parity tests
pytest -v tests/test_graph_integrity.py

# Serve locally
python3 -m http.server -d site 8080

# Run end-to-end Playwright UI tests (desktop + mobile)
pytest -v tests/test_ui_playwright.py
```

Zero external CDN dependencies: `d3.v7.min.js`, `Newsreader.woff2`, and `JetBrainsMono.woff2` are vendored inside `site/`.

## License

- **Code** (`site/js`, `site/css`, `scripts`, `tests`): MIT License
- **Original text & compiled dataset** (`data_src`, `site/data`): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Fonts** (`site/fonts`): SIL Open Font License 1.1 (`site/fonts/OFL.txt`)

See [LICENSE](LICENSE) for full details.
