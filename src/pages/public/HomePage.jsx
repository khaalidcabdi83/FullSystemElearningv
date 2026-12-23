import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FolderOpen,
  Mail,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import CourseCard from '../../components/common/CourseCard';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import EmptyState from '../../components/common/EmptyState';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import contentService from '../../services/contentService';
import courseService from '../../services/courseService';
import {
  extractApiError,
  normalizeArrayResponse,
  normalizeObjectResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function HomePage() {
  const [pageData, setPageData] = useState({});
  const [heroes, setHeroes] = useState([]);
  const [featuredCourses, setFeaturedCourses] = useState([]);
  const [latestCourses, setLatestCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [testimonials, setTestimonials] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [stats, setStats] = useState([]);
  const [whyChooseUs, setWhyChooseUs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [openFaq, setOpenFaq] = useState(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const navigate = useNavigate();
  const { toast } = useToast();

  useDocumentTitle(
    pageData?.seo_title || 'Home',
    pageData?.seo_description || 'AQOONLEARN Enterprise E-Learning Management System'
  );

  const fetchHomeContent = async () => {
    setLoading(true);
    setError('');
    try {
      const [
        homeRes,
        heroRes,
        featuredRes,
        latestRes,
        catRes,
        instRes,
        testRes,
        faqRes,
        statsRes,
        whyRes,
      ] = await Promise.allSettled([
        contentService.getPageContent('home'),
        contentService.getHeroSections(),
        courseService.getFeaturedCourses({ limit: 6 }),
        courseService.getLatestCourses({ limit: 6 }),
        courseService.getCategories({ limit: 8 }),
        courseService.getInstructors({ limit: 4 }),
        contentService.getTestimonials({ status: 'Published', limit: 6 }),
        contentService.getFaqs({ status: 'Published', limit: 6 }),
        contentService.getStats(),
        contentService.getWhyChooseUs(),
      ]);

      if (homeRes.status === 'fulfilled') setPageData(normalizeObjectResponse(homeRes.value));
      if (heroRes.status === 'fulfilled') setHeroes(normalizeArrayResponse(heroRes.value, ['heroes', 'items', 'data']));
      if (featuredRes.status === 'fulfilled') setFeaturedCourses(normalizeArrayResponse(featuredRes.value, ['courses', 'items', 'data']));
      if (latestRes.status === 'fulfilled') setLatestCourses(normalizeArrayResponse(latestRes.value, ['courses', 'items', 'data']));
      if (catRes.status === 'fulfilled') setCategories(normalizeArrayResponse(catRes.value, ['categories', 'items', 'data']));
      if (instRes.status === 'fulfilled') setInstructors(normalizeArrayResponse(instRes.value, ['instructors', 'items', 'data']));
      if (testRes.status === 'fulfilled') setTestimonials(normalizeArrayResponse(testRes.value, ['testimonials', 'items', 'data']));
      if (faqRes.status === 'fulfilled') setFaqs(normalizeArrayResponse(faqRes.value, ['faqs', 'items', 'data']));
      if (statsRes.status === 'fulfilled') setStats(normalizeArrayResponse(statsRes.value, ['stats', 'statistics', 'items', 'data']));
      if (whyRes.status === 'fulfilled') setWhyChooseUs(normalizeArrayResponse(whyRes.value, ['items', 'features', 'data']));

      const allFailed = [homeRes, featuredRes, catRes].every((r) => r.status === 'rejected');
      if (allFailed) {
        setError('Unable to connect to the AQOONLEARN backend API. Please verify your PHP API server is running.');
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHomeContent();
  }, []);

  const handleCourseSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/courses?q=${encodeURIComponent(q)}` : '/courses');
  };

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      await contentService.subscribeNewsletter(newsletterEmail.trim());
      toast.success('Thank you for subscribing to AQOONLEARN updates!');
      setNewsletterEmail('');
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to subscribe right now.'));
    } finally {
      setSubscribing(false);
    }
  };

  if (loading) {
    return <LoadingScreen message="Loading AQOONLEARN..." />;
  }

  const activeHero =
    heroes.find((h) => String(h.status || 'published').toLowerCase() === 'published') ||
    heroes[0] ||
    {};

  const heroTitle =
    activeHero.heading || pageData.hero_heading || 'Advance Your Career with Structured Digital Education';
  const heroDesc =
    activeHero.description ||
    pageData.hero_description ||
    'Explore university-grade courses, live progress tracking, and verified certificates built on AQOONLEARN.';
  const heroImage = resolveMediaUrl(activeHero.image_url || pageData.hero_image);

  return (
    <div>
      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <ErrorBanner message={error} onRetry={fetchHomeContent} />
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#111827] via-[#1E293B] to-[#111827] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-[#FACC15]">
              <Sparkles className="w-3.5 h-3.5" />
              {activeHero.badge || pageData.hero_badge || 'AQOONLEARN LMS Platform'}
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              {heroDesc}
            </p>

            {/* Course Search Bar */}
            <form
              onSubmit={handleCourseSearch}
              className="flex flex-col sm:flex-row gap-2.5 max-w-xl bg-white dark:bg-slate-900 p-2 rounded-2xl shadow-xl"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search courses, skills, or instructors..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-[#1E293B] dark:text-white bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold transition-colors shrink-0"
              >
                Search Courses
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={activeHero.primary_cta_url || '/courses'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold transition-colors"
              >
                {activeHero.primary_cta_label || 'Browse Courses'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={activeHero.secondary_cta_url || '/register'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-sm font-semibold transition-colors"
              >
                {activeHero.secondary_cta_label || 'Start Learning'}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl overflow-hidden border border-white/10 bg-slate-900/60 shadow-2xl aspect-[4/3] flex items-center justify-center">
              {heroImage ? (
                <img src={heroImage} alt={heroTitle} className="w-full h-full object-cover" />
              ) : (
                <div className="p-8 text-center space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-[#DC2626]/20 border border-[#DC2626]/40 flex items-center justify-center">
                    <BookOpen className="w-8 h-8 text-[#FACC15]" />
                  </div>
                  <p className="text-sm font-semibold text-slate-200">
                    {pageData?.hero_image_caption || 'Interactive Courses, Verified Certificates & Analytics'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Learning Statistics */}
      {stats.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((st, idx) => (
              <div
                key={st.id || idx}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-md text-center"
              >
                <p className="text-2xl sm:text-3xl font-extrabold text-[#DC2626]">
                  {st.value ?? st.count ?? '0'}
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  {st.label || st.title}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Popular Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
              Explore Disciplines
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
              {pageData.categories_heading || 'Popular Categories'}
            </h2>
          </div>
          <Link to="/categories" className="text-sm font-semibold text-[#DC2626] hover:underline">
            All Categories →
          </Link>
        </div>

        {categories.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No categories published yet"
            description="Categories created by administrators will appear here."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/courses?category=${encodeURIComponent(cat.slug || cat.id)}`}
                className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-[#DC2626] transition-all shadow-xs"
              >
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-[#DC2626] flex items-center justify-center mb-3 group-hover:bg-[#DC2626] group-hover:text-white transition-colors">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-[#1E293B] dark:text-white">{cat.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {cat.courses_count ?? 0} Courses
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Courses */}
      <section className="bg-slate-100/70 dark:bg-slate-900/40 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                Curated Selection
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
                {pageData.featured_heading || 'Featured Courses'}
              </h2>
            </div>
            <Link to="/courses" className="text-sm font-semibold text-[#DC2626] hover:underline">
              View All Courses →
            </Link>
          </div>

          {featuredCourses.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No featured courses yet"
              description="Published featured courses from the backend will be showcased here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredCourses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Latest Courses */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
              Recently Added
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
              {pageData.latest_heading || 'Latest Courses'}
            </h2>
          </div>
          <Link to="/courses?sort=latest" className="text-sm font-semibold text-[#DC2626] hover:underline">
            Explore New Releases →
          </Link>
        </div>

        {latestCourses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No recent courses available"
            description="Newly published courses will appear here automatically."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>

      {/* Why Choose Us */}
      {(whyChooseUs.length > 0 || pageData.why_choose_us?.length > 0) && (
        <section className="bg-[#111827] text-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
                Why Choose AQOONLEARN
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">
                {pageData.why_heading || 'Built for Academic Rigor & Career Growth'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {(whyChooseUs.length > 0 ? whyChooseUs : pageData.why_choose_us || []).map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#DC2626]/20 text-[#F97316] flex items-center justify-center">
                    {idx % 3 === 0 ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : idx % 3 === 1 ? (
                      <Award className="w-5 h-5" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                  </div>
                  <h3 className="font-bold text-base">{item.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Instructors Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
              Learn from Experts
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
              {pageData.instructors_heading || 'Meet Our Instructors'}
            </h2>
          </div>
          <Link to="/instructors" className="text-sm font-semibold text-[#DC2626] hover:underline">
            All Instructors →
          </Link>
        </div>

        {instructors.length === 0 ? (
          <EmptyState icon={Users} title="No instructors listed yet" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {instructors.map((inst) => (
              <Link
                key={inst.id}
                to={`/instructors/${inst.id}`}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center hover:border-[#F97316] transition-all shadow-xs"
              >
                <div className="w-20 h-20 mx-auto rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
                  {inst.avatar || inst.photo ? (
                    <img
                      src={resolveMediaUrl(inst.avatar || inst.photo)}
                      alt={inst.full_name || inst.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Users className="w-8 h-8 text-[#DC2626]" />
                  )}
                </div>
                <h3 className="font-bold text-base text-[#1E293B] dark:text-white">
                  {inst.full_name || inst.name}
                </h3>
                <p className="text-xs font-medium text-[#F97316] mt-0.5">
                  {inst.specialty || inst.title || 'Senior Instructor'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                  {inst.bio}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Student Testimonials */}
      {testimonials.length > 0 && (
        <section className="bg-slate-100/70 dark:bg-slate-900/40 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                Student Voices
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
                {pageData.testimonials_heading || 'What Our Learners Say'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {testimonials.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[#FACC15] mb-3">
                      {Array.from({ length: Number(t.rating || 5) }).map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-[#FACC15]" />
                      ))}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      &ldquo;{t.quote || t.content || t.message}&rdquo;
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-sm font-bold text-[#1E293B] dark:text-white">
                      {t.student_name || t.name}
                    </p>
                    <p className="text-xs text-slate-500">{t.program || t.role || 'Student'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ Section */}
      {faqs.length > 0 && (
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
              Common Questions
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-1">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === (faq.id || idx);
              return (
                <div
                  key={faq.id || idx}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : faq.id || idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-[#1E293B] dark:text-white"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#DC2626]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-center mt-6">
            <Link to="/faq" className="text-sm font-semibold text-[#DC2626] hover:underline">
              View All FAQs →
            </Link>
          </div>
        </section>
      )}

      {/* Newsletter Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="rounded-3xl bg-gradient-to-r from-[#DC2626] to-[#F97316] p-8 sm:p-12 text-white flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              {pageData.newsletter_heading || 'Stay Updated with New Courses & Scholarships'}
            </h2>
            <p className="mt-2 text-sm text-white/90">
              {pageData.newsletter_description ||
                'Subscribe to receive announcements, course releases, and institutional updates.'}
            </p>
          </div>

          <form
            onSubmit={handleNewsletterSubmit}
            className="w-full max-w-md flex flex-col sm:flex-row gap-2.5 bg-white p-2 rounded-2xl shadow-lg"
          >
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email address"
                className="w-full pl-10 pr-3 py-2.5 text-sm text-[#1E293B] rounded-xl focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={subscribing}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#111827] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {subscribing && <Spinner size="sm" />}
              Subscribe
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
