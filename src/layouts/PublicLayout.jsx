import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogIn, Mail, MapPin, Menu, Phone, UserPlus, X } from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import ThemeToggle from '../components/common/ThemeToggle';
import LanguageSelector from '../components/common/LanguageSelector';
import { useAuth } from '../context/AuthContext';
import { useCMS } from '../context/CMSContext';

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const { navigation, footer, banners, site } = useCMS();
  const navigate = useNavigate();

  const activeBanners = (banners || []).filter(
    (b) => !b.status || String(b.status).toLowerCase() === 'published' || b.is_active
  );

  // Use CMS navigation links when available, preserving active status
  const navLinks =
    navigation && navigation.length > 0
      ? navigation.filter((n) => n.is_active !== false && String(n.status || 'published').toLowerCase() !== 'draft')
      : [
          { label: 'Home', url: '/' },
          { label: 'Courses', url: '/courses' },
          { label: 'Categories', url: '/categories' },
          { label: 'Instructors', url: '/instructors' },
          { label: 'About', url: '/about' },
          { label: 'FAQ', url: '/faq' },
          { label: 'Contact', url: '/contact' },
        ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#111827] text-[#1E293B] dark:text-slate-100">
      {/* Dynamic CMS Top Announcement Banners */}
      {activeBanners.length > 0 && (
        <div className="bg-[#111827] text-white border-b border-slate-800 px-4 py-2 text-center text-xs font-medium">
          <span className="inline-block px-2 py-0.5 rounded bg-[#FACC15] text-[#111827] font-bold mr-2">
            {activeBanners[0].badge || 'Notice'}
          </span>
          <span>{activeBanners[0].text || activeBanners[0].title}</span>
          {activeBanners[0].link_url && (
            <Link to={activeBanners[0].link_url} className="ml-2 text-[#F97316] font-semibold underline">
              {activeBanners[0].link_label || 'Learn more'}
            </Link>
          )}
        </div>
      )}

      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <BrandLogo size="md" showTagline />
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => {
              const path = item.url || item.path || '/';
              return (
                <NavLink
                  key={path + item.label}
                  to={path}
                  end={path === '/'}
                  className={({ isActive }) =>
                    `px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#DC2626] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#DC2626] hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`
                  }
                >
                  {item.label || item.title}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageSelector compact />
            <ThemeToggle />

            {isAuthenticated ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to={isAdmin ? '/professional/dashboard' : '/student/dashboard'}
                  className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-sm font-semibold hover:bg-red-700 transition-colors"
                >
                  {isAdmin ? 'Admin Portal' : user?.full_name?.split(' ')[0] || 'Dashboard'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:border-[#F97316] transition-colors"
                >
                  <LogIn className="w-4 h-4 text-[#F97316]" />
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-sm font-semibold hover:bg-red-700 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  Register
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-4 space-y-2 animate-fade-in">
            {navLinks.map((item) => {
              const path = item.url || item.path || '/';
              return (
                <NavLink
                  key={path + item.label}
                  to={path}
                  end={path === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      isActive
                        ? 'bg-[#DC2626] text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`
                  }
                >
                  {item.label || item.title}
                </NavLink>
              );
            })}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <Link
                    to={isAdmin ? '/professional/dashboard' : '/student/dashboard'}
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-sm font-semibold"
                  >
                    Go to Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="text-center px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="text-center px-4 py-2.5 rounded-xl bg-[#DC2626] text-white text-sm font-semibold"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* CMS-driven Footer */}
      <footer className="bg-[#111827] text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <BrandLogo size="md" lightText showTagline />
            <p className="mt-4 text-sm text-slate-400 leading-relaxed">
              {footer?.description ||
                site?.tagline ||
                'Empowering learners and institutions with modern, structured digital education.'}
            </p>
            {(footer?.facebook_url || footer?.twitter_url || footer?.linkedin_url || footer?.youtube_url) && (
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                {footer.facebook_url && (
                  <a href={footer.facebook_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-slate-800 hover:text-[#FACC15]">
                    Facebook
                  </a>
                )}
                {footer.twitter_url && (
                  <a href={footer.twitter_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-slate-800 hover:text-[#FACC15]">
                    Twitter / X
                  </a>
                )}
                {footer.linkedin_url && (
                  <a href={footer.linkedin_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-slate-800 hover:text-[#FACC15]">
                    LinkedIn
                  </a>
                )}
                {footer.youtube_url && (
                  <a href={footer.youtube_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-slate-800 hover:text-[#FACC15]">
                    YouTube
                  </a>
                )}
              </div>
            )}
          </div>

          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-sm">
              {(footer?.quick_links_text
                ? String(footer.quick_links_text)
                    .split('\n')
                    .map((line) => line.split('|').map((s) => s.trim()))
                    .filter(([label]) => label)
                    .map(([label, url]) => ({ label, url: url || '/' }))
                : footer?.quick_links && footer.quick_links.length > 0
                ? footer.quick_links
                : [
                    { label: 'Explore Courses', url: '/courses' },
                    { label: 'Course Categories', url: '/categories' },
                    { label: 'Our Instructors', url: '/instructors' },
                    { label: 'About AQOONLEARN', url: '/about' },
                  ]
              ).map((lnk, idx) => (
                <li key={idx}>
                  <Link to={lnk.url || '/'} className="hover:text-[#FACC15] transition-colors">
                    {lnk.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Support & Legal
            </h4>
            <ul className="space-y-2.5 text-sm">
              {(footer?.legal_links_text
                ? String(footer.legal_links_text)
                    .split('\n')
                    .map((line) => line.split('|').map((s) => s.trim()))
                    .filter(([label]) => label)
                    .map(([label, url]) => ({ label, url: url || '/' }))
                : footer?.legal_links && footer.legal_links.length > 0
                ? footer.legal_links
                : [
                    { label: 'Help & FAQ', url: '/faq' },
                    { label: 'Contact Support', url: '/contact' },
                    { label: 'Privacy Policy', url: '/privacy-policy' },
                    { label: 'Terms & Conditions', url: '/terms' },
                  ]
              ).map((lnk, idx) => (
                <li key={idx}>
                  <Link to={lnk.url || '/'} className="hover:text-[#FACC15] transition-colors">
                    {lnk.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Contact Information
            </h4>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                <span>{footer?.contact_email || site?.contact_email || 'support@aqoonlearn.edu'}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                <span>{footer?.contact_phone || site?.contact_phone || '+252 61 000 0000'}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                <span>{footer?.address || site?.address || 'University Campus Innovation Hub'}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800/80 py-5 px-4 text-center text-xs text-slate-500">
          {footer?.copyright ||
            `© ${new Date().getFullYear()} ${site?.name || 'AQOONLEARN'}. All rights reserved.`}
        </div>
      </footer>
    </div>
  );
}
