import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../src/config/db.js';
import { normalizeUkPhoneForStorage } from '../src/utils/phoneNormalizer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');

const CSV_DIRS = [
  path.join(ROOT_DIR, 'SURVEY BOOKER FILES'),
  path.join(ROOT_DIR, 'client_requirements', 'natasha2798-attachments (9)'),
  path.join(ROOT_DIR, 'client_requirements', 'natasha2798-attachments (10)'),
  path.join(ROOT_DIR, 'client requirement'),
];

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(cur);
      cur = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cur);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur !== '' || row.length > 0) {
    row.push(cur);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

function cleanVal(v) {
  const s = String(v ?? '').trim();
  if (!s || s === '-' || /^n\/a$/i.test(s) || /^none$/i.test(s) || /^null$/i.test(s)) return '';
  return s;
}

function cleanEmail(v) {
  const s = cleanVal(v).toLowerCase();
  if (!s || !s.includes('@') || s.endsWith('@historical.local')) return '';
  return s;
}

function extractUkPostcode(addr) {
  const m = String(addr || '').toUpperCase().match(/\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/);
  return m ? m[1].replace(/\s+/, ' ').trim() : '';
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSurveyBookerNote(rawNote) {
  const clean = stripHtml(rawNote);
  if (!clean) return null;
  const descMatch = clean.match(/Description:\s*(.+)$/i);
  const text = (descMatch ? descMatch[1] : clean).trim();
  if (!text) return null;
  const dateMatch = clean.match(/Date\/Time:\s*([^,]+(?:,\s*[^,]+)?),\s*Description:/i);
  const surveyorMatch = clean.match(/surveyorID:\s*([^,]+)/i);
  return {
    text,
    dateStr: dateMatch ? dateMatch[1].trim() : null,
    staff: surveyorMatch ? `SurveyBooker (${surveyorMatch[1].trim()})` : 'SurveyBooker',
  };
}

function collectAllRecords() {
  const bySurveyId = new Map();
  let filesScanned = 0;
  let rowsScanned = 0;

  for (const dir of CSV_DIRS) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.csv'));
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const raw = fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '');
      const parsed = parseCsvRows(raw);
      if (parsed.length < 2) continue;
      filesScanned += 1;
      const headers = parsed[0].map((h) => h.trim());
      const idx = (name) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());

      const iSurveyId = idx('SurveyID');
      if (iSurveyId === -1) continue;

      const iEmail = idx('Customer Email Address');
      const iBillingEmail = idx('Billing email');
      const iCorrAddr = idx('Correspondence address');
      const iName = idx('Name');
      const iAddress = idx('Address');
      const iPropVal = idx('Property value');
      const iUprn = idx('UPRN');
      const iBedrooms = idx('Bedrooms');
      const iPropType = idx('Property Type');
      const iPropLink = idx('Property Link');
      const iTenure = idx('Property Tenure');
      const iListed = idx('Listed building');
      const iAccessName = idx('Access Name');
      const iAccessNumber = idx('Access Number');
      const iAccessEmail = idx('Access Email');
      const iAccessAddress = idx('Access Address');
      const noteCols = ['Note 1', 'Note 2', 'Note 3', 'Note 4']
        .map((n) => idx(n))
        .filter((k) => k !== -1);

      for (let r = 1; r < parsed.length; r += 1) {
        const row = parsed[r];
        const sid = cleanVal(row[iSurveyId]);
        if (!sid) continue;
        rowsScanned += 1;

        const rec = bySurveyId.get(sid) || { surveyId: sid, notes: [] };
        if (iName !== -1 && !rec.name) rec.name = cleanVal(row[iName]);
        if (iEmail !== -1 && !rec.email) rec.email = cleanEmail(row[iEmail]);
        if (iBillingEmail !== -1 && !rec.email) rec.email = cleanEmail(row[iBillingEmail]);
        if (iCorrAddr !== -1 && !rec.correspondenceAddress) rec.correspondenceAddress = cleanVal(row[iCorrAddr]);
        if (iAddress !== -1 && !rec.address) rec.address = cleanVal(row[iAddress]);
        if (iPropVal !== -1 && !rec.propertyValue) {
          const num = parseFloat(String(row[iPropVal] || '').replace(/[£,\s]/g, ''));
          if (!Number.isNaN(num) && num > 0) rec.propertyValue = num;
        }
        if (iUprn !== -1 && !rec.uprn) rec.uprn = cleanVal(row[iUprn]);
        if (iBedrooms !== -1 && rec.bedrooms == null) {
          const b = parseInt(cleanVal(row[iBedrooms]), 10);
          if (!Number.isNaN(b) && b >= 0) rec.bedrooms = b;
        }
        if (iPropType !== -1 && !rec.propertyType) rec.propertyType = cleanVal(row[iPropType]);
        if (iPropLink !== -1 && !rec.propertyLink) rec.propertyLink = cleanVal(row[iPropLink]);
        if (iTenure !== -1 && !rec.tenure) rec.tenure = cleanVal(row[iTenure]);
        if (iListed !== -1 && !rec.listedBuilding) rec.listedBuilding = cleanVal(row[iListed]);
        if (iAccessName !== -1 && !rec.accessName) rec.accessName = cleanVal(row[iAccessName]);
        if (iAccessNumber !== -1 && !rec.accessNumber) {
          const num = cleanVal(row[iAccessNumber]);
          if (num) rec.accessNumber = normalizeUkPhoneForStorage(num) || num;
        }
        if (iAccessEmail !== -1 && !rec.accessEmail) rec.accessEmail = cleanEmail(row[iAccessEmail]);
        if (iAccessAddress !== -1 && !rec.accessAddress) rec.accessAddress = cleanVal(row[iAccessAddress]);

        for (const ni of noteCols) {
          const parsedNote = parseSurveyBookerNote(row[ni]);
          if (parsedNote && !rec.notes.some((x) => x.text === parsedNote.text)) {
            rec.notes.push(parsedNote);
          }
        }
        bySurveyId.set(sid, rec);
      }
    }
  }

  return { filesScanned, rowsScanned, uniqueSurveys: bySurveyId.size, bySurveyId };
}

