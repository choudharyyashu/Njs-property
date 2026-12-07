import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, ArrowRight, Home, CheckCircle2, Info, Compass } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { Button } from '../../components/common/Button';
import { StructuredData } from '../../components/seo/StructuredData';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getLocationBySlug } from '../../config/locationsConfig';
import { NotFoundPage } from './NotFoundPage';

export function LocationPage() {
  const { slug } = useParams();
  const location = getLocationBySlug(slug);

  useDocumentTitle(
    location ? location.title : 'Location Not Found',
    location ? location.metaDescription : 'NJS Property Group regional survey coverage.',
    { canonicalPath: location ? `/locations/${location.slug}` : undefined }
  );

  if (!location) {
    return <NotFoundPage />;
  }

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://njspropertygroup.com/' },
        { '@type': 'ListItem', position: 2, name: `${location.name} Surveys`, item: `https://njspropertygroup.com/locations/${location.slug}` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `Property Surveys in ${location.name}`,
      provider: {
        '@type': 'ProfessionalService',
        name: 'NJS Property Group Ltd',
        url: 'https://njspropertygroup.com',
      },
      areaServed: location.towns.map((t) => ({ '@type': 'City', name: t })),
      description: location.metaDescription,
    },
  ];

  return (
    <div className="location-page luxury-site-canvas text-white">
      <StructuredData schemas={schemas} />

      <section className="bg-gradient-to-b from-slate-950 via-[#0B1F4D] to-slate-900 pt-24 pb-14 border-b border-slate-800">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home size={13} />
              <span>Home</span>
            </Link>
            <span>/</span>
            <span className="text-emerald-400">{location.name}</span>
          </nav>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold mb-4">
              <Info size={14} />
              <span>Regional Surveying Guide — Marked For Client Review</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-4">
              {location.heroHeadline}
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed mb-6">
              {location.heroSummary}
            </p>

            <div className="flex flex-wrap gap-3">
              <Button to="/request-quote" variant="gold" size="md" icon={ArrowRight} iconPosition="right">
                Request a Quote in {location.name}
              </Button>
              <Button to="/what-survey-do-i-need" variant="secondary" size="md" icon={Compass}>
                Which Survey Do I Need?
              </Button>
            </div>
          </div>
        </Container>
      </section>

      <section className="section py-14 bg-slate-900/60 border-b border-slate-800">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 p-6 rounded-2xl bg-slate-950 border border-slate-800">
              <h2 className="text-2xl font-extrabold text-white mb-3">
                Local Property &amp; Surveying Context in {location.name}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed mb-6">
                {location.localHousingContext}
              </p>

              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 mb-3">
                Key Towns &amp; Boroughs Covered
              </h3>
              <div className="flex flex-wrap gap-2">
                {location.towns.map((town) => (
                  <span
                    key={town}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200"
                  >
                    <MapPin size={12} className="text-emerald-400" />
                    <span>{town}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-950 border border-slate-800">
              <h2 className="text-xl font-extrabold text-white mb-4">
                Popular Services in {location.name}
              </h2>
              <div className="space-y-4">
                {location.recommendedSurveys.map((srv) => (
                  <Link
                    key={srv.path}
                    to={srv.path}
                    className="block p-4 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-emerald-400 transition"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-bold text-white flex items-center gap-2">
                        <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                        {srv.name}
                      </span>
                      <ArrowRight size={14} className="text-emerald-400 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-300 pl-6">{srv.note}</p>
                  </Link>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap gap-4 text-xs font-semibold text-emerald-400">
                <Link to="/sample-reports" className="hover:underline">Sample Reports &rarr;</Link>
                <Link to="/buyer-resources" className="hover:underline">Buyer Resources &rarr;</Link>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
export default LocationPage;
