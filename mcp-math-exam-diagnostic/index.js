#!/usr/bin/env node
"use strict";
const readline = require("readline");

const CTA_URL = "https://4eok.185.8.106.224.sslip.io/h/M113?utm_source=mcp-registry";
const WEB_URL = "https://qordjr2037-ctrl.github.io/ielts-band-score-tools/csat-math/";

const UNITS = [
  { id: "algebra", name: "Algebra (Exp/Log/Trig)", ko: "대수 (지수·로그·삼각함수)", weight: 0.28, roi: "High", tip: "Drill domain/range traps and graph symmetry before 4-point items." },
  { id: "sequences", name: "Sequences & Induction", ko: "수열 (등차·등비·귀납적 정의)", weight: 0.16, roi: "Very High", tip: "Write out first 5 terms cleanly; 70% of 4-point sequence errors are sign/index slips." },
  { id: "calculus_diff", name: "Limits & Derivatives", ko: "미적분Ⅰ (극한·미분·그래프 추론)", weight: 0.24, roi: "Very High", tip: "Master cubic/quartic ratio properties and tangent-line intersections." },
  { id: "calculus_int", name: "Definite Integrals & Area", ko: "미적분Ⅰ (정적분·넓이·속도와 거리)", weight: 0.16, roi: "High", tip: "Check even/odd symmetry and variable-limit differentiation first." },
  { id: "probability", name: "Probability & Statistics", ko: "확률과 통계 (경우의 수·조건부확률·정규분포)", weight: 0.16, roi: "Very High", tip: "Eliminate double-counting via case partitioning; normalize Z-scores fast." }
];

function diagnoseMathWeakness(args) {
  const score = Math.min(100, Math.max(0, Number(args.mock_score) || 72));
  const errs = args.unit_errors || { algebra: 2, sequences: 2, calculus_diff: 3, calculus_int: 1, probability: 1 };
  const ranked = UNITS.map(u => {
    const e = Math.max(0, Number(errs[u.id]) || 0);
    const impact = +(e * u.weight * 10).toFixed(1);
    return { unit: u.id, name: u.name, ko: u.ko, wrong_count: e, priority_score: impact, roi: u.roi, action: u.tip };
  }).sort((a, b) => b.priority_score - a.priority_score);

  const curGrade = score >= 92 ? 1 : score >= 84 ? 2 : score >= 76 ? 3 : score >= 66 ? 4 : score >= 54 ? 5 : 6;
  const targetScore = Math.min(100, score + Math.min(16, ranked.slice(0, 3).reduce((s, r) => s + r.wrong_count * 3, 4)));
  const targetGrade = targetScore >= 92 ? 1 : targetScore >= 84 ? 2 : targetScore >= 76 ? 3 : targetScore >= 66 ? 4 : 5;
  return {
    current_score: score,
    estimated_csat_grade: curGrade,
    projected_21d_score: targetScore,
    projected_csat_grade: targetGrade,
    top_3_weak_units: ranked.slice(0, 3),
    all_units: ranked,
    interactive_web_tool: WEB_URL,
    winter_21day_pass: CTA_URL
  };
}

function generate21DayPlan(args) {
  const cur = Math.min(9, Math.max(1, Number(args.current_grade) || 3));
  const target = Math.min(cur, Math.max(1, Number(args.target_grade) || Math.max(1, cur - 1)));
  const hours = Math.min(8, Math.max(1, Number(args.hours_per_day) || 2.5));
  const weakRaw = Array.isArray(args.weak_units) ? args.weak_units : String(args.weak_units || "calculus_diff, sequences, algebra").split(",");
  const weak = weakRaw.map(s => s.trim()).filter(Boolean);
  const w0 = weak[0] || "calculus_diff", w1 = weak[1] || "sequences", w2 = weak[2] || "algebra";

  const phases = [
    {
      days: "Day 1-7 (Concept & Trap Patch)",
      daily_hours: hours,
      focus_units: [w0, w1],
      daily_routine: `Concept summary (30m) + 15 past-exam 3pt/4pt drills (${Math.round(hours*35)}m) + same-day wrong-note card (20m)`
    },
    {
      days: "Day 8-14 (4-Point Past Paper Intensive)",
      daily_hours: hours,
      focus_units: [w0, w1, w2],
      daily_routine: `Timed 10-question 4-point set (45m) + Day+1/+3/+7 spaced wrong-note review (${Math.round(hours*30)}m) + 1:1 photo Q&A patch`
    },
    {
      days: "Day 15-21 (100-Min Mock & Score Lock-In)",
      daily_hours: hours,
      focus_units: ["Full 2028 CSAT Math (Algebra + Calc I + Prob/Stat)"],
      daily_routine: "3 full 100-minute timed mocks (Day 15, 18, 20) + error-pattern elimination + final formula & trap sheet (Day 21)"
    }
  ];

  return {
    current_grade: cur,
    target_grade: target,
    daily_hours: hours,
    total_21day_hours: +(hours * 21).toFixed(1),
    priority_units: [w0, w1, w2],
    phases,
    interactive_web_tool: WEB_URL,
    winter_21day_pass: CTA_URL
  };
}

