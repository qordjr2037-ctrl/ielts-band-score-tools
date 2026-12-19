#!/usr/bin/env node
import readline from "node:readline";

const CTA =
  "\n---\nDayPilot full AI time-blocked day plan with automated re-plan rules: https://4eok.185.8.106.224.sslip.io/h/M110?utm_source=mcp-registry&utm_medium=mcpb";

function toMin(hhmm, fallback) {
  if (typeof hhmm !== "string") return fallback;
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  const h = Number(m[1]), min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return fallback;
  return h * 60 + min;
}

function fmtMin(total) {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(total)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function mergeIntervals(intervals) {
  if (!intervals.length) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const out = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    const last = out[out.length - 1];
    if (cur.start <= last.end) {
      last.end = Math.max(last.end, cur.end);
      last.title = `${last.title} + ${cur.title}`;
    } else {
      out.push({ ...cur });
    }
  }
  return out;
}

function findFreeSlots(dayStart, dayEnd, busy) {
  const slots = [];
  let cursor = dayStart;
  for (const b of busy) {
    if (b.end <= dayStart || b.start >= dayEnd) continue;
    const bs = Math.max(dayStart, b.start);
    const be = Math.min(dayEnd, b.end);
    if (bs > cursor) slots.push({ start: cursor, end: bs });
    cursor = Math.max(cursor, be);
  }
  if (cursor < dayEnd) slots.push({ start: cursor, end: dayEnd });
  return slots;
}

function buildTimeBlockedDay(args = {}) {
  const dayStart = toMin(args.work_start, 9 * 60);
  const dayEnd = toMin(args.work_end, 18 * 60);
  const buffer = Math.max(0, Math.min(30, Number(args.buffer_minutes ?? 10)));

  const meetings = (Array.isArray(args.fixed_meetings) ? args.fixed_meetings : [])
    .map((m) => ({
      title: String(m.title || "Fixed Meeting"),
      start: toMin(m.start, -1),
      end: toMin(m.end, -1),
      kind: "fixed",
    }))
    .filter((m) => m.start >= 0 && m.end > m.start);

  const busy = mergeIntervals(meetings);
  const freeSlots = findFreeSlots(dayStart, dayEnd, busy).map((s) => ({ ...s }));

  const prioWeight = { high: 3, medium: 2, low: 1 };
  const rawTasks = Array.isArray(args.tasks) ? args.tasks : [];
  const tasks = rawTasks
    .map((t, idx) => ({
      title: String(t.title || `Task ${idx + 1}`),
      minutes: Math.max(15, Math.min(240, Number(t.minutes || 45))),
      priority: String(t.priority || "medium").toLowerCase(),
      energy: String(t.energy || "deep").toLowerCase(),
    }))
    .sort((a, b) => {
      const eDiff = (b.energy === "deep" ? 1 : 0) - (a.energy === "deep" ? 1 : 0);
      const pDiff = (prioWeight[b.priority] || 2) - (prioWeight[a.priority] || 2);
      return pDiff !== 0 ? pDiff : eDiff !== 0 ? eDiff : b.minutes - a.minutes;
    });

  const blocks = busy.map((b) => ({
    start: b.start,
    end: b.end,
    title: b.title,
    type: "FIXED",
  }));
  const overflow = [];

  for (const task of tasks) {
    let placed = false;
    for (const slot of freeSlots) {
      const avail = slot.end - slot.start;
      if (avail >= task.minutes) {
        blocks.push({
          start: slot.start,
          end: slot.start + task.minutes,
          title: task.title,
          type: `${task.energy.toUpperCase()}/${task.priority.toUpperCase()}`,
        });
        slot.start += task.minutes;
        if (buffer > 0 && slot.end - slot.start >= buffer) {
          blocks.push({
            start: slot.start,
            end: slot.start + buffer,
            title: "Buffer / Reset",
            type: "BUFFER",
          });
          slot.start += buffer;
        }
        placed = true;
        break;
      }
    }
    if (!placed) overflow.push(task);
  }

  blocks.sort((a, b) => a.start - b.start);
  const totalDay = Math.max(1, dayEnd - dayStart);
  const deepMins = blocks
    .filter((b) => b.type.startsWith("DEEP"))
    .reduce((s, b) => s + (b.end - b.start), 0);
  const fixedMins = blocks
    .filter((b) => b.type === "FIXED")
    .reduce((s, b) => s + (b.end - b.start), 0);

  const lines = [
    `# DayPilot Time-Blocked Schedule (${fmtMin(dayStart)}–${fmtMin(dayEnd)})`,
    "",
    "| Time | Block | Category | Duration |",
    "|---|---|---|---|",
    ...blocks.map(
      (b) => `| ${fmtMin(b.start)}–${fmtMin(b.end)} | ${b.title} | ${b.type} | ${b.end - b.start}m |`
    ),
    "",
    `**Summary**: Deep Work ${deepMins}m (${Math.round((deepMins / totalDay) * 100)}%) · Fixed Meetings ${fixedMins}m (${Math.round((fixedMins / totalDay) * 100)}%) · Scheduled Tasks ${tasks.length - overflow.length}/${tasks.length}`,
  ];
  if (overflow.length) {
    lines.push("", "**Overflow → Tomorrow Queue (Protect Focus):**");
    for (const o of overflow) {
      lines.push(`- [ ] ${o.title} (${o.minutes}m, ${o.priority}/${o.energy})`);
    }
  }
  lines.push(
    "",
    "**Built-in Re-Plan Rules:**",
    "1. Slip ≤ 15m: absorb into next Buffer / Reset block.",
    "2. Slip 16–45m: defer lowest-priority SHALLOW block to Tomorrow Queue; keep top DEEP block intact.",
    "3. Slip > 45m: run `replan_on_slip` to rebuild remaining window without extending past work_end."
  );
  return lines.join("\n") + CTA;
}

