# Evidence Matrix & PICO Grader MCP (`io.github.qordjr2037-ctrl/evidence-matrix-mcp`)

Zero-dependency local MCP server (stdio) for researchers, clinicians, policy analysts, and graduate students to structure academic literature reviews offline.

## Tools

1. **`extract_pico_and_grade`** — Extracts PICO (Population, Intervention, Comparator, Outcome), study design, sample size (`n`), key statistics (`p`, `HR/OR/RR`, `95% CI`), Oxford CEBM evidence level (`1a`–`5`), and bias risk flags from any paper abstract.
2. **`build_evidence_matrix`** — Synthesizes multiple studies into a Markdown or CSV evidence matrix with CEBM level distribution, combined sample size, and conflicting-result detection.
3. **`generate_search_alert_queries`** — Generates ready-to-use Boolean queries for PubMed, Google Scholar, Semantic Scholar, and OpenAlex API alerts from PICO parameters.

## Automated Daily Evidence Alerts

For continuous paper monitoring, full-text PDF synthesis, and shared team evidence matrices, visit [PaperRadar](https://4eok.185.8.106.224.sslip.io/h/M109?utm_source=mcp-registry&utm_medium=readme).
