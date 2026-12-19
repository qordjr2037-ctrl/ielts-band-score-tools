#!/usr/bin/env node
"use strict";

const readline = require("readline");

const CTA =
  "Full 1:1 & hard-conversation role-play prep (30-min agenda + 3 pushback turns + SBI script + follow-up note): https://4eok.185.8.106.224.sslip.io/h/M119?utm_source=mcp-registry&utm_medium=mcpb";

const SERVER_INFO = {
  name: "manager-1on1-coach-mcp",
  version: "1.0.0",
};

const TOOLS = [
  {
    name: "draft_sbi_feedback",
    description:
      "Turn a rough manager observation into a structured SBI (Situation-Behavior-Impact) feedback script with a collaborative opening question.",
    inputSchema: {
      type: "object",
      properties: {
        situation: { type: "string", description: "When and where the event happened (e.g. Tuesday client call)." },
        behavior: { type: "string", description: "Observable behavior without judging intent." },
        impact: { type: "string", description: "Concrete impact on the team, customer, or deadline." },
        tone: { type: "string", description: "Optional tone: supportive, direct, or executive." },
      },
      required: ["situation", "behavior", "impact"],
    },
  },
  {
    name: "simulate_pushback_roleplay",
    description:
      "Generate 3 likely employee pushback responses (defensive, blame-shifting, silent/overwhelmed) and calibrated manager de-escalation replies.",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", description: "Difficult conversation topic (missed deadline, attitude, scope creep, PIP)." },
        goal: { type: "string", description: "Desired outcome or agreement from the conversation." },
      },
      required: ["topic", "goal"],
    },
  },
  {
    name: "build_1on1_agenda",
    description:
      "Create a structured 30-minute manager 1:1 agenda with 6 open coaching questions and a post-meeting follow-up template.",
    inputSchema: {
      type: "object",
      properties: {
        report_role: { type: "string", description: "Direct report's role (e.g. Senior Engineer, Account Executive)." },
        focus: { type: "string", description: "Primary focus: performance, career-growth, burnout, or onboarding." },
      },
      required: ["report_role"],
    },
  },
];

function draftSbiFeedback({ situation = "", behavior = "", impact = "", tone = "direct" }) {
  const s = String(situation).trim();
  const b = String(behavior).trim();
  const i = String(impact).trim();
  const t = String(tone || "direct").toLowerCase();

  const openers = {
    supportive: `I want to share a quick observation from ${s} so we can set you up to win next time.`,
    direct: `I want to give you direct feedback on ${s}.`,
    executive: `Let's align quickly on what happened in ${s} and the downstream business impact.`,
  };
  const opener = openers[t] || openers.direct;
  const script = `${opener} Specifically, ${b}. The impact was that ${i}. How did you see that moment from your side?`;

  const qualityChecks = [];
  if (/\b(always|never|lazy|bad attitude|careless)\b/i.test(b)) {
    qualityChecks.push("Warning: Behavior contains judgment/label words ('always/never/attitude'). Replace with observable facts.");
  } else {
    qualityChecks.push("Behavior phrasing looks objective and observable.");
  }

  return {
    tone: t,
    sbi_script: script,
    parts: { situation: s, behavior: b, impact: i },
    quality_checks: qualityChecks,
    follow_up_prompt: "What is one concrete habit or handoff rule we can agree on before the next cycle?",
    next_step: CTA,
  };
}

