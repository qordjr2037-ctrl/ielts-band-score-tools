#!/usr/bin/env node
/**
 * AWS SAA-C03 Exam Prep & Score Calculator MCP Server (stdio JSON-RPC 2.0)
 * Zero external dependencies. Runs completely offline.
 */
import readline from "node:readline";

const SERVER_INFO = {
  name: "aws-saa-c03-prep-mcp",
  version: "0.1.0",
};

const CTA_URL =
  "https://4eok.185.8.106.224.sslip.io/h/M104?utm_source=mcp-registry&utm_medium=mcp-tool";
const CTA_FOOTER = `\n---\nFull AI-graded AWS SAA-C03 mock exams, scenario drills & domain readiness reports (CertPilot): ${CTA_URL}`;

const DOMAINS = [
  {
    key: "secure",
    code: "Domain 1",
    name: "Design Secure Architectures",
    weight: 0.30,
    topics: [
      "IAM roles, STS AssumeRole, permission boundaries & SCPs",
      "VPC endpoints (Gateway S3/DynamoDB vs Interface PrivateLink)",
      "KMS CMK key policies, S3 bucket policies & SSE-KMS vs SSE-S3",
      "AWS WAF, Shield Advanced, Security Groups (stateful) vs NACLs (stateless)",
      "Secrets Manager (auto-rotation) vs SSM Parameter Store",
    ],
  },
  {
    key: "resilient",
    code: "Domain 2",
    name: "Design Resilient Architectures",
    weight: 0.26,
    topics: [
      "Multi-AZ (HA) vs Read Replicas (read scaling) vs Aurora Global Database (DR)",
      "SQS (Standard vs FIFO, DLQ, visibility timeout) & SNS fan-out",
      "Route 53 routing policies (Failover, Latency, Geolocation, Weighted)",
      "DR strategies: Backup & Restore, Pilot Light, Warm Standby, Multi-Site Active-Active",
      "Auto Scaling Groups across AZs + ALB health checks",
    ],
  },
  {
    key: "high_performing",
    code: "Domain 3",
    name: "Design High-Performing Architectures",
    weight: 0.24,
    topics: [
      "CloudFront + S3 OAC + Lambda@Edge vs Global Accelerator (anycast IP/UDP/TCP)",
      "EBS (gp3, io2 Block Express) vs EFS (NFS multi-AZ) vs FSx (Lustre/Windows/ONTAP)",
      "ElastiCache Redis vs Memcached, DynamoDB DAX",
      "Placement Groups (Cluster, Partition, Spread) & Enhanced Networking (ENA/EFA)",
      "DynamoDB partition key design, GSI vs LSI, On-Demand vs Provisioned",
    ],
  },
  {
    key: "cost_optimized",
    code: "Domain 4",
    name: "Design Cost-Optimized Architectures",
    weight: 0.20,
    topics: [
      "S3 Storage Classes (Intelligent-Tiering, Standard-IA, Glacier Instant/Flexible/Deep Archive) & Lifecycle",
      "EC2 pricing: On-Demand, Savings Plans, Reserved Instances, Spot Instances (fault-tolerant)",
      "NAT Gateway data transfer costs vs Gateway VPC Endpoints (S3/DynamoDB free)",
      "Compute Optimizer, Cost Explorer, AWS Budgets, Trusted Advisor",
      "Serverless (Lambda/Fargate/Aurora Serverless v2) for spiky/unpredictable workloads",
    ],
  },
];

