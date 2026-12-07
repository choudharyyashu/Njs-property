import React, { useState } from 'react';
import { Check, ArrowRight } from 'lucide-react';
import { Container } from '../common/Container';
import { SectionHeading } from '../common/SectionHeading';
import { Button } from '../common/Button';

export function SurveySelector() {
  const [propertyAge, setPropertyAge] = useState('1930-1990');
  const [propertyType, setPropertyType] = useState('semi-detached');
  const [propertyCondition, setPropertyCondition] = useState('good');
  const [hasAlterations, setHasAlterations] = useState(false);
  const [isNewBuild, setIsNewBuild] = useState(false);
  const [specificConcern, setSpecificConcern] = useState('general');

  // Recommendation logic across all 6 client criteria
  const getRecommendation = () => {
    if (specificConcern === 'legal') {
      return {
        level: 'Expert Witness / Defect Report',
        serviceSlug: 'expert-witness',
        badge: 'Legal & Dispute Evidence',
        tagline: 'Recommended for boundary, workmanship, or litigation disputes',
        summary:
          'When you need formal technical evidence for a dispute or legal claim, a CPR Part 35 compliant Expert Witness instruction provides court-admissible analysis.',
        priceLabel: 'Tailored Written Fee Quote',
        path: '/expert-witness',
        reasons: [
          'CPR Part 35 compliant technical reporting',
          'Clear causation and defect analysis',
          'Suitable for solicitors, mediation, and court proceedings',
          'Direct scope confirmation before instruction',
        ],
      };
    }

    if (specificConcern === 'valuation') {
      return {
        level: 'RICS Red Book Valuation Report',
        serviceSlug: 'valuation-report',
        badge: 'Market Appraisal',
        tagline: 'Recommended for Help to Buy, Shared Ownership, Probate, or Tax',
        summary:
          'If your primary goal is an independent market valuation rather than a building condition inspection, a Red Book Valuation provides a formal appraisal backed by comparable evidence.',
        priceLabel: 'Fixed Fee via NJS Rate Card',
        path: '/services/valuation-report',
        reasons: [
          'Compliant with RICS Valuation — Global Standards',
          'Accepted by Homes England, HMRC, and legal advisors',
          'Supported by verified Land Registry comparable evidence',
          'Optional combination with a condition survey if buying',
        ],
      };
    }

    if (specificConcern === 'damp' && propertyCondition !== 'poor' && !hasAlterations) {
      return {
        level: 'Specialist Damp & Moisture Survey',
        serviceSlug: 'damp-survey',
        badge: 'Moisture Diagnostics',
        tagline: 'Targeted investigation for damp staining, condensation, or mould',
        summary:
          'For properties where moisture ingress, condensation, or timber decay is the primary concern, a specialist damp survey diagnoses the root cause using calibrated meters and thermal imaging.',
        priceLabel: 'Tailored Written Fee Quote',
        path: '/services/damp-survey',
        reasons: [
          'Differentiates rising damp, penetrating damp, and condensation',
          'Calibrated electronic moisture and hygrometric readings',
          'Timber decay assessment for joists and subfloor ventilation',
          'Practical, evidence-based remediation recommendations',
        ],
      };
    }

    if (isNewBuild || propertyAge === 'new-build') {
      return {
        level: 'New-Build Snagging Report',
        serviceSlug: 'snagging-report',
        badge: 'New-Build Handover',
        tagline: 'Best for newly built houses and off-plan apartments',
        summary:
          'A comprehensive snagging inspection identifies cosmetic defects, finish oversights, and technical non-compliance before handover or within your developer warranty period.',
        priceLabel: 'Fixed Fee via NJS Rate Card',
        path: '/services/snagging-report',
        reasons: [
          'Room-by-room cosmetic and technical inspection',
          'Checks against NHBC / warranty technical standards',
          'Photographic defect schedule ready for your developer',
          'Protects you before warranty deadlines expire',
        ],
      };
    }

    if (
      propertyAge === 'pre-1930' ||
      propertyAge === 'listed' ||
      propertyType === 'period-non-standard' ||
      propertyCondition === 'poor' ||
      hasAlterations
    ) {
      return {
        level: 'RICS Level 3 Building Survey',
        serviceSlug: 'building-survey-level-3',
        badge: 'Maximum Structural Depth',
        tagline: 'Recommended for older, altered, non-standard, or complex properties',
        summary:
          'Because of your property’s age, construction type, condition, or previous alterations, a Level 3 Building Survey is recommended to assess structural integrity, hidden defects, and repair priorities.',
        priceLabel: 'Fixed Fee via NJS Rate Card',
        path: '/services/building-survey-level-3',
        reasons: [
          'In-depth inspection of load-bearing walls, roof framing & foundations',
          'Timber decay and moisture diagnostics across vulnerable areas',
          'Assessment of loft conversions, extensions, and removed walls',
          'Prioritized repair schedule and maintenance guidance',
        ],
      };
    }

    return {
      level: 'RICS Level 2 Homebuyer Survey',
      serviceSlug: 'homebuyer-survey-level-2',
      badge: 'Most Popular Choice',
      tagline: 'Recommended for conventional, modern properties in reasonable condition',
      summary:
        'For conventional houses and flats built after 1930 without major structural alterations, a Level 2 Homebuyer Survey delivers clear traffic-light condition ratings and practical advice before exchange.',
      priceLabel: 'Fixed Fee via NJS Rate Card',
      path: '/services/homebuyer-survey-level-2',
      reasons: [
        'Thorough visual inspection of roof, chimneys, walls & drainage',
        'Electronic moisture meter profiling across accessible walls',
        'Traffic-light condition ratings (1-Green, 2-Amber, 3-Red)',
        'Legal issues and conveyancer checklist highlights',
      ],
    };
  };

  const rec = getRecommendation();

  return (
    <section id="which-survey" className="section survey-selector-section section-alt" aria-label="Survey Decision Tool">
      <Container>
        <SectionHeading
          eyebrow="Interactive Decision Tool"
          title="Which Survey Do I Need?"
          subtitle="Answer 6 quick questions about the property and your priorities to get a tailored survey recommendation."
        />

        <div className="selector-layout-card">
          <div className="selector-grid">
            {/* Left Column: 6 Interactive Questions */}
            <div className="selector-form-col">
              {/* Question 1: Age */}
              <div className="selector-group">
                <label className="selector-group-title">
                  1. When was the property built?
                </label>
                <div className="selector-options-list">
                  {[
                    { id: 'new-build', label: 'Brand New (Under 2 years old)' },
                    { id: 'post-1990', label: 'Modern (Built after 1990)' },
                    { id: '1930-1990', label: 'Conventional (Built 1930 – 1990)' },
                    { id: 'pre-1930', label: 'Period / Victorian / Edwardian (Pre-1930)' },
                    { id: 'listed', label: 'Historic, Thatched, or Listed Building' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => {
                        setPropertyAge(option.id);
                        setIsNewBuild(option.id === 'new-build');
                      }}
                      className={`selector-option-btn ${propertyAge === option.id ? 'is-selected' : ''}`}
                    >
                      <div className="selector-radio-circle" />
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Question 2: Property Type */}
              <div className="selector-group">
                <label className="selector-group-title">
                  2. What type of property is it?
                </label>
                <div className="selector-options-grid">
                  {[
                    { id: 'flat', label: 'Flat / Apartment' },
                    { id: 'terraced-semi', label: 'Terraced / Semi-Detached' },
                    { id: 'detached-bungalow', label: 'Detached / Bungalow' },
                    { id: 'period-non-standard', label: 'Period / Non-Standard Construction' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setPropertyType(option.id)}
                      className={`selector-option-btn compact ${propertyType === option.id ? 'is-selected' : ''}`}
                    >
                      <div className="selector-radio-circle" />
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Question 3: Condition */}
              <div className="selector-group">
                <label className="selector-group-title">
                  3. What is the apparent physical condition?
                </label>
                <div className="selector-options-grid">
                  {[
                    { id: 'good', label: 'Good / Well Maintained' },
                    { id: 'fair', label: 'Average / Needs Updating' },
                    { id: 'poor', label: 'Poor / Visible Cracks or Damp' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setPropertyCondition(option.id)}
                      className={`selector-option-btn compact ${propertyCondition === option.id ? 'is-selected' : ''}`}
                    >
                      <div className="selector-radio-circle" />
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Question 4: Alterations */}
              <div className="selector-group">
                <label className="selector-group-title">
                  4. Has the property had previous alterations or extensions?
                </label>
                <div className="selector-toggle-row">
                  <button
                    type="button"
                    onClick={() => setHasAlterations(false)}
                    className={`selector-toggle-btn ${!hasAlterations ? 'is-selected' : ''}`}
                  >
                    No Major Alterations
                  </button>
                  <button
                    type="button"
                    onClick={() => setHasAlterations(true)}
                    className={`selector-toggle-btn ${hasAlterations ? 'is-selected' : ''}`}
                  >
                    Yes (Loft, Extensions, Removed Walls)
                  </button>
                </div>
              </div>

              {/* Question 5: New Build */}
              <div className="selector-group">
                <label className="selector-group-title">
                  5. Is this a brand-new build awaiting handover or under warranty?
                </label>
                <div className="selector-toggle-row">
                  <button
                    type="button"
                    onClick={() => setIsNewBuild(false)}
                    className={`selector-toggle-btn ${!isNewBuild ? 'is-selected' : ''}`}
                  >
                    No — Existing / Resale Home
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsNewBuild(true)}
                    className={`selector-toggle-btn ${isNewBuild ? 'is-selected' : ''}`}
                  >
                    Yes — New-Build Handover
                  </button>
                </div>
              </div>

              {/* Question 6: Specific Concerns */}
              <div className="selector-group">
                <label className="selector-group-title">
                  6. Do you have any specific concerns?
                </label>
                <div className="selector-options-grid">
                  {[
                    { id: 'general', label: 'General Pre-Purchase Reassurance' },
                    { id: 'damp', label: 'Damp, Mould or Condensation' },
                    { id: 'valuation', label: 'Formal Market Valuation (Red Book)' },
                    { id: 'legal', label: 'Dispute / Expert Witness Report' },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setSpecificConcern(option.id)}
                      className={`selector-option-btn compact ${specificConcern === option.id ? 'is-selected' : ''}`}
                    >
                      <div className="selector-radio-circle" />
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Dynamic Recommendation Result */}
            <div className="selector-result-col">
              <div className="recommendation-result-box">
                <div className="rec-header">
                  <span className="rec-badge">{rec.badge}</span>
                  <span className="rec-price">{rec.priceLabel}</span>
                </div>

                <h3 className="rec-title">{rec.level}</h3>
                <p className="rec-tagline">{rec.tagline}</p>
                <p className="rec-summary">{rec.summary}</p>

                <div className="rec-reasons-box">
                  <span className="reasons-heading">Why this survey fits your property:</span>
                  <ul className="reasons-list">
                    {rec.reasons.map((reason, idx) => (
                      <li key={idx} className="reason-item">
                        <Check size={16} className="text-emerald-500 flex-shrink-0" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rec-actions">
                  <Button
                    to={`/request-quote?service=${rec.serviceSlug}`}
                    size="md"
                    variant="gold"
                    icon={ArrowRight}
                    iconPosition="right"
                  >
                    Get Quote for {rec.level}
                  </Button>
                  <Button to={rec.path} size="md" variant="secondary">
                    View Full Specification
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
