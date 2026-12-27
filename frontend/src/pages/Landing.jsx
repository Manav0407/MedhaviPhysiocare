import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import GoogleReviews from '../components/GoogleReviews';
import { getTherapistProfile } from '../services/api';
import { SiGmail, SiInstagram } from 'react-icons/si';
import defaultWhyChooseUs from '../constants/defaultWhyChooseUs';

// Fallback while loading
const DEFAULT = {
  name: 'Dr. Kshipra Gupta (PT)',
  title: 'BPT, MIAP | Certified Orthopaedic Manual & Dry Needling Therapist',
  tagline: 'Care That Connects - Results That Reflect',
  taglineHighlight: 'Results That Reflect',
  heroSubtitle: 'Expert physiotherapy, orthopaedic manual therapy, and dry needling care in Noida by Dr. Kshipra Gupta (PT).',
  acceptingPatients: true,
  patientsCount: '1500+',
  yearsExperience: '10+',
  satisfactionRate: '99%',
  specializations: [
    'Orthopaedic Manual Therapy',
    'Dry Needling Therapy',
    'BPT, MIAP Practitioner',
    'Sports & Musculoskeletal Rehab',
  ],
  services: [
    { icon: '👐', title: 'Corrective manual therapy' },
    { icon: '🎯', title: 'Targeted exercise therapy' },
    { icon: '🏋️', title: 'Phasewise mobility, strength and endurance training' },
    { icon: '🧍', title: 'Postural re-education' },
    { icon: '🏃', title: 'Functional training' },
    { icon: '💆', title: 'Myofascial release (MFR)' },
    { icon: '⚡', title: 'Advanced electrotherapy' },
    { icon: '🩹', title: 'Pain management program' },
    { icon: '⚖️', title: 'Balance and gait re-training' },
    { icon: '📍', title: 'Dry needling and dry cupping' },
    { icon: '📋', title: 'Personalised rehab plans' },
    { icon: '🏠', title: 'Home visits and tele consultations available' },
  ],
  whyChooseUs: defaultWhyChooseUs,
  testimonials: [
    { name: 'Pooja S.', text: 'Dr. Kshipra Gupta provided exceptional care for my chronic back pain. Her manual therapy sessions made a remarkable difference!', rating: 5 },
    { name: 'Rahul V.', text: 'The dry needling treatment at Medhavi Physiocare worked wonders for my neck stiffness. Highly recommended!', rating: 5 },
  ],
  contact: {
    address: 'A-168 LGF, Sector-41, Noida',
    phone: '+91-8448379801',
    email: 'medhaviphysiocare@gmail.com',
    instagram: 'medhaviphysiocare',
  },
};

