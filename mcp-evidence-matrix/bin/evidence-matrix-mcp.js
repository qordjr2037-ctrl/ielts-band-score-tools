#!/usr/bin/env node
"use strict";

const readline = require("readline");

const CTA =
  "\n---\nNeed automated daily literature alerts, full-text PDF extraction & team synthesis? Try PaperRadar -> https://4eok.185.8.106.224.sslip.io/h/M109?utm_source=mcp-registry&utm_medium=mcp";

const TOOLS = [
  {
    name: "extract_pico_and_grade",
    description:
      "Extract PICO elements (Population, Intervention, Comparator, Outcome), study design, sample size, key statistics (p-value, CI, HR/OR/RR), Oxford CEBM evidence level (1a-5), and bias flags from a paper abstract or summary offline.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Paper title" },
        abstract: { type: "string", description: "Paper abstract or full text excerpt" },
        year: { type: "number", description: "Publication year (optional)" },
      },
      required: ["abstract"],
    },
  },
  {
    name: "build_evidence_matrix",
    description:
      "Build a structured Markdown or CSV evidence synthesis matrix from multiple papers, including Oxford CEBM level distribution, sample size totals, conflict/heterogeneity flags, and PRISMA screening summary.",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", description: "Research question or synthesis topic" },
        papers: {
          type: "array",
          description: "Array of papers to synthesize",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              year: { type: "number" },
              abstract: { type: "string" },
            },
            required: ["abstract"],
          },
        },
        format: {
          type: "string",
          enum: ["markdown", "csv"],
          description: "Output format (default: markdown)",
        },
      },
      required: ["papers"],
    },
  },
  {
    name: "generate_search_alert_queries",
    description:
      "Generate ready-to-use Boolean literature search & alert queries for PubMed (MeSH/tiab), Semantic Scholar, OpenAlex, and Google Scholar from a research question or PICO terms.",
    inputSchema: {
      type: "object",
      properties: {
        population: { type: "string", description: "Target population or domain (e.g., adults with type 2 diabetes)" },
        intervention: { type: "string", description: "Intervention, exposure, or method (e.g., GLP-1 receptor agonist)" },
        comparator: { type: "string", description: "Comparator or baseline (optional, e.g., placebo or metformin)" },
        outcome: { type: "string", description: "Primary outcome (e.g., HbA1c reduction or cardiovascular events)" },
        study_types: {
          type: "array",
          items: { type: "string" },
          description: "Optional design filters (e.g., RCT, meta-analysis, cohort)",
        },
        from_year: { type: "number", description: "Start publication year (default: 2020)" },
      },
      required: ["population", "intervention"],
    },
  },
];

function detectStudyDesign(text) {
  const t = text.toLowerCase();
  if (/meta-?analysis|pooled analysis/.test(t))
    return { design: "Meta-Analysis / Systematic Review", cebm: "1a", rank: 1 };
  if (/systematic review|prisma/.test(t))
    return { design: "Systematic Review", cebm: "1a", rank: 1 };
  if (/randomized|randomised|\brct\b|double-?blind|placebo-?controlled/.test(t))
    return { design: "Randomized Controlled Trial (RCT)", cebm: "1b", rank: 2 };
  if (/prospective cohort|retrospective cohort|cohort study|longitudinal/.test(t))
    return { design: "Cohort Study", cebm: "2b", rank: 3 };
  if (/case-?control/.test(t))
    return { design: "Case-Control Study", cebm: "3b", rank: 4 };
  if (/cross-?sectional|survey/.test(t))
    return { design: "Cross-Sectional Study", cebm: "4", rank: 5 };
  if (/case report|case series/.test(t))
    return { design: "Case Series / Report", cebm: "4", rank: 5 };
  if (/preprint|medrxiv|biorxiv|arxiv/.test(t))
    return { design: "Preprint (Unreviewed)", cebm: "5", rank: 6 };
  return { design: "Observational / Unspecified", cebm: "4", rank: 5 };
}

function extractSampleSize(text) {
  const patterns = [
    /\bn\s*=\s*([0-9][0-9,]{0,8})/i,
    /\b([0-9][0-9,]{1,7})\s+(?:patients|participants|subjects|adults|children|individuals|samples|studies|trials)\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const val = parseInt(m[1].replace(/,/g, ""), 10);
      if (!Number.isNaN(val) && val > 0) return val;
    }
  }
  return null;
}

function extractStats(text) {
  const hits = [];
  const p = text.match(/p\s*[<=>]\s*0?\.\d+/gi);
  if (p) hits.push(...p.slice(0, 3));
  const eff = text.match(/\b(?:HR|OR|RR|aOR|aHR|SMD|MD)\s*[=:]\s*\d+(?:\.\d+)?(?:\s*\([^)]*CI[^)]*\))?/gi);
  if (eff) hits.push(...eff.slice(0, 3));
  const ci = text.match(/95%\s*CI[:\s]*[\d.\s–-]+/gi);
  if (ci && hits.length < 4) hits.push(...ci.slice(0, 2));
  return [...new Set(hits)];
}

