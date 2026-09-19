'use client';

import React, { useState } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import RegisterModal from '../../components/RegisterModal';
import LoginPortal from '../../components/LoginPortal';
import { useEvents } from '../../context/EventContext';
import { useAuth } from '../../context/AuthContext';
import { Search, Calendar, MapPin, Clock, Users, Lock } from 'lucide-react';

export default function DiscoverEventsPage() {
  const { events } = useEvents();
  const { user, isApproved, isPending, isDenied } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [selectedEventName, setSelectedEventName] = useState('');
  const [showLoginPortal, setShowLoginPortal] = useState(false);

  const handleOpenRegister = (eventTitle = '') => {
    if (!isApproved) {
      setShowLoginPortal(true);
      return;
    }
    setSelectedEventName(eventTitle);
    setRegisterModalOpen(true);
  };

  const filteredEvents = events.filter((evt) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = !q ||
      evt.title?.toLowerCase().includes(q) ||
      evt.location?.toLowerCase().includes(q) ||
      evt.distance?.toLowerCase().includes(q) ||
      evt.category?.toLowerCase().includes(q);

    const matchesCategory = activeCategory === 'all' ||
      evt.category?.toLowerCase().includes(activeCategory.toLowerCase());

    return matchesSearch && matchesCategory;
  });

  return (
    <>
      {showLoginPortal && (
        <LoginPortal onComplete={() => setShowLoginPortal(false)} onCancel={() => setShowLoginPortal(false)} />
      )}

      <Navbar onOpenRegister={() => handleOpenRegister()} onOpenLogin={() => setShowLoginPortal(true)} />

      <main style={{ paddingBottom: 80 }}>
        <section style={{ padding: '56px 0 30px', textAlign: 'center' }}>
          <div className="container">
            <span className="section-eyebrow" style={{ textAlign: 'center' }}>&bull; Official Schedule &bull;</span>
            <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.6rem)', marginBottom: 14, letterSpacing: '-0.03em' }}>
              Discover Club Runs &amp; Races
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '1.05rem', maxWidth: 620, margin: '0 auto 36px' }}>
              Explore upcoming weekly dawn loops, track intervals, official Delhi race meetups, and recovery shakeouts.
            </p>

            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: 22, maxWidth: 840, margin: '0 auto', boxShadow: 'var(--shadow-card)' }}>
              <div style={{ position: 'relative', marginBottom: 18 }}>
                <Search size={18} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                <input
                  type="text"
                  placeholder="Search by location, distance, or format..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input-field"
                  style={{ borderRadius: 'var(--radius-full)', padding: '14px 20px 14px 44px' }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
                {[
                  { key: 'all', label: 'All Sessions' },
                  { key: 'long run', label: 'Sunday Long Runs' },
                  { key: 'track', label: 'Track & Intervals' },
                  { key: 'race', label: 'Official Races' },
                  { key: 'recovery', label: 'Recovery & Mobility' }
                ].map((cat) => (
                  <button
                    key={cat.key}
                    onClick={() => setActiveCategory(cat.key)}
                    style={{
                      padding: '7px 15px',
                      borderRadius: 'var(--radius-full)',
                      border: '1px solid',
                      borderColor: activeCategory === cat.key ? 'var(--text-main)' : 'var(--border-subtle)',
                      background: activeCategory === cat.key ? 'var(--bg-card-hover)' : 'var(--bg-surface)',
                      color: activeCategory === cat.key ? 'var(--text-main)' : 'var(--text-muted)',
                      fontWeight: activeCategory === cat.key ? 700 : 500,
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="container">
            {filteredEvents.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '50px 20px', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', maxWidth: 600, margin: '40px auto' }}>
                <Calendar size={36} style={{ margin: '0 auto 16px' }} />
                <h3>No Matching Events Found</h3>
                <p style={{ color: 'var(--text-muted)', margin: '10px auto 24px' }}>
                  {searchQuery ? `No sessions match "${searchQuery}". Try clearing filters.` : 'All events have been cleared by the admin.'}
                </p>
                {searchQuery && (
                  <button onClick={() => { setSearchQuery(''); setActiveCategory('all'); }} className="btn btn-secondary btn-sm">Reset Filters</button>
                )}
              </div>
            ) : isApproved ? (
              <div className="events-cards-grid">
                {filteredEvents.map((evt) => (
                  <div key={evt.id} className="event-box">
                    <div>
                      <div className="event-top-meta">
                        <div className="event-date-pill">
                          <div className="day">{evt.dateDay || '21'}</div>
                          <div className="mon">{evt.dateMonth || 'SEP'}</div>
                        </div>
                        <span className="event-status-tag">{evt.category || 'Run'}</span>
                      </div>

                      <h3 style={{ fontSize: '1.2rem', marginBottom: 8 }}>{evt.title}</h3>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginBottom: 16 }}>{evt.description}</p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.86rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', borderBottom: '1px solid var(--border-subtle)', padding: '12px 0', marginBottom: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Clock size={15} />{evt.time}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MapPin size={15} />{evt.location}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Users size={15} />{evt.distance}</div>

                        {evt.pacers && (
                          <div style={{ marginTop: 4 }}>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginBottom: 4 }}>Paced Bands:</div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                              {evt.pacers.map((p, idx) => (
                                <span key={idx} style={{ fontSize: '0.74rem', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', padding: '2px 8px', borderRadius: 4 }}>{p}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontWeight: 600 }}>&bull; Free Community Entry</span>
                      <button onClick={() => handleOpenRegister(evt.title)} className="btn btn-primary btn-sm">Register &rarr;</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="theme-teaser">
                <div className="theme-pill-grid">
                  {filteredEvents.map((evt) => (
                    <span key={evt.id} className="theme-pill">
                      <Lock size={12} />
                      {evt.category || 'Club Session'}
                    </span>
                  ))}
                </div>
                <div className="gate-overlay-card static">
                  <div className="gate-lock-icon"><Lock size={22} /></div>
                  <h3>{isDenied ? 'Access Not Approved' : isPending ? 'Approval Pending' : 'Members-Only Schedule'}</h3>
                  <p>
                    {isDenied
                      ? 'Club Admin has not approved this account for run details. Reach out to the crew if you think this is a mistake.'
                      : isPending
                        ? 'Your access request is with Club Admin. This page updates automatically the moment you are approved.'
                        : `Sign in to see full details for all ${filteredEvents.length} sessions and reserve your spot.`}
                  </p>
                  {!user && (
                    <button onClick={() => setShowLoginPortal(true)} className="btn btn-primary">Sign In / Register</button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />

      <RegisterModal
        isOpen={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        preselectedEvent={selectedEventName}
      />
    </>
  );
}