export default function Landing() {
  const [data, setData] = useState(DEFAULT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTherapistProfile()
      .then(({ data: d }) => setData({
        ...DEFAULT,
        ...d,
        contact: { ...DEFAULT.contact, ...d.contact },
      }))
      .catch(() => {/* use DEFAULT */})
      .finally(() => setLoading(false));
  }, []);

  const p = data;
  const instagramHandle = p.contact?.instagram?.trim().replace(/^@/, '');

  // Split tagline into regular + highlighted part
  const renderTagline = () => {
    if (!p.taglineHighlight || !p.tagline.includes(p.taglineHighlight)) {
      return <h1 className="landing-hero-title">{p.tagline}</h1>;
    }
    const parts = p.tagline.split(p.taglineHighlight);
    return (
      <h1 className="landing-hero-title">
        {parts[0]}<span style={{ color: '#E5D2B8' }}>{p.taglineHighlight}</span>{parts[1]}
      </h1>
    );
  };

  return (
    <div style={{ background: 'white' }}>
      <Navbar />

      {/* Hero */}
      <section className="landing-hero-section" style={{
        background: 'linear-gradient(135deg, #725C3A 0%, #809671 60%, #B38792 100%)',
        color: 'white',
      }}>
        <div className="landing-hero-grid">
          <div>
            {p.acceptingPatients && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.15)', borderRadius: 20, padding: '6px 16px', fontSize: '0.85rem', marginBottom: 20 }}>
                ✅ Accepting new patients
              </div>
            )}
            {renderTagline()}
            <p style={{ fontSize: '1.1rem', opacity: 0.9, maxWidth: 480, lineHeight: 1.7, marginBottom: 32 }}>
              {p.heroSubtitle}
            </p>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <Link to="/register" className="btn btn-lg" style={{ background: '#B38792', color: 'white', fontWeight: 700 }}>
                Book Appointment
              </Link>
            </div>
          </div>

          {/* Hero card */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{
              background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(10px)',
              borderRadius: 20, padding: 32, border: '1px solid rgba(255,255,255,0.2)',
              width: '100%', maxWidth: 380,
            }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem', marginBottom: 16 }}>👩‍⚕️</div>
              <h3 style={{ fontSize: '1.3rem', fontWeight: 700 }}>{p.name}</h3>
              <p style={{ opacity: 0.8, fontSize: '0.9rem', marginTop: 6 }}>{p.title}</p>
              <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.2)', margin: '20px 0' }} />
              {(p.specializations || []).map(s => (
                <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: '0.9rem' }}>
                  <span style={{ color: '#E5D2B8' }}>✓</span> {s}
                </div>
              ))}
              <Link to="/register" className="btn btn-lg" style={{ marginTop: 20, width: '100%', background: 'white', color: '#809671', justifyContent: 'center' }}>
                Schedule a Session
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Services */}
      {(p.services || []).length > 0 && (
        <section id="services" className="landing-section" style={{ background: 'white' }}>
          <div className="landing-section-inner">
            <div style={{ textAlign: 'center', marginBottom: 32 }}>
              <span style={{ color: '#809671', fontWeight: 600, fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Services</span>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 800, marginTop: 8, color: '#1e293b' }}>What We Treat</h2>
            </div>
            <div className="landing-services-grid">
              {p.services.map((s, i) => (
                <div key={i} className="landing-service-item">
                  <span className="landing-service-icon" aria-hidden="true">{s.icon}</span>
                  <h3 className="landing-service-title">{s.title}</h3>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {(p.whyChooseUs || []).length > 0 && (
        <section id="why-choose-us" className="landing-section why-choose-us-section">
          <div className="landing-section-inner">
            <div className="why-choose-us-header">
              <span>Why Choose Us?</span>
              <h2>Care focused on your recovery</h2>
            </div>
            <div className="why-choose-us-grid">
              {p.whyChooseUs.map((item, index) => (
                <article className="why-choose-us-item" key={`${item}-${index}`}>
                  <span className="why-choose-us-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3>{item}</h3>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <GoogleReviews
        businessName={p.name}
        address={p.contact?.address}
        reviewImages={p.googleReviewImages || []}
      />

      {/* How It Works */}
      <section className="landing-section" style={{ background: 'linear-gradient(135deg, #725C3A, #809671)' }}>
        <div className="landing-section-inner" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: 'white', marginBottom: 12 }}>How It Works</h2>
          <p style={{ color: 'rgba(255,255,255,0.75)', marginBottom: 48 }}>Get started in 3 simple steps</p>
          <div className="landing-steps-grid">
            {[
              { step: '01', title: 'Create Account', desc: 'Register in under 2 minutes with your basic details.' },
              { step: '02', title: 'Pick a Slot', desc: 'Browse available appointment slots and choose a time that works.' },
              { step: '03', title: 'Attend & Recover', desc: 'Show up, receive expert treatment, track your progress online.' },
            ].map(s => (
              <div key={s.step} style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 16, padding: 32, border: '1px solid rgba(255,255,255,0.15)' }}>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#E5D2B8', marginBottom: 12 }}>{s.step}</div>
                <h3 style={{ color: 'white', fontWeight: 700, marginBottom: 8 }}>{s.title}</h3>
                <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.9rem', lineHeight: 1.6 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section id="contact" className="landing-section" style={{ background: 'white' }}>
        <div className="landing-section-inner-sm">
          <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#1e293b', marginBottom: 12 }}>Ready to Start Your Recovery?</h2>
          <p style={{ color: '#64748b', marginBottom: 32 }}>
            {p.contact?.address && <>📍 {p.contact.address}<br /></>}
            {p.contact?.phone && <>{`📞 ${p.contact.phone}`}</>}
            {p.contact?.phone && (p.contact?.email || instagramHandle) && <>&nbsp;|&nbsp;</>}
            {p.contact?.email && (
              <>
                <SiGmail aria-hidden="true" style={{ color: '#EA4335', verticalAlign: '-0.2em', marginRight: 5 }} />
                {p.contact.email}
              </>
            )}
            {p.contact?.email && instagramHandle && <>&nbsp;|&nbsp;</>}
            {instagramHandle && (
              <a
                href={`https://www.instagram.com/${encodeURIComponent(instagramHandle)}/`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <SiInstagram aria-hidden="true" style={{ color: '#E4405F', verticalAlign: '-0.2em', marginRight: 5 }} />
                @{instagramHandle}
              </a>
            )}
          </p>
          <Link to="/register" className="btn btn-primary btn-lg">Book Your First Appointment</Link>
        </div>
      </section>

      <footer style={{ background: '#725C3A', color: 'rgba(255,255,255,0.75)', padding: '32px 24px', textAlign: 'center', fontSize: '0.875rem' }}>
        © {new Date().getFullYear()} Physiocare – {p.name}. All rights reserved.
      </footer>
    </div>
  );
}
