import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FiMenu, FiX, FiUser, FiLogOut } from 'react-icons/fi';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
    setMenuOpen(false);
  };

  const handleNavClick = (id) => (e) => {
    e.preventDefault();
    setMenuOpen(false);
    if (window.location.pathname === '/') {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/', { replace: false });
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  };

  return (
    <nav aria-label="Primary navigation" style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(8px)',
      borderBottom: '1px solid #CCC7BF',
    }}>
      {/* Top bar */}
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64, padding: '0 24px' }}>
        <Link to="/" className="navbar-brand" aria-label="Medhavi Physiocare home">
          <img src="/medhavi-physiocare-logo.png?v=20261205-1951" alt="Medhavi Physiocare" />
        </Link>

        {/* Desktop links */}
        <div className="navbar-links">
          <a href="#services" onClick={handleNavClick('services')} style={{ color: '#475569', cursor: 'pointer' }}>Services</a>
          <a href="#contact" onClick={handleNavClick('contact')} style={{ color: '#475569', cursor: 'pointer' }}>Contact</a>
          {!user ? (
            <>
              <Link to="/login" className="btn btn-outline btn-sm">Log In</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Book Now</Link>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Link to={user.role === 'admin' ? '/admin' : '/patient'} className="btn btn-outline btn-sm">
                <FiUser /> Dashboard
              </Link>
              <button onClick={handleLogout} className="btn btn-sm" style={{ background: '#fee2e2', color: '#dc2626' }}>
                <FiLogOut /> Logout
              </button>
            </div>
          )}
        </div>

        {/* Mobile hamburger */}
        <button className="navbar-mobile-toggle" onClick={() => setMenuOpen(o => !o)}
          aria-label="Toggle navigation menu" aria-expanded={menuOpen} aria-controls="mobile-navigation">
          {menuOpen ? <FiX /> : <FiMenu />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div className="navbar-mobile-menu" id="mobile-navigation">
          <a href="#services" onClick={handleNavClick('services')}>Services</a>
          <a href="#contact" onClick={handleNavClick('contact')}>Contact</a>
          <div className="nav-btn-row">
            {!user ? (
              <>
                <Link to="/login" className="btn btn-outline btn-sm nav-btn-full" onClick={() => setMenuOpen(false)}>Log In</Link>
                <Link to="/register" className="btn btn-primary btn-sm nav-btn-full" onClick={() => setMenuOpen(false)}>Book Now</Link>
              </>
            ) : (
              <>
                <Link to={user.role === 'admin' ? '/admin' : '/patient'} className="btn btn-outline btn-sm nav-btn-full" onClick={() => setMenuOpen(false)}>
                  <FiUser /> Dashboard
                </Link>
                <button onClick={handleLogout} className="btn btn-sm nav-btn-full nav-btn-logout">
                  <FiLogOut /> Logout
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
