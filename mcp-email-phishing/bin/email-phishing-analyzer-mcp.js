#!/usr/bin/env node
'use strict';

const readline = require('readline');

const CTA_URL = 'https://4eok.185.8.106.224.sslip.io/h/M111?utm_source=mcp-registry&utm_medium=mcpb';
const WEB_TOOL_URL = 'https://qordjr2037-ctrl.github.io/ielts-band-score-tools/phishguard/';

const SERVER_INFO = {
  name: 'email-phishing-analyzer-mcp',
  version: '1.0.0',
};

const RISKY_TLDS = new Set([
  'zip', 'mov', 'top', 'xyz', 'click', 'link', 'gq', 'tk', 'ml', 'cf', 'ga',
  'work', 'support', 'icu', 'buzz', 'rest', 'cam', 'monster', 'loan', 'bid', 'ru', 'cn'
]);

const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'rebrand.ly', 'cutt.ly', 'rb.gy', 'shorturl.at', 'tiny.cc', 'lnkd.in'
]);

const BRANDS = [
  'microsoft', 'office365', 'outlook', 'google', 'gmail', 'apple', 'icloud',
  'paypal', 'amazon', 'netflix', 'chase', 'bankofamerica', 'wellsfargo',
  'dhl', 'fedex', 'ups', 'usps', 'irs', 'docusign', 'dropbox', 'slack', 'zoom', 'linkedin'
];

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'aol.com',
  'protonmail.com', 'mail.com', 'yandex.com', 'naver.com', 'daum.net'
]);

const URGENCY_PATTERNS = [
  { re: /\b(urgent|immediately|within 24 hours|suspended|locked|deactivated|expire[sd]?|final notice|action required|verify now|confirm your identity)\b/i, pts: 15, label: 'Urgency / account suspension pressure' },
  { re: /\b(password|passcode|otp|verification code|ssn|social security|credit card|bank account|wire transfer|gift card|crypto|seed phrase)\b/i, pts: 20, label: 'Sensitive credential or payment request' },
  { re: /\b(click here|login below|sign in immediately|reset your password|update billing|unusual sign-in|unauthorized login)\b/i, pts: 15, label: 'Credential-harvesting call to action' },
  { re: /\b(invoice attached|overdue payment|parcel held|customs fee|tax refund|prize|lottery|inheritance)\b/i, pts: 12, label: 'Common phishing lure pretext' },
  { re: /\.(exe|scr|bat|cmd|js|vbs|ps1|iso|img|hta|zip|rar|7z|xlsm|docm)\b/i, pts: 20, label: 'High-risk attachment or archive extension' },
];

function extractUrls(text) {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"')]+/gi) || [];
  return [...new Set(matches)];
}

function inspectUrl(rawUrl) {
  const findings = [];
  let score = 0;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      url: rawUrl,
      valid: false,
      risk_score: 75,
      risk_level: 'HIGH',
      findings: ['Malformed or obfuscated URL structure'],
    };
  }

  const host = parsed.hostname.toLowerCase();
  const full = parsed.href;
  const parts = host.split('.');
  const tld = parts[parts.length - 1] || '';

  if (parsed.protocol === 'http:') {
    score += 12;
    findings.push('Unencrypted HTTP protocol (no TLS)');
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) {
    score += 35;
    findings.push('Direct IP address host instead of registered domain');
  }
  if (host.includes('xn--')) {
    score += 30;
    findings.push('Punycode / IDN homograph domain (xn--)');
  }
  if (rawUrl.includes('@')) {
    score += 30;
    findings.push('Contains "@" credential/redirect obfuscation in URL');
  }
  if (SHORTENERS.has(host)) {
    score += 20;
    findings.push(`URL shortener hides final destination (${host})`);
  }
  if (RISKY_TLDS.has(tld)) {
    score += 18;
    findings.push(`Frequently abused TLD (.${tld})`);
  }
  if (parts.length >= 4) {
    score += 14;
    findings.push(`Excessive subdomain nesting (${parts.length - 2} subdomains)`);
  }
  if (host.includes('-') && parts.slice(0, -1).join('.').split('-').length >= 3) {
    score += 10;
    findings.push('Multiple hyphens in domain (common in lookalike domains)');
  }

  const registrable = parts.length >= 2 ? parts.slice(-2).join('.') : host;
  const subdomainPart = parts.length > 2 ? parts.slice(0, -2).join('.') : '';
  for (const b of BRANDS) {
    if (subdomainPart.includes(b) && !registrable.startsWith(b + '.')) {
      score += 28;
      findings.push(`Brand impersonation in subdomain ("${b}" hosted on "${registrable}")`);
      break;
    }
    if (host.includes(b) && !registrable.startsWith(b + '.')) {
      score += 22;
      findings.push(`Possible lookalike domain mentioning "${b}" on "${registrable}"`);
      break;
    }
  }

  if (/(login|signin|verify|account|secure|update|billing|auth|confirm|webscr)/i.test(parsed.pathname + parsed.search)) {
    score += 14;
    findings.push('Credential/authentication keywords in URL path or query');
  }
  if (full.length > 100) {
    score += 8;
    findings.push(`Unusually long URL (${full.length} chars)`);
  }

  score = Math.min(100, score);
  const risk_level = score >= 70 ? 'CRITICAL' : score >= 45 ? 'HIGH' : score >= 20 ? 'MEDIUM' : 'LOW';
  if (findings.length === 0) {
    findings.push('No obvious static phishing indicators detected (still verify sender out-of-band).');
  }

  return {
    url: rawUrl,
    valid: true,
    host,
    registrable_domain: registrable,
    risk_score: score,
    risk_level,
    findings,
  };
}