const SCENARIO_PATTERNS = [
  {
    id: "private-s3-dynamodb",
    keywords: ["s3", "dynamodb", "private", "nat", "no internet", "cost", "data transfer", "vpc"],
    title: "Private VPC Access to S3 / DynamoDB without NAT Gateway Costs",
    recommended: "Gateway VPC Endpoint for S3 or DynamoDB",
    why: "Gateway VPC Endpoints are free, keep traffic on the AWS backbone, and eliminate NAT Gateway hourly + per-GB processing charges.",
    traps: [
      "Interface VPC Endpoint (PrivateLink) costs per hour + per GB — only use Interface Endpoint for S3 when on-premises via Direct Connect/VPN must reach S3 privately.",
      "NAT Gateway in public subnet still incurs per-GB data processing fees.",
    ],
  },
  {
    id: "decouple-spikes",
    keywords: ["decouple", "spike", "burst", "queue", "order", "fifo", "fan-out", "fanout", "microservices", "async"],
    title: "Decoupling Traffic Spikes & Fan-Out Messaging",
    recommended: "Amazon SQS (FIFO if strict ordering/exactly-once required) + SNS for Fan-Out + Auto Scaling on ApproximateNumberOfMessagesVisible",
    why: "SQS buffers bursts so downstream consumers scale smoothly without dropping requests. SNS-to-SQS fan-out delivers one event to multiple independent queues.",
    traps: [
      "Kinesis Data Streams is for real-time streaming analytics/replay by multiple consumers, not simple task-queue decoupling.",
      "SQS Standard guarantees at-least-once delivery and best-effort ordering — pick SQS FIFO when exact order or deduplication is explicitly required.",
    ],
  },
  {
    id: "database-ha-vs-read",
    keywords: ["rds", "aurora", "multi-az", "read replica", "failover", "reporting", "latency", "rto", "rpo", "disaster"],
    title: "RDS/Aurora High Availability vs Read Scaling vs Cross-Region DR",
    recommended: "RDS Multi-AZ for synchronous HA failover; Read Replicas for read-heavy reporting; Aurora Global Database for <1s RPO / <1min RTO cross-region DR",
    why: "Multi-AZ standby cannot serve read traffic (except Multi-AZ DB Cluster). Read Replicas use asynchronous replication for read offload.",
    traps: [
      "Using Multi-AZ to offload read queries (classic exam trap — Multi-AZ standby is passive).",
      "Using Read Replicas alone for automatic synchronous failover.",
    ],
  },
  {
    id: "storage-selection",
    keywords: ["efs", "ebs", "fsx", "lustre", "windows", "smb", "nfs", "shared", "posix", "hpc", "iops"],
    title: "AWS Block vs File Storage Selection (EBS / EFS / FSx)",
    recommended: "EBS (single-AZ block, io2 for >16k IOPS/low latency); EFS (Linux NFS multi-AZ shared); FSx for Windows (SMB/AD); FSx for Lustre (HPC/ML S3-backed)",
    why: "SAA-C03 tests protocol and AZ scope: EFS is Linux-only NFSv4 across AZs; Windows SMB requires FSx for Windows File Server.",
    traps: [
      "Mounting EFS on Windows EC2 instances (unsupported).",
      "Using EBS Multi-Attach as a general shared filesystem without a cluster-aware filesystem.",
    ],
  },
  {
    id: "global-edge",
    keywords: ["cloudfront", "global accelerator", "static ip", "udp", "tcp", "anycast", "cache", "edge", "oac"],
    title: "CloudFront vs AWS Global Accelerator",
    recommended: "CloudFront for cacheable HTTP/HTTPS content & S3 Origin Access Control (OAC); Global Accelerator for non-HTTP (TCP/UDP), static anycast IPs, and instant regional failover",
    why: "CloudFront caches at edge locations to reduce origin load; Global Accelerator routes over the AWS global network using 2 static anycast IPs.",
    traps: [
      "Using CloudFront when the prompt explicitly demands static IP whitelisting or non-HTTP UDP gaming/VoIP traffic.",
      "Using S3 static website endpoint instead of CloudFront + OAC when private S3 access is required.",
    ],
  },
  {
    id: "secrets-kms",
    keywords: ["secret", "password", "rotation", "rds", "kms", "encrypt", "parameter store", "credential"],
    title: "Secrets Rotation & Encryption Key Management",
    recommended: "AWS Secrets Manager for automatic credential rotation (RDS/Redshift/DocumentDB); SSM Parameter Store (Standard) for free non-rotating config; KMS CMK for audit/custom key policies",
    why: "Secrets Manager has built-in Lambda rotation templates for RDS; KMS SSE-KMS provides CloudTrail audit logs and separate key-level IAM permissions.",
    traps: [
      "Hardcoding credentials or using SSM Parameter Store when automatic zero-code RDS password rotation is requested.",
    ],
  },
  {
    id: "s3-cost-lifecycle",
    keywords: ["glacier", "archive", "infrequent", "unpredictable", "intelligent", "lifecycle", "compliance", "worm", "object lock"],
    title: "S3 Cost Optimization & WORM Compliance",
    recommended: "S3 Intelligent-Tiering for unknown/changing access patterns; Glacier Flexible/Deep Archive for rare archival; S3 Object Lock (Compliance mode) for immutable WORM",
    why: "Intelligent-Tiering has no retrieval fees and automatically moves objects between access tiers. Object Lock Compliance mode prevents even the root user from deleting objects before retention expires.",
    traps: [
      "Moving small (<128KB) or short-lived (<30 days) objects to Standard-IA (30-day minimum storage duration charge).",
      "Using Governance mode instead of Compliance mode when strict regulatory immutability is required.",
    ],
  },
  {
    id: "hybrid-network",
    keywords: ["direct connect", "vpn", "transit gateway", "peering", "on-prem", "hybrid", "dns", "route 53 resolver"],
    title: "Hybrid Connectivity, Multi-VPC Hub & Hybrid DNS",
    recommended: "AWS Transit Gateway for hub-and-spoke multi-VPC (transitive routing); Direct Connect + Site-to-Site VPN backup for dedicated encrypted hybrid; Route 53 Resolver Inbound/Outbound endpoints for hybrid DNS",
    why: "VPC Peering is non-transitive and becomes O(N^2) at scale; Transit Gateway centralizes routing across hundreds of VPCs and on-premises links.",
    traps: [
      "Assuming VPC Peering supports transitive routing (A->B->C does NOT work).",
      "Assuming Direct Connect is encrypted by default (it is private, not IPsec-encrypted unless paired with VPN or MACsec).",
    ],
  },
];