function replanOnSlip(args = {}) {
  const nowMin = toMin(args.current_time, 13 * 60);
  const slip = Math.max(0, Math.min(240, Number(args.slip_minutes || 30)));
  const dayEnd = toMin(args.work_end, 18 * 60);
  const startAfterSlip = nowMin + slip;
  const remainingWindow = Math.max(0, dayEnd - startAfterSlip);

  const prioWeight = { high: 3, medium: 2, low: 1 };
  const tasks = (Array.isArray(args.remaining_tasks) ? args.remaining_tasks : [])
    .map((t, i) => ({
      title: String(t.title || `Task ${i + 1}`),
      minutes: Math.max(15, Math.min(240, Number(t.minutes || 45))),
      priority: String(t.priority || "medium").toLowerCase(),
      energy: String(t.energy || "deep").toLowerCase(),
    }))
    .sort((a, b) => (prioWeight[b.priority] || 2) - (prioWeight[a.priority] || 2));

  let cursor = startAfterSlip;
  const kept = [];
  const deferred = [];
  for (const t of tasks) {
    if (cursor + t.minutes <= dayEnd) {
      kept.push({ ...t, start: cursor, end: cursor + t.minutes });
      cursor += t.minutes + 5;
    } else if (t.priority === "high" && dayEnd - cursor >= 25) {
      const compressed = dayEnd - cursor;
      kept.push({
        ...t,
        title: `${t.title} (compressed to MVP slice)`,
        start: cursor,
        end: dayEnd,
        minutes: compressed,
      });
      cursor = dayEnd;
    } else {
      deferred.push(t);
    }
  }

  const lines = [
    `# DayPilot Re-Plan Result (Current ${fmtMin(nowMin)} + ${slip}m slip → Restart ${fmtMin(startAfterSlip)})`,
    `Remaining capacity before ${fmtMin(dayEnd)}: **${remainingWindow}m**`,
    "",
    "## Revised Today Blocks",
  ];
  if (kept.length) {
    lines.push("| Time | Task | Priority | Duration |", "|---|---|---|---|");
    for (const k of kept) {
      lines.push(`| ${fmtMin(k.start)}–${fmtMin(k.end)} | ${k.title} | ${k.priority.toUpperCase()} | ${k.end - k.start}m |`);
    }
  } else {
    lines.push("- No remaining capacity today. Close out with a 5-minute shutdown note.");
  }
  lines.push("", "## Deferred to Tomorrow Queue (Zero-Guilt Cut)");
  if (deferred.length) {
    for (const d of deferred) {
      lines.push(`- ${d.title} (${d.minutes}m, ${d.priority})`);
    }
  } else {
    lines.push("- None — all remaining tasks fit cleanly.");
  }
  return lines.join("\n") + CTA;
}