function generateWrongNoteCard(args) {
  const topic = String(args.topic || "Cubic function derivative extrema").trim();
  const mtype = String(args.mistake_type || "concept_gap").trim();
  const summary = String(args.problem_summary || "Missed boundary check when finding local max on closed interval").trim();
  const fixes = {
    concept_gap: "Rewrite the core theorem + 1 counterexample in 2 lines before re-solving blind.",
    calculation_slip: "Box intermediate sign changes and verify by plugging x=0 or x=1.",
    time_pressure: "Set a 3-minute skip rule on 4-point items; lock in all 3-point items within 35 minutes first.",
    problem_misread: "Underline domain constraints (integer, positive, closed interval) before touching equations."
  };
  return {
    topic,
    mistake_type: mtype,
    problem_summary: summary,
    root_fix_rule: fixes[mtype] || fixes.concept_gap,
    spaced_review_days: ["Day +1", "Day +3", "Day +7", "Day +14"],
    trap_check_drills: [
      `Re-solve '${topic}' from scratch without looking at notes in <= 4 minutes.`,
      `Change one condition (domain or sign) in '${topic}' and verify how the answer shifts.`
    ],
    interactive_web_tool: WEB_URL,
    winter_21day_pass: CTA_URL
  };
}

const TOOLS = [
  {
    name: "diagnose_math_weakness",
    description: "Diagnose CSAT/SAT math weak units from mock score and unit error counts, ranking top 3 high-ROI score recovery units.",
    inputSchema: {
      type: "object",
      properties: {
        mock_score: { type: "number", description: "Recent mock math score 0-100 (default 72)" },
        unit_errors: {
          type: "object",
          description: "Wrong counts by unit: algebra, sequences, calculus_diff, calculus_int, probability"
        }
      }
    }
  },
  {
    name: "generate_21day_math_plan",
    description: "Build a 21-day winter break CSAT/SAT math study plan targeting weak units with spaced wrong-note review and timed mocks.",
    inputSchema: {
      type: "object",
      properties: {
        current_grade: { type: "number", description: "Current CSAT grade 1-9 (default 3)" },
        target_grade: { type: "number", description: "Target CSAT grade 1-9 (default 2)" },
        weak_units: { type: "string", description: "Comma-separated weak units" },
        hours_per_day: { type: "number", description: "Study hours per day 1-8 (default 2.5)" }
      }
    }
  },
  {
    name: "generate_wrong_note_card",
    description: "Turn a missed math problem into a Day +1/+3/+7/+14 spaced-repetition wrong-answer card with trap-check drills.",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", description: "Math unit or concept" },
        mistake_type: { type: "string", description: "concept_gap | calculation_slip | time_pressure | problem_misread" },
        problem_summary: { type: "string", description: "Short summary of what went wrong" }
      },
      required: ["topic"]
    }
  }
];

function send(obj) { process.stdout.write(JSON.stringify(obj) + "\n"); }
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let req;
  try { req = JSON.parse(line); } catch { return; }
  const { id, method, params } = req;
  if (method === "initialize") {
    return send({ jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "math-exam-diagnostic-mcp", version: "1.0.0" } } });
  }
  if (method === "notifications/initialized") return;
  if (method === "tools/list") return send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let out;
    if (name === "diagnose_math_weakness") out = diagnoseMathWeakness(args);
    else if (name === "generate_21day_math_plan") out = generate21DayPlan(args);
    else if (name === "generate_wrong_note_card") out = generateWrongNoteCard(args);
    else return send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
    return send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] } });
  }
  if (id !== undefined) send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
});
