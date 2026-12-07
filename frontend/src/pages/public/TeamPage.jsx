import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ShieldCheck, ArrowRight } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { teamMembers } from '../../config/teamConfig';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NJ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TeamPage() {
  useDocumentTitle(
    'Our Team — NJS Property Group',
    'Meet the leadership and surveying team at NJS Property Group.'
  );

  const confirmedMembers = teamMembers.filter((m) => m.confirmed === true);
  const visibleMembers =
    confirmedMembers.length > 0
      ? confirmedMembers
      : teamMembers.filter((m) => m.id === 'natasha-shergill').slice(0, 1);

  return (
    <div className="team-page luxury-site-canvas">
      <section className="section py-12 lg:py-16 bg-gradient-to-b from-slate-950 via-[#0B1F4D] to-slate-900 text-white border-b border-slate-800">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-300">
            <Link to="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home size={13} />
              <span>Home</span>
            </Link>
            <span>/</span>
            <span className="text-emerald-400">Our Team</span>
          </nav>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold mb-3">
              <ShieldCheck size={14} />
              <span>Leadership &amp; Surveying Practice</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Our Team
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
              Independent residential surveying, valuation, and client governance across London and the Home Counties.
            </p>
          </div>
        </Container>
      </section>

      <section className="section py-12 lg:py-16 bg-slate-950" aria-label="Team Directory">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visibleMembers.map((member) => (
              <div
                key={member.id}
                className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col items-center text-center"
              >
                {member.photoUrl ? (
                  <img
                    src={member.photoUrl}
                    alt={member.name}
                    className="w-24 h-24 rounded-2xl object-cover border border-emerald-500/40 mb-4"
                  />
                ) : (
                  <div
                    aria-label={member.name}
                    className="w-24 h-24 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-white text-2xl font-extrabold tracking-wide mb-4"
                  >
                    {getInitials(member.name)}
                  </div>
                )}
                <h2 className="text-lg font-bold text-white">{member.name}</h2>
                <div className="text-xs font-semibold text-emerald-400 mt-1">{member.role}</div>
                <div className="text-xs text-slate-300 mt-1.5 mb-3">{member.credentials}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{member.bio}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/request-quote"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
            >
              <span>Request a Survey Quote</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              to="/about-us"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-colors"
            >
              <span>About NJS Property Group</span>
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}
