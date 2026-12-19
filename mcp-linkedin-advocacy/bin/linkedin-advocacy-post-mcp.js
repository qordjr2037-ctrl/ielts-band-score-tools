#!/usr/bin/env node
'use strict';

const readline = require('readline');

const CTA = '\n\n---\nPostCraft Advocacy — Turn company news into authentic LinkedIn posts in every employee\'s voice (with approval & scheduling): https://4eok.185.8.106.224.sslip.io/h/M120?utm_source=mcp-registry';

const AI_SLOP = [
  'delighted to announce', 'thrilled to share', 'excited to announce', 'in today\'s fast-paced',
  'game-changer', 'game changer', 'unlock the power', 'let\'s dive in', 'here\'s why it matters',
  'synergy', 'leverage', 'transformative', 'cutting-edge', 'revolutionize', 'proud to announce',
  'humbled and honored', 'at the end of the day', 'tapestry', 'beacon', 'delve'
];

function scoreHook(text) {
  const clean = (text || '').trim();
  const lines = clean.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const foldText = clean.slice(0, 210);
  const firstTwo = lines.slice(0, 2).join(' ');
  const lower = foldText.toLowerCase();

  let score = 55;
  const issues = [];
  const strengths = [];

  if (foldText.length < 40) {
    score -= 15;
    issues.push('Hook is very short (<40 chars); add a concrete stake or observation before the fold.');
  } else if (firstTwo.length <= 210) {
    score += 10;
    strengths.push('First 2 lines fit cleanly inside the 210-char mobile "see more" fold.');
  } else {
    score -= 12;
    issues.push(`First 2 lines exceed 210 chars (${firstTwo.length} chars) and will get clipped mid-thought on mobile.`);
  }

  if (/\d+[%$xXkKmM]?|\b\d{1,3}(,\d{3})+\b/.test(foldText)) {
    score += 15;
    strengths.push('Uses concrete numbers/metrics in the opening fold.');
  } else {
    score -= 8;
    issues.push('No specific number, timeframe, or concrete metric in the first 210 chars.');
  }

  const foundSlop = AI_SLOP.filter(p => lower.includes(p));
  if (foundSlop.length > 0) {
    score -= Math.min(30, foundSlop.length * 12);
    issues.push(`Corporate/AI-slop phrasing detected in fold: ${foundSlop.join(', ')}.`);
  } else {
    score += 10;
    strengths.push('Zero generic corporate/AI-slop openings.');
  }

  if (/[?!:]/.test(foldText) || /\b(but|however|mistake|stopped|why|how|lesson|truth|never)\b/i.test(foldText)) {
    score += 10;
    strengths.push('Creates curiosity gap or tension that earns the "see more" click.');
  } else {
    issues.push('Add contrast ("but", "mistake", specific question, or counterintuitive claim) to earn the click.');
  }

  score = Math.max(0, Math.min(100, score));
  const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 40 ? 'D' : 'F';

  const coreTopic = (lines[0] || clean).replace(/^(we are |i am |i'm |excited to |thrilled to |delighted to )/i, '').slice(0, 90);
  const rewrites = [
    `1) Contrarian / Operator:\nMost teams get "${coreTopic}" backwards.\nAfter 90 days of testing, here is the 1 change that actually moved the needle:`,
    `2) Specific Metric / Proof:\nWe cut manual work by 40% after rethinking "${coreTopic}".\nHere is the exact 3-step playbook our team uses (no fluff):`,
    `3) Practitioner Story:\nLast Tuesday a client asked me about "${coreTopic}".\nMy honest answer surprised them—and changed how we ship every week:`
  ];

  return [
    `LinkedIn Hook Score: ${score}/100 (Grade ${grade})`,
    `Mobile Fold Preview (210 chars): "${foldText}${clean.length > 210 ? '... see more' : ''}"`,
    '',
    'Strengths:',
    ...(strengths.length ? strengths.map(s => `- ${s}`) : ['- None detected yet']),
    '',
    'Issues to Fix:',
    ...(issues.length ? issues.map(i => `- ${i}`) : ['- Looks strong!']),
    '',
    '3 Higher-Converting Hook Rewrites:',
    ...rewrites
  ].join('\n') + CTA;
}

function rewriteCompanyNews(news, role, audience) {
  const n = (news || '').trim();
  const r = (role || 'Consultant / Operator').trim();
  const a = (audience || 'B2B leaders and practitioners').trim();
  const shortNews = n.length > 180 ? n.slice(0, 177) + '...' : n;

  return [
    `3 Employee-Voice LinkedIn Drafts (Role: ${r} | Audience: ${a})`,
    '',
    '=== Draft 1: Builder / Operator Voice ===',
    `We just shipped something my customers have asked for since Q1.`,
    '',
    `The short version: ${shortNews}`,
    '',
    `Why I care as a ${r}:`,
    `• Fewer handoffs between teams`,
    `• Real numbers instead of guesswork`,
    `• Works inside existing workflows from day 1`,
    '',
    `Curious how ${a} are handling this today—what is still manual on your side?`,
    '',
    '(Tip: Put the announcement URL in the first comment to avoid link-reach suppression.)',
    '',
    '=== Draft 2: Consultant / Practitioner Voice ===',
    `3 patterns I kept seeing with ${a} before this week:`,
    '',
    `1. Teams spending hours on work that should take 5 minutes`,
    `2. Good ideas dying in approval bottlenecks`,
    `3. Great insights trapped inside internal docs`,
    '',
    `That is why our latest update matters: ${shortNews}`,
    '',
    `If you are tackling this in 2026, happy to share our exact checklist—drop a comment.`,
    '',
    '=== Draft 3: Short Data-Driven Story ===',
    `Honest take: most product announcements sound like press releases nobody reads.`,
    '',
    `So here is the plain-English version of what changed today:`,
    `${shortNews}`,
    '',
    `My favorite part? You don't need a 6-week migration to see the difference.`,
    '',
    `Link to the full breakdown in the first comment.`
  ].join('\n') + CTA;
}

function lintAdvocacyPost(post) {
  const text = (post || '').trim();
  const chars = text.length;
  const lines = text.split(/\r?\n/);
  const nonEmpty = lines.filter(l => l.trim().length > 0);
  const hashtags = text.match(/#[a-zA-Z0-9_]+/g) || [];
  const urls = text.match(/https?:\/\/[^\s]+/gi) || [];
  const longParas = nonEmpty.filter(l => l.length > 220);
  const lower = text.toLowerCase();
  const slop = AI_SLOP.filter(p => lower.includes(p));

  let score = 100;
  const findings = [];

  if (chars < 150) {
    score -= 15;
    findings.push(`Too short (${chars} chars). Sweet spot for B2B LinkedIn advocacy is 500–1,300 chars.`);
  } else if (chars > 2200) {
    score -= 12;
    findings.push(`Long post (${chars} chars). Trim to 700–1,400 chars for higher completion rate.`);
  }

  if (urls.length > 0) {
    score -= 15;
    findings.push(`External URL in post body (${urls.length} found). LinkedIn throttles outbound links—move URL to the first comment.`);
  }

  if (hashtags.length > 3) {
    score -= 10;
    findings.push(`Hashtag overload (${hashtags.length} found: ${hashtags.slice(0, 6).join(' ')}). Keep 0–3 niche hashtags max.`);
  }

  if (longParas.length > 0) {
    score -= Math.min(25, longParas.length * 10);
    findings.push(`Wall-of-text detected (${longParas.length} paragraphs >220 chars). Break into 1–2 sentence lines for mobile readability.`);
  }

  if (slop.length > 0) {
    score -= Math.min(30, slop.length * 10);
    findings.push(`AI/corporate clichés found: ${slop.join(', ')}. Replace with plain first-person language.`);
  }

  if (!text.includes('?')) {
    score -= 8;
    findings.push('No closing question to invite comments (comments drive 2nd-degree reach).');
  }

  score = Math.max(0, Math.min(100, score));
  const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 40 ? 'D' : 'F';

  return [
    `LinkedIn Advocacy Lint Score: ${score}/100 (Grade ${grade})`,
    `Stats: ${chars} chars | ${nonEmpty.length} paragraphs | ${hashtags.length} hashtags | ${urls.length} body URLs`,
    `Mobile "See More" Fold (first 210 chars): "${text.slice(0, 210)}${chars > 210 ? '...' : ''}"`,
    '',
    'Audit Findings:',
    ...(findings.length ? findings.map(f => `- ${f}`) : ['- Clean! Ready for employee advocacy publishing.'])
  ].join('\n') + CTA;
}

const TOOLS = [
  {
    name: 'score_linkedin_hook',
    description: 'Score a LinkedIn post opening hook (0-100) for mobile 210-char "see more" fold fit, curiosity gap, specificity, and AI-slop clichés, plus generate 3 stronger hook rewrites.',
    inputSchema: {
      type: 'object',
      properties: {
        post_text: { type: 'string', description: 'The full LinkedIn post draft or opening lines to score.' }
      },
      required: ['post_text']
    }
  },
  {
    name: 'rewrite_company_news_post',
    description: 'Turn a company announcement, release note, or blog summary into 3 authentic employee-voice LinkedIn drafts (Operator, Consultant, Short Story) without corporate-speak.',
    inputSchema: {
      type: 'object',
      properties: {
        company_news: { type: 'string', description: 'Company update, product launch, case study, or news summary.' },
        employee_role: { type: 'string', description: 'Employee role (e.g. Solutions Consultant, Engineering Manager, Founder).' },
        target_audience: { type: 'string', description: 'Target LinkedIn audience (e.g. B2B SaaS CFOs, RevOps leaders).' }
      },
      required: ['company_news']
    }
  },
  {
    name: 'lint_linkedin_advocacy_post',
    description: 'Audit a LinkedIn employee advocacy draft offline for outbound-link reach penalties, hashtag spam, wall-of-text paragraphs, AI-slop clichés, and engagement triggers.',
    inputSchema: {
      type: 'object',
      properties: {
        post_text: { type: 'string', description: 'Full LinkedIn post draft to audit before publishing.' }
      },
      required: ['post_text']
    }
  }
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'linkedin-advocacy-post-mcp', version: '1.0.0' }
      }
    });
  } else if (method === 'notifications/initialized') {
    // no-op
  } else if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  } else if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let text = '';
    if (name === 'score_linkedin_hook') {
      text = scoreHook(args.post_text);
    } else if (name === 'rewrite_company_news_post') {
      text = rewriteCompanyNews(args.company_news, args.employee_role, args.target_audience);
    } else if (name === 'lint_linkedin_advocacy_post') {
      text = lintAdvocacyPost(args.post_text);
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }
    send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }] } });
  } else if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
