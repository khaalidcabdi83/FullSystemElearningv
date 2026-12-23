import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Target, Users } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import contentService from '../../services/contentService';
import { extractApiError, normalizeObjectResponse, resolveMediaUrl } from '../../utils/formatters';

export default function AboutPage() {
  const [content, setContent] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle(content?.seo_title || 'About Us', content?.seo_description);

  const loadAbout = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contentService.getPageContent('about');
      setContent(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load About page content.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAbout();
  }, []);

  if (loading) return <LoadingScreen message="Loading About AQOONLEARN..." />;

  const heroImage = resolveMediaUrl(content.hero_image || content.image_url);
  const pillars = Array.isArray(content.pillars) ? content.pillars : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {error && <ErrorBanner message={error} onRetry={loadAbout} />}

      <section className="grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-red-50 dark:bg-red-950/60 text-[#DC2626] text-xs font-bold uppercase tracking-wider">
            About AQOONLEARN
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {content.heading || content.title || 'Transforming Higher Education & Digital Learning'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {content.description ||
              content.body ||
              'AQOONLEARN is an enterprise-ready E-Learning Management System engineered to connect instructors, administrators, and students in a unified learning environment.'}
          </p>
        </div>
        <div className="lg:col-span-5">
          <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 aspect-[4/3] flex items-center justify-center shadow-sm">
            {heroImage ? (
              <img src={heroImage} alt={content.heading || 'About AQOONLEARN'} className="w-full h-full object-cover" />
            ) : (
              <Users className="w-16 h-16 text-[#DC2626]" />
            )}
          </div>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-950/50 text-[#DC2626] flex items-center justify-center">
            <Target className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold">Our Mission</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {content.mission || 'To deliver accessible, verifiable, and high-impact university and professional education.'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#F97316] flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold">Our Vision</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {content.vision || 'To set the benchmark for academic excellence, transparent progress tracking, and credential integrity.'}
          </p>
        </div>
      </section>

      {pillars.length > 0 && (
        <section className="space-y-6">
          <h2 className="text-2xl font-extrabold">Core Institutional Pillars</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {pillars.map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-2"
              >
                <CheckCircle2 className="w-5 h-5 text-[#F97316]" />
                <h3 className="font-bold text-base">{item.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
