# Email & URL Phishing Analyzer MCP (`email-phishing-analyzer-mcp`)

Zero-dependency, 100% offline **Model Context Protocol (MCP)** server and free browser checker for scoring suspicious emails & URLs for phishing indicators, sender spoofing, punycode homographs, and generating 5-minute family/team anti-phishing drill checklists.

- **Free Instant Web Checker (with shareable warning cards):** https://qordjr2037-ctrl.github.io/ielts-band-score-tools/phishguard/
- **Automated Phishing Awareness Training Kit (PhishGuard AI):** https://4eok.185.8.106.224.sslip.io/h/M111?utm_source=github-mcp&utm_medium=readme

## Tools

| Tool | Description |
|---|---|
| `analyze_phishing_email` | Scores sender/Reply-To mismatch, brand impersonation on free webmail, urgency/credential lures, risky extensions, and embedded URLs (0–100 risk score). |
| `inspect_suspicious_url` | Offline static inspection for IP hosts, `xn--` punycode homographs, `@` redirects, subdomain brand spoofing, URL shorteners, and abused TLDs. |
| `generate_phishing_drill_checklist` | Generates a 5-minute phishing response checklist and awareness drill scenario for families, individuals, or small teams. |

## Quick Install

### Option 1: One-click `.mcpb` Bundle (Claude Desktop / MCP Clients)
Download `email-phishing-analyzer-mcp-1.0.0.mcpb` from [GitHub Releases](https://github.com/qordjr2037-ctrl/ielts-band-score-tools/releases/tag/email-phishing-mcp-v1.0.0) and open it in your MCP client.

### Option 2: Node stdio config
```json
{
  "mcpServers": {
    "email-phishing-analyzer": {
      "command": "node",
      "args": ["/path/to/email-phishing-analyzer-mcp/bin/email-phishing-analyzer-mcp.js"]
    }
  }
}
```

## Privacy
All email and URL analysis runs **100% locally** with zero external API calls and zero dependencies.

## License
MIT
