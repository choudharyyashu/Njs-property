/**
 * Team & Surveyor Directory Configuration
 *
 * IMPORTANT: Only entries with `confirmed: true` are rendered on the public `/team` page.
 * Unconfirmed entries remain hidden until the client supplies verified names,
 * credentials, bios, and portrait images.
 */

export const teamMembers = [
  {
    id: 'natasha-shergill',
    confirmed: true,
    name: 'Natasha Shergill',
    role: 'Director & Practice Principal',
    credentials: '10+ Years Experience — Real Estate, Surveying & Legal Advisory',
    photoUrl: null,
    bio: 'Leads NJS Property Group operations, client governance, and survey quality standards across London and the Home Counties.',
  },
  {
    id: 'lead-building-surveyor',
    confirmed: false,
    name: '[Awaiting Client Confirmation — Lead Building Surveyor]',
    role: 'Senior Residential & Building Surveyor',
    credentials: '[Awaiting Verified RICS / AssocRICS Credentials]',
    photoUrl: null,
    bio: 'Undertakes Level 2 Homebuyer Surveys, Level 3 Building Surveys, and defect investigations across our core coverage areas.',
  },
  {
    id: 'valuation-specialist',
    confirmed: false,
    name: '[Awaiting Client Confirmation — Registered Valuer]',
    role: 'Residential Valuation Surveyor',
    credentials: '[Awaiting Verified RICS Registered Valuer Number]',
    photoUrl: null,
    bio: 'Prepares RICS Red Book valuations for Help to Buy, shared ownership, probate, and tax purposes.',
  },
];