async function runBackfill({ apply = false } = {}) {
  const { filesScanned, rowsScanned, uniqueSurveys, bySurveyId } = collectAllRecords();
  let withEmail = 0;
  let withAccessNumber = 0;
  let withNotes = 0;
  for (const r of bySurveyId.values()) {
    if (r.email) withEmail += 1;
    if (r.accessNumber) withAccessNumber += 1;
    if (r.notes.length > 0) withNotes += 1;
  }

  if (!apply) {
    console.log(JSON.stringify({ mode: 'parse-only', filesScanned, rowsScanned, uniqueSurveys, withEmail, withAccessNumber, withNotes }, null, 2));
    return;
  }

  const leads = await prisma.lead.findMany({
    where: { OR: [{ externalRef: { not: null } }, { reference: { startsWith: 'SB-' } }] },
    select: {
      id: true, externalRef: true, reference: true, clientEmail: true, clientHomeAddress: true, clientHomePostcode: true,
      propertyAddress: true, postcode: true, estimatedValue: true, uprn: true, bedrooms: true,
      propertyType: true, propertyLink: true, tenure: true, listedBuilding: true,
      estateAgentName: true, estateAgentPhone: true, estateAgentEmail: true,
    },
  });

  const jobs = await prisma.job.findMany({
    where: { OR: [{ externalRef: { not: null } }, { reference: { startsWith: 'SB-' } }] },
    select: {
      id: true, externalRef: true, reference: true, contactId: true, clientName: true, clientEmail: true, clientHomeAddress: true, clientHomePostcode: true,
      propertyAddress: true, postcode: true, uprn: true, bedrooms: true,
      propertyLink: true, tenure: true, listedBuilding: true,
      estateAgentName: true, estateAgentPhone: true, estateAgentEmail: true, accessInstructions: true,
    },
  });

  let leadsUpdated = 0;
  let jobsUpdated = 0;
  let notesInserted = 0;

  const isBlankEmail = (e) => !e || e.endsWith('@historical.local');
  const isBlankAddr = (a) => !a || /^surveybooker imported property$/i.test(a.trim()) || /^uk property$/i.test(a.trim());

  for (const l of leads) {
    const sid = cleanVal(l.externalRef) || (String(l.reference || '').startsWith('SB-') ? String(l.reference).slice(3) : '');
    const rec = bySurveyId.get(sid);
    if (!rec) continue;
    const data = {};
    if (isBlankEmail(l.clientEmail) && rec.email) data.clientEmail = rec.email;
    if (!l.clientHomeAddress && rec.correspondenceAddress) {
      data.clientHomeAddress = rec.correspondenceAddress;
      const hpc = extractUkPostcode(rec.correspondenceAddress);
      if (hpc && !l.clientHomePostcode) data.clientHomePostcode = hpc;
    }
    if (isBlankAddr(l.propertyAddress) && rec.address) {
      data.propertyAddress = rec.address;
      const pc = extractUkPostcode(rec.address);
      if (pc && (!l.postcode || l.postcode === 'N/A')) data.postcode = pc;
    }
    if (!l.estimatedValue && rec.propertyValue) data.estimatedValue = rec.propertyValue;
    if (!l.uprn && rec.uprn) data.uprn = rec.uprn;
    if (l.bedrooms == null && rec.bedrooms != null) data.bedrooms = rec.bedrooms;
    if (!l.propertyType && rec.propertyType) data.propertyType = rec.propertyType;
    if (!l.propertyLink && rec.propertyLink) data.propertyLink = rec.propertyLink;
    if (!l.tenure && rec.tenure) data.tenure = rec.tenure;
    if (!l.listedBuilding && rec.listedBuilding) data.listedBuilding = rec.listedBuilding;
    if (!l.estateAgentName && rec.accessName) data.estateAgentName = rec.accessName;
    if (!l.estateAgentPhone && rec.accessNumber) data.estateAgentPhone = rec.accessNumber;
    if (!l.estateAgentEmail && rec.accessEmail) data.estateAgentEmail = rec.accessEmail;

    if (Object.keys(data).length > 0) {
      await prisma.lead.update({ where: { id: l.id }, data });
      leadsUpdated += 1;
    }

    if (rec.notes.length > 0) {
      const existingLeadLogs = await prisma.callLog.findMany({
        where: { leadId: l.id },
        select: { summary: true },
      });
      const existingLeadSet = new Set(existingLeadLogs.map((x) => (x.summary || '').trim()));
      for (const n of rec.notes) {
        if (existingLeadSet.has(n.text)) continue;
        await prisma.callLog.create({
          data: {
            leadId: l.id,
            callerName: l.clientName || rec.name || 'SurveyBooker Note',
            direction: 'Inbound',
            summary: n.text,
            callTime: n.callTime || l.createdAt || new Date(),
          },
        }).catch(() => {});
        existingLeadSet.add(n.text);
        notesInserted += 1;
      }
    }
  }

  for (const j of jobs) {
    const sid = cleanVal(j.externalRef) || (String(j.reference || '').startsWith('SB-') ? String(j.reference).slice(3) : '');
    const rec = bySurveyId.get(sid);
    if (!rec) continue;
    const data = {};
    if (isBlankEmail(j.clientEmail) && rec.email) data.clientEmail = rec.email;
    if (!j.clientHomeAddress && rec.correspondenceAddress) {
      data.clientHomeAddress = rec.correspondenceAddress;
      const hpc = extractUkPostcode(rec.correspondenceAddress);
      if (hpc && !j.clientHomePostcode) data.clientHomePostcode = hpc;
    }
    if (isBlankAddr(j.propertyAddress) && rec.address) {
      data.propertyAddress = rec.address;
      const pc = extractUkPostcode(rec.address);
      if (pc && (!j.postcode || j.postcode === 'N/A')) data.postcode = pc;
    }
    if (!j.uprn && rec.uprn) data.uprn = rec.uprn;
    if (j.bedrooms == null && rec.bedrooms != null) data.bedrooms = rec.bedrooms;
    if (!j.propertyLink && rec.propertyLink) data.propertyLink = rec.propertyLink;
    if (!j.tenure && rec.tenure) data.tenure = rec.tenure;
    if (!j.listedBuilding && rec.listedBuilding) data.listedBuilding = rec.listedBuilding;
    if (!j.estateAgentName && rec.accessName) data.estateAgentName = rec.accessName;
    if (!j.estateAgentPhone && rec.accessNumber) data.estateAgentPhone = rec.accessNumber;
    if (!j.estateAgentEmail && rec.accessEmail) data.estateAgentEmail = rec.accessEmail;
    if (!j.accessInstructions && rec.accessAddress) data.accessInstructions = rec.accessAddress;

    if (Object.keys(data).length > 0) {
      await prisma.job.update({ where: { id: j.id }, data });
      jobsUpdated += 1;
    }

    if (data.clientEmail) {
      const existingContact = await prisma.contact.findUnique({ where: { email: data.clientEmail } }).catch(() => null);
      if (existingContact && !j.contactId) {
        await prisma.job.update({ where: { id: j.id }, data: { contactId: existingContact.id } }).catch(() => {});
      } else if (!existingContact) {
        const createdContact = await prisma.contact.create({
          data: {
            name: j.clientName || rec.name || 'SurveyBooker Client',
            email: data.clientEmail,
            type: 'CUSTOMER',
          },
        }).catch(() => null);
        if (createdContact && !j.contactId) {
          await prisma.job.update({ where: { id: j.id }, data: { contactId: createdContact.id } }).catch(() => {});
        }
      }
    }

    if (rec.notes.length > 0) {
      const existingLogs = await prisma.callLog.findMany({
        where: { jobId: j.id },
        select: { summary: true },
      });
      const existingSet = new Set(existingLogs.map((x) => (x.summary || '').trim()));
      for (const n of rec.notes) {
        if (existingSet.has(n.text)) continue;
        await prisma.callLog.create({
          data: {
            jobId: j.id,
            callerName: n.staff,
            direction: 'Inbound',
            summary: n.text,
            tags: JSON.stringify(['SurveyBooker']),
          },
        });
        existingSet.add(n.text);
        notesInserted += 1;
      }
    }
  }

  console.log(JSON.stringify({ mode: 'applied', filesScanned, rowsScanned, uniqueSurveys, leadsUpdated, jobsUpdated, notesInserted }, null, 2));
}

const apply = process.argv.includes('--apply');
runBackfill({ apply })
  .catch((err) => {
    console.error('Backfill failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
