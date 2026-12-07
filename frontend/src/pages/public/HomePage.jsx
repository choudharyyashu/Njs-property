import React, { useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  MapPin,
  CheckCircle2,
  FileText,
  BookOpen,
  HelpCircle,
} from 'lucide-react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { Container } from '../../components/common/Container';
import { ArchitecturalHero } from '../../components/hero/ArchitecturalHero';
import { InstantQuoteCalculator } from '../../components/home/InstantQuoteCalculator';
import { SurveySelector } from '../../components/home/SurveySelector';
import { ReviewsSection } from '../../components/home/ReviewsSection';
import { PropertyPulseWidget } from '../../components/home/PropertyPulseWidget';
import { StructuredData } from '../../components/seo/StructuredData';
import { siteConfig } from '../../config/siteConfig';

const PROCESS_STEPS = [
  { step: '01', title: 'Instant Quote & Instruction', desc: 'Check pricing from approved NJS rate cards or request a tailored written fee quotation.' },
  { step: '02', title: 'Terms & Access Coordination', desc: 'Sign your Terms of Engagement online and we coordinate keyholder access with the agent or vendor.' },
  { step: '03', title: 'On-Site Inspection', desc: 'Your assigned surveyor conducts a structured physical inspection and records photographic evidence.' },
  { step: '04', title: 'Report Delivery & Debrief', desc: 'Download your completed report with Condition Ratings (1/2/3) and discuss findings with your surveyor.' },
];

const WHY_CHOOSE_NJS = [
  { title: 'Approved Rate-Card Pricing', desc: 'Transparent fixed-fee quotations with VAT breakdown and clear scope before instruction.' },
  { title: 'RICS Home Survey Aligned', desc: 'Structured reporting with clear 1 / 2 / 3 Condition Ratings and conveyancer highlights.' },
  { title: 'Local Regional Knowledge', desc: 'Dedicated coverage across London, Surrey, Oxfordshire, Buckinghamshire, and Berkshire.' },
  { title: 'Direct Portal Tracking', desc: 'Track all 10 survey stages, sign terms, view appointments, and download reports in one place.' },
];

