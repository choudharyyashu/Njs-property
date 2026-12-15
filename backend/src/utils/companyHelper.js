/**
 * Resolve an existing Company record by name (supporting optional "Name (Branch)" display format)
 * or create a new ACTIVE AGENCY Company record when an admin manually enters a company name.
 * Returns null if rawName is empty/whitespace.
 */
export async function resolveOrCreateAgencyCompany(tx, rawName, contactInfo = {}) {
  const trimmed = rawName === null || rawName === undefined ? '' : String(rawName).trim();
  if (!trimmed) return null;

  const branchMatch = trimmed.match(/^(.+?)\s*\(([^)]+)\)$/);
  const baseName = branchMatch ? branchMatch[1].trim() : trimmed;
  const branchName = branchMatch ? branchMatch[2].trim() : null;

  let existing = null;
  if (branchName) {
    existing = await tx.company.findFirst({
      where: { name: baseName, branchName },
      orderBy: { id: 'asc' },
    });
  }
  if (!existing) {
    existing = await tx.company.findFirst({
      where: { name: trimmed },
      orderBy: { id: 'asc' },
    });
  }
  if (!existing && branchName) {
    existing = await tx.company.findFirst({
      where: { name: baseName },
      orderBy: { id: 'asc' },
    });
  }

  if (existing) {
    return existing.id;
  }

  const created = await tx.company.create({
    data: {
      name: baseName || trimmed,
      branchName: branchName || null,
      type: 'AGENCY',
      status: 'ACTIVE',
      contactName: contactInfo.name ? String(contactInfo.name).trim() || null : null,
      contactPhone: contactInfo.phone ? String(contactInfo.phone).trim() || null : null,
      contactEmail: contactInfo.email ? String(contactInfo.email).trim() || null : null,
    },
  });

  return created.id;
}