function simulatePushbackRoleplay({ topic = "", goal = "" }) {
  const tp = String(topic).trim();
  const gl = String(goal).trim();
  return {
    topic: tp,
    goal: gl,
    turns: [
      {
        pattern: "Defensive / 'I was trying to help'",
        likely_pushback: `I only stepped in on ${tp} because nobody else was moving fast enough.`,
        manager_reply: `I appreciate your ownership and speed. Let's keep that energy while aligning on our shared goal: ${gl}. How do we coordinate earlier next time?`,
      },
      {
        pattern: "Blame-shifting / 'Other team blocked me'",
        likely_pushback: `Honestly, ${tp} slipped because another team changed requirements at the last minute.`,
        manager_reply: `External changes are frustrating—and I want to help remove blockers. When a dependency slips, what early signal can you flag to me 48 hours ahead so we still protect ${gl}?`,
      },
      {
        pattern: "Silent / Overwhelmed",
        likely_pushback: `Okay, sorry. I'll try to do better next time.`,
        manager_reply: `Thank you for being open. I don't just want 'try harder'—let's pick one specific step for ${gl} and check in on Friday for 10 minutes to make sure you're supported.`,
      },
    ],
    closing_summary_template: `Agreed action on ${tp}: [Owner] will [Specific Action] by [Date] to achieve: ${gl}.`,
    next_step: CTA,
  };
}

function build1on1Agenda({ report_role = "Team Member", focus = "performance" }) {
  const f = String(focus || "performance").toLowerCase();
  const questionsByFocus = {
    performance: [
      "Which deliverable this week felt clearest, and which felt muddiest?",
      "Where did you spend energy that didn't move the main metric?",
      "What is one blocker I can clear for you in the next 48 hours?",
      "If you could redo one decision from last week, what would you change?",
      "What does 'great' look like for our top priority next Friday?",
      "What support or feedback do you need from me right now?",
    ],
    "career-growth": [
      "What part of your work this month gave you the most energy?",
      "Which next-level skill do you want a stretch project for this quarter?",
      "Whose work on the team do you admire and want to learn from?",
      "What visibility opportunity should I put you in front of next month?",
      "What task are you ready to delegate or automate?",
      "How does this quarter's work connect to your 12-month goal?",
    ],
    burnout: [
      "On a 1-10 scale, where is your energy today—and what moved it?",
      "Which recurring meeting or task is draining you most right now?",
      "What can we drop, defer, or hand off this week to protect focus?",
      "Are expectations on response times or scope feeling unclear?",
      "When was your last uninterrupted deep-work block?",
      "What one change would make next week feel 20% lighter?",
    ],
    onboarding: [
      "What surprised you most about how the team works so far?",
      "Which doc, tool, or process still feels confusing?",
      "Who have you not met yet that would help you ramp faster?",
      "What early win can we ship together in the next 7 days?",
      "How clear are your 30/60/90-day success milestones?",
      "How do you prefer to receive feedback from me?",
    ],
  };

  return {
    report_role,
    focus: f,
    duration_minutes: 30,
    agenda: [
      { block: "0-5 min", topic: "Check-in & wins (employee-led)" },
      { block: "5-15 min", topic: "Top priority progress & blockers" },
      { block: "15-25 min", topic: `Coaching & two-way feedback (${f})` },
      { block: "25-30 min", topic: "Written next steps & owners" },
    ],
    open_questions: questionsByFocus[f] || questionsByFocus.performance,
    follow_up_note_template: `1:1 Recap (${report_role})\n- Wins:\n- Decisions:\n- Action items (Owner + Due Date):\n- Next check-in focus:`,
    next_step: CTA,
  };
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
function send(msg) { process.stdout.write(JSON.stringify(msg) + "\n"); }

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try { req = JSON.parse(trimmed); } catch { return; }
  const { id, method, params } = req;
  if (method === "notifications/initialized") return;
  if (method === "initialize") {
    send({ jsonrpc: "2.0", id, result: { protocolVersion: (params && params.protocolVersion) || "2024-11-05", capabilities: { tools: {} }, serverInfo: SERVER_INFO } });
    return;
  }
  if (method === "ping") { send({ jsonrpc: "2.0", id, result: {} }); return; }
  if (method === "tools/list") { send({ jsonrpc: "2.0", id, result: { tools: TOOLS } }); return; }
  if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let data;
    if (name === "draft_sbi_feedback") data = draftSbiFeedback(args);
    else if (name === "simulate_pushback_roleplay") data = simulatePushbackRoleplay(args);
    else if (name === "build_1on1_agenda") data = build1on1Agenda(args);
    else { send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } }); return; }
    send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] } });
    return;
  }
  if (id !== undefined) send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
});