function analyzeEmail({ from = '', reply_to = '', subject = '', body = '', urls = [] }) {
  const findings = [];
  let score = 0;

  const fromEmailMatch = from.match(/([a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,}))/i);
  const fromDomain = fromEmailMatch ? fromEmailMatch[2].toLowerCase() : '';
  const replyEmailMatch = reply_to.match(/([a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,}))/i);
  const replyDomain = replyEmailMatch ? replyEmailMatch[2].toLowerCase() : '';

  if (fromDomain && replyDomain && fromDomain !== replyDomain) {
    score += 25;
    findings.push(`From domain (${fromDomain}) mismatches Reply-To domain (${replyDomain})`);
  }

  const combinedHeader = `${from} ${subject}`.toLowerCase();
  for (const b of BRANDS) {
    if (combinedHeader.includes(b) && fromDomain) {
      if (FREE_MAIL_DOMAINS.has(fromDomain)) {
        score += 30;
        findings.push(`Brand "${b}" claimed from free webmail domain (${fromDomain})`);
        break;
      } else if (!fromDomain.includes(b)) {
        score += 22;
        findings.push(`Display name/subject references "${b}" but sender domain is "${fromDomain}"`);
        break;
      }
    }
  }

  const fullText = `${subject}\n${body}`;
  for (const p of URGENCY_PATTERNS) {
    const m = fullText.match(p.re);
    if (m) {
      score += p.pts;
      findings.push(`${p.label}: matched "${m[0]}"`);
    }
  }

  const detectedUrls = [...new Set([...(Array.isArray(urls) ? urls : []), ...extractUrls(body)])];
  const urlReports = detectedUrls.map(inspectUrl);
  if (urlReports.length > 0) {
    const maxUrlScore = Math.max(...urlReports.map((u) => u.risk_score));
    if (maxUrlScore >= 45) {
      score += Math.round(maxUrlScore * 0.45);
      findings.push(`High-risk link detected (max URL risk ${maxUrlScore}/100)`);
    } else if (maxUrlScore >= 20) {
      score += 10;
      findings.push(`Moderately suspicious link detected (max URL risk ${maxUrlScore}/100)`);
    }
  }

  score = Math.min(100, score);
  const risk_level = score >= 70 ? 'CRITICAL' : score >= 45 ? 'HIGH' : score >= 20 ? 'MEDIUM' : 'LOW';
  const recommendation =
    risk_level === 'CRITICAL' || risk_level === 'HIGH'
      ? 'DO NOT click links or download attachments. Verify directly via the official website/phone number, report as phishing, and warn teammates/family.'
      : risk_level === 'MEDIUM'
      ? 'Treat with caution. Independently confirm the sender through a trusted channel before replying or signing in.'
      : 'Low static risk, but always double-check unexpected requests for payments or passwords.';

  return {
    risk_score: score,
    risk_level,
    sender_domain: fromDomain || null,
    findings: findings.length ? findings : ['No static red flags found in provided text.'],
    url_reports: urlReports,
    recommendation,
    free_web_checker: WEB_TOOL_URL,
    training_kit_cta: `Want automated phishing drills & team awareness training? PhishGuard AI: ${CTA_URL}`,
  };
}

