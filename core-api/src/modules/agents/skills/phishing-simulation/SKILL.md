---
name: phishing-simulation
description: Plan and analyze phishing simulation campaigns — create campaigns, choose templates, review results, and assess organizational security awareness. Use when the user asks about phishing simulations, security awareness testing, or social engineering assessments.
---

# Phishing Simulation

Use this skill when the user wants to run phishing simulation campaigns, review campaign results, or assess their organization's resilience to social engineering attacks.

## When to Use

- User wants to run a phishing simulation campaign
- User asks about past campaign results (click rates, credential submission)
- User wants to assess security awareness across departments or roles
- User needs to choose the right phishing template for a scenario
- User wants to compare campaign performance over time

## Available Tools

| Tool | Purpose |
| - | - |
| `query_phishing_campaigns` | List campaigns with status and aggregated stats |
| `get_phishing_results` | Detailed per-recipient results for one campaign |
| `get_phishing_templates` | Browse available email and landing page templates |
| `create_phishing_campaign` | Create a new campaign in DRAFT status |
| `launch_phishing_campaign` | Launch a DRAFT campaign (starts sending emails) |

## Workflow

### 1. Planning a Campaign

Before creating a campaign:
1. `get_phishing_templates` — review available email templates and landing pages
2. Choose a template that matches the scenario (e.g. password-reset for IT awareness, ceo-urgent for executive targeting)
3. Prepare the recipient list in the required format: `email,firstName,lastName,position` separated by semicolons

### 2. Creating a Campaign

Use `create_phishing_campaign` with:
- **name**: descriptive name (e.g. "Q4 2026 Security Awareness — Finance Team")
- **target**: the target domain
- **recipients**: semicolon-separated CSV
- **templatePreset**: the email scenario
- **landingPreset**: the credential harvesting page style
- **durationMinutes**: how long to track (default 60 min)
- **captureCredentials**: whether to log submitted credentials

The campaign starts in DRAFT status. Review the configuration before launching.

### 3. Launching

Use `launch_phishing_campaign(campaignId)` to start sending emails. This requires:
- An SMTP config profile configured in the workspace
- The campaign must be in DRAFT status

### 4. Analyzing Results

Use `get_phishing_results(campaignId)` to get:
- **emailsSent**: total emails dispatched
- **emailsOpened**: recipients who opened the email (tracking pixel)
- **linksClicked**: recipients who clicked the phishing link
- **credsSubmitted**: recipients who entered credentials
- **emailsReported**: recipients who correctly reported the phishing attempt

Key metrics to calculate:
- **Click rate**: linksClicked / emailsSent × 100
- **Credential harvest rate**: credsSubmitted / emailsSent × 100
- **Report rate**: emailsReported / emailsSent × 100 (higher is better)
- **Click-to-submit ratio**: credsSubmitted / linksClicked × 100

### 5. Reporting

When presenting results:
1. Lead with the headline metric (overall click rate and credential harvest rate)
2. Break down by department/position if the recipient data allows it
3. Compare against industry benchmarks:
   - Average click rate: 15–25%
   - Average credential submission: 3–8%
   - Good report rate: >20%
4. Highlight the most susceptible groups
5. Recommend targeted training for high-risk groups

## Template Presets

| Preset | Scenario | Best For |
| - | - | - |
| password-reset | Account password expiration | General awareness |
| it-helpdesk | IT support request | Technical staff |
| ceo-urgent | Urgent request from CEO | Executive impersonation awareness |
| mfa-verify | MFA verification required | MFA fatigue testing |
| invoice-payment | Overdue invoice payment | Finance teams |
| shared-document | Shared document notification | Collaboration tool users |
| delivery-notification | Package delivery update | General staff |
| hr-policy-update | HR policy change announcement | Compliance awareness |
| security-alert | Account security alert | Security-conscious users |
| calendar-invite | Meeting invitation | Calendar-based attacks |

## Rules

- Always create campaigns in DRAFT first. Never auto-launch without user confirmation.
- Ensure the user understands that launching will send real emails to real recipients.
- Campaign results come from vulnerability records tagged with 'phishing' — these are created by the Imperius connector.
- When comparing campaigns, normalize by recipient count (use rates, not absolute numbers).
- Report rate is a positive metric — higher means better security awareness.
- Never recommend running phishing simulations without proper authorization from organizational leadership.
