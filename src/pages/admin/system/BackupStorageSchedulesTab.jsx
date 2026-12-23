import React, { useState } from 'react';
import {
  CalendarClock,
  Cloud,
  KeyRound,
  Plus,
  RefreshCcw,
  Save,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import { Spinner } from '../../../components/common/LoadingScreen';
import { useToast } from '../../../context/ToastContext';
import backupService from '../../../services/backupService';
import { extractApiError, formatDateTime } from '../../../utils/formatters';

export default function BackupStorageSchedulesTab({
  storageLocations = [],
  schedules = [],
  retentionPolicies = [],
  settings = {},
  onReload,
  activeSection,
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState(null);

  // Storage Modal State
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [storageForm, setStorageForm] = useState({
    name: '',
    storage_type: 's3_compatible',
    endpoint_url: '',
    bucket_or_path: '',
    region: 'us-east-1',
    path_prefix: 'aqoonlearn-backups/',
    access_key: '',
    secret_key: '',
    bearer_token: '',
    is_default: false,
    is_active: true,
  });

  // Schedule Modal State
  const [schedModalOpen, setSchedModalOpen] = useState(false);
  const [schedForm, setSchedForm] = useState({
    id: null,
    schedule_name: '',
    backup_scope: 'full',
    frequency: 'daily',
    run_at_time: '02:00:00',
    storage_location_id: '',
    compress_archive: true,
    encrypt_archive: true,
    verify_after_backup: true,
    is_enabled: true,
  });

  // Retention & Settings Local State
  const primaryPolicy = retentionPolicies[0] || {
    id: null,
    policy_name: 'Enterprise 30-Day Retention Policy',
    keep_daily: 7,
    keep_weekly: 4,
    keep_monthly: 3,
    max_total_archives: 30,
    max_storage_mb: 10240,
    auto_prune: 1,
    is_default: 1,
  };
  const [retForm, setRetForm] = useState(primaryPolicy);
  const [cfgForm, setCfgForm] = useState({
    encryption_enabled: settings.encryption_enabled !== '0',
    compression_enabled: settings.compression_enabled !== '0',
    verify_after_backup: settings.verify_after_backup !== '0',
    auto_pre_restore_snapshot: settings.auto_pre_restore_snapshot !== '0',
    include_uploads: settings.include_uploads !== '0',
    pitr_archive_binlogs: settings.pitr_archive_binlogs !== '0',
    staging_db_prefix: settings.staging_db_prefix || 'aqoonlearn_recovery_staging_',
  });

  const handleSaveStorage = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backupService.createStorageLocation(storageForm);
      toast.success('Backup storage location saved (credentials encrypted at rest).');
      setStorageModalOpen(false);
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTestStorage = async (id) => {
    setTestingId(id);
    try {
      const res = await backupService.testStorageLocation(id);
      const result = res.data?.data || res.data;
      if (result.status === 'reachable') {
        toast.success(result.message || 'Storage location reachable.');
      } else {
        toast.error(result.message || 'Storage test failed.');
      }
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteStorage = async (id) => {
    try {
      await backupService.deleteStorageLocation(id);
      toast.success('Storage location removed.');
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const openScheduleModal = (item = null) => {
    if (item) {
      setSchedForm({
        id: item.id,
        schedule_name: item.schedule_name,
        backup_scope: item.backup_scope,
        frequency: item.frequency,
        run_at_time: item.run_at_time || '02:00:00',
        storage_location_id: item.storage_location_id || '',
        compress_archive: Boolean(Number(item.compress_archive)),
        encrypt_archive: Boolean(Number(item.encrypt_archive)),
        verify_after_backup: Boolean(Number(item.verify_after_backup)),
        is_enabled: Boolean(Number(item.is_enabled)),
      });
    } else {
      setSchedForm({
        id: null,
        schedule_name: '',
        backup_scope: 'full',
        frequency: 'daily',
        run_at_time: '02:00:00',
        storage_location_id: storageLocations[0]?.id || '',
        compress_archive: true,
        encrypt_archive: true,
        verify_after_backup: true,
        is_enabled: true,
      });
    }
    setSchedModalOpen(true);
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (schedForm.id) {
        await backupService.updateSchedule(schedForm.id, schedForm);
      } else {
        await backupService.createSchedule(schedForm);
      }
      toast.success('Backup schedule saved.');
      setSchedModalOpen(false);
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSchedule = async (id) => {
    try {
      await backupService.deleteSchedule(id);
      toast.success('Schedule deleted.');
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleSaveRetention = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backupService.saveRetentionPolicy(retForm.id, retForm);
      toast.success('Retention policy updated.');
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await backupService.updateSettings(cfgForm);
      toast.success('Operational backup settings updated.');
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (activeSection === 'storage') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
              <Cloud className="w-5 h-5 text-[#F97316]" />
              Independent Backup Storage Destinations
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Store encrypted archives in protected server storage, AWS S3, S3-compatible buckets (MinIO, R2, Spaces), or remote HTTP vaults. Access keys are encrypted with AES-256-GCM and never returned in API responses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStorageModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Add Independent Storage
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {storageLocations.map((loc) => (
            <div
              key={loc.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-[#1E293B] dark:text-white">{loc.name}</h3>
                    {loc.is_default && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FACC15]/20 text-yellow-800 dark:text-[#FACC15]">
                        DEFAULT
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Type: <span className="font-semibold uppercase">{loc.storage_type}</span> &bull; Target:{' '}
                    <code className="text-xs">{loc.bucket_or_path}</code>
                  </p>
                  {loc.endpoint_url && (
                    <p className="text-[11px] text-slate-400 mt-0.5 break-all">{loc.endpoint_url}</p>
                  )}
                </div>
                <StatusBadge status={loc.last_test_status || 'untested'} />
              </div>

              {loc.last_test_message && (
                <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl">
                  {loc.last_test_message}
                </p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" />
                  {loc.has_credentials ? 'Encrypted credentials stored' : 'Server vault path'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testingId === loc.id}
                    onClick={() => handleTestStorage(loc.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {testingId === loc.id ? <Spinner size="sm" /> : <RefreshCcw className="w-3.5 h-3.5 text-[#F97316]" />}
                    Test Connectivity
                  </button>
                  {!loc.is_default && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStorage(loc.id)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Delete Storage Location"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <Modal
          isOpen={storageModalOpen}
          onClose={() => setStorageModalOpen(false)}
          title="Configure Independent Storage Target"
          subtitle="Credentials are AES-256-GCM encrypted before database persistence."
        >
          <form onSubmit={handleSaveStorage} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Display Name *</label>
                <input
                  required
                  value={storageForm.name}
                  onChange={(e) => setStorageForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Offsite S3 / MinIO Vault"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Storage Type</label>
                <select
                  value={storageForm.storage_type}
                  onChange={(e) => setStorageForm((p) => ({ ...p, storage_type: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  <option value="s3_compatible">S3-Compatible (MinIO / R2 / Spaces)</option>
                  <option value="s3">AWS S3</option>
                  <option value="remote_http">Remote HTTP Vault</option>
                  <option value="local">Local Server Directory (Non-Public)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Bucket Name or Protected Path *</label>
                <input
                  required
                  value={storageForm.bucket_or_path}
                  onChange={(e) => setStorageForm((p) => ({ ...p, bucket_or_path: e.target.value }))}
                  placeholder="aqoonlearn-offsite-backups"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Region</label>
                <input
                  value={storageForm.region}
                  onChange={(e) => setStorageForm((p) => ({ ...p, region: e.target.value }))}
                  placeholder="us-east-1"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Endpoint URL (for MinIO, R2, Remote HTTP)</label>
              <input
                value={storageForm.endpoint_url}
                onChange={(e) => setStorageForm((p) => ({ ...p, endpoint_url: e.target.value }))}
                placeholder="https://s3.example.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>

            {storageForm.storage_type !== 'local' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Access Key / Token</label>
                  <input
                    type="password"
                    value={storageForm.access_key}
                    onChange={(e) => setStorageForm((p) => ({ ...p, access_key: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Secret Key</label>
                  <input
                    type="password"
                    value={storageForm.secret_key}
                    onChange={(e) => setStorageForm((p) => ({ ...p, secret_key: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={storageForm.is_default}
                onChange={(e) => setStorageForm((p) => ({ ...p, is_default: e.target.checked }))}
              />
              Set as default target for new manual & scheduled backups
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStorageModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
              >
                {saving ? 'Encrypting & Saving...' : 'Save Storage Target'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Schedules, Retention & Automation Config Tab
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#DC2626]" />
            Automated Backup Schedules & Retention Policies
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Schedules execute unattended via Windows Task Scheduler / Linux cron even when no administrator is logged in.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openScheduleModal()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Add Schedule
        </button>
      </div>

      {/* Active Schedules Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Schedule</th>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">Frequency / Time</th>
              <th className="px-4 py-3">Security Flags</th>
              <th className="px-4 py-3">Next Scheduled Run</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {schedules.map((sch) => (
              <tr key={sch.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="px-4 py-3 font-semibold text-[#1E293B] dark:text-white">
                  {sch.schedule_name}
                  <div className="text-[11px] text-slate-400 font-normal">
                    Target: {sch.storage_name || 'Primary Vault'}
                  </div>
                </td>
                <td className="px-4 py-3 uppercase font-semibold">{sch.backup_scope}</td>
                <td className="px-4 py-3">
                  {sch.frequency} @ {sch.run_at_time}
                  <div className="text-[11px] text-slate-400">cron: {sch.cron_expression}</div>
                </td>
                <td className="px-4 py-3 space-x-1">
                  {Number(sch.compress_archive) === 1 && (
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">GZIP</span>
                  )}
                  {Number(sch.encrypt_archive) === 1 && (
                    <span className="px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-950/60 text-[#F97316] font-semibold">
                      AES-256-GCM
                    </span>
                  )}
                  {Number(sch.verify_after_backup) === 1 && (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold">
                      AUTO-VERIFY
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">{formatDateTime(sch.next_run_at)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={Number(sch.is_enabled) === 1 ? 'Active' : 'Inactive'} />
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => openScheduleModal(sch)}
                    className="text-[#F97316] font-semibold hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSchedule(sch.id)}
                    className="text-red-600 font-semibold hover:underline"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Retention Policy & Operational Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleSaveRetention}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <h3 className="font-bold text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F97316]" /> Retention Policy Rules
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Keep Daily</label>
              <input
                type="number"
                min="1"
                value={retForm.keep_daily}
                onChange={(e) => setRetForm((p) => ({ ...p, keep_daily: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Max Archives Kept</label>
              <input
                type="number"
                min="3"
                value={retForm.max_total_archives}
                onChange={(e) => setRetForm((p) => ({ ...p, max_total_archives: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={Boolean(Number(retForm.auto_prune))}
              onChange={(e) => setRetForm((p) => ({ ...p, auto_prune: e.target.checked ? 1 : 0 }))}
            />
            Automatically prune archives exceeding retention limit (safety pre-restore snapshots preserved)
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E293B] text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" /> Save Retention Policy
          </button>
        </form>

        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
        >
          <h3 className="font-bold text-sm">Global Backup & Recovery Defaults</h3>
          {[
            ['encryption_enabled', 'Encrypt backup archives with server-side AES-256-GCM'],
            ['compression_enabled', 'Compress database dumps (.sql.gz) and media (.tar.gz)'],
            ['verify_after_backup', 'Automatically verify SHA-256 & GCM tags after backup'],
            ['auto_pre_restore_snapshot', 'Always take pre-restore safety backup before live overwrite'],
            ['include_uploads', 'Include uploads (avatars, thumbnails, attachments, certificates, receipts)'],
          ].map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(cfgForm[k])}
                onChange={(e) => setCfgForm((p) => ({ ...p, [k]: e.target.checked }))}
              />
              {label}
            </label>
          ))}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" /> Save Operational Settings
          </button>
        </form>
      </div>

      {/* Server-Side OS Scheduling Guide */}
      <div className="rounded-2xl bg-slate-900 text-slate-100 p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FACC15]">
          <Terminal className="w-4 h-4" /> Unattended OS Automation (Runs with Browser Closed)
        </div>
        <p className="text-xs text-slate-300">
          Windows XAMPP Task Scheduler command (<code>backend/bin/register-windows-task.ps1</code>) or Linux Cron:
        </p>
        <pre className="text-[11px] bg-slate-950 p-3 rounded-xl overflow-x-auto text-emerald-300">
{`# Windows Task Scheduler (PowerShell Admin):
powershell -ExecutionPolicy Bypass -File A:\\xampp\\htdocs\\AQoonL_LEarning\\backend\\bin\\register-windows-task.ps1

# Linux Cron (runs every 15m and triggers schedules whose next_run_at is due):
*/15 * * * * /usr/bin/php /var/www/aqoonlearn/backend/bin/run-scheduled-backups.php >> /var/log/aqoonlearn-backup.log 2>&1`}
        </pre>
      </div>

      <Modal
        isOpen={schedModalOpen}
        onClose={() => setSchedModalOpen(false)}
        title={schedForm.id ? 'Edit Backup Schedule' : 'Create Automated Backup Schedule'}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Schedule Name *</label>
            <input
              required
              value={schedForm.schedule_name}
              onChange={(e) => setSchedForm((p) => ({ ...p, schedule_name: e.target.value }))}
              placeholder="Daily Nightly Full Backup"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Scope</label>
              <select
                value={schedForm.backup_scope}
                onChange={(e) => setSchedForm((p) => ({ ...p, backup_scope: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="full">Full (DB + Media)</option>
                <option value="database">Database Only</option>
                <option value="files">Media Files Only</option>
                <option value="binlog_archive">Binlog Archive (PITR)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Frequency</label>
              <select
                value={schedForm.frequency}
                onChange={(e) => setSchedForm((p) => ({ ...p, frequency: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="daily">Daily</option>
                <option value="hourly">Hourly</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Run Time</label>
              <input
                type="time"
                value={String(schedForm.run_at_time).slice(0, 5)}
                onChange={(e) => setSchedForm((p) => ({ ...p, run_at_time: `${e.target.value}:00` }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={schedForm.compress_archive}
                onChange={(e) => setSchedForm((p) => ({ ...p, compress_archive: e.target.checked }))}
              /> Compress
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={schedForm.encrypt_archive}
                onChange={(e) => setSchedForm((p) => ({ ...p, encrypt_archive: e.target.checked }))}
              /> Encrypt (AES-256)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={schedForm.verify_after_backup}
                onChange={(e) => setSchedForm((p) => ({ ...p, verify_after_backup: e.target.checked }))}
              /> Auto-Verify
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={schedForm.is_enabled}
                onChange={(e) => setSchedForm((p) => ({ ...p, is_enabled: e.target.checked }))}
              /> Enabled
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSchedModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold"
            >
              {saving ? 'Saving...' : 'Save Schedule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
