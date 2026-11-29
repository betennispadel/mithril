import Page from '@/components/common/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Upload,
  Plus,
  Trash2,
  FileSpreadsheet,
  Mail,
  Users,
  MousePointerClick,
  Settings,
  ClipboardCheck,
  Eye,
  Code,
  Pencil,
  Copy,
  Save,
  BookTemplate,
  X,
} from 'lucide-react';
import { useState, useRef, useCallback, useMemo } from 'react';
import {
  createPhishingCampaign,
  getPhishingTemplates,
  savePhishingTemplate,
  getImperiusConfigProfiles,
  type CreateCampaignPayload,
  type PhishingTemplateItem,
  type ConfigProfile,
} from './api';
import { toast } from 'sonner';
import { Link } from '@tanstack/react-router';
import { cn } from '@/lib/utils';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Recipient {
  email: string;
  firstName: string;
  lastName: string;
  position: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STEPS = [
  { id: 'details', label: 'Campaign', icon: Settings },
  { id: 'recipients', label: 'Recipients', icon: Users },
  { id: 'template', label: 'Email Template', icon: Mail },
  { id: 'landing', label: 'Landing Page', icon: MousePointerClick },
  { id: 'review', label: 'Review', icon: ClipboardCheck },
] as const;

const TEMPLATE_VARIABLES = [
  { key: '{{.FirstName}}', label: 'First Name', desc: "Recipient's first name" },
  { key: '{{.LastName}}', label: 'Last Name', desc: "Recipient's last name" },
  { key: '{{.Position}}', label: 'Position', desc: "Recipient's job title" },
  { key: '{{.Email}}', label: 'Email', desc: "Recipient's email address" },
  { key: '{{.URL}}', label: 'Phishing URL', desc: 'Tracking link (required)' },
  { key: '{{.From}}', label: 'From Address', desc: 'Sender email address' },
];

const EMAIL_PRESETS = [
  {
    value: 'password-reset',
    label: 'Password Reset',
    category: 'Credentials',
    desc: 'Password expiration notice with reset button',
  },
  {
    value: 'it-helpdesk',
    label: 'IT Helpdesk',
    category: 'Credentials',
    desc: 'Unusual activity detection, verify identity',
  },
  {
    value: 'mfa-verify',
    label: 'MFA Verify',
    category: 'Credentials',
    desc: 'Multi-factor authentication re-verification',
  },
  {
    value: 'security-alert',
    label: 'Security Alert',
    category: 'Credentials',
    desc: 'Suspicious login from foreign country',
  },
  {
    value: 'ceo-urgent',
    label: 'CEO Urgent',
    category: 'Social Engineering',
    desc: 'CEO requesting document review before EOD',
  },
  {
    value: 'shared-document',
    label: 'Shared Document',
    category: 'Social Engineering',
    desc: 'Colleague shared a document via OneDrive',
  },
  {
    value: 'calendar-invite',
    label: 'Calendar Invite',
    category: 'Social Engineering',
    desc: 'Important meeting that requires RSVP',
  },
  {
    value: 'invoice-payment',
    label: 'Invoice Payment',
    category: 'Business',
    desc: 'Overdue invoice needs approval from finance',
  },
  {
    value: 'delivery-notification',
    label: 'Delivery Notice',
    category: 'Business',
    desc: 'Package delivery failed, reschedule required',
  },
  {
    value: 'hr-policy-update',
    label: 'HR Policy Update',
    category: 'Business',
    desc: 'New company policy, review and acknowledge',
  },
];

const LANDING_PRESETS = [
  { value: 'generic-login', label: 'Generic Login', desc: 'Simple corporate sign-in page' },
  { value: 'o365-login', label: 'Office 365', desc: 'Microsoft 365 login clone' },
  { value: 'google-login', label: 'Google Login', desc: 'Google sign-in clone' },
  { value: 'outlook-web', label: 'Outlook Web', desc: 'Outlook Web App login' },
  { value: 'dropbox-login', label: 'Dropbox', desc: 'Dropbox sign-in clone' },
  { value: 'docusign-login', label: 'DocuSign', desc: 'DocuSign review document' },
];


// ─── Preset HTML ─────────────────────────────────────────────────────────────

const EMAIL_PRESET_HTML: Record<string, { subject: string; html: string }> = {
  'password-reset': {
    subject: 'Action Required: Password Expiration Notice',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<p>Dear {{.FirstName}},</p>
<p>Your account password is set to expire in <b>24 hours</b>. To avoid any disruption to your access, please reset your password immediately.</p>
<p style="text-align:center;margin:30px 0;"><a href="{{.URL}}" style="background-color:#0066cc;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Reset Password Now</a></p>
<p style="font-size:13px;color:#666;">If you did not request this change, please contact IT support immediately at ext. 4500.</p>
<hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
<p style="font-size:12px;color:#999;">IT Security Team<br>This is an automated message. Please do not reply.</p>
</body></html>`,
  },
  'it-helpdesk': {
    subject: 'IT Helpdesk: Urgent Account Verification Required',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<div style="background:#f8f9fa;border-left:4px solid #28a745;padding:16px;margin-bottom:20px;">
<strong>TICKET #{{.From}}-7291</strong> — Priority: High
</div>
<p>Hi {{.FirstName}},</p>
<p>We have detected unusual activity on your account originating from an unrecognized device. As a security measure, we need you to verify your identity by logging in through our secure verification portal.</p>
<p><strong>Details:</strong></p>
<ul>
<li>Account: {{.Email}}</li>
<li>Suspicious login: 2 failed attempts from IP 185.220.101.x</li>
<li>Time: Today, 03:14 AM UTC</li>
</ul>
<p style="text-align:center;margin:30px 0;"><a href="{{.URL}}" style="background-color:#28a745;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Verify My Account</a></p>
<p style="font-size:13px;color:#666;">This verification is mandatory and must be completed within 24 hours to avoid account suspension.</p>
<hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
<p style="font-size:12px;color:#999;">IT Helpdesk — Internal Support Portal<br>Do not forward this email.</p>
</body></html>`,
  },
  'ceo-urgent': {
    subject: 'Urgent: Action Needed Before EOD',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<p>{{.FirstName}},</p>
<p>I need you to review and approve an important document before end of day. I'm in back-to-back meetings all afternoon and cannot handle this myself.</p>
<p>The board requested some changes to the Q4 projections and I need your sign-off before I can submit the final version tonight.</p>
<p style="text-align:center;margin:30px 0;"><a href="{{.URL}}" style="background-color:#dc3545;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Review Document</a></p>
<p>Please treat this as urgent. Let me know once you've reviewed it.</p>
<p>Thanks,<br><strong>David Chen</strong><br>Chief Executive Officer</p>
<p style="font-size:11px;color:#999;">Sent from my iPhone</p>
</body></html>`,
  },
  'mfa-verify': {
    subject: 'Multi-Factor Authentication: Verification Required',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<div style="text-align:center;margin-bottom:24px;">
<div style="display:inline-block;background:#6f42c1;color:#fff;width:48px;height:48px;line-height:48px;border-radius:50%;font-size:24px;">&#128274;</div>
</div>
<p>Dear {{.FirstName}},</p>
<p>As part of our organization-wide security upgrade, all employees are required to <strong>re-verify their multi-factor authentication settings</strong> by end of business today.</p>
<p>This is necessary due to our recent migration to the new identity provider. Your current MFA token will be invalidated after the deadline.</p>
<p style="text-align:center;margin:30px 0;"><a href="{{.URL}}" style="background-color:#6f42c1;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Verify MFA Settings</a></p>
<div style="background:#fff3cd;border:1px solid #ffc107;border-radius:4px;padding:12px;margin:20px 0;font-size:13px;">
<strong>&#9888; Important:</strong> Failure to complete verification will result in temporary loss of access to all company systems including email, VPN, and cloud applications.
</div>
<hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
<p style="font-size:12px;color:#999;">Information Security Department<br>This message was sent to {{.Email}}</p>
</body></html>`,
  },
  'invoice-payment': {
    subject: 'Invoice #INV-2026-4871 — Payment Approval Required',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<div style="background:#fff;border:1px solid #ddd;border-radius:8px;padding:24px;">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
<h2 style="margin:0;color:#333;">Invoice Approval</h2>
<span style="background:#dc3545;color:#fff;padding:4px 12px;border-radius:12px;font-size:12px;font-weight:bold;">OVERDUE</span>
</div>
<table style="width:100%;border-collapse:collapse;margin:16px 0;">
<tr><td style="padding:8px 0;color:#666;">Invoice Number:</td><td style="padding:8px 0;font-weight:bold;">INV-2026-4871</td></tr>
<tr><td style="padding:8px 0;color:#666;">Vendor:</td><td style="padding:8px 0;">CloudServe Technologies Ltd.</td></tr>
<tr><td style="padding:8px 0;color:#666;">Amount:</td><td style="padding:8px 0;font-weight:bold;color:#dc3545;">$12,450.00</td></tr>
<tr><td style="padding:8px 0;color:#666;">Due Date:</td><td style="padding:8px 0;">November 25, 2026 (3 days overdue)</td></tr>
</table>
<p>Hi {{.FirstName}},</p>
<p>This invoice requires your approval before we can process the payment. The vendor has flagged this as overdue and we risk a 5% late fee if not processed by EOD.</p>
<p style="text-align:center;margin:24px 0;"><a href="{{.URL}}" style="background-color:#0066cc;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Review & Approve Invoice</a></p>
</div>
<p style="font-size:12px;color:#999;margin-top:16px;">Finance Department — Accounts Payable<br>Questions? Reply to this email or call ext. 3200</p>
</body></html>`,
  },
  'shared-document': {
    subject: '{{.From}} shared a document with you',
    html: `<html><body style="font-family:'Segoe UI',sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;background:#f5f5f5;">
<div style="background:#fff;border-radius:8px;padding:32px;box-shadow:0 1px 3px rgba(0,0,0,.1);">
<div style="text-align:center;margin-bottom:24px;">
<img src="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiByeD0iNCIgZmlsbD0iIzAwNzhkNCIvPjx0ZXh0IHg9IjIwIiB5PSIyNiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0id2hpdGUiIGZvbnQtc2l6ZT0iMTgiIGZvbnQtZmFtaWx5PSJzZWdvZSB1aSI+TzwvdGV4dD48L3N2Zz4=" alt="OneDrive" width="40">
</div>
<p style="text-align:center;font-size:14px;color:#666;">Sarah Mitchell (s.mitchell@company.com) has shared a file with you:</p>
<div style="background:#f0f6ff;border:1px solid #c8ddf5;border-radius:6px;padding:16px;margin:20px 0;text-align:center;">
<div style="font-size:28px;margin-bottom:8px;">&#128196;</div>
<p style="margin:0;font-weight:bold;">Q4_Budget_Review_FINAL.xlsx</p>
<p style="margin:4px 0 0;font-size:13px;color:#666;">Excel Spreadsheet — 2.4 MB</p>
</div>
<p style="text-align:center;"><a href="{{.URL}}" style="background-color:#0078d4;color:#fff;padding:12px 32px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:600;">Open Document</a></p>
<p style="font-size:12px;color:#999;text-align:center;margin-top:24px;">Microsoft OneDrive — This link will expire in 7 days</p>
</div>
</body></html>`,
  },
  'delivery-notification': {
    subject: 'Delivery Failed: Package requires rescheduling',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<div style="background:#4a2800;color:#fff;padding:16px 24px;border-radius:8px 8px 0 0;">
<strong style="font-size:18px;">&#128230; Delivery Update</strong>
</div>
<div style="border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
<div style="background:#fff3cd;border-radius:4px;padding:12px;margin-bottom:20px;">
<strong>&#9888; Delivery attempt failed</strong> — Recipient not available
</div>
<table style="width:100%;margin:16px 0;">
<tr><td style="padding:6px 0;color:#666;">Tracking #:</td><td style="padding:6px 0;font-weight:bold;">1Z9R72E84290437625</td></tr>
<tr><td style="padding:6px 0;color:#666;">Shipper:</td><td style="padding:6px 0;">Amazon.com</td></tr>
<tr><td style="padding:6px 0;color:#666;">Attempt Date:</td><td style="padding:6px 0;">November 28, 2026 at 2:34 PM</td></tr>
<tr><td style="padding:6px 0;color:#666;">Status:</td><td style="padding:6px 0;color:#dc3545;font-weight:bold;">Held at facility</td></tr>
</table>
<p>Dear {{.FirstName}},</p>
<p>We attempted to deliver your package today but were unable to complete the delivery. Please reschedule or the package will be returned to sender after 5 business days.</p>
<p style="text-align:center;margin:24px 0;"><a href="{{.URL}}" style="background-color:#4a2800;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Reschedule Delivery</a></p>
</div>
</body></html>`,
  },
  'hr-policy-update': {
    subject: 'Action Required: New Company Policy — Review & Acknowledge',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<div style="border-bottom:3px solid #17a2b8;padding-bottom:12px;margin-bottom:20px;">
<h2 style="margin:0;color:#17a2b8;">Human Resources</h2>
<p style="margin:4px 0 0;font-size:13px;color:#666;">Policy Update Notification</p>
</div>
<p>Dear {{.FirstName}},</p>
<p>The company has updated the following policy effective <strong>December 1, 2026</strong>:</p>
<div style="background:#e8f4f8;border-radius:6px;padding:16px;margin:16px 0;">
<p style="margin:0;font-weight:bold;">&#128203; Remote Work & Hybrid Attendance Policy v3.2</p>
<p style="margin:8px 0 0;font-size:13px;">Key changes: mandatory in-office days updated, home office equipment allowance increased, VPN usage requirements revised.</p>
</div>
<p>All employees must review and acknowledge the updated policy by <strong>November 30, 2026</strong>. Failure to acknowledge may affect your benefits enrollment.</p>
<p style="text-align:center;margin:24px 0;"><a href="{{.URL}}" style="background-color:#17a2b8;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Review & Acknowledge</a></p>
<hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
<p style="font-size:12px;color:#999;">HR Department — People & Culture<br>This notification was sent to all employees.</p>
</body></html>`,
  },
  'security-alert': {
    subject: 'Security Alert: Suspicious Sign-In Detected',
    html: `<html><body style="font-family:Arial,sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<div style="background:#dc3545;color:#fff;padding:16px 24px;border-radius:8px 8px 0 0;text-align:center;">
<h2 style="margin:0;">&#128680; Security Alert</h2>
</div>
<div style="border:1px solid #ddd;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
<p>Dear {{.FirstName}},</p>
<p>We detected a sign-in to your account from an <strong>unrecognized location</strong>:</p>
<table style="width:100%;background:#f8f9fa;border-radius:6px;padding:4px;margin:16px 0;">
<tr><td style="padding:8px 12px;color:#666;">Location:</td><td style="padding:8px 12px;font-weight:bold;">Moscow, Russia</td></tr>
<tr><td style="padding:8px 12px;color:#666;">IP Address:</td><td style="padding:8px 12px;font-family:monospace;">185.220.101.47</td></tr>
<tr><td style="padding:8px 12px;color:#666;">Browser:</td><td style="padding:8px 12px;">Chrome 119 on Windows</td></tr>
<tr><td style="padding:8px 12px;color:#666;">Time:</td><td style="padding:8px 12px;">Nov 28, 2026 at 03:22 AM UTC</td></tr>
</table>
<p><strong>If this was you</strong>, you can safely ignore this email.</p>
<p><strong>If this wasn't you</strong>, your account may be compromised. Secure it immediately:</p>
<p style="text-align:center;margin:24px 0;"><a href="{{.URL}}" style="background-color:#dc3545;color:#fff;padding:14px 28px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;">Secure My Account</a></p>
</div>
<p style="font-size:12px;color:#999;margin-top:16px;">Account Security — Automated Alert<br>Sent to {{.Email}}</p>
</body></html>`,
  },
  'calendar-invite': {
    subject: 'Meeting Invitation: Mandatory All-Hands — Dec 2, 2026',
    html: `<html><body style="font-family:'Segoe UI',sans-serif;color:#333;max-width:600px;margin:0 auto;padding:20px;">
<div style="border:1px solid #ddd;border-radius:8px;overflow:hidden;">
<div style="background:#0078d4;color:#fff;padding:16px 24px;">
<h3 style="margin:0;">&#128197; Calendar Invitation</h3>
</div>
<div style="padding:24px;">
<h2 style="margin:0 0 4px;">Mandatory All-Hands: 2027 Strategy & Restructuring</h2>
<p style="color:#666;margin:0 0 20px;">Organized by: CEO Office</p>
<table style="width:100%;margin:16px 0;">
<tr><td style="padding:8px 0;color:#666;width:100px;">&#128339; When:</td><td style="padding:8px 0;"><strong>December 2, 2026</strong> — 2:00 PM - 3:30 PM (EST)</td></tr>
<tr><td style="padding:8px 0;color:#666;">&#128205; Where:</td><td style="padding:8px 0;">Main Conference Room / Microsoft Teams</td></tr>
<tr><td style="padding:8px 0;color:#666;">&#128100; Required:</td><td style="padding:8px 0;">All departments</td></tr>
</table>
<div style="background:#f0f6ff;border-radius:6px;padding:16px;margin:16px 0;">
<p style="margin:0;font-size:14px;"><strong>Agenda:</strong> Important organizational updates, 2027 roadmap presentation, and Q&A with leadership. <em>Attendance is mandatory for all full-time employees.</em></p>
</div>
<div style="text-align:center;margin:24px 0;">
<a href="{{.URL}}" style="background-color:#28a745;color:#fff;padding:12px 32px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;margin:0 8px;">&#10003; Accept</a>
<a href="{{.URL}}" style="background-color:#6c757d;color:#fff;padding:12px 32px;text-decoration:none;border-radius:4px;display:inline-block;font-weight:bold;margin:0 8px;">&#63; Tentative</a>
</div>
</div>
</div>
</body></html>`,
  },
};

const LANDING_PRESET_HTML: Record<string, string> = {
  'generic-login': `<html><head><title>Sign In</title>
<style>body{font-family:Arial,sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#f5f5f5}
.card{background:#fff;padding:40px;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.1);width:360px}
h2{text-align:center;margin-bottom:24px;color:#333}
input{width:100%;padding:12px;margin:8px 0;border:1px solid #ddd;border-radius:4px;box-sizing:border-box;font-size:14px}
button{width:100%;padding:12px;background:#0066cc;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:16px;margin-top:16px}
button:hover{background:#0052a3}
.footer{text-align:center;margin-top:16px;font-size:12px;color:#999}
</style></head><body>
<div class="card"><h2>Sign In</h2>
<form method="POST"><input name="username" placeholder="Email address" type="email" required>
<input name="password" placeholder="Password" type="password">
<button type="submit">Sign In</button></form>
<div class="footer">Forgot password? Contact IT support</div>
</div>
</body></html>`,
  'o365-login': `<html><head><title>Sign in to your account</title>
<style>body{font-family:"Segoe UI",sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#f2f2f2}
.card{background:#fff;padding:44px;width:440px;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.logo{font-size:20px;font-weight:600;margin-bottom:4px;display:flex;align-items:center;gap:8px}
.logo-icon{width:24px;height:24px;background:#f25022;display:inline-block;position:relative}
.logo-icon::before{content:"";position:absolute;right:0;width:11px;height:11px;background:#7fba00}
.logo-icon::after{content:"";position:absolute;bottom:0;width:11px;height:11px;background:#00a4ef}
.subtitle{font-size:15px;margin:16px 0 24px;color:#1b1b1b}
input{width:100%;padding:10px 8px;margin:0 0 16px;border:none;border-bottom:1px solid #666;outline:none;font-size:15px;box-sizing:border-box;background:transparent}
input:focus{border-bottom-color:#0067b8}
button{width:100%;padding:10px;background:#0067b8;color:#fff;border:none;cursor:pointer;font-size:15px;margin-top:12px}
button:hover{background:#005a9e}
.links{margin-top:20px;font-size:13px}
.links a{color:#0067b8;text-decoration:none}
</style></head><body>
<div class="card">
<div class="logo"><span class="logo-icon"></span>Microsoft</div>
<div class="subtitle">Sign in</div>
<form method="POST">
<input name="username" placeholder="Email, phone, or Skype" type="text" required>
<input name="password" placeholder="Password" type="password">
<button type="submit">Sign in</button>
</form>
<div class="links"><a href="#">Can't access your account?</a></div>
</div>
</body></html>`,
  'google-login': `<html><head><title>Sign in - Google Accounts</title>
<style>body{font-family:"Google Sans","Roboto",Arial,sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#fff}
.card{border:1px solid #dadce0;border-radius:8px;padding:48px 40px;width:360px}
.logo{text-align:center;margin-bottom:16px}
.logo svg{width:75px;height:24px}
.title{text-align:center;font-size:24px;margin:0 0 8px;color:#202124;font-weight:400}
.subtitle{text-align:center;font-size:16px;margin:0 0 32px;color:#202124}
input{width:100%;padding:13px 15px;margin:0 0 24px;border:1px solid #dadce0;border-radius:4px;font-size:16px;box-sizing:border-box;outline:none}
input:focus{border-color:#1a73e8;box-shadow:0 0 0 1px #1a73e8}
.forgot{font-size:14px;color:#1a73e8;text-decoration:none;display:block;margin-bottom:32px}
.actions{display:flex;justify-content:space-between;align-items:center}
.create{font-size:14px;color:#1a73e8;text-decoration:none;font-weight:500}
button{background:#1a73e8;color:#fff;border:none;border-radius:4px;padding:10px 24px;font-size:14px;cursor:pointer;font-weight:500}
button:hover{background:#1557b0;box-shadow:0 1px 3px rgba(0,0,0,.2)}
</style></head><body>
<div class="card">
<div class="logo"><svg viewBox="0 0 75 24" xmlns="http://www.w3.org/2000/svg"><text x="0" y="20" font-family="Google Sans,Arial" font-size="22" font-weight="500"><tspan fill="#4285F4">G</tspan><tspan fill="#EA4335">o</tspan><tspan fill="#FBBC05">o</tspan><tspan fill="#4285F4">g</tspan><tspan fill="#34A853">l</tspan><tspan fill="#EA4335">e</tspan></text></svg></div>
<h1 class="title">Sign in</h1>
<p class="subtitle">Use your Google Account</p>
<form method="POST">
<input name="username" placeholder="Email or phone" type="text" required>
<input name="password" placeholder="Enter your password" type="password">
<a class="forgot" href="#">Forgot password?</a>
<div class="actions">
<a class="create" href="#">Create account</a>
<button type="submit">Next</button>
</div>
</form>
</div>
</body></html>`,
  'outlook-web': `<html><head><title>Outlook Web App</title>
<style>body{font-family:"Segoe UI",sans-serif;margin:0;background:#004578;display:flex;justify-content:center;align-items:center;height:100vh}
.container{text-align:center}
.header{color:#fff;margin-bottom:24px}
.header h1{font-size:28px;font-weight:300;margin:0 0 4px}
.header p{font-size:14px;opacity:.8;margin:0}
.card{background:#fff;padding:36px;width:380px;border-radius:2px;box-shadow:0 2px 8px rgba(0,0,0,.3)}
.card h2{font-size:18px;font-weight:400;margin:0 0 24px;color:#333}
input{width:100%;padding:10px;margin:0 0 12px;border:1px solid #c8c8c8;font-size:14px;box-sizing:border-box}
input:focus{border-color:#0078d4;outline:none}
button{width:100%;padding:10px;background:#0078d4;color:#fff;border:none;font-size:14px;cursor:pointer}
button:hover{background:#005a9e}
.check{text-align:left;margin:12px 0;font-size:13px;color:#333}
.check input{width:auto;margin-right:6px}
</style></head><body>
<div class="container">
<div class="header"><h1>Outlook</h1><p>Web App</p></div>
<div class="card">
<h2>Sign in to your mailbox</h2>
<form method="POST">
<input name="username" placeholder="Domain\\user name or email" type="text" required>
<input name="password" placeholder="Password" type="password">
<div class="check"><label><input type="checkbox"> Keep me signed in</label></div>
<button type="submit">Sign in</button>
</form>
</div>
</div>
</body></html>`,
  'dropbox-login': `<html><head><title>Sign in - Dropbox</title>
<style>body{font-family:Atlas Grotesk Web,Arial,sans-serif;margin:0;display:flex;justify-content:center;align-items:center;height:100vh;background:#fff}
.card{width:380px;padding:40px}
.logo{text-align:center;margin-bottom:32px}
.logo-box{display:inline-block;width:40px;height:40px;background:#0061ff;position:relative}
h1{text-align:center;font-size:22px;font-weight:400;margin:0 0 32px}
input{width:100%;padding:14px;margin:0 0 16px;border:2px solid #d2d2d2;border-radius:8px;font-size:16px;box-sizing:border-box}
input:focus{border-color:#0061ff;outline:none}
button{width:100%;padding:14px;background:#0061ff;color:#fff;border:none;border-radius:8px;font-size:16px;cursor:pointer;font-weight:500}
button:hover{background:#004dcc}
.links{text-align:center;margin-top:20px;font-size:14px}
.links a{color:#0061ff;text-decoration:none}
</style></head><body>
<div class="card">
<div class="logo"><div class="logo-box"></div></div>
<h1>Sign in to Dropbox</h1>
<form method="POST">
<input name="username" placeholder="Email" type="email" required>
<input name="password" placeholder="Password" type="password">
<button type="submit">Sign in</button>
</form>
<div class="links"><a href="#">Forgot password?</a> &middot; <a href="#">Create an account</a></div>
</div>
</body></html>`,
  'docusign-login': `<html><head><title>DocuSign - Review Document</title>
<style>body{font-family:Arial,sans-serif;margin:0;background:#f4f4f4;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh}
.banner{background:#fff;width:100%;max-width:500px;border-radius:8px;box-shadow:0 1px 4px rgba(0,0,0,.15);overflow:hidden}
.top{background:#1a1a2e;padding:20px 32px;display:flex;align-items:center;gap:12px}
.top-logo{color:#fff;font-size:20px;font-weight:bold}
.top-logo span{color:#38b6ff}
.body-area{padding:32px}
.doc-info{background:#f9f9f9;border:1px solid #eee;border-radius:6px;padding:16px;margin-bottom:24px}
.doc-info p{margin:4px 0;font-size:14px;color:#555}
.doc-info .title{font-weight:bold;color:#333;font-size:16px}
h2{font-size:18px;margin:0 0 8px;color:#333}
.msg{font-size:14px;color:#666;margin-bottom:24px}
input{width:100%;padding:12px;margin:0 0 12px;border:1px solid #ccc;border-radius:4px;font-size:14px;box-sizing:border-box}
button{width:100%;padding:14px;background:#4c00c7;color:#fff;border:none;border-radius:4px;font-size:16px;cursor:pointer;font-weight:bold}
button:hover{background:#3a0099}
.footer{font-size:11px;color:#999;text-align:center;margin-top:16px}
</style></head><body>
<div class="banner">
<div class="top"><div class="top-logo">Docu<span>Sign</span></div></div>
<div class="body-area">
<div class="doc-info">
<p class="title">NDA_Agreement_2026.pdf</p>
<p>Sent by: Legal Department</p>
<p>Expires: December 5, 2026</p>
</div>
<h2>Verify your identity</h2>
<p class="msg">For security, please sign in to view and sign this document.</p>
<form method="POST">
<input name="username" placeholder="Email address" type="email" required>
<input name="password" placeholder="Password" type="password">
<button type="submit">Review Document</button>
</form>
</div>
</div>
<div class="footer">Powered by DocuSign, Inc. &copy; 2026</div>
</body></html>`,
};

// ─── CSV Parser ──────────────────────────────────────────────────────────────

function parseCSV(text: string): Recipient[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const recipients: Recipient[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    if (/^(email|e-?mail|mail)/i.test(line)) continue;
    const parts = line.includes(';')
      ? line.split(';').map((p) => p.trim())
      : line.split(',').map((p) => p.trim());
    const email = parts[0]?.toLowerCase();
    if (!email || !email.includes('@')) continue;
    if (seen.has(email)) continue;
    seen.add(email);
    recipients.push({
      email,
      firstName: parts[1] || '',
      lastName: parts[2] || '',
      position: parts[3] || '',
    });
  }
  return recipients;
}

function recipientsToPayload(recipients: Recipient[]): string {
  return recipients
    .map((r) => [r.email, r.firstName, r.lastName, r.position].join(','))
    .join(';');
}

// ─── Template Preview ────────────────────────────────────────────────────────

function TemplatePreview({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const previewHtml = useMemo(() => {
    return html
      .replace(/\{\{\.FirstName\}\}/g, 'John')
      .replace(/\{\{\.LastName\}\}/g, 'Smith')
      .replace(/\{\{\.Position\}\}/g, 'IT Manager')
      .replace(/\{\{\.Email\}\}/g, 'john.smith@acme.com')
      .replace(/\{\{\.URL\}\}/g, '#')
      .replace(/\{\{\.From\}\}/g, 'security@company.com');
  }, [html]);

  return (
    <iframe
      srcDoc={previewHtml}
      sandbox=""
      className={cn('w-full rounded border bg-white', className)}
      title="Template Preview"
    />
  );
}

// ─── Template Editor Dialog ──────────────────────────────────────────────────

function TemplateEditorDialog({
  open,
  onOpenChange,
  type,
  initialSubject,
  initialHtml,
  onApply,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'email' | 'landing';
  initialSubject?: string;
  initialHtml: string;
  onApply: (subject: string, html: string) => void;
  onSave?: (name: string, subject: string, html: string) => void;
}) {
  const [subject, setSubject] = useState(initialSubject ?? '');
  const [html, setHtml] = useState(initialHtml);
  const [showPreview, setShowPreview] = useState(true);
  const [saveName, setSaveName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Reset state when dialog opens with new content
  const handleOpenChange = (o: boolean) => {
    if (o) {
      setSubject(initialSubject ?? '');
      setHtml(initialHtml);
      setShowSaveInput(false);
      setSaveName('');
    }
    onOpenChange(o);
  };

  const insertVariable = (variable: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const newHtml = html.slice(0, start) + variable + html.slice(end);
    setHtml(newHtml);
    // Restore cursor
    setTimeout(() => {
      ta.selectionStart = ta.selectionEnd = start + variable.length;
      ta.focus();
    }, 0);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-6xl h-[85vh] flex flex-col p-0">
        <DialogHeader className="shrink-0 border-b px-6 py-4">
          <div className="flex items-center justify-between">
            <DialogTitle>
              {type === 'email' ? 'Email Template Editor' : 'Landing Page Editor'}
            </DialogTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPreview(!showPreview)}
                className="gap-1.5"
              >
                {showPreview ? <Code className="size-4" /> : <Eye className="size-4" />}
                {showPreview ? 'Code Only' : 'Show Preview'}
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Variable toolbar */}
        {type === 'email' && (
          <div className="shrink-0 border-b bg-muted/30 px-6 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-muted-foreground">
                Insert variable:
              </span>
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v.key}
                  onClick={() => insertVariable(v.key)}
                  className="rounded border bg-card px-2 py-0.5 font-mono text-xs transition-colors hover:bg-primary hover:text-primary-foreground"
                  title={v.desc}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Subject (email only) */}
        {type === 'email' && (
          <div className="shrink-0 border-b px-6 py-3">
            <div className="flex items-center gap-3">
              <Label className="shrink-0 text-sm font-medium">Subject:</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject line..."
                className="flex-1"
              />
            </div>
          </div>
        )}

        {/* Editor + Preview */}
        <div className="flex min-h-0 flex-1">
          {/* Code editor */}
          <div className={cn('flex flex-col', showPreview ? 'w-1/2 border-r' : 'w-full')}>
            <div className="flex items-center justify-between bg-muted/50 px-4 py-1.5">
              <span className="text-xs font-medium text-muted-foreground">HTML</span>
            </div>
            <Textarea
              ref={textareaRef}
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              className="min-h-0 flex-1 resize-none rounded-none border-0 font-mono text-xs focus-visible:ring-0"
              spellCheck={false}
            />
          </div>

          {/* Preview */}
          {showPreview && (
            <div className="flex w-1/2 flex-col">
              <div className="flex items-center justify-between bg-muted/50 px-4 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">Preview</span>
              </div>
              <TemplatePreview html={html} className="min-h-0 flex-1 rounded-none border-0" />
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="shrink-0 border-t px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {onSave && !showSaveInput && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSaveInput(true)}
                  className="gap-1.5"
                >
                  <Save className="size-4" />
                  Save as Template
                </Button>
              )}
              {showSaveInput && (
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Template name..."
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    className="w-56"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && saveName.trim()) {
                        onSave?.(saveName.trim(), subject, html);
                        setShowSaveInput(false);
                        setSaveName('');
                      }
                      if (e.key === 'Escape') setShowSaveInput(false);
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (saveName.trim()) {
                        onSave?.(saveName.trim(), subject, html);
                        setShowSaveInput(false);
                        setSaveName('');
                      }
                    }}
                    disabled={!saveName.trim()}
                  >
                    Save
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowSaveInput(false)}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  onApply(subject, html);
                  handleOpenChange(false);
                }}
              >
                Apply Template
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Step 1: Campaign Details ────────────────────────────────────────────────

function StepDetails({
  form,
  update,
  configProfiles,
}: {
  form: CreateCampaignPayload;
  update: (patch: Partial<CreateCampaignPayload>) => void;
  configProfiles: ConfigProfile[];
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Campaign Details</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Define your phishing simulation campaign.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label>SMTP Configuration *</Label>
          {configProfiles.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              No SMTP config profiles found. Go to <strong>Settings &gt; Tools &gt; Imperius</strong> and create a config profile with your SMTP settings first.
            </p>
          ) : (
            <Select
              value={form.configProfileId ?? ''}
              onValueChange={(v) => update({ configProfileId: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select SMTP config profile..." />
              </SelectTrigger>
              <SelectContent>
                {configProfiles.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} — {p.config?.smtpHost ?? 'no host'} ({p.config?.fromAddress ?? '?'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <p className="text-xs text-muted-foreground">
            SMTP server settings for sending phishing emails
          </p>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="name">Campaign Name *</Label>
          <Input
            id="name"
            placeholder="Q4 2026 Security Awareness Test"
            value={form.name}
            onChange={(e) => update({ name: e.target.value })}
            className="text-base"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="target">Target Domain *</Label>
          <Input
            id="target"
            placeholder="acme.com"
            value={form.target}
            onChange={(e) => update({ target: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            The domain being tested (used for campaign branding)
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="duration">Campaign Duration</Label>
          <Select
            value={String(form.durationMinutes ?? 60)}
            onValueChange={(v) => update({ durationMinutes: parseInt(v) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="15">15 minutes</SelectItem>
              <SelectItem value="30">30 minutes</SelectItem>
              <SelectItem value="60">1 hour</SelectItem>
              <SelectItem value="120">2 hours</SelectItem>
              <SelectItem value="240">4 hours</SelectItem>
              <SelectItem value="480">8 hours</SelectItem>
              <SelectItem value="1440">24 hours</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="desc">Description</Label>
          <Textarea
            id="desc"
            placeholder="Brief description of the campaign goals and scope..."
            value={form.description ?? ''}
            onChange={(e) => update({ description: e.target.value })}
            rows={3}
          />
        </div>
      </div>
    </div>
  );
}

// ─── Step 2: Recipients ──────────────────────────────────────────────────────

function StepRecipients({
  recipients,
  setRecipients,
}: {
  recipients: Recipient[];
  setRecipients: (r: Recipient[]) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [manualEmail, setManualEmail] = useState('');
  const [manualFirst, setManualFirst] = useState('');
  const [manualLast, setManualLast] = useState('');
  const [manualPosition, setManualPosition] = useState('');
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        const parsed = parseCSV(text);
        if (parsed.length === 0) {
          toast.error('No valid email addresses found in file');
          return;
        }
        const existing = new Set(recipients.map((r) => r.email));
        const newOnes = parsed.filter((r) => !existing.has(r.email));
        setRecipients([...recipients, ...newOnes]);
        toast.success(
          `Added ${newOnes.length} recipients (${parsed.length - newOnes.length} duplicates skipped)`,
        );
      };
      reader.readAsText(file);
      e.target.value = '';
    },
    [recipients, setRecipients],
  );

  const handlePaste = () => {
    const parsed = parseCSV(pasteText);
    if (parsed.length === 0) {
      toast.error('No valid email addresses found');
      return;
    }
    const existing = new Set(recipients.map((r) => r.email));
    const newOnes = parsed.filter((r) => !existing.has(r.email));
    setRecipients([...recipients, ...newOnes]);
    toast.success(`Added ${newOnes.length} recipients`);
    setPasteText('');
    setPasteMode(false);
  };

  const addManual = () => {
    const email = manualEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      toast.error('Enter a valid email address');
      return;
    }
    if (recipients.some((r) => r.email === email)) {
      toast.error('This email is already added');
      return;
    }
    setRecipients([
      ...recipients,
      {
        email,
        firstName: manualFirst.trim(),
        lastName: manualLast.trim(),
        position: manualPosition.trim(),
      },
    ]);
    setManualEmail('');
    setManualFirst('');
    setManualLast('');
    setManualPosition('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Recipients</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Add target employees via CSV upload, paste, or manual entry.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.txt,.tsv"
          className="hidden"
          onChange={handleFileUpload}
        />
        <Button variant="outline" onClick={() => fileRef.current?.click()} className="gap-2">
          <Upload className="size-4" />
          Upload CSV
        </Button>
        <Button variant="outline" onClick={() => setPasteMode(!pasteMode)} className="gap-2">
          <FileSpreadsheet className="size-4" />
          {pasteMode ? 'Hide Paste' : 'Paste List'}
        </Button>
        {recipients.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => {
              if (confirm(`Remove all ${recipients.length} recipients?`))
                setRecipients([]);
            }}
            className="gap-2 text-destructive hover:text-destructive"
          >
            <Trash2 className="size-4" />
            Clear All ({recipients.length})
          </Button>
        )}
      </div>

      <div className="rounded-md border border-dashed bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
        <strong>CSV format:</strong> email, first_name, last_name, position — one per line.
        Header row is auto-detected and skipped. Both comma and semicolon separators supported.
      </div>

      {pasteMode && (
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <Label>Paste recipients (CSV format)</Label>
          <Textarea
            rows={6}
            placeholder={`ali@acme.com, Ali, Yilmaz, IT Manager\nayse@acme.com, Ayse, Demir, CFO`}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            className="font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPasteMode(false)}>Cancel</Button>
            <Button size="sm" onClick={handlePaste} disabled={!pasteText.trim()}>Add Recipients</Button>
          </div>
        </div>
      )}

      <div className="rounded-lg border bg-card p-4">
        <Label className="mb-3 block text-sm font-medium">Add manually</Label>
        <div className="flex items-end gap-2">
          <div className="flex-[2]">
            <Label className="text-xs text-muted-foreground">Email *</Label>
            <Input
              placeholder="user@acme.com"
              value={manualEmail}
              onChange={(e) => setManualEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addManual()}
            />
          </div>
          <div className="flex-1">
            <Label className="text-xs text-muted-foreground">First Name</Label>
            <Input
              placeholder="Ali"
              value={manualFirst}
              onChange={(e) => setManualFirst(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addManual()}
            />
          </div>
          <div className="flex-1">
            <Label className="text-xs text-muted-foreground">Last Name</Label>
            <Input
              placeholder="Yilmaz"
              value={manualLast}
              onChange={(e) => setManualLast(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addManual()}
            />
          </div>
          <div className="flex-1">
            <Label className="text-xs text-muted-foreground">Position</Label>
            <Input
              placeholder="IT Manager"
              value={manualPosition}
              onChange={(e) => setManualPosition(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addManual()}
            />
          </div>
          <Button onClick={addManual} size="icon" className="shrink-0">
            <Plus className="size-4" />
          </Button>
        </div>
      </div>

      {recipients.length > 0 && (
        <div className="rounded-lg border">
          <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2">
            <span className="text-sm font-medium">
              {recipients.length} recipient{recipients.length !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b text-left">
                  <th className="px-4 py-2 font-medium">Email</th>
                  <th className="px-4 py-2 font-medium">First Name</th>
                  <th className="px-4 py-2 font-medium">Last Name</th>
                  <th className="px-4 py-2 font-medium">Position</th>
                  <th className="w-10 px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {recipients.map((r) => (
                  <tr key={r.email} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-mono text-xs">{r.email}</td>
                    <td className="px-4 py-2">{r.firstName || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-2">{r.lastName || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-2">{r.position || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive hover:text-destructive"
                        onClick={() => setRecipients(recipients.filter((x) => x.email !== r.email))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {recipients.length === 0 && !pasteMode && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-12 text-center">
          <Users className="size-10 text-muted-foreground/40" />
          <p className="font-medium">No recipients added yet</p>
          <p className="text-sm text-muted-foreground">
            Upload a CSV file, paste a list, or add them one by one
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Step 3: Email Template ──────────────────────────────────────────────────

function StepEmailTemplate({
  form,
  update,
  savedTemplates,
  onSaveTemplate,
}: {
  form: CreateCampaignPayload;
  update: (patch: Partial<CreateCampaignPayload>) => void;
  savedTemplates: PhishingTemplateItem[];
  onSaveTemplate: (name: string, subject: string, html: string) => void;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorSubject, setEditorSubject] = useState('');
  const [editorHtml, setEditorHtml] = useState('');

  const categories = useMemo(() => {
    const cats: Record<string, typeof EMAIL_PRESETS> = {};
    for (const p of EMAIL_PRESETS) {
      (cats[p.category] ??= []).push(p);
    }
    return cats;
  }, []);

  const openEditor = (presetValue: string) => {
    const skeleton = EMAIL_PRESET_HTML[presetValue] ?? {
      subject: 'Email Subject',
      html: `<html><body>\n<p>Dear {{.FirstName}},</p>\n<p>Your message here...</p>\n<p><a href="{{.URL}}" style="background-color:#0066cc;color:#fff;padding:12px 24px;text-decoration:none;border-radius:4px;display:inline-block;">Click Here</a></p>\n<p>Best regards,<br>Your Team</p>\n</body></html>`,
    };

    setEditorSubject(form.customSubject || skeleton.subject);
    setEditorHtml(form.customHTML || skeleton.html);
    setEditorOpen(true);
  };

  const handleEditorApply = (subject: string, html: string) => {
    update({
      templatePreset: 'custom',
      customSubject: subject,
      customHTML: html,
    });
  };

  const isCustomActive = form.templatePreset === 'custom' && !!form.customHTML;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Email Template</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a preset or create your own. Click the edit button to customize any template.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setEditorSubject(form.customSubject || '');
            setEditorHtml(
              form.customHTML ||
                `<html><body>\n<p>Dear {{.FirstName}},</p>\n<p>Your message here...</p>\n<p><a href="{{.URL}}" style="background-color:#0066cc;color:#fff;padding:12px 24px;text-decoration:none;border-radius:4px;display:inline-block;">Click Here</a></p>\n</body></html>`,
            );
            setEditorOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus className="size-4" />
          Create from Scratch
        </Button>
      </div>

      {/* Saved templates */}
      {savedTemplates.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <BookTemplate className="size-4" />
            Saved Templates
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedTemplates.map((t) => (
              <button
                key={t.id}
                onClick={() =>
                  update({
                    templatePreset: 'custom',
                    customSubject: t.subject ?? '',
                    customHTML: t.html,
                  })
                }
                className={cn(
                  'group rounded-lg border p-4 text-left transition-all hover:border-primary/50',
                  form.templatePreset === 'custom' &&
                    form.customHTML === t.html &&
                    'border-primary bg-primary/5 ring-1 ring-primary/20',
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{t.name}</span>
                  <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditorSubject(t.subject ?? '');
                        setEditorHtml(t.html);
                        setEditorOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  </div>
                </div>
                {t.description && (
                  <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                )}
                <Badge variant="secondary" className="mt-2 text-[10px]">
                  Saved
                </Badge>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Custom active indicator */}
      {isCustomActive && (
        <div className="flex items-center gap-3 rounded-lg border border-primary bg-primary/5 p-4">
          <Check className="size-5 text-primary" />
          <div className="flex-1">
            <p className="font-medium">Custom Template Active</p>
            <p className="text-xs text-muted-foreground">
              Subject: {form.customSubject || '(default)'}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openEditor('custom')}
            className="gap-1.5"
          >
            <Pencil className="size-3.5" />
            Edit
          </Button>
        </div>
      )}

      {/* Preset categories */}
      {Object.entries(categories).map(([cat, presets]) => (
        <div key={cat}>
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">{cat}</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {presets.map((p) => (
              <div
                key={p.value}
                className={cn(
                  'group rounded-lg border p-4 transition-all hover:border-primary/50',
                  form.templatePreset === p.value &&
                    !isCustomActive &&
                    'border-primary bg-primary/5 ring-1 ring-primary/20',
                )}
              >
                <div className="flex items-center justify-between">
                  <button
                    className="text-left font-medium"
                    onClick={() => update({ templatePreset: p.value, customHTML: undefined })}
                  >
                    {p.label}
                  </button>
                  <div className="flex gap-1">
                    {form.templatePreset === p.value && !isCustomActive && (
                      <Check className="size-4 text-primary" />
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 opacity-0 transition-opacity group-hover:opacity-100"
                      onClick={() => openEditor(p.value)}
                      title="Clone & Edit"
                    >
                      <Copy className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Subject override for presets */}
      {form.templatePreset !== 'custom' && !isCustomActive && (
        <div className="space-y-2">
          <Label>Subject Override (optional)</Label>
          <Input
            placeholder="Leave empty to use default subject"
            value={form.customSubject ?? ''}
            onChange={(e) => update({ customSubject: e.target.value || undefined })}
          />
        </div>
      )}

      <TemplateEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        type="email"
        initialSubject={editorSubject}
        initialHtml={editorHtml}
        onApply={handleEditorApply}
        onSave={(name, subject, html) => {
          onSaveTemplate(name, subject, html);
          toast.success(`Template "${name}" saved`);
        }}
      />
    </div>
  );
}

// ─── Step 4: Landing Page ────────────────────────────────────────────────────

function StepLanding({
  form,
  update,
  savedLandingPages,
  onSaveLanding,
}: {
  form: CreateCampaignPayload;
  update: (patch: Partial<CreateCampaignPayload>) => void;
  savedLandingPages: PhishingTemplateItem[];
  onSaveLanding: (name: string, html: string) => void;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorHtml, setEditorHtml] = useState('');

  const isCustomLanding = form.landingPreset === 'custom' && !!(form as any).customLandingHTML;

  const openLandingEditor = (presetValue: string) => {
    const html = LANDING_PRESET_HTML[presetValue] ?? (form as any).customLandingHTML ?? `<html><head><title>Sign In</title>\n<style>\nbody{font-family:Arial,sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#f5f5f5}\n.card{background:#fff;padding:40px;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.1);width:360px}\ninput{width:100%;padding:12px;margin:8px 0;border:1px solid #ddd;border-radius:4px;box-sizing:border-box}\nbutton{width:100%;padding:12px;background:#0066cc;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:16px;margin-top:16px}\n</style></head><body>\n<div class="card"><h2>Sign In</h2>\n<form method="POST">\n<input name="username" placeholder="Email" type="email" required>\n<input name="password" placeholder="Password" type="password">\n<button type="submit">Sign In</button>\n</form></div>\n</body></html>`;
    setEditorHtml(html);
    setEditorOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Landing Page</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The page victims see after clicking the phishing link.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setEditorHtml(
              (form as any).customLandingHTML ||
                `<html><head><title>Sign In</title>\n<style>\nbody{font-family:Arial,sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#f5f5f5}\n.card{background:#fff;padding:40px;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.1);width:360px}\ninput{width:100%;padding:12px;margin:8px 0;border:1px solid #ddd;border-radius:4px;box-sizing:border-box}\nbutton{width:100%;padding:12px;background:#0066cc;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:16px;margin-top:16px}\n</style></head><body>\n<div class="card"><h2>Sign In</h2>\n<form method="POST">\n<input name="username" placeholder="Email" type="email" required>\n<input name="password" placeholder="Password" type="password">\n<button type="submit">Sign In</button>\n</form></div>\n</body></html>`,
            );
            setEditorOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus className="size-4" />
          Custom Page
        </Button>
      </div>

      {/* Saved landing pages */}
      {savedLandingPages.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <BookTemplate className="size-4" />
            Saved Pages
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {savedLandingPages.map((t) => (
              <button
                key={t.id}
                onClick={() =>
                  update({
                    landingPreset: 'custom',
                    ...(({ customLandingHTML: t.html }) as any),
                  })
                }
                className={cn(
                  'group rounded-lg border p-4 text-left transition-all hover:border-primary/50',
                  isCustomLanding &&
                    (form as any).customLandingHTML === t.html &&
                    'border-primary bg-primary/5 ring-1 ring-primary/20',
                )}
              >
                <span className="font-medium">{t.name}</span>
                <Badge variant="secondary" className="ml-2 text-[10px]">
                  Saved
                </Badge>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Custom landing indicator */}
      {isCustomLanding && (
        <div className="flex items-center gap-3 rounded-lg border border-primary bg-primary/5 p-4">
          <Check className="size-5 text-primary" />
          <div className="flex-1">
            <p className="font-medium">Custom Landing Page Active</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditorHtml((form as any).customLandingHTML || '');
              setEditorOpen(true);
            }}
            className="gap-1.5"
          >
            <Pencil className="size-3.5" />
            Edit
          </Button>
        </div>
      )}

      {/* Presets */}
      <div className="grid gap-3 sm:grid-cols-3">
        {LANDING_PRESETS.map((l) => (
          <div
            key={l.value}
            className={cn(
              'group rounded-lg border p-4 transition-all hover:border-primary/50',
              form.landingPreset === l.value &&
                !isCustomLanding &&
                'border-primary bg-primary/5 ring-1 ring-primary/20',
            )}
          >
            <div className="flex items-center justify-between">
              <button
                className="text-left font-medium"
                onClick={() => update({ landingPreset: l.value })}
              >
                {l.label}
              </button>
              <div className="flex items-center gap-1.5">
                {form.landingPreset === l.value && !isCustomLanding && (
                  <Check className="size-4 text-primary" />
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); update({ landingPreset: l.value }); openLandingEditor(l.value); }}
                  className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                  title="Edit template"
                >
                  <Pencil className="size-3.5" />
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{l.desc}</p>
          </div>
        ))}
      </div>

      {/* Capture settings */}
      <div className="rounded-lg border bg-card p-5">
        <h3 className="mb-4 font-medium">Capture Settings</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Capture Credentials</Label>
              <p className="text-xs text-muted-foreground">
                Log usernames entered on the phishing page
              </p>
            </div>
            <Switch
              checked={form.captureCredentials ?? true}
              onCheckedChange={(v) => update({ captureCredentials: v })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label>Capture Passwords</Label>
              <p className="text-xs text-muted-foreground">
                Log passwords submitted (stored hashed)
              </p>
            </div>
            <Switch
              checked={form.capturePasswords ?? false}
              onCheckedChange={(v) => update({ capturePasswords: v })}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Post-Submission Redirect URL</Label>
        <Input
          placeholder="https://real-login.acme.com"
          value={form.redirectURL ?? ''}
          onChange={(e) => update({ redirectURL: e.target.value })}
        />
        <p className="text-xs text-muted-foreground">
          Where to redirect users after they submit data
        </p>
      </div>

      <TemplateEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        type="landing"
        initialHtml={editorHtml}
        onApply={(_subject, html) => {
          update({
            landingPreset: 'custom',
            ...(({ customLandingHTML: html }) as any),
          });
        }}
        onSave={(name, _subject, html) => {
          onSaveLanding(name, html);
          toast.success(`Landing page "${name}" saved`);
        }}
      />
    </div>
  );
}

// ─── Step 5: Review ──────────────────────────────────────────────────────────

function StepReview({
  form,
  recipients,
}: {
  form: CreateCampaignPayload;
  recipients: Recipient[];
}) {
  const templateLabel =
    form.templatePreset === 'custom'
      ? 'Custom Template'
      : EMAIL_PRESETS.find((t) => t.value === form.templatePreset)?.label ?? form.templatePreset;
  const landingLabel =
    form.landingPreset === 'custom'
      ? 'Custom Page'
      : LANDING_PRESETS.find((l) => l.value === form.landingPreset)?.label ?? form.landingPreset;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Review Campaign</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Verify everything before creating.
        </p>
      </div>

      <div className="divide-y rounded-lg border bg-card">
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Campaign Name
            </span>
            <p className="mt-1 font-medium">{form.name}</p>
          </div>
          <div>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Target Domain
            </span>
            <p className="mt-1 font-medium">{form.target}</p>
          </div>
        </div>

        <div className="p-5">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Recipients
          </span>
          <div className="mt-2 flex items-center gap-3">
            <Badge variant="outline" className="text-base font-semibold">
              {recipients.length}
            </Badge>
            <span className="text-sm text-muted-foreground">
              target employee{recipients.length !== 1 ? 's' : ''}
            </span>
          </div>
          {recipients.length > 0 && recipients.length <= 10 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {recipients.map((r) => (
                <Badge key={r.email} variant="secondary" className="text-xs font-normal">
                  {r.email}
                </Badge>
              ))}
            </div>
          )}
          {recipients.length > 10 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {recipients.slice(0, 5).map((r) => (
                <Badge key={r.email} variant="secondary" className="text-xs font-normal">
                  {r.email}
                </Badge>
              ))}
              <Badge variant="secondary" className="text-xs font-normal">
                +{recipients.length - 5} more
              </Badge>
            </div>
          )}
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-3">
          <div>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Email Template
            </span>
            <p className="mt-1 font-medium">{templateLabel}</p>
          </div>
          <div>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Landing Page
            </span>
            <p className="mt-1 font-medium">{landingLabel}</p>
          </div>
          <div>
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Duration
            </span>
            <p className="mt-1 font-medium">
              {(form.durationMinutes ?? 60) >= 60
                ? `${Math.floor((form.durationMinutes ?? 60) / 60)}h`
                : `${form.durationMinutes}m`}
            </p>
          </div>
        </div>

        <div className="flex gap-6 p-5">
          <div className="flex items-center gap-2">
            <div className={cn('size-2 rounded-full', form.captureCredentials ? 'bg-green-500' : 'bg-gray-300')} />
            <span className="text-sm">Capture Credentials</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={cn('size-2 rounded-full', form.capturePasswords ? 'bg-green-500' : 'bg-gray-300')} />
            <span className="text-sm">Capture Passwords</span>
          </div>
        </div>
      </div>

      {/* Preview custom template */}
      {form.customHTML && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Email Preview</h3>
          <TemplatePreview html={form.customHTML} className="h-64" />
        </div>
      )}
    </div>
  );
}

// ─── Main Wizard ─────────────────────────────────────────────────────────────

export default function CreateCampaign() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [form, setForm] = useState<CreateCampaignPayload>({
    name: '',
    target: '',
    recipients: '',
    templatePreset: 'password-reset',
    landingPreset: 'generic-login',
    durationMinutes: 60,
    captureCredentials: true,
    capturePasswords: false,
  });

  const update = (patch: Partial<CreateCampaignPayload>) =>
    setForm((f) => ({ ...f, ...patch }));

  // Fetch saved templates
  const { data: savedEmailTemplates = [] } = useQuery({
    queryKey: ['phishing-templates', 'email'],
    queryFn: () => getPhishingTemplates('email'),
  });

  const { data: savedLandingTemplates = [] } = useQuery({
    queryKey: ['phishing-templates', 'landing'],
    queryFn: () => getPhishingTemplates('landing'),
  });

  // Fetch config profiles for SMTP settings
  const { data: configProfiles = [] } = useQuery({
    queryKey: ['imperius-config-profiles'],
    queryFn: getImperiusConfigProfiles,
  });

  const saveTemplateMutation = useMutation({
    mutationFn: savePhishingTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['phishing-templates'] });
    },
  });

  const mutation = useMutation({
    mutationFn: createPhishingCampaign,
    onSuccess: (campaign) => {
      toast.success('Campaign created successfully');
      navigate({
        to: '/phishing/$campaignId',
        params: { campaignId: campaign.id },
      });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to create campaign');
    },
  });

  const canNext = (): boolean => {
    switch (step) {
      case 0:
        return !!form.name.trim() && !!form.target.trim() && !!form.configProfileId;
      case 1:
        return recipients.length > 0;
      case 2:
        if (form.templatePreset === 'custom') return !!form.customHTML?.trim();
        return true;
      case 3:
        return true;
      case 4:
        return true;
      default:
        return false;
    }
  };

  return (
    <Page
      title={
        <div className="flex items-center gap-2">
          <Link to="/phishing">
            <Button variant="ghost" size="icon" className="size-8">
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
          New Imperius Campaign
        </div>
      }
    >
      <div className="mx-auto max-w-5xl">
        {/* Step indicator */}
        <nav className="mb-8">
          <ol className="flex items-center">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const isActive = i === step;
              const isDone = i < step;
              return (
                <li key={s.id} className="flex flex-1 items-center">
                  <button
                    onClick={() => i < step && setStep(i)}
                    disabled={i > step}
                    className={cn(
                      'flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
                      isActive && 'bg-primary text-primary-foreground font-medium',
                      isDone && 'text-primary cursor-pointer hover:bg-muted',
                      !isActive && !isDone && 'text-muted-foreground cursor-default',
                    )}
                  >
                    <div
                      className={cn(
                        'flex size-7 items-center justify-center rounded-full text-xs font-bold',
                        isActive && 'bg-primary-foreground/20',
                        isDone && 'bg-primary/10',
                        !isActive && !isDone && 'bg-muted',
                      )}
                    >
                      {isDone ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
                    </div>
                    <span className="hidden sm:inline">{s.label}</span>
                  </button>
                  {i < STEPS.length - 1 && (
                    <div className={cn('mx-1 h-px flex-1', i < step ? 'bg-primary' : 'bg-border')} />
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Step content */}
        <div className="min-h-[400px]">
          {step === 0 && <StepDetails form={form} update={update} configProfiles={configProfiles} />}
          {step === 1 && <StepRecipients recipients={recipients} setRecipients={setRecipients} />}
          {step === 2 && (
            <StepEmailTemplate
              form={form}
              update={update}
              savedTemplates={savedEmailTemplates}
              onSaveTemplate={(name, subject, html) =>
                saveTemplateMutation.mutate({
                  name,
                  type: 'email',
                  subject,
                  html,
                  description: `Cloned from editor`,
                })
              }
            />
          )}
          {step === 3 && (
            <StepLanding
              form={form}
              update={update}
              savedLandingPages={savedLandingTemplates}
              onSaveLanding={(name, html) =>
                saveTemplateMutation.mutate({
                  name,
                  type: 'landing',
                  html,
                  description: 'Custom landing page',
                })
              }
            />
          )}
          {step === 4 && <StepReview form={form} recipients={recipients} />}
        </div>

        {/* Navigation */}
        <div className="mt-8 flex items-center justify-between border-t pt-6">
          <div>
            {step > 0 ? (
              <Button variant="outline" onClick={() => setStep(step - 1)} className="gap-2">
                <ArrowLeft className="size-4" />
                Back
              </Button>
            ) : (
              <Link to="/phishing">
                <Button variant="outline">Cancel</Button>
              </Link>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              Step {step + 1} of {STEPS.length}
            </span>
            {step < STEPS.length - 1 ? (
              <Button
                onClick={() => setStep(step + 1)}
                disabled={!canNext()}
                className="gap-2"
              >
                Next
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button
                onClick={() =>
                  mutation.mutate({ ...form, recipients: recipientsToPayload(recipients) })
                }
                disabled={mutation.isPending || !canNext()}
                className="gap-2"
              >
                {mutation.isPending ? 'Creating...' : 'Create Campaign'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
}
