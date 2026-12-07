import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Home,
  Info,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { Button } from '../../components/common/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const SPECIMEN_REPORTS = {
  'level-2': {
    title: 'RICS Level 2 Homebuyer Survey — Specimen Layout',
    serviceSlug: 'homebuyer-survey-level-2',
    badge: 'Level 2 Specimen',
    summary:
      'Specimen layout demonstrating how a conventional post-1930 residential property is summarised with Condition Ratings 1, 2, and 3, plain-English observations, and conveyancer highlights.',
    sections: [
      {
        code: 'D1',
        element: 'Chimney Stacks & Flashings',
        rating: 2,
        note: 'Specimen observation: Lead step flashing appears weathered in places; routine repointing and flashing check advised to prevent future moisture ingress.',
      },
      {
        code: 'D2',
        element: 'Main Roof Coverings',
        rating: 1,
        note: 'Specimen observation: Visible roof slopes appear even with no obvious slipped tiles noted from ground-level inspection.',
      },
      {
        code: 'E1',
        element: 'Dampness & Subfloor Ventilation',
        rating: 3,
        note: 'Specimen observation: Elevated moisture readings recorded at a lower internal wall area; further specialist moisture investigation recommended prior to exchange.',
      },
      {
        code: 'F1',
        element: 'Windows & External Joinery',
        rating: 2,
        note: 'Specimen observation: Double-glazed units are generally serviceable; minor perimeter sealant renewal and hinge servicing advised.',
      },
      {
        code: 'G1',
        element: 'Services & Drainage Overview',
        rating: 1,
        note: 'Specimen observation: Visual check only; obtain current electrical (EICR) and gas safety certificates via your conveyancer.',
      },
    ],
  },
  'level-3': {
    title: 'RICS Level 3 Building Survey — Specimen Layout',
    serviceSlug: 'building-survey-level-3',
    badge: 'Level 3 Specimen',
    summary:
      'Specimen layout demonstrating the deeper structural fabric analysis, defect causation commentary, repair prioritisation, and maintenance guidance included in a Level 3 Building Survey.',
    sections: [
      {
        code: 'C1',
        element: 'Roof Void & Structural Framing',
        rating: 2,
        note: 'Specimen observation: Cut-timber rafters and purlins appear sound; supplementary loft insulation and eaves ventilation improvements recommended.',
      },
      {
        code: 'D4',
        element: 'Main Walls & Historic Alterations',
        rating: 3,
        note: 'Specimen observation: Evidence of past internal wall removal; conveyancer should verify Building Regulations completion certification and structural beam calculations.',
      },
      {
        code: 'E3',
        element: 'Floors, Joists & Timber Decay',
        rating: 2,
        note: 'Specimen observation: Suspended timber ground floor shows minor spring near hearth; external airbricks should be cleared to maintain cross-ventilation.',
      },
      {
        code: 'F2',
        element: 'External Joinery & Masonry Pointing',
        rating: 2,
        note: 'Specimen observation: Localised weathering to mortar joints on exposed elevation; breathable lime-appropriate repointing advised to avoid moisture trapping.',
      },
      {
        code: 'H1',
        element: 'Prioritised Repair & Budget Planning',
        rating: 1,
        note: 'Specimen observation: Summary table separates urgent pre-exchange enquiries, medium-term maintenance items, and routine upkeep.',
      },
    ],
  },
};

const CONDITION_RATINGS = [
  {
    rating: 'Condition Rating 1',
    tag: 'No Repair Currently Needed',
    colorClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
    badgeClass: 'bg-emerald-500 text-slate-950',
    description:
      'The element is performing as expected and requires only normal ongoing maintenance.',
  },
  {
    rating: 'Condition Rating 2',
    tag: 'Defects Needing Repair or Replacement',
    colorClass: 'bg-amber-500/15 border-amber-500/40 text-amber-200',
    badgeClass: 'bg-amber-400 text-slate-950',
    description:
      'Defects that require repair or replacement but are not considered serious or urgent at the time of inspection.',
  },
  {
    rating: 'Condition Rating 3',
    tag: 'Urgent Repair or Further Investigation',
    colorClass: 'bg-rose-500/15 border-rose-500/40 text-rose-200',
    badgeClass: 'bg-rose-500 text-white',
    description:
      'Defects that are serious and/or need urgent repair, replacement, or further specialist investigation before exchange of contracts.',
  },
];

const COMMON_DEFECTS = [
  {
    title: 'Roofing, Flashings & Gutters',
    detail: 'Slipped tiles, perished leadwork around chimneys, or blocked rainwater goods that allow water penetration into eaves and walls.',
  },
  {
    title: 'Damp, Condensation & Ventilation',
    detail: 'Elevated moisture readings from bridged damp-proof courses, high external ground levels, leaking pipework, or inadequate bathroom/kitchen extraction.',
  },
  {
    title: 'Structural Movement & Alterations',
    detail: 'Stepped masonry cracking, lintel deflection, or internal wall removals requiring Building Regulations sign-off verification.',
  },
  {
    title: 'Timber Decay & Subfloor Voids',
    detail: 'Blocked airbricks or damp subfloor conditions that increase risk of wet rot or timber deterioration in suspended floors and roof voids.',
  },
];