const TOOLS = [
  {
    name: "score_aws_saa_practice",
    description:
      "Calculate official AWS SAA-C03 scaled score (100-1000, pass 720) across the 4 exam domains (Secure 30%, Resilient 26%, High-Performing 24%, Cost-Optimized 20%), compute points needed to pass, and rank weak domains by score impact.",
    inputSchema: {
      type: "object",
      properties: {
        secure_pct: {
          type: "number",
          description: "Accuracy percentage (0-100) in Domain 1: Design Secure Architectures (30% weight).",
        },
        resilient_pct: {
          type: "number",
          description: "Accuracy percentage (0-100) in Domain 2: Design Resilient Architectures (26% weight).",
        },
        high_performing_pct: {
          type: "number",
          description: "Accuracy percentage (0-100) in Domain 3: Design High-Performing Architectures (24% weight).",
        },
        cost_optimized_pct: {
          type: "number",
          description: "Accuracy percentage (0-100) in Domain 4: Design Cost-Optimized Architectures (20% weight).",
        },
        minutes_used: {
          type: "number",
          description: "Optional minutes spent on a 65-question mock exam (official limit is 130 minutes).",
        },
      },
      required: ["secure_pct", "resilient_pct", "high_performing_pct", "cost_optimized_pct"],
    },
  },
  {
    name: "diagnose_aws_saa_scenario",
    description:
      "Analyze an AWS SAA-C03 exam scenario or architecture requirement and return the canonical AWS service pattern, Well-Architected rationale, and common exam distractor traps.",
    inputSchema: {
      type: "object",
      properties: {
        scenario: {
          type: "string",
          description: "Exam question requirements, architecture problem, or AWS service trade-off to diagnose.",
        },
      },
      required: ["scenario"],
    },
  },
  {
    name: "build_aws_saa_study_schedule",
    description:
      "Generate a prioritized AWS SAA-C03 study and mock-exam schedule weighted by official blueprint shares and your current weak domains.",
    inputSchema: {
      type: "object",
      properties: {
        days_until_exam: {
          type: "number",
          description: "Days remaining until your AWS SAA-C03 exam (e.g. 7, 14, 30).",
        },
        hours_per_day: {
          type: "number",
          description: "Available study hours per day (e.g. 1.5, 2, 3).",
        },
        weakest_domain: {
          type: "string",
          enum: ["secure", "resilient", "high_performing", "cost_optimized"],
          description: "Optional weakest domain key to receive extra study allocation.",
        },
      },
      required: ["days_until_exam", "hours_per_day"],
    },
  },
];

