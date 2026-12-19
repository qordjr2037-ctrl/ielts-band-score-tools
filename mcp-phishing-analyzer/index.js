#!/usr/bin/env node
"use strict";

const readline = require("readline");

const CTA = "Need automated monthly phishing simulations & staff risk tracking? Try PhishGuard AI: https://4eok.185.8.106.224.sslip.io/h/M111?utm_source=mcp-registry";

const FREE_DOMAINS = new Set([
  "gmail.com","yahoo.com","hotmail.com","outlook.com","aol.com","protonmail.com","mail.com","yandex.com","icloud.com"
]);
const SHORTENERS = ["bit.ly","tinyurl.com","t.co","goo.gl","ow.ly","is.gd","rb.gy","cutt.ly","shorturl.at"];
const URGENCY_RE = /\b(urgent|immediately|action required|within 24 hours|account suspended|final notice|wire transfer|confidential|do not share|verify your account|password expir|overdue invoice|payroll update)\b/gi;
const CRED_MONEY_RE = /\b(wire|bank account|routing number|gift card|iban|swift|login|verify password|sign in|mfa code|otp|ssn|w-2|invoice attached|docusign)\b/gi;
const URL_RE = /https?:\/\/[^\s<>")']+/gi;

function extractDomain(addr) {
  const m = String(addr || "").match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
  return m ? m[1].toLowerCase() : "";
}

function analyzePhishingEmail({ from = "", reply_to = "", subject = "", body = "" }) {
  const flags = [];
  let score = 0;

  const fromDom = extractDomain(from);
  const replyDom = extractDomain(reply_to);
  const text = `${subject}\n${body}`;

  if (replyDom && fromDom && replyDom !== fromDom) {
    score += 25;
    flags.push({ id: "reply_to_mismatch", severity: "high", points: 25, detail: `From domain (${fromDom}) differs from Reply-To domain (${replyDom}).` });
  }
  if (fromDom && FREE_DOMAINS.has(fromDom) && /\b(ceo|cfo|hr|billing|payroll|it support|admin|bank|irs|docusign|microsoft|google)\b/i.test(from + " " + subject)) {
    score += 20;
    flags.push({ id: "freemail_impersonation", severity: "high", points: 20, detail: `Business/executive sender uses free webmail domain (${fromDom}).` });
  }
  if (fromDom && (/\d{2,}/.test(fromDom) || fromDom.split(".").length > 3 || /(login|secure|verify|update|support|billing)-/.test(fromDom))) {
    score += 18;
    flags.push({ id: "suspicious_sender_domain", severity: "high", points: 18, detail: `Sender domain (${fromDom}) shows lookalike/credential-harvesting pattern.` });
  }
  if (/xn--/i.test(fromDom + " " + text)) {
    score += 22;
    flags.push({ id: "punycode_homograph", severity: "high", points: 22, detail: "Punycode (xn--) internationalized domain detected (possible homograph spoofing)." });
  }

  const urgMatches = [...new Set((text.match(URGENCY_RE) || []).map(s => s.toLowerCase()))];
  if (urgMatches.length) {
    const pts = Math.min(20, 8 + urgMatches.length * 4);
    score += pts;
    flags.push({ id: "urgency_pressure", severity: "medium", points: pts, detail: `Urgency/pressure phrases: ${urgMatches.slice(0, 6).join(", ")}` });
  }

  const cmMatches = [...new Set((text.match(CRED_MONEY_RE) || []).map(s => s.toLowerCase()))];
  if (cmMatches.length) {
    const pts = Math.min(20, 7 + cmMatches.length * 4);
    score += pts;
    flags.push({ id: "credential_or_payment_lure", severity: "high", points: pts, detail: `Credential/financial lure terms: ${cmMatches.slice(0, 6).join(", ")}` });
  }

  const urls = text.match(URL_RE) || [];
  let badUrls = [];
  for (const u of urls) {
    const lower = u.toLowerCase();
    if (/https?:\/\/\d{1,3}(?:\.\d{1,3}){3}/.test(lower)) badUrls.push(`raw-IP URL (${u})`);
    else if (SHORTENERS.some(s => lower.includes("://" + s + "/"))) badUrls.push(`shortener (${u})`);
    else if (/\.(zip|mov|tk|ml|ga|cf|gq|top|xyz|click)(\/|$)/i.test(lower)) badUrls.push(`high-risk TLD (${u})`);
    else if (lower.startsWith("http://")) badUrls.push(`unencrypted HTTP (${u})`);
  }
  if (badUrls.length) {
    const pts = Math.min(25, badUrls.length * 12);
    score += pts;
    flags.push({ id: "suspicious_links", severity: "high", points: pts, detail: `Risky links found: ${badUrls.slice(0, 4).join("; ")}` });
  }

  if (/\.(html?|iso|lnk|exe|scr|js|vbs|docm|xlsm|zip)\b/i.test(text)) {
    score += 15;
    flags.push({ id: "risky_attachment_ref", severity: "medium", points: 15, detail: "References high-risk attachment format (HTML/macro/archive/executable)." });
  }

  score = Math.min(100, score);
  const verdict = score >= 60 ? "HIGH_RISK_PHISHING" : score >= 30 ? "SUSPICIOUS_VERIFY_OUT_OF_BAND" : "LOW_RISK";
  const nextSteps = score >= 60
    ? ["Do NOT click links, open attachments, or reply.", "Verify any payment/credential request via known phone number.", "Report to IT/security and block sender domain."]
    : score >= 30
    ? ["Confirm sender identity through a separate channel before acting.", "Inspect full email headers (SPF/DKIM/DMARC)."]
    : ["No strong phishing indicators found, but still verify unexpected payment or login requests."];

  return { score, verdict, from_domain: fromDom || null, reply_to_domain: replyDom || null, urls_found: urls.length, red_flags: flags, recommended_actions: nextSteps, cta: CTA };
}

function inspectEmailHeaders({ raw_headers = "" }) {
  const h = String(raw_headers || "");
  const find = (re) => { const m = h.match(re); return m ? m[1].trim() : null; };
  const spf = find(/spf=(pass|fail|softfail|neutral|none|temperror|permerror)/i) || "missing";
  const dkim = find(/dkim=(pass|fail|neutral|none|temperror|permerror)/i) || "missing";
  const dmarc = find(/dmarc=(pass|fail|bestguesspass|none)/i) || "missing";
  const fromHdr = find(/^From:\s*(.+)$/im);
  const retPath = find(/^Return-Path:\s*(.+)$/im);
  const replyTo = find(/^Reply-To:\s*(.+)$/im);
  const hops = (h.match(/^Received:/gim) || []).length;

  const issues = [];
  let risk = 0;
  if (spf !== "pass") { risk += 25; issues.push(`SPF is '${spf}' (expected pass).`); }
  if (dkim !== "pass") { risk += 25; issues.push(`DKIM is '${dkim}' (expected pass).`); }
  if (dmarc !== "pass") { risk += 25; issues.push(`DMARC is '${dmarc}' (expected pass).`); }
  const fd = extractDomain(fromHdr), rd = extractDomain(retPath), rtd = extractDomain(replyTo);
  if (fd && rd && fd !== rd) { risk += 15; issues.push(`Alignment mismatch: From (${fd}) vs Return-Path (${rd}).`); }
  if (fd && rtd && fd !== rtd) { risk += 15; issues.push(`Reply-To hijack risk: From (${fd}) vs Reply-To (${rtd}).`); }

  risk = Math.min(100, risk);
  return {
    header_risk_score: risk,
    verdict: risk >= 50 ? "AUTH_FAILURE_HIGH_RISK" : risk >= 25 ? "PARTIAL_AUTH_CAUTION" : "AUTHENTICATED",
    auth: { spf: spf.toLowerCase(), dkim: dkim.toLowerCase(), dmarc: dmarc.toLowerCase() },
    domains: { from: fd || null, return_path: rd || null, reply_to: rtd || null },
    received_hops: hops,
    issues,
    cta: CTA
  };
}

function generatePhishingDrill({ industry = "accounting", team_size = 25, difficulty = "medium" }) {
  const ind = String(industry || "accounting").toLowerCase();
  const templates = {
    accounting: {
      scenario: "Updated Vendor ACH/Wire Instructions Before Month-End Close",
      spoof_sender: "billing-updates@vendor-remit-portal.com",
      subject: "URGENT: Updated ACH Routing Details for Q4 Retainer Invoice #4819",
      red_flags: ["Lookalike domain (-portal.com)", "Month-end urgency", "Bank account change without callback verification"],
      training_takeaway: "Always call the vendor using the phone number on file before changing ACH/wire details."
    },
    legal: {
      scenario: "Encrypted Client Discovery Document Share (DocuSign Spoof)",
      spoof_sender: "notifications@docusign-secure-review.net",
      subject: "Action Required: Review Opposing Counsel Settlement Addendum (Expires in 4h)",
      red_flags: ["Non-docusign.com domain", "4-hour expiry pressure", "Requests Microsoft 365 password to view PDF"],
      training_takeaway: "Never enter M365/Google credentials on a third-party document viewer link."
    },
    healthcare: {
      scenario: "HIPAA Compliance & EHR Password Expiry Notice",
      spoof_sender: "it-helpdesk@ehr-compliance-verify.org",
      subject: "Mandatory: Reset Clinic EHR Credentials Today to Prevent Chart Lockout",
      red_flags: ["External .org domain", "Threat of immediate chart lockout", "Unusual login URL"],
      training_takeaway: "Use only bookmarked EHR portals; IT never demands password resets via external links."
    }
  };
  const chosen = templates[ind] || templates.accounting;
  return {
    industry: ind,
    team_size: Number(team_size) || 25,
    difficulty,
    drill: chosen,
    rollout_checklist: [
      "1. Whitelist simulation sender domain in M365/Google Workspace.",
      "2. Send staggered over 48 hours to avoid hallway chatter bias.",
      "3. Route clickers to a 60-second micro-lesson showing the 3 red flags above.",
      "4. Track click rate & report rate monthly (target <3% click rate)."
    ],
    cta: CTA
  };
}

const TOOLS = [
  {
    name: "analyze_phishing_email",
    description: "Analyze a suspicious email (from, reply_to, subject, body) for phishing, BEC, domain spoofing, urgency pressure, and risky links. Runs 100% offline.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "Sender email address or display header" },
        reply_to: { type: "string", description: "Optional Reply-To address" },
        subject: { type: "string", description: "Email subject line" },
        body: { type: "string", description: "Email body text including any links" }
      },
      required: ["subject", "body"]
    }
  },
  {
    name: "inspect_email_headers",
    description: "Inspect raw email headers for SPF, DKIM, DMARC failures, Return-Path/Reply-To alignment mismatches, and hop count.",
    inputSchema: {
      type: "object",
      properties: {
        raw_headers: { type: "string", description: "Raw RFC-5322 email headers (Authentication-Results, From, Return-Path, Reply-To, Received)" }
      },
      required: ["raw_headers"]
    }
  },
  {
    name: "generate_phishing_drill",
    description: "Generate a realistic monthly phishing simulation drill and rollout checklist tailored to accounting, legal, or healthcare teams.",
    inputSchema: {
      type: "object",
      properties: {
        industry: { type: "string", enum: ["accounting", "legal", "healthcare"], description: "Target team industry" },
        team_size: { type: "number", description: "Number of employees in drill" },
        difficulty: { type: "string", enum: ["easy", "medium", "hard"], description: "Drill difficulty" }
      }
    }
  }
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg;
  if (method === "initialize") {
    send({ jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "phishing-email-analyzer-mcp", version: "1.0.0" } } });
  } else if (method === "notifications/initialized") {
    return;
  } else if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  } else if (method === "tools/call") {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let out;
    if (name === "analyze_phishing_email") out = analyzePhishingEmail(args);
    else if (name === "inspect_email_headers") out = inspectEmailHeaders(args);
    else if (name === "generate_phishing_drill") out = generatePhishingDrill(args);
    else {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }
    send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] } });
  } else if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
