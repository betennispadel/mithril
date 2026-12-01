---
name: cti-intelligence
description: Investigate threats using CTI data — dark web findings, IOC enrichment, threat actor profiling, entity graphs and intelligence export. Use when the user asks about threat intelligence, dark web exposure, IOC analysis, or threat actors.
---

# CTI Intelligence Analysis

Use this skill when the user asks about threat intelligence, dark web exposure, leaked credentials, IOC analysis, threat actor profiling, or wants to investigate a target's threat landscape.

## When to Use

- User asks about dark web exposure or leaked data for a domain/email/organization
- User wants to understand the threat landscape around a target
- User asks about a specific threat actor, ransomware group, or campaign
- User wants IOC enrichment or correlation across entities
- User needs to export threat intelligence in STIX, MISP, YARA, Sigma, or Snort formats
- User asks to set up continuous monitoring for a target

## Available Tools

| Tool | Purpose |
| - | - |
| `query_cti_dashboard` | Start here: get the full threat intelligence overview |
| `query_cti_targets` | List monitored targets with scan status and stats |
| `query_cti_findings` | Get findings for a target (leaked data, dark web mentions, IOCs) |
| `query_cti_assets` | Search extracted entities (IPs, domains, hashes, actors, CVEs) |
| `get_threat_graph` | Visualize entity relationships and community clusters |
| `get_cti_investigation` | Deep dive into an investigation with AI summary and pipeline progress |
| `get_actor_profile` | Profile a threat actor: aliases, timeline, associated infrastructure |
| `export_threat_intel` | Export IOCs in standard formats for SIEM/SOAR integration |
| `query_cti_monitors` | Check active monitors and their recent alerts |
| `start_cti_scan` | Add a new target and trigger initial intelligence collection |

## Workflow

### 1. Understand the Scope

Start with `query_cti_dashboard` to get the workspace's threat posture. Note the total targets, active scans, threat distribution, and top threats. Then narrow down with `query_cti_targets` filtered by the relevant type.

### 2. Collect Intelligence

For a specific target:
1. `query_cti_findings(targetId)` — what was found (dark web mentions, leaked creds, brand threats)
2. `query_cti_assets(ctiTargetId)` — extracted entities with threat scores
3. `get_threat_graph(rootAssetId)` — how entities connect to each other

### 3. Investigate Deeper

- Use `get_cti_investigation` to read AI-generated summaries of past deep investigations
- Use `get_actor_profile` when a threat actor handle appears in findings or assets
- Cross-reference high-threat-score assets with the entity graph to find infrastructure clusters

### 4. Assess and Report

Prioritize findings by:
1. **Threat score** — entities scored 80+ are critical
2. **High signal** — cross-referenced entities confirmed by multiple sources
3. **Freshness** — fresh > recent > stale
4. **Category** — data-leak and credential exposure outrank informational dark web mentions

### 5. Actionable Output

- For SIEM integration: `export_threat_intel(format: "sigma")` or `export_threat_intel(format: "snort")`
- For threat sharing: `export_threat_intel(format: "stix")` or `export_threat_intel(format: "misp")`
- For manual review: `export_threat_intel(format: "csv")`
- For detection rules: `export_threat_intel(format: "yara")`

## Entity Types

| Type | Examples | Typical Sources |
| - | - | - |
| DOMAIN | evil.com, phishing-site.net | Dark web, typosquatting detection |
| IP | 185.220.101.34 | Threat feeds, C2 infrastructure |
| EMAIL | victim@company.com | Leaked credential databases |
| FILE_HASH | SHA256 of malware samples | VirusTotal, malware analysis |
| CVE | CVE-2024-1234 | Vulnerability correlation |
| THREAT_ACTOR | LockBit, ShinyHunters | Actor profiling, forum monitoring |
| CRYPTO_WALLET | bc1q... BTC addresses | Ransomware payment tracking |
| ONION | *.onion hidden services | Dark web monitoring |

## Rules

- Always start with the dashboard or target list to orient before diving into details.
- Threat scores are 0–100: treat 80+ as critical, 60–79 as high, 40–59 as medium, below 40 as low.
- Cross-referenced entities (`crossReferenced: true`) have been confirmed by multiple independent sources — prioritize these.
- When reporting findings, always include the source, confidence level, and first/last seen dates.
- Never fabricate threat intelligence. If a query returns no results, say so clearly.
- For threat actor profiles, distinguish confirmed attributions from suspected ones based on confidence scores.