function clamp(v, lo, hi) {
  const n = Number(v);
  if (Number.isNaN(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function handleScore(args) {
  const scores = {
    secure: clamp(args.secure_pct, 0, 100),
    resilient: clamp(args.resilient_pct, 0, 100),
    high_performing: clamp(args.high_performing_pct, 0, 100),
    cost_optimized: clamp(args.cost_optimized_pct, 0, 100),
  };

  let weightedPct = 0;
  const breakdown = DOMAINS.map((d) => {
    const pct = scores[d.key];
    weightedPct += pct * d.weight;
    const lostScaledPoints = Math.round((100 - pct) * d.weight * 9);
    const status = pct >= 75 ? "Strong" : pct >= 68 ? "Borderline" : "Priority Gap";
    return { ...d, pct, lostScaledPoints, status };
  });

  const scaled = Math.round(100 + (weightedPct / 100) * 900);
  const pass = scaled >= 720;
  const gap = 720 - scaled;
  const sortedByImpact = [...breakdown].sort((a, b) => b.lostScaledPoints - a.lostScaledPoints);

  const lines = [
    `AWS SAA-C03 Practice Score Report`,
    `=================================`,
    `Estimated Scaled Score: ${scaled} / 1000  (Passing: 720) -> ${pass ? "PASS (+ " + (scaled - 720) + " buffer)" : "BELOW PASS (" + gap + " pts needed)"}`,
    `Weighted Raw Accuracy:  ${weightedPct.toFixed(1)}% (50 scored questions out of 65 total)`,
  ];

  if (args.minutes_used !== undefined && args.minutes_used !== null) {
    const mins = clamp(args.minutes_used, 1, 300);
    const secPerQ = Math.round((mins * 60) / 65);
    const paceStatus = mins <= 115 ? "Healthy buffer for flagged review" : mins <= 130 ? "Tight — aim for <=115 min" : "Over 130-min exam limit";
    lines.push(`Pacing:                 ${mins} min used (${secPerQ} sec/question) -> ${paceStatus}`);
  }

  lines.push("", "Domain Breakdown (Official SAA-C03 Blueprint):");
  for (const b of breakdown) {
    lines.push(
      `- ${b.code} (${Math.round(b.weight * 100)}%) ${b.name}: ${b.pct.toFixed(0)}% [${b.status}] (lost ~${b.lostScaledPoints} scaled pts)`
    );
  }

  const top = sortedByImpact[0];
  lines.push(
    "",
    `#1 Highest-ROI Improvement Target: ${top.code} — ${top.name} (up to +${top.lostScaledPoints} scaled pts recoverable)`,
    "Focus topics:"
  );
  for (const t of top.topics.slice(0, 3)) {
    lines.push(`  * ${t}`);
  }
  lines.push(CTA_FOOTER);
  return lines.join("\n");
}

function handleDiagnose(args) {
  const q = String(args.scenario || "").toLowerCase();
  const scored = SCENARIO_PATTERNS.map((p) => {
    let hits = 0;
    for (const kw of p.keywords) {
      if (q.includes(kw)) hits += 1;
    }
    return { ...p, hits };
  }).sort((a, b) => b.hits - a.hits);

  const matches = scored.filter((m) => m.hits > 0).slice(0, 2);
  if (matches.length === 0) {
    return [
      "AWS SAA-C03 Scenario Diagnosis",
      "==============================",
      "No exact keyword pattern matched — apply the 4-step SAA-C03 elimination checklist:",
      "1. Security (30%): Prefer IAM roles over static keys, Gateway VPC endpoints for private S3/DynamoDB, Secrets Manager for auto-rotation.",
      "2. Resilience (26%): Multi-AZ for HA, SQS for decoupling spikes, Read Replicas for read offload, Aurora Global DB for sub-minute cross-region DR.",
      "3. Performance (24%): CloudFront for HTTP cache, Global Accelerator for non-HTTP/static IP, EFS for Linux NFS, FSx Windows for SMB.",
      "4. Cost (20%): Eliminate NAT Gateway S3 traffic, use S3 Intelligent-Tiering for unknown patterns, Spot for stateless fault-tolerant batch.",
      CTA_FOOTER,
    ].join("\n");
  }

  const lines = ["AWS SAA-C03 Scenario Diagnosis", "=============================="];
  for (const m of matches) {
    lines.push(
      `\nPattern: ${m.title}`,
      `Recommended AWS Architecture: ${m.recommended}`,
      `Why SAA-C03 favors this: ${m.why}`,
      `Common Exam Distractor Traps:`
    );
    for (const trap of m.traps) {
      lines.push(`  - ${trap}`);
    }
  }
  lines.push(CTA_FOOTER);
  return lines.join("\n");
}

function handleSchedule(args) {
  const days = Math.round(clamp(args.days_until_exam, 1, 180));
  const hrs = clamp(args.hours_per_day, 0.5, 12);
  const weak = args.weakest_domain || "secure";
  const totalHours = Math.round(days * hrs * 10) / 10;

  // Allocate 25% to full timed 65-question mock exams + review, 75% to domain study weighted by blueprint + boost for weak domain
  const mockHours = Math.max(2.5, Math.round(totalHours * 0.25 * 10) / 10);
  const studyHours = Math.max(1, Math.round((totalHours - mockHours) * 10) / 10);
  const mockCount = Math.max(1, Math.min(8, Math.floor(mockHours / 3)));

  const weights = DOMAINS.map((d) => ({
    ...d,
    adjWeight: d.key === weak ? d.weight + 0.12 : d.weight,
  }));
  const wSum = weights.reduce((acc, d) => acc + d.adjWeight, 0);

  const lines = [
    `AWS SAA-C03 Study Schedule (${days} days x ${hrs}h/day = ${totalHours} total hours)`,
    `====================================================================`,
    `Target Readiness: >= 78% weighted accuracy (~800 scaled score) before exam day.`,
    `Full Timed Mock Exams Planned: ${mockCount} (130 min each + deep wrong-answer review, ~${mockHours}h total)`,
    "",
    "Domain Study Allocation (with weakest-domain boost):",
  ];

  for (const d of weights) {
    const allocH = Math.round((studyHours * (d.adjWeight / wSum)) * 10) / 10;
    const tag = d.key === weak ? " [BOOSTED WEAK DOMAIN]" : "";
    lines.push(`- ${d.code} ${d.name}: ${allocH}h${tag}`);
    lines.push(`  Key labs/drills: ${d.topics.slice(0, 2).join("; ")}`);
  }

  const phase1End = Math.max(1, Math.floor(days * 0.6));
  const phase2End = Math.max(phase1End, Math.floor(days * 0.9));
  lines.push(
    "",
    "Phased Execution Plan:",
    `- Days 1-${phase1End}: Core domain study + hands-on VPC/IAM/S3/RDS labs.`,
    `- Days ${Math.min(days, phase1End + 1)}-${phase2End}: Timed 65-question mock exams + error log review by domain.`,
    `- Days ${Math.min(days, phase2End + 1)}-${days}: Rapid distractor-trap review (Gateway vs Interface Endpoints, Multi-AZ vs Read Replica, S3 storage classes) & rest.`,
    CTA_FOOTER
  );
  return lines.join("\n");
}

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
    const clientVersion = params?.protocolVersion || "2024-11-05";
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: clientVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }

  if (method === "notifications/initialized") {
    return;
  }

  if (method === "ping") {
    send({ jsonrpc: "2.0", id, result: {} });
    return;
  }

  if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    return;
  }

  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    try {
      let text;
      if (name === "score_aws_saa_practice") text = handleScore(args);
      else if (name === "diagnose_aws_saa_scenario") text = handleDiagnose(args);
      else if (name === "build_aws_saa_study_schedule") text = handleSchedule(args);
      else {
        send({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` },
        });
        return;
      }
      send({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text }] },
      });
    } catch (err) {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          isError: true,
          content: [{ type: "text", text: `Error: ${err.message}` }],
        },
      });
    }
    return;
  }

  if (id !== undefined) {
    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
});
