import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EMAIL_STATUS_OPTIONS,
  getEmailStatusBadge,
  maskSensitiveHtmlTokens,
  sanitizeEmailPreviewHtml,
  formatLondonEmailDateTime,
  buildClientFileUrl,
  buildManualLeadPayload,
} from '../src/utils/sentEmailUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_SRC = path.resolve(__dirname, '../src');

describe('Phase 4 — Frontend Sent Email Visibility & Manual Lead Mapping', () => {
  it('1. Maps all 8 email statuses accurately and never maps BOUNCED/COMPLAINED/QUEUED/FAILED as Sent', () => {
    const expected = [
      ['SENT', 'Sent'],
      ['DELIVERED', 'Delivered'],
      ['OPENED', 'Opened'],
      ['CLICKED', 'Clicked'],
      ['QUEUED', 'Queued'],
      ['BOUNCED', 'Bounced'],
      ['COMPLAINED', 'Complained'],
      ['FAILED', 'Failed'],
    ];

    for (const [raw, label] of expected) {
      const badge = getEmailStatusBadge(raw);
      assert.equal(badge.label, label);
      assert.ok(badge.className.length > 0);
    }

    for (const bad of ['BOUNCED', 'COMPLAINED', 'QUEUED', 'FAILED']) {
      assert.notEqual(getEmailStatusBadge(bad).label, 'Sent');
    }

    assert.equal(EMAIL_STATUS_OPTIONS.length, 9);
  });

  it('2. Masks activation/reset tokens and strips unsafe scripts/handlers in HTML preview', () => {
    const rawHtml =
      '<p>Hello</p><script>alert(1)</script><img src="x" onerror="steal()"><a href="https://example.invalid/activate?token=secret.jwt.12345">Activate</a><a href="javascript:alert(2)">Bad</a>';

    const masked = maskSensitiveHtmlTokens(rawHtml);
    assert.ok(masked.includes('?token=***MASKED***'));
    assert.ok(!masked.includes('secret.jwt.12345'));

    const sanitized = sanitizeEmailPreviewHtml(rawHtml);
    assert.ok(!sanitized.toLowerCase().includes('<script'));
    assert.ok(!sanitized.toLowerCase().includes('onerror='));
    assert.ok(!sanitized.toLowerCase().includes('javascript:'));
    assert.ok(!sanitized.includes('secret.jwt.12345'));
    assert.ok(sanitized.includes('pointer-events: none !important'));
    assert.ok(sanitized.includes('<p>Hello</p>'));
  });

  it('3. Builds Lead / Client File navigation URLs and formats London timestamps cleanly', () => {
    const url = buildClientFileUrl({ leadId: 42, email: 'test@example.invalid', tab: 'emails' });
    assert.equal(url, '/admin/client-file?leadId=42&email=test%40example.invalid&tab=emails');
    assert.equal(buildClientFileUrl({}), null);

    const formatted = formatLondonEmailDateTime('2026-12-07T12:00:00Z');
    assert.ok(formatted.includes('2026'));
    assert.equal(formatLondonEmailDateTime(null), 'Unknown');
  });

  it('4. buildManualLeadPayload forwards source and opt-in sendWelcomeEmail while preserving defaults', () => {
    const lsdManual = buildManualLeadPayload({
      customerName: 'Test LSD Manual',
      customerEmail: 'test@example.invalid',
      customerPhone: '07700900111',
      property: '10 High St',
      location: 'UB8 1HE',
      enquiry: 'RICS Level 2 Home Survey',
      source: 'Local Surveyors Direct',
      estimatedValue: '£550.00',
      sendWelcomeEmail: true,
    });

    assert.equal(lsdManual.source, 'Local Surveyors Direct');
    assert.equal(lsdManual.sendWelcomeEmail, true);
    assert.equal(lsdManual.estimatedValue, 550);

    const emailInquiry = buildManualLeadPayload({
      customerName: 'Phone Client',
      customerEmail: 'test@example.invalid',
      property: '5 Park Rd',
      location: 'W5 2AA',
      source: 'Email Inquiry',
    });
    assert.equal(emailInquiry.source, 'PHONE');
    assert.equal(emailInquiry.sendWelcomeEmail, false);

    const defaultLead = buildManualLeadPayload({
      customerName: 'Default Client',
      customerEmail: 'test@example.invalid',
      property: '1 Main St',
      location: 'SW1A 1AA',
    });
    assert.equal(defaultLead.source, 'WEBSITE');
    assert.equal(defaultLead.sendWelcomeEmail, false);
  });

  it('5. UI components enforce sandboxed iframe preview, DOMPurify/sanitizer usage, API reuse, and existing permissions', () => {
    const files = [
      'components/admin/DashboardHistorySection.jsx',
      'components/admin/EmailLogsPanel.jsx',
      'components/crm/ClientProfileModal.jsx',
      'pages/admin/AdminLeadsPage.jsx',
    ];

    for (const rel of files) {
      const content = fs.readFileSync(path.join(FRONTEND_SRC, rel), 'utf8');
      assert.ok(content.includes('sandbox=""'), `${rel} must use sandbox="" iframe for email HTML preview`);
      assert.ok(content.includes('sanitizeEmailPreviewHtml'), `${rel} must sanitize preview HTML`);
      assert.ok(!content.includes('dangerouslySetInnerHTML'), `${rel} must never inject email HTML via dangerouslySetInnerHTML`);
    }

    const emailLogsPanel = fs.readFileSync(path.join(FRONTEND_SRC, 'components/admin/EmailLogsPanel.jsx'), 'utf8');
    assert.ok(emailLogsPanel.includes('adminDashboardApi.getSentLog'));
    assert.ok(emailLogsPanel.includes('adminSettingsApi.resendEmailLog'));

    const adminLeadsPage = fs.readFileSync(path.join(FRONTEND_SRC, 'pages/admin/AdminLeadsPage.jsx'), 'utf8');
    assert.ok(adminLeadsPage.includes("id: 'SentEmails'"));
    assert.ok(adminLeadsPage.includes('adminDashboardApi.getSentLog'));
    assert.ok(adminLeadsPage.includes('adminSettingsApi.resendEmailLog'));

    const clientModal = fs.readFileSync(path.join(FRONTEND_SRC, 'components/crm/ClientProfileModal.jsx'), 'utf8');
    assert.ok(clientModal.includes("user?.role === 'ADMIN'"));
    assert.ok(clientModal.includes("activeTab === 'emails'"));
  });
});