function generateDrillChecklist({ audience = 'small_team', scenario = 'microsoft365_expiry' }) {
  const scenarios = {
    microsoft365_expiry: {
      title: 'Fake Microsoft 365 / Email Storage Expiry',
      lure: 'Urgent notice claiming mailbox is 99% full or password expires in 2 hours with a lookalike login portal.',
      red_flags: ['Sender uses non-microsoft.com domain', 'Subdomain spoofing (microsoft-verify.example.top)', '2-hour deadline pressure'],
    },
    parcel_customs: {
      title: 'Unpaid Parcel / Customs Delivery Fee',
      lure: 'Delivery alert email claiming a DHL/USPS/FedEx package is held pending a $2.99 redelivery fee.',
      red_flags: ['Shortened URL (bit.ly/rb.gy)', 'Asks for credit card + OTP for tiny fee', 'Generic greeting without tracking history'],
    },
    invoice_wire: {
      title: 'Urgent Vendor Invoice / CEO Wire Change',
      lure: 'Email pretending to be finance or leadership requesting updated bank routing details before EOD.',
      red_flags: ['Reply-To differs from From domain', 'Requests secrecy or bypass of normal approval', 'Uses free webmail or lookalike character swap'],
    },
  };
  const chosen = scenarios[scenario] || scenarios.microsoft365_expiry;
  return {
    audience,
    scenario: chosen,
    five_minute_checklist: [
      '1. Pause on urgency: any 24-hour suspension, fee, or wire change is a red flag.',
      '2. Inspect the real domain: read the last two labels before the first "/" (e.g., evil.top, not microsoft.com).',
      '3. Check From vs Reply-To: verify the exact email domain, not just the display name.',
      '4. Never log in through an email link: open a fresh browser tab and type the official URL.',
      '5. Verify out-of-band & warn others: call a known number and share a warning card if suspicious.',
    ],
    free_web_checker: WEB_TOOL_URL,
    training_kit_cta: `Run recurring realistic phishing drills with PhishGuard AI: ${CTA_URL}`,
  };
}

const TOOLS = [
  {
    name: 'analyze_phishing_email',
    description: 'Analyze a suspicious email (sender, reply-to, subject, body, links) offline for 12+ phishing red flags, risk score (0-100), and safe action steps.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Sender header or email address' },
        reply_to: { type: 'string', description: 'Optional Reply-To header or email address' },
        subject: { type: 'string', description: 'Email subject line' },
        body: { type: 'string', description: 'Email body text (links inside are automatically inspected)' },
        urls: { type: 'array', items: { type: 'string' }, description: 'Optional additional URLs extracted from buttons/HTML' },
      },
      required: ['body'],
    },
  },
  {
    name: 'inspect_suspicious_url',
    description: 'Statically inspect a suspicious URL offline for punycode/IDN homographs, brand subdomain spoofing, IP hosts, risky TLDs, shorteners, and credential traps.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Full URL to inspect (e.g., https://...)' },
      },
      required: ['url'],
    },
  },
  {
    name: 'generate_phishing_drill_checklist',
    description: 'Generate a 5-minute phishing response checklist and awareness drill brief for families or small teams.',
    inputSchema: {
      type: 'object',
      properties: {
        audience: { type: 'string', enum: ['family', 'individual', 'small_team'], description: 'Target audience' },
        scenario: { type: 'string', enum: ['microsoft365_expiry', 'parcel_customs', 'invoice_wire'], description: 'Phishing drill scenario' },
      },
    },
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: (params && params.protocolVersion) || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
  } else if (method === 'notifications/initialized') {
    // no-op
  } else if (method === 'ping') {
    send({ jsonrpc: '2.0', id, result: {} });
  } else if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  } else if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let result;
    if (name === 'analyze_phishing_email') {
      result = analyzeEmail(args);
    } else if (name === 'inspect_suspicious_url') {
      const r = inspectUrl(args.url || '');
      r.free_web_checker = WEB_TOOL_URL;
      r.training_kit_cta = `Train your team to spot lookalike URLs with PhishGuard AI: ${CTA_URL}`;
      result = r;
    } else if (name === 'generate_phishing_drill_checklist') {
      result = generateDrillChecklist(args);
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }
    send({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] },
    });
  } else if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