const HOME_FAQS = [
  {
    q: 'How do I know whether I need a Level 2 or Level 3 survey?',
    a: 'Level 2 is generally suited to conventional homes built after 1930 in reasonable condition. Level 3 is recommended for older (pre-1930), listed, altered, or non-standard properties. Use our interactive Which Survey tool above for a tailored recommendation.',
  },
  {
    q: 'How are survey fees calculated?',
    a: 'Fees are calculated from approved NJS rate cards based on property type, bedrooms, value band, and service level. Unusual or complex properties route to manual review for a tailored written quote.',
  },
  {
    q: 'Do you coordinate access with the estate agent or seller?',
    a: 'Yes. Once your instruction and Terms of Engagement are confirmed, we liaise with the nominated keyholder or estate agent to confirm the inspection appointment.',
  },
  {
    q: 'Can I preview what a report looks like before booking?',
    a: 'Yes — you can view our Level 2 and Level 3 specimen report layouts and Condition Ratings guide on our Sample Reports page.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();

  useDocumentTitle(
    'Residential Property Surveys & Valuations',
    'Property surveys across London, Surrey, Oxfordshire, Buckinghamshire, and Berkshire. Homebuyer Level 2, Building Survey Level 3, Snagging, Valuations, and Damp Reports.'
  );

  useEffect(() => {
    if (location.hash === '#team' || window.location.hash === '#team') {
      navigate('/team', { replace: true });
      return;
    }
    if (window.location.hash) {
      const id = window.location.hash.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    }
  }, [location.hash, navigate]);

  return (
    <div className="home-page luxury-site-canvas">
      <StructuredData
        schemas={[
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: HOME_FAQS.map((item) => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
          },
        ]}
      />
      {/* 1. HERO SECTION */}
      <ArchitecturalHero />

      {/* 2. PROMINENT INSTANT QUOTE CALCULATOR (P19) */}
      <section id="instant-quote" className="section py-12 bg-slate-950 border-b border-slate-800" aria-label="Instant Survey Quote Calculator">
        <Container>
          <InstantQuoteCalculator />
        </Container>
      </section>

      {/* 3. CORE SURVEYING SERVICES */}
      <div id="services" style={{ position: 'relative', top: '-80px', height: 0 }} aria-hidden="true" />
      <section
        id="services-overview"
        className="section services-overview-section"
        aria-label="Core Survey Services"
      >
        <Container>
          <div className="services-overview-header text-center">
            <span className="section-eyebrow">Core Surveying Practice</span>
            <h2 className="section-heading-title">Our Survey &amp; Valuation Services</h2>
            <p className="section-heading-subtitle">
              Condition reports and valuations tailored to your property&apos;s age, construction, and legal requirements.
            </p>
          </div>

          <div className="services-overview-grid">
            <Link to="/services/homebuyer-survey-level-2" className="overview-service-card group">
              <div
                className="overview-card-img"
                style={{ backgroundImage: `url('https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=500&q=75')` }}
                role="img"
                aria-label="Homebuyer Survey Level 2"
              >
                <div className="overview-card-badge">Level 2</div>
              </div>
              <div className="overview-card-body">
                <h3 className="overview-card-title">Homebuyer Survey — Level 2</h3>
                <p className="overview-card-desc">
                  Clear condition report highlighting urgent defects, damp indications, and maintenance items in conventional homes.
                </p>
                <span className="overview-card-action">
                  <span>Explore Level 2 Details</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </Link>

            <Link to="/services/building-survey-level-3" className="overview-service-card featured-overview-card group">
              <div
                className="overview-card-img"
                style={{ backgroundImage: `url('https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=650&q=75')` }}
                role="img"
                aria-label="Building Survey Level 3"
              >
                <div className="overview-card-badge">Level 3</div>
              </div>
              <div className="overview-card-body">
                <h3 className="overview-card-title">Building Survey — Level 3</h3>
                <p className="overview-card-desc">
                  In-depth structural audit with prioritised repair schedules for older, altered, or complex properties.
                </p>
                <span className="overview-card-action">
                  <span>Explore Level 3 Details</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </Link>

            <Link to="/services/snagging-report" className="overview-service-card group">
              <div
                className="overview-card-img"
                style={{ backgroundImage: `url('https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=500&q=75')` }}
                role="img"
                aria-label="New-Build Snagging Report"
              >
                <div className="overview-card-badge">New-Build</div>
              </div>
              <div className="overview-card-body">
                <h3 className="overview-card-title">Snagging Report</h3>
                <p className="overview-card-desc">
                  Detailed inspection identifying cosmetic and technical defects before developer warranty handover.
                </p>
                <span className="overview-card-action">
                  <span>Explore Snagging Details</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </Link>

            <Link to="/services/valuation-report" className="overview-service-card group">
              <div
                className="overview-card-img"
                style={{ backgroundImage: `url('https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=500&q=75')` }}
                role="img"
                aria-label="Valuation Report"
              >
                <div className="overview-card-badge">Red Book</div>
              </div>
              <div className="overview-card-body">
                <h3 className="overview-card-title">Valuation Report</h3>
                <p className="overview-card-desc">
                  RICS Red Book market appraisals for Help to Buy, shared ownership, probate, and tax purposes.
                </p>
                <span className="overview-card-action">
                  <span>Explore Valuation Details</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </Link>

            <Link to="/services/damp-survey" className="overview-service-card group">
              <div
                className="overview-card-img"
                style={{ backgroundImage: `url('https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=500&q=75')` }}
                role="img"
                aria-label="Damp Survey"
              >
                <div className="overview-card-badge">Diagnostics</div>
              </div>
              <div className="overview-card-body">
                <h3 className="overview-card-title">Damp Survey</h3>
                <p className="overview-card-desc">
                  Scientific moisture diagnostics identifying rising damp, penetrating moisture, and condensation.
                </p>
                <span className="overview-card-action">
                  <span>Explore Damp Details</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </Link>
          </div>
        </Container>
      </section>

      {/* 4. HOW OUR SURVEY PROCESS WORKS & WHY CHOOSE NJS */}
      <section className="section py-14 bg-slate-900/70 border-y border-slate-800" aria-label="Survey Process and Why Choose NJS">
        <Container>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Clear Step-by-Step Journey</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">How Our Survey Process Works</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-14">
            {PROCESS_STEPS.map((item) => (
              <div key={item.step} className="p-5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-xs font-black text-emerald-400 tracking-widest">STEP {item.step}</span>
                <h3 className="text-base font-bold text-white mt-2 mb-2">{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Practice Standards</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Why Choose NJS Property Group</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WHY_CHOOSE_NJS.map((item) => (
              <div key={item.title} className="p-5 rounded-2xl bg-slate-950/90 border border-slate-800">
                <CheckCircle2 size={18} className="text-emerald-400 mb-2" />
                <h3 className="text-base font-bold text-white mb-1.5">{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Sample Reports & Buyer Resources Quick Links */}
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              to="/sample-reports"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-bold hover:border-emerald-400 transition"
            >
              <FileText size={16} className="text-emerald-400" />
              <span>View Sample Level 2 &amp; Level 3 Reports</span>
            </Link>
            <Link
              to="/buyer-resources"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-bold hover:border-emerald-400 transition"
            >
              <BookOpen size={16} className="text-emerald-400" />
              <span>Buyer Resources &amp; Homebuyer Checklist PDF</span>
            </Link>
          </div>
        </Container>
      </section>

      {/* 5. INTERACTIVE "WHICH SURVEY DO I NEED?" TOOL */}
      <SurveySelector />

      {/* 6. COVERAGE AREAS (INCL. EALING, HILLINGDON, BARNET, ILFORD, IVER, LANGLEY) */}
      <section className="section py-14 bg-slate-900/60 border-t border-slate-800" aria-label="Regional Coverage Areas">
        <Container>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Regional Coverage</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Areas We Cover</h2>
            <p className="text-sm text-slate-300 mt-2">
              Surveying across Greater London (including Ealing, Hillingdon, Barnet &amp; Ilford) and the Home Counties (including Iver &amp; Langley).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {siteConfig.coverageAreas.map((area) => (
              <div key={area.id} className="p-5 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin size={16} className="text-emerald-400" />
                  <h3 className="text-base font-bold text-white">{area.name}</h3>
                </div>
                <p className="text-xs text-slate-300 mb-3">{area.description}</p>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {area.principalTowns.map((town) => (
                    <span key={town} className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[11px] text-slate-300">
                      {town}
                    </span>
                  ))}
                </div>
                <Link
                  to={`/locations/${area.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 hover:text-emerald-300"
                >
                  <span>{area.name} Surveying Guide</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 8. TRUSTPILOT REVIEWS (P24) */}
      <ReviewsSection />

      {/* 8B. PROPERTY PULSE WIDGET (P31) */}
      <PropertyPulseWidget />

      {/* 9. FREQUENTLY ASKED QUESTIONS */}
      <section className="section py-14 bg-slate-950 border-t border-slate-800" aria-label="Frequently Asked Questions">
        <Container>
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">FAQ</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Frequently Asked Questions</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-5xl mx-auto">
            {HOME_FAQS.map((item) => (
              <div key={item.q} className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800">
                <div className="flex items-start gap-2.5 mb-2">
                  <HelpCircle size={17} className="text-emerald-400 shrink-0 mt-0.5" />
                  <h3 className="text-sm font-bold text-white">{item.q}</h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed pl-6">{item.a}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 10. PROFESSIONAL ACCREDITATION & TRUST STRIP */}
      <section id="credentials" className="section bg-slate-900/80 border-t border-slate-800 py-10" aria-label="Professional Accreditations">
        <Container>
          <div className="flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="text-center md:text-left">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
                Professional Accreditations &amp; Standards
              </span>
              <h3 className="text-lg font-bold text-white">Aligned with UK Industry Benchmarks</h3>
              <p className="text-xs text-slate-400 max-w-md mt-1">
                Inspections structured in alignment with RICS Home Survey Standard specifications.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
              <div className="h-16 px-4 py-2 rounded-2xl bg-white flex items-center justify-center shadow-md border border-slate-100">
                <img src="/images/rics-regulated-logo.jpeg" alt="Regulated by RICS" style={{ maxHeight: '40px', maxWidth: '120px', width: 'auto', height: 'auto', objectFit: 'contain' }} />
              </div>
              <div className="h-16 px-4 py-2 rounded-2xl bg-white flex items-center justify-center shadow-md border border-slate-100">
                <img src="/images/rics-valuer-logo.png" alt="RICS Registered Valuer" style={{ maxHeight: '40px', maxWidth: '120px', width: 'auto', height: 'auto', objectFit: 'contain' }} />
              </div>
              <div className="h-16 px-4 py-2 rounded-2xl bg-white flex items-center justify-center shadow-md border border-slate-100">
                <img src="/images/ciob-logo.png" alt="CIOB" style={{ maxHeight: '40px', maxWidth: '120px', width: 'auto', height: 'auto', objectFit: 'contain' }} />
              </div>
              <div className="h-16 px-4 py-2 rounded-2xl bg-white flex items-center justify-center shadow-md border border-slate-100">
                <img src="/images/rpsa-logo.png" alt="RPSA" style={{ maxHeight: '40px', maxWidth: '120px', width: 'auto', height: 'auto', objectFit: 'contain' }} />
              </div>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