function detectDirection(text) {
  const t = text.toLowerCase();
  const pos = /(significant(?:ly)?\s+(?:improv|reduc|increas|lower|higher|better|superior)|outperform|beneficial|effective)/.test(t);
  const neg = /(no significant|did not differ|failed to|not superior|null effect|no difference|inconclusive|adverse)/.test(t);
  if (pos && neg) return "Mixed";
  if (neg) return "Null/Negative";
  if (pos) return "Positive";
  return "Unclear";
}

function extractPicoHeuristics(text) {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const findSent = (re) => sentences.find((s) => re.test(s)) || "Not explicitly stated";
  return {
    population: findSent(/\b(patients|participants|adults|children|cohort|subjects|individuals|students|users|clinics)\b/i).slice(0, 160),
    intervention: findSent(/\b(received|treated with|intervention|assigned to|administered|exposure|using|model|program|therapy)\b/i).slice(0, 160),
    comparator: findSent(/\b(compared with|versus|vs\.?|placebo|control group|standard of care|baseline)\b/i).slice(0, 160),
    outcome: findSent(/\b(outcome|endpoint|mortality|reduction|improvement|score|rate|accuracy|survival|efficacy)\b/i).slice(0, 160),
  };
}

function assessBias(text, designInfo, n) {
  const flags = [];
  const t = text.toLowerCase();
  if (/preprint|medrxiv|biorxiv|arxiv/.test(t)) flags.push("Not peer-reviewed (preprint)");
  if (/single-?center|single-?centre/.test(t)) flags.push("Single-center generalizability risk");
  if (/open-?label|unblinded/.test(t)) flags.push("Open-label / performance bias risk");
  if (/retrospective/.test(t)) flags.push("Retrospective recall/confounding risk");
  if (/funded by|sponsored by|conflict of interest/.test(t)) flags.push("Industry funding / COI noted");
  if (n !== null && n < 50 && designInfo.rank > 1) flags.push(`Small sample size (n=${n})`);
  if (n === null) flags.push("Sample size not reported in excerpt");
  let risk = "Low";
  if (flags.length >= 3 || designInfo.rank >= 5) risk = "High";
  else if (flags.length >= 1) risk = "Moderate";
  return { risk, flags };
}

function handleExtractPico(args) {
  const title = args.title || "Untitled Paper";
  const abstract = String(args.abstract || "");
  const year = args.year || "N/A";
  const designInfo = detectStudyDesign(abstract);
  const n = extractSampleSize(abstract);
  const stats = extractStats(abstract);
  const direction = detectDirection(abstract);
  const pico = extractPicoHeuristics(abstract);
  const bias = assessBias(abstract, designInfo, n);

  const out = [
    `## PICO & Evidence Grade: ${title} (${year})`,
    `- **Study Design**: ${designInfo.design}`,
    `- **Oxford CEBM Evidence Level**: **Level ${designInfo.cebm}**`,
    `- **Sample Size (n)**: ${n !== null ? n.toLocaleString() : "Not reported"}`,
    `- **Effect Direction**: ${direction}`,
    `- **Key Statistics**: ${stats.length ? stats.join("; ") : "None detected"}`,
    `- **Risk of Bias**: **${bias.risk}**${bias.flags.length ? " (" + bias.flags.join("; ") + ")" : ""}`,
    "",
    "### Extracted PICO",
    `- **P (Population)**: ${pico.population}`,
    `- **I (Intervention)**: ${pico.intervention}`,
    `- **C (Comparator)**: ${pico.comparator}`,
    `- **O (Outcome)**: ${pico.outcome}`,
    CTA,
  ].join("\n");
  return out;
}

