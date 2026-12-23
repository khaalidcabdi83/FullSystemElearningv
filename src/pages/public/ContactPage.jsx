import React, { useEffect, useState } from 'react';
import { Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../components/common/LoadingScreen';
import { FormInput, FormTextarea } from '../../components/forms/FormControls';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import contentService from '../../services/contentService';
import { extractApiError, normalizeObjectResponse } from '../../utils/formatters';

export default function ContactPage() {
  const [cmsContact, setCmsContact] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const { toast } = useToast();

  useDocumentTitle(cmsContact?.seo_title || 'Contact Us', cmsContact?.seo_description);

  const loadContact = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contentService.getPageContent('contact');
      setCmsContact(normalizeObjectResponse(res));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load contact information.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContact();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await contentService.submitContactForm(form);
      toast.success('Your inquiry has been sent. Our team will respond shortly.');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to send contact message.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen message="Loading contact page..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
          Get in Touch
        </span>
        <h1 className="text-3xl font-extrabold mt-1">
          {cmsContact.heading || 'Contact AQOONLEARN'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
          {cmsContact.description ||
            'Have questions about admissions, enrollments, or institutional partnerships? Reach out to our support desk.'}
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadContact} />}

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          {[
            {
              icon: Mail,
              title: 'Email Address',
              value: cmsContact.email || 'support@aqoonlearn.edu',
            },
            {
              icon: Phone,
              title: 'Phone Number',
              value: cmsContact.phone || '+252 61 000 0000',
            },
            {
              icon: MapPin,
              title: 'Campus / Office',
              value: cmsContact.address || 'University Academic Complex, Main Campus',
            },
            {
              icon: Clock,
              title: 'Support Hours',
              value: cmsContact.hours || 'Saturday – Thursday, 8:00 AM – 5:00 PM',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-start gap-4"
              >
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/60 text-[#DC2626] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {item.title}
                  </p>
                  <p className="text-sm font-semibold mt-1">{item.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-4 shadow-xs"
        >
          <h2 className="text-xl font-bold">Send a Message</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <FormInput
              label="Full Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Your name"
            />
            <FormInput
              label="Email Address"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
          </div>
          <FormInput
            label="Subject"
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="How can we help?"
          />
          <FormTextarea
            label="Message"
            required
            rows={5}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Write your detailed inquiry..."
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {submitting ? <Spinner size="sm" /> : <Send className="w-4 h-4" />}
            Send Message
          </button>
        </form>
      </div>
    </div>
  );
}
