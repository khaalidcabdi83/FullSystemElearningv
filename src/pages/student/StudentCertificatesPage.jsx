import React, { useEffect, useState } from 'react';
import { Award, Download, Eye, Printer, ShieldCheck } from 'lucide-react';
import BrandLogo from '../../components/common/BrandLogo';
import EmptyState from '../../components/common/EmptyState';
import ErrorBanner from '../../components/common/ErrorBanner';
import LoadingScreen from '../../components/common/LoadingScreen';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import userService from '../../services/userService';
import { extractApiError, formatDate, normalizeArrayResponse } from '../../utils/formatters';

export default function StudentCertificatesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCert, setSelectedCert] = useState(null);

  useDocumentTitle('Certificates');

  const loadCertificates = async () => {
    if (!user?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await userService.getCertificates(user.id);
      setCertificates(normalizeArrayResponse(res, ['certificates', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load certificates.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, [user?.id]);

  const handleDownload = async (cert) => {
    try {
      const res = await userService.downloadCertificate(cert.id);
      const blob = new Blob([res.data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AQOONLEARN-Certificate-${cert.certificate_code || cert.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractApiError(err, 'Certificate PDF download unavailable; you can print the verified preview.'));
      setSelectedCert(cert);
    }
  };

  if (loading) return <LoadingScreen message="Loading your certificates..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold">My Certificates</h2>
        <p className="text-xs text-slate-500 mt-1">
          Verified certificates issued strictly upon satisfying course completion requirements.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCertificates} />}

      {certificates.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No certificates earned yet"
          description="Complete all required lessons and criteria in a course to unlock your verified certificate."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-xl bg-yellow-50 dark:bg-yellow-950/60 text-amber-500 flex items-center justify-center">
                  <Award className="w-6 h-6" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold">{cert.course_title}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Recipient: {cert.student_name || user?.full_name}
                </p>
                <p className="text-xs text-slate-500">
                  Certificate ID: <strong>{cert.certificate_code || cert.serial_number || cert.id}</strong>
                </p>
                <p className="text-xs text-slate-500">
                  Issued: {formatDate(cert.issued_at || cert.created_at)}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedCert(cert)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#F97316]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(cert)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-red-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Printable Verified Certificate Modal */}
      <Modal
        isOpen={Boolean(selectedCert)}
        onClose={() => setSelectedCert(null)}
        title="Verified Certificate Preview"
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              <Printer className="w-4 h-4" />
              Print Certificate
            </button>
          </>
        }
      >
        {selectedCert && (
          <div className="border-8 border-double border-[#1E293B] dark:border-slate-700 rounded-2xl p-8 sm:p-10 text-center space-y-5 bg-white dark:bg-slate-950">
            <div className="flex justify-center">
              <BrandLogo size="lg" />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#F97316]">
              Certificate of Completion
            </p>
            <p className="text-sm text-slate-500">This certifies that</p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] dark:text-white">
              {selectedCert.student_name || user?.full_name}
            </h3>
            <p className="text-xs text-slate-500">
              Student ID: {selectedCert.student_code || user?.student_code || user?.id}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              has successfully completed all academic requirements for the course
            </p>
            <h4 className="text-xl font-bold text-[#DC2626]">{selectedCert.course_title}</h4>
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-4 text-xs text-slate-500">
              <div>
                <p className="font-bold text-[#1E293B] dark:text-white">
                  {formatDate(selectedCert.issued_at || selectedCert.created_at)}
                </p>
                <p>Issue Date</p>
              </div>
              <div>
                <p className="font-bold text-[#1E293B] dark:text-white">
                  {selectedCert.certificate_code || selectedCert.serial_number || selectedCert.id}
                </p>
                <p>Verification Serial</p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
