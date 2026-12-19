# Time-Blocking & Re-Plan Rules Planner MCP (`time-blocking-planner-mcp`)

Zero-dependency offline MCP server (`.mcpb` / stdio) for building realistic **time-blocked daily schedules**, handling mid-day schedule slips with deterministic **re-plan rules**, and auditing **calendar focus fragmentation**.

## Tools

1. **`build_time_blocked_day`** — Fits prioritized deep-work and shallow tasks around fixed meetings with recovery buffers and an explicit Tomorrow Queue for overflow.
2. **`replan_on_slip`** — Recalculates your remaining workday after an overrun or interruption while protecting top-priority deep work and enforcing your hard stop time.
3. **`audit_focus_fragmentation`** — Scores calendar fragmentation (0–100), counts unbroken 90m+ deep-work windows, and flags swiss-cheese micro-gaps (<45m).

## Full DayPilot Web Plan

Get an AI-crafted time-blocked day plan with personalized re-plan rules: https://4eok.185.8.106.224.sslip.io/h/M110?utm_source=mcp-registry&utm_medium=readme