export function SampleReportsPage({ defaultLevel = 'level-2', pageMode = 'overview' }) {
  const [activeLevel, setActiveLevel] = useState(defaultLevel);

  useEffect(() => {
    setActiveLevel(defaultLevel);
  }, [defaultLevel]);

  const specimen = SPECIMEN_REPORTS[activeLevel] || SPECIMEN_REPORTS['level-2'];

  const docTitle =
    pageMode === 'level-3' || activeLevel === 'level-3'
      ? 'Level 3 Sample Survey Report (Specimen)'
      : pageMode === 'level-2'
        ? 'Level 2 Sample Survey Report (Specimen)'
        : 'Sample Survey Reports — Level 2 & 3 (Specimen)';

  const docDescription =
    pageMode === 'level-3' || activeLevel === 'level-3'
      ? 'Specimen layout for NJS Property Group RICS Level 3 Building Survey reports, structural fabric observations, condition ratings (1/2/3), and common defects.'
      : pageMode === 'level-2'
        ? 'Specimen layout for NJS Property Group RICS Level 2 Homebuyer Survey reports, condition ratings (1/2/3), and conveyancer highlights.'
        : 'Specimen layouts for NJS Property Group Level 2 and Level 3 residential survey reports, condition ratings (1/2/3), and common defects guide.';

  useDocumentTitle(docTitle, docDescription);

  return (
    <div className="sample-reports-page luxury-site-canvas text-white">
      <section className="bg-gradient-to-b from-slate-950 via-[#0B1F4D] to-slate-900 pt-24 pb-14 border-b border-slate-800">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home size={13} />
              <span>Home</span>
            </Link>
            <span>/</span>
            <span className="text-emerald-400">Sample Reports (Specimen)</span>
          </nav>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold mb-4">
              <Info size={14} />
              <span>Specimen Layout — Neutral Placeholder Content</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-4">
              Sample Survey Reports &amp; Condition Ratings
            </h1>
            <p className="text-base text-slate-300 leading-relaxed">
              Preview how our Level 2 and Level 3 reports structure observations, Condition Ratings (1 / 2 / 3), and conveyancer checkpoints.
              This specimen uses neutral placeholder text while anonymised client examples are finalised.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 mt-8">
            <Link
              to="/sample-reports/level-2"
              onClick={() => setActiveLevel('level-2')}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold border transition ${
                activeLevel === 'level-2'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-slate-500'
              }`}
            >
              Level 2 Homebuyer Specimen
            </Link>
            <Link
              to="/sample-reports/level-3"
              onClick={() => setActiveLevel('level-3')}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold border transition ${
                activeLevel === 'level-3'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-slate-500'
              }`}
            >
              Level 3 Building Survey Specimen
            </Link>
          </div>
        </Container>
      </section>

      {/* Specimen Report Table */}
      <section className="section py-14 bg-slate-900/60 border-b border-slate-800">
        <Container>
          <div className="rounded-3xl bg-slate-950 border border-slate-800 p-6 sm:p-8 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">{specimen.badge}</span>
                <h2 className="text-2xl font-extrabold text-white mt-1">{specimen.title}</h2>
                <p className="text-sm text-slate-300 mt-2 max-w-3xl">{specimen.summary}</p>
              </div>
              <Button to={`/request-quote?service=${specimen.serviceSlug}`} variant="gold" size="md" icon={ArrowRight} iconPosition="right">
                Request This Survey
              </Button>
            </div>

            <div className="mt-6 space-y-4">
              {specimen.sections.map((sec) => (
                <div
                  key={sec.code}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-200 font-mono text-xs font-bold">
                        {sec.code}
                      </span>
                      <h3 className="text-base font-bold text-white">{sec.element}</h3>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">{sec.note}</p>
                  </div>
                  <span
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
                      sec.rating === 3
                        ? 'bg-rose-500 text-white'
                        : sec.rating === 2
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    Condition {sec.rating}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Condition Ratings Explainer (1 / 2 / 3) */}
      <section className="section py-14 bg-slate-950 border-b border-slate-800">
        <Container>
          <div className="max-w-2xl mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">How to Read Your Report</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Understanding Condition Ratings (1 / 2 / 3)</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CONDITION_RATINGS.map((cr) => (
              <div key={cr.rating} className={`p-6 rounded-2xl border ${cr.colorClass}`}>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-black mb-3 ${cr.badgeClass}`}>
                  {cr.rating}
                </span>
                <h3 className="text-lg font-bold text-white mb-2">{cr.tag}</h3>
                <p className="text-sm leading-relaxed text-slate-200">{cr.description}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Common Defects Guide */}
      <section className="section py-14 bg-slate-900/60">
        <Container>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Common Findings</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Common Defects Guide</h2>
            </div>
            <Link to="/buyer-resources" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-400 hover:text-emerald-300">
              <BookOpen size={16} />
              <span>Read Full Buyer Resources &amp; Checklist</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {COMMON_DEFECTS.map((item) => (
              <div key={item.title} className="p-6 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="flex items-center gap-2.5 mb-2">
                  <AlertTriangle size={18} className="text-amber-400 shrink-0" />
                  <h3 className="text-lg font-bold text-white">{item.title}</h3>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </div>
  );
}
export default SampleReportsPage;