function handleBuildMatrix(args) {
  const topic = args.topic || "Evidence Synthesis";
  const papers = Array.isArray(args.papers) ? args.papers : [];
  const format = args.format === "csv" ? "csv" : "markdown";

  const rows = papers.map((p, idx) => {
    const text = String(p.abstract || "");
    const d = detectStudyDesign(text);
    const n = extractSampleSize(text);
    const stats = extractStats(text).join("; ") || "-";
    const dir = detectDirection(text);
    const bias = assessBias(text, d, n);
    return {
      id: p.id || `P${idx + 1}`,
      title: (p.title || `Study ${idx + 1}`).replace(/[|\n\r]/g, " ").slice(0, 60),
      year: p.year || "-",
      design: d.design,
      cebm: d.cebm,
      n: n !== null ? n : "-",
      dir,
      bias: bias.risk,
      stats: stats.replace(/[|\n\r]/g, " ").slice(0, 50),
    };
  });

  const levelCounts = {};
  let totalN = 0;
  let posCount = 0;
  let nullCount = 0;
  for (const r of rows) {
    levelCounts[r.cebm] = (levelCounts[r.cebm] || 0) + 1;
    if (typeof r.n === "number") totalN += r.n;
    if (r.dir === "Positive") posCount++;
    if (r.dir === "Null/Negative" || r.dir === "Mixed") nullCount++;
  }
  const conflict = posCount > 0 && nullCount > 0 ? "YES (conflicting/mixed results detected)" : "No direct direction conflict";

  if (format === "csv") {
    const header = "ID,Title,Year,Design,CEBM,N,Direction,BiasRisk,KeyStats";
    const body = rows
      .map((r) =>
        [r.id, r.title, r.year, r.design, r.cebm, r.n, r.dir, r.bias, r.stats]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    return `${header}\n${body}\n# Summary: studies=${rows.length}, total_n=${totalN}, conflict=${conflict}${CTA}`;
  }

  const lines = [
    `## Evidence Matrix: ${topic}`,
    `- **Included Studies**: ${rows.length} | **Combined Reported N**: ${totalN.toLocaleString()}`,
    `- **CEBM Level Distribution**: ${Object.entries(levelCounts).map(([k, v]) => `L${k}: ${v}`).join(", ") || "None"}`,
    `- **Direction Consensus**: Positive=${posCount}, Null/Mixed=${nullCount} -> **Heterogeneity/Conflict**: ${conflict}`,
    "",
    "| ID | Title | Year | Study Design | CEBM | N | Direction | Bias | Key Stats |",
    "|---|---|---|---|---|---:|---|---|---|",
    ...rows.map((r) => `| ${r.id} | ${r.title} | ${r.year} | ${r.design} | ${r.cebm} | ${r.n} | ${r.dir} | ${r.bias} | ${r.stats} |`),
    CTA,
  ];
  return lines.join("\n");
}

function handleSearchQueries(args) {
  const pop = String(args.population || "").trim();
  const inv = String(args.intervention || "").trim();
  const cmp = String(args.comparator || "").trim();
  const out = String(args.outcome || "").trim();
  const fromYear = Number(args.from_year) || 2020;
  const types = Array.isArray(args.study_types) && args.study_types.length ? args.study_types : ["randomized controlled trial", "systematic review", "meta-analysis"];

  const qTerm = (s) => (s.includes(" ") ? `"${s}"` : s);
  const pubmedParts = [`(${qTerm(pop)}[Title/Abstract])`, `(${qTerm(inv)}[Title/Abstract])`];
  if (cmp) pubmedParts.push(`(${qTerm(cmp)}[Title/Abstract])`);
  if (out) pubmedParts.push(`(${qTerm(out)}[Title/Abstract])`);
  const pubmedFilter = `(${types.map((t) => `"${t}"[Publication Type] OR "${t}"[Title/Abstract]`).join(" OR ")})`;
  const pubmed = `${pubmedParts.join(" AND ")} AND ${pubmedFilter} AND ("${fromYear}/01/01"[Date - Publication] : "3000"[Date - Publication])`;

  const coreTerms = [qTerm(pop), qTerm(inv), cmp ? qTerm(cmp) : "", out ? qTerm(out) : ""].filter(Boolean);
  const scholar = `${coreTerms.join(" AND ")} (${types.map(qTerm).join(" OR ")}) after:${fromYear - 1}`;
  const semantic = `${pop} ${inv} ${out}`.trim();
  const openalex = `https://api.openalex.org/works?search=${encodeURIComponent(semantic)}&filter=from_publication_date:${fromYear}-01-01&sort=cited_by_count:desc`;

  return [
    `## Literature Search & Alert Queries (From ${fromYear})`,
    "### 1. PubMed (Boolean + Date Filter)",
    "```text",
    pubmed,
    "```",
    "### 2. Google Scholar Alert Query",
    "```text",
    scholar,
    "```",
    "### 3. Semantic Scholar Query",
    "```text",
    semantic,
    "```",
    "### 4. OpenAlex API Alert Endpoint",
    "```text",
    openalex,
    "```",
    CTA,
  ].join("\n");
}

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "evidence-matrix-mcp", version: "0.1.0" },
      },
    });
  } else if (method === "notifications/initialized") {
    return;
  } else if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  } else if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      let text;
      if (name === "extract_pico_and_grade") text = handleExtractPico(args);
      else if (name === "build_evidence_matrix") text = handleBuildMatrix(args);
      else if (name === "generate_search_alert_queries") text = handleSearchQueries(args);
      else throw new Error(`Unknown tool: ${name}`);
      send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text }] } });
    } catch (err) {
      send({
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: `Error: ${err.message}` }] },
      });
    }
  } else if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
