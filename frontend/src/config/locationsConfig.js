/**
 * Regional Location Pages Configuration (P28 SEO)
 * [FOR CLIENT REVIEW] — Unique local surveying copy per coverage region.
 */

export const locationsConfig = [
  {
    slug: 'london',
    name: 'London',
    title: 'Property Surveys in London (Ealing, Hillingdon, Barnet & Ilford)',
    metaDescription:
      'RICS-aligned Homebuyer Level 2, Building Survey Level 3, Snagging, Valuation, and Damp Surveys across London including Ealing, Hillingdon, Barnet, and Ilford.',
    heroHeadline: 'Property Surveys Across Greater London',
    heroSummary:
      'From Victorian terraces in Ealing and Barnet to purpose-built apartments in Ilford and suburban homes in Hillingdon, our surveyors inspect London residential stock with local construction insight.',
    towns: ['Ealing', 'Hillingdon', 'Barnet', 'Ilford', 'Westminster', 'Richmond', 'Wandsworth', 'Camden'],
    localHousingContext:
      'London properties span Georgian and Victorian solid-wall masonry, inter-war semi-detached homes, loft conversions, basement extensions, and modern high-density developments. Understanding London clay subsoils, party wall alterations, and leasehold building fabric is essential before exchange.',
    recommendedSurveys: [
      { name: 'Homebuyer Survey — Level 2', path: '/services/homebuyer-survey-level-2', note: 'Ideal for conventional post-1930 houses and purpose-built flats.' },
      { name: 'Building Survey — Level 3', path: '/services/building-survey-level-3', note: 'Recommended for Victorian/Edwardian terraces, altered homes, and basement or loft conversions.' },
      { name: 'Specialist Damp Survey', path: '/services/damp-survey', note: 'Calibrated moisture diagnostics for solid-wall period homes and basement flats.' },
    ],
  },
  {
    slug: 'surrey',
    name: 'Surrey',
    title: 'Property Surveys in Surrey (Guildford, Woking, Epsom & Weybridge)',
    metaDescription:
      'Level 2 Homebuyer Surveys, Level 3 Building Surveys, Red Book Valuations, and Damp Surveys across Surrey including Guildford, Woking, Epsom, and Weybridge.',
    heroHeadline: 'Property Surveys Across Surrey',
    heroSummary:
      'Detailed residential surveys and valuations across Guildford, Woking, Epsom, Weybridge, Esher, and Reigate — tailored to Surrey detached homes, commuter-belt stock, and rural cottages.',
    towns: ['Guildford', 'Woking', 'Epsom', 'Weybridge', 'Esher', 'Farnham', 'Reigate', 'Godalming'],
    localHousingContext:
      'Surrey features substantial detached family homes, 1930s suburban estates, and older timber-framed or solid-brick village properties. Shrinkable clay soils and mature tree proximity make careful movement and drainage checks particularly valuable.',
    recommendedSurveys: [
      { name: 'Building Survey — Level 3', path: '/services/building-survey-level-3', note: 'Comprehensive structural inspection for larger detached, extended, or older Surrey homes.' },
      { name: 'Homebuyer Survey — Level 2', path: '/services/homebuyer-survey-level-2', note: 'Clear traffic-light condition report for modern commuter-belt properties.' },
      { name: 'Red Book Valuation Report', path: '/services/valuation-report', note: 'Formal market valuations for probate, tax, and Help to Buy.' },
    ],
  },
  {
    slug: 'oxfordshire',
    name: 'Oxfordshire',
    title: 'Property Surveys in Oxfordshire (Oxford, Abingdon, Henley & Banbury)',
    metaDescription:
      'Building Surveys (Level 3), Homebuyer Surveys (Level 2), and Valuation Reports across Oxfordshire including Oxford, Abingdon, Banbury, and Henley-on-Thames.',
    heroHeadline: 'Property Surveys Across Oxfordshire',
    heroSummary:
      'Specialist inspections for Cotswold stone cottages, period townhouses, and modern developments across Oxford, Abingdon, Henley-on-Thames, Banbury, Bicester, and Witney.',
    towns: ['Oxford', 'Abingdon', 'Henley-on-Thames', 'Banbury', 'Bicester', 'Witney', 'Didcot'],
    localHousingContext:
      'Oxfordshire includes a high proportion of historic stone and lime-mortar buildings alongside expanding modern housing corridors in Bicester and Didcot. Non-breathable modern renders or damp repairs on period fabric require careful assessment.',
    recommendedSurveys: [
      { name: 'Building Survey — Level 3', path: '/services/building-survey-level-3', note: 'Essential for historic stone, lime-mortar, listed, and period Oxfordshire homes.' },
      { name: 'New-Build Snagging Report', path: '/services/snagging-report', note: 'Detailed handover inspection for new developments in Bicester, Didcot, and Witney.' },
      { name: 'Specialist Damp Survey', path: '/services/damp-survey', note: 'Moisture and ventilation diagnosis suited to solid-wall period properties.' },
    ],
  },
  {
    slug: 'buckinghamshire',
    name: 'Buckinghamshire',
    title: 'Property Surveys in Buckinghamshire (Iver, High Wycombe & Beaconsfield)',
    metaDescription:
      'RICS-aligned Level 2 & Level 3 property surveys, Snagging, and Valuations across Buckinghamshire including Iver, High Wycombe, Beaconsfield, and Milton Keynes.',
    heroHeadline: 'Property Surveys Across Buckinghamshire',
    heroSummary:
      'Thorough residential surveys across Iver, High Wycombe, Beaconsfield, Gerrards Cross, Amersham, Aylesbury, and Milton Keynes — covering Chiltern villages and commuter corridors.',
    towns: ['Iver', 'High Wycombe', 'Beaconsfield', 'Gerrards Cross', 'Amersham', 'Marlow', 'Aylesbury', 'Milton Keynes'],
    localHousingContext:
      'Buckinghamshire blends Chilterns brick-and-flint cottages, substantial commuter-belt homes in Iver, Beaconsfield, and Gerrards Cross, and modern estates in Milton Keynes and Aylesbury. Extended roofs, cavity wall ties, and subfloor ventilation are frequent inspection focal points.',
    recommendedSurveys: [
      { name: 'Homebuyer Survey — Level 2', path: '/services/homebuyer-survey-level-2', note: 'Suited to conventional modern houses and flats in Milton Keynes, Aylesbury, and Iver.' },
      { name: 'Building Survey — Level 3', path: '/services/building-survey-level-3', note: 'Recommended for older Chiltern properties and heavily extended homes.' },
      { name: 'New-Build Snagging Report', path: '/services/snagging-report', note: 'Independent pre-handover snagging for new-build developments.' },
    ],
  },
  {
    slug: 'berkshire',
    name: 'Berkshire',
    title: 'Property Surveys in Berkshire (Langley, Windsor, Maidenhead & Reading)',
    metaDescription:
      'Homebuyer Level 2, Building Survey Level 3, Snagging, and Valuation Reports across Berkshire including Langley, Slough, Windsor, Maidenhead, and Reading.',
    heroHeadline: 'Property Surveys Across Royal Berkshire',
    heroSummary:
      'Independent-minded residential surveying across Langley, Slough, Windsor, Maidenhead, Reading, Bracknell, and Ascot along the Thames Valley corridor.',
    towns: ['Langley', 'Slough', 'Windsor', 'Maidenhead', 'Reading', 'Bracknell', 'Wokingham', 'Ascot'],
    localHousingContext:
      'Berkshire housing ranges from Thames-side period terraces in Windsor and Maidenhead to post-war family homes in Langley and Slough, plus modern apartments in Reading and Bracknell. Ground moisture levels, roof coverings, and past extensions are key priorities.',
    recommendedSurveys: [
      { name: 'Homebuyer Survey — Level 2', path: '/services/homebuyer-survey-level-2', note: 'Popular choice for conventional family homes in Langley, Slough, and Reading.' },
      { name: 'Building Survey — Level 3', path: '/services/building-survey-level-3', note: 'In-depth structural audit for period Windsor/Maidenhead properties or altered homes.' },
      { name: 'Red Book Valuation Report', path: '/services/valuation-report', note: 'Formal valuations for shared ownership, Help to Buy, and probate.' },
    ],
  },
];

export function getLocationBySlug(slug) {
  return locationsConfig.find((loc) => loc.slug === slug) || null;
}
