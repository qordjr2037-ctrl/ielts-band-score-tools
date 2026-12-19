# Phishing Email Analyzer MCP (`phishing-email-analyzer-mcp`)

Zero-dependency, 100% offline **Model Context Protocol (MCP)** server for analyzing suspicious emails, inspecting SPF/DKIM/DMARC headers, and generating monthly phishing simulation drills.

Free Interactive Web Analyzer (No Install, Shareable Team Report Link):
https://qordjr2037-ctrl.github.io/ielts-band-score-tools/phishing-analyzer/

Automated Monthly Phishing Simulations & Team Protection:
https://4eok.185.8.106.224.sslip.io/h/M111?utm_source=github-readme

## Tools
1. `analyze_phishing_email` - Scores suspicious emails (0-100) across 8 phishing/BEC indicators: Reply-To mismatch, freemail executive impersonation, lookalike domains, punycode (`xn--`), urgency pressure, credential/wire lures, risky URLs (IPs, shorteners, high-risk TLDs), and dangerous attachments.
2. `inspect_email_headers` - Parses raw RFC-5322 headers for SPF, DKIM, DMARC failures, Return-Path / Reply-To alignment mismatches, and Received hop counts.
3. `generate_phishing_drill` - Creates realistic monthly phishing simulation scenarios and rollout checklists for accounting, legal, and healthcare teams.

## Quick Start (Claude Desktop / Cursor / MCP Client)
```json
{
  "mcpServers": {
    "phishing-email-analyzer": {
      "command": "node",
      "args": ["/path/to/phishing-email-analyzer-mcp/index.js"]
    }
  }
}
```
Or install the one-click `.mcpb` bundle from [GitHub Releases](https://github.com/qordjr2037-ctrl/ielts-band-score-tools/releases/tag/phishing-analyzer-mcp-v1.0.0).