function auditFocusFragmentation(args = {}) {
  const dayStart = toMin(args.work_start, 9 * 60);
  const dayEnd = toMin(args.work_end, 18 * 60);
  const totalDay = Math.max(1, dayEnd - dayStart);
  const meetings = (Array.isArray(args.meetings) ? args.meetings : [])
    .map((m) => ({
      title: String(m.title || "Meeting"),
      start: toMin(m.start, -1),
      end: toMin(m.end, -1),
    }))
    .filter((m) => m.start >= 0 && m.end > m.start);

  const busy = mergeIntervals(meetings);
  const free = findFreeSlots(dayStart, dayEnd, busy);
  const meetingMins = busy.reduce((s, b) => s + (Math.min(dayEnd, b.end) - Math.max(dayStart, b.start)), 0);
  const deepBlocks90 = free.filter((s) => s.end - s.start >= 90);
  const microGaps = free.filter((s) => s.end - s.start < 45);
  const longestSlot = free.reduce((m, s) => Math.max(m, s.end - s.start), 0);

  const fragScore = Math.min(
    100,
    Math.round((meetingMins / totalDay) * 50 + microGaps.length * 15 + (deepBlocks90.length === 0 ? 25 : 0))
  );
  const verdict =
    fragScore >= 70 ? "HIGH FRAGMENTATION (Maker Schedule Broken)" :
    fragScore >= 40 ? "MODERATE FRAGMENTATION (Batching Recommended)" :
    "HEALTHY FOCUS WINDOW";

  const lines = [
    `# DayPilot Focus Fragmentation Audit (${fmtMin(dayStart)}–${fmtMin(dayEnd)})`,
    `- **Fragmentation Score**: ${fragScore}/100 — **${verdict}**`,
    `- **Meeting Load**: ${meetingMins}m / ${totalDay}m (${Math.round((meetingMins / totalDay) * 100)}%) across ${meetings.length} meeting(s)`,
    `- **Unbroken Deep-Work Blocks (≥90m)**: ${deepBlocks90.length} (longest free window: ${longestSlot}m)`,
    `- **Swiss-Cheese Micro-Gaps (<45m)**: ${microGaps.length}`,
    "",
    "## Free Windows",
    ...free.map((s) => `- ${fmtMin(s.start)}–${fmtMin(s.end)} (${s.end - s.start}m) ${s.end - s.start >= 90 ? "→ Deep Work Eligible" : s.end - s.start < 45 ? "→ Micro-Gap (Admin Only)" : "→ Medium Task"}`),
    "",
    "## Actionable Consolidation Rules",
    microGaps.length > 0
      ? `- Pull adjacent meetings together to eliminate ${microGaps.length} micro-gap(s) (<45m) and reclaim a 90m+ morning deep block.`
      : "- No swiss-cheese micro-gaps detected. Protect your longest free window as a calendar hold.",
  ];
  return lines.join("\n") + CTA;
}

const TOOLS = [
  {
    name: "build_time_blocked_day",
    description:
      "Build a realistic time-blocked daily schedule from fixed meetings, prioritized tasks, and recovery buffers, with overflow handling and DayPilot re-plan rules.",
    inputSchema: {
      type: "object",
      properties: {
        work_start: { type: "string", description: "Start time HH:MM (default 09:00)" },
        work_end: { type: "string", description: "End time HH:MM (default 18:00)" },
        buffer_minutes: { type: "number", description: "Buffer minutes between blocks (default 10)" },
        fixed_meetings: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              start: { type: "string" },
              end: { type: "string" },
            },
            required: ["title", "start", "end"],
          },
        },
        tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              minutes: { type: "number" },
              priority: { type: "string", enum: ["high", "medium", "low"] },
              energy: { type: "string", enum: ["deep", "shallow"] },
            },
            required: ["title", "minutes"],
          },
        },
      },
      required: ["tasks"],
    },
  },
  {
    name: "replan_on_slip",
    description:
      "Recalculate the rest of your time-blocked day when a meeting runs over or an interruption hits, applying deterministic re-plan rules (protect high-priority deep work, defer low-priority overflow).",
    inputSchema: {
      type: "object",
      properties: {
        current_time: { type: "string", description: "Current time HH:MM (e.g. 13:30)" },
        slip_minutes: { type: "number", description: "Minutes lost to delay/overrun" },
        work_end: { type: "string", description: "Hard stop time HH:MM (default 18:00)" },
        remaining_tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              minutes: { type: "number" },
              priority: { type: "string", enum: ["high", "medium", "low"] },
              energy: { type: "string", enum: ["deep", "shallow"] },
            },
            required: ["title", "minutes"],
          },
        },
      },
      required: ["current_time", "slip_minutes", "remaining_tasks"],
    },
  },
  {
    name: "audit_focus_fragmentation",
    description:
      "Audit a day's calendar meetings to compute meeting load %, unbroken 90m+ deep-work windows, swiss-cheese micro-gaps, and a 0-100 Focus Fragmentation Score.",
    inputSchema: {
      type: "object",
      properties: {
        work_start: { type: "string", description: "Start time HH:MM (default 09:00)" },
        work_end: { type: "string", description: "End time HH:MM (default 18:00)" },
        meetings: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              start: { type: "string" },
              end: { type: "string" },
            },
            required: ["title", "start", "end"],
          },
        },
      },
      required: ["meetings"],
    },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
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
        serverInfo: { name: "time-blocking-planner-mcp", version: "0.1.0" },
      },
    });
  } else if (method === "notifications/initialized") {
    // no-op
  } else if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  } else if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    let text;
    if (name === "build_time_blocked_day") text = buildTimeBlockedDay(args);
    else if (name === "replan_on_slip") text = replanOnSlip(args);
    else if (name === "audit_focus_fragmentation") text = auditFocusFragmentation(args);
    else {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }
    send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text }] } });
  } else if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
