import React from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Droplets,
  Wrench,
  ClipboardList,
  ArrowRight,
  Home,
  Info,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { Button } from '../../components/common/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const COMPARISON_ROWS = [
  { feature: 'Best suited for', level2: 'Conventional post-1930 homes in reasonable condition', level3: 'Older (pre-1930), listed, altered, or non-standard homes' },
  { feature: 'Inspection depth', level2: 'Thorough visual inspection of accessible elements', level3: 'Detailed structural fabric & defect causation analysis' },
  { feature: 'Condition Ratings (1 / 2 / 3)', level2: 'Included for every building element', level3: 'Included with deeper technical commentary' },
  { feature: 'Repair & maintenance advice', level2: 'Clear summary of urgent and routine items', level3: 'Prioritised repair schedule & longer-term maintenance' },
  { feature: 'Alterations & extensions', level2: 'High-level visual check & conveyancer flags', level3: 'Detailed assessment of structural changes & risks' },
];

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function BuyerResourcesPage() {
  useDocumentTitle(
    'Buyer Resources & Homebuyer Checklist',
    'Practical homebuyer guides: downloadable Homebuyer Checklist PDF, Level 2 vs Level 3 comparison, damp and condensation advice, maintenance tips, and condition ratings.'
  );

  return (
    <div className="buyer-resources-page luxury-site-canvas text-white">
      {/* Header */}
      <section className="bg-gradient-to-b from-slate-950 via-[#0B1F4D] to-slate-900 pt-24 pb-14 border-b border-slate-800">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home size={13} />
              <span>Home</span>
            </Link>
            <span>/</span>
            <span className="text-emerald-400">Buyer Resources</span>
          </nav>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold mb-4">
              <Info size={14} />
              <span>Practical Guidance — Marked For Client Review</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-4">
              Buyer Resources &amp; Survey Guides
            </h1>
            <p className="text-base text-slate-300 leading-relaxed mb-6">
              Plain-English guidance to help you prepare for a property survey, understand common building defects, and know what steps to take once your report arrives.
            </p>

            <div className="flex flex-wrap gap-3">
              <a
                href={`${API_BASE}/public/buyer-checklist.pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm hover:bg-emerald-400 transition"
              >
                <Download size={16} />
                <span>Download Homebuyer Checklist (PDF)</span>
              </a>
              <Button to="/what-survey-do-i-need" variant="secondary" size="md" icon={ArrowRight} iconPosition="right">
                Which Survey Do I Need?
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* Level 2 vs Level 3 Comparison Table */}
      <section className="section py-14 bg-slate-900/60 border-b border-slate-800">
        <Container>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-6">Level 2 vs Level 3 Comparison</h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-200">
                  <th className="p-4 font-bold">Feature</th>
                  <th className="p-4 font-bold text-blue-300">Level 2 Homebuyer Survey</th>
                  <th className="p-4 font-bold text-emerald-300">Level 3 Building Survey</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="border-b border-slate-800/80 last:border-b-0">
                    <td className="p-4 font-semibold text-white">{row.feature}</td>
                    <td className="p-4 text-slate-300">{row.level2}</td>
                    <td className="p-4 text-slate-300">{row.level3}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Container>
      </section>

      {/* Guides Grid: Common Defects, Damp & Condensation, Maintenance, Preparation */}
      <section className="section py-14 bg-slate-950 border-b border-slate-800">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-2.5 mb-3">
                <AlertTriangle size={20} className="text-amber-400" />
                <h2 className="text-xl font-bold text-white">Common Property Defects</h2>
              </div>
              <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                <li>Weathered chimney pointing, perished lead flashings, and slipped roof tiles.</li>
                <li>Blocked gutters and downpipes causing localised external wall saturation.</li>
                <li>Historic alterations or removed internal walls lacking documented Building Regulations approval.</li>
                <li>Obstructed subfloor airbricks reducing ventilation beneath suspended timber floors.</li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-2.5 mb-3">
                <Droplets size={20} className="text-sky-400" />
                <h2 className="text-xl font-bold text-white">Damp &amp; Condensation Guide</h2>
              </div>
              <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                <li><strong>Condensation:</strong> Often caused by everyday moisture meeting cold surfaces where extraction or trickle ventilation is limited.</li>
                <li><strong>Penetrating Damp:</strong> Frequently linked to defective gutters, cracked render, or porous masonry on exposed elevations.</li>
                <li><strong>Bridged DPC / High Ground:</strong> Soil, paving, or render bridging the damp-proof course allows ground moisture to bypass protection.</li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-2.5 mb-3">
                <Wrench size={20} className="text-emerald-400" />
                <h2 className="text-xl font-bold text-white">Seasonal Maintenance Advice</h2>
              </div>
              <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                <li>Clear gutters, gullies, and valleys every autumn and after heavy leaf fall.</li>
                <li>Keep external paving or garden beds at least 150mm below the damp-proof course line.</li>
                <li>Test extractor fans in bathrooms and kitchens and keep trickle vents clear.</li>
                <li>Inspect external paintwork, window seals, and masonry pointing annually.</li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-2.5 mb-3">
                <ClipboardList size={20} className="text-indigo-400" />
                <h2 className="text-xl font-bold text-white">Survey Preparation Checklist</h2>
              </div>
              <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                <li>Confirm with the agent that loft hatches, garages, and outbuildings are unlocked.</li>
                <li>Notify us in advance about any extensions, cracking, or damp patches you spotted on viewing.</li>
                <li>Ask the seller for recent boiler, electrical (EICR), and FENSA/warranty paperwork.</li>
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* Condition Ratings + What to Do After Your Report */}
      <section className="section py-14 bg-slate-900/60">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800">
              <h2 className="text-xl font-bold text-white mb-4">Understanding Condition Ratings (1 / 2 / 3)</h2>
              <div className="space-y-3 text-sm">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <strong className="text-emerald-300">Condition 1:</strong>{' '}
                  <span className="text-slate-200">No repair currently needed — maintain normally.</span>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                  <strong className="text-amber-300">Condition 2:</strong>{' '}
                  <span className="text-slate-200">Defects needing repair or replacement, but not urgent.</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30">
                  <strong className="text-rose-300">Condition 3:</strong>{' '}
                  <span className="text-slate-200">Serious defects needing urgent repair or further investigation before exchange.</span>
                </div>
              </div>
              <div className="mt-5">
                <Link to="/sample-reports" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-400 hover:text-emerald-300">
                  <BookOpen size={16} />
                  <span>View Specimen Sample Reports</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between">
              <div>
                <h2 className="text-xl font-bold text-white mb-4">What to Do After Your Report</h2>
                <ol className="space-y-3 text-sm text-slate-300 list-decimal pl-5">
                  <li>Review all Condition 3 items and conveyancer enquiries first.</li>
                  <li>Send any flagged alteration, guarantee, or boundary notes to your solicitor.</li>
                  <li>Obtain written repair estimates for urgent items if you plan to renegotiate.</li>
                  <li>Speak with your surveyor to clarify technical findings before exchange.</li>
                </ol>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button to="/request-quote" variant="gold" size="md" icon={ArrowRight} iconPosition="right">
                  Request a Survey Quote
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
export default BuyerResourcesPage;
