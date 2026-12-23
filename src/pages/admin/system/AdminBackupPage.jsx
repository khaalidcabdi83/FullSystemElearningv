import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  Database,
  Download,
  FileCheck2,
  HardDrive,
  History,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorBanner from '../../../components/common/ErrorBanner';
import LoadingScreen, { Spinner } from '../../../components/common/LoadingScreen';
import Modal from '../../../components/common/Modal';
import StatCard from '../../../components/common/StatCard';
import StatusBadge from '../../../components/common/StatusBadge';
import DataTable from '../../../components/tables/DataTable';
import { useToast } from '../../../context/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import backupService from '../../../services/backupService';
import { extractApiError, formatDateTime, normalizeArrayResponse } from '../../../utils/formatters';
import {
  BackupPitrTab,
  BackupRecoveryTab,
  ExecuteRecoveryModal,
} from './BackupRecoveryPitrTab';
import BackupStorageSchedulesTab from './BackupStorageSchedulesTab';

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AdminBackupPage() {
  const { toast } = useToast();
  useDocumentTitle('Backup & Disaster Recovery');

  const [dashboard, setDashboard] = useState(null);
  const [backups, setBackups] = useState([]);
  const [recoveries, setRecoveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('backups');

  // Create Backup Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    backup_scope: 'full',
    storage_location_id: '',
    compress: true,
    encrypt: true,
    verify: true,
  });

  // Inspection / Verification / Recovery / Delete Modals
  const [inspectJob, setInspectJob] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);
  const [recoveryTarget, setRecoveryTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, listRes, recRes] = await Promise.all([
        backupService.getDashboard(),
        backupService.getBackups(),
        backupService.getRecoveries(),
      ]);
      const d = dashRes.data?.data || dashRes.data || {};
      setDashboard(d);
      setBackups(normalizeArrayResponse(listRes, ['backups', 'items', 'data']));
      setRecoveries(normalizeArrayResponse(recRes, ['recoveries', 'items', 'data']));
      if (!createForm.storage_location_id && d.storage_locations?.length > 0) {
        setCreateForm((p) => ({ ...p, storage_location_id: d.storage_locations[0].id }));
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load Backup & Recovery telemetry.'));
    } finally {
      setLoading(false);
    }
  }, [createForm.storage_location_id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateBackup = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await backupService.createBackup(createForm);
      const created = res.data?.data || res.data;
      toast.success(
        `Backup #${created.id} created (${created.tables_count} tables, ${created.files_count} files) & verified.`
      );
      setCreateOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(extractApiError(err, 'Backup creation failed.'));
    } finally {
      setCreating(false);
    }
  };

  const handleVerify = async (row) => {
    setVerifyingId(row.id);
    try {
      const res = await backupService.verifyBackup(row.id);
      const v = res.data?.data || res.data;
      if (v.verification_status === 'Passed') {
        toast.success(`Backup #${row.id} passed SHA-256, AES-256-GCM, and archive readability checks.`);
      } else {
        toast.error(`Backup #${row.id} verification failed.`);
      }
      await loadAll();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDownloadArtifact = async (job, file = null) => {
    try {
      const res = await backupService.downloadBackup(job.id, file?.id || null, false);
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      const rawName = file?.file_name || `aqoonlearn-backup-${job.id}.sql.gz`;
      a.download = rawName.replace(/\.enc$/i, '');
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded decrypted archive ${a.download}`);
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await backupService.deleteBackup(deleteTarget.id);
      toast.success(`Backup #${deleteTarget.id} archive removed.`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleResolveAlert = async (alertId) => {
    try {
      await backupService.resolveAlert(alertId);
      toast.success('Alert resolved.');
      await loadAll();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (loading && !dashboard) {
    return <LoadingScreen label="Loading Enterprise Backup & Recovery Telemetry..." />;
  }

  const summary = dashboard?.summary || {};
  const lastSuccess = dashboard?.last_successful_backup;
  const nextSchedule = dashboard?.next_scheduled_backup;
  const pitr = dashboard?.pitr || {};
  const alerts = dashboard?.alerts || [];

  const tabs = [
    { id: 'backups', label: 'Backup Archives & Verification', icon: Database },
    { id: 'pitr', label: 'Point-in-Time Recovery (PITR)', icon: Clock },
    { id: 'recovery', label: 'Recovery Center & History', icon: RotateCcw },
    { id: 'schedules', label: 'Schedules & Retention', icon: History },
    { id: 'storage', label: 'Independent Storage', icon: Cloud },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1E293B] dark:text-white flex items-center gap-2.5">
            <HardDrive className="w-7 h-7 text-[#DC2626]" />
            Backup & Disaster Recovery Center
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Automated daily MySQL dumps, coordinated media vault archives, AES-256-GCM encryption, integrity verification, and Point-in-Time Recovery.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold shadow-xs"
        >
          <Plus className="w-4 h-4" /> Run Manual Backup Now
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadAll} />}

      {/* Unresolved Alerts & PITR Requirement Notice */}
      {(alerts.length > 0 || !pitr.pitr_supported) && (
        <div className="space-y-2.5">
          {!pitr.pitr_supported && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-amber-900 dark:text-[#FACC15]">
                <AlertTriangle className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>
                  <strong>PITR Binary Logging Disabled:</strong> <code>log_bin</code> is currently{' '}
                  <strong>{pitr.log_bin || 'OFF'}</strong> on this MySQL/MariaDB server. Full & coordinated media backups work normally; enable <code>log-bin=mysql-bin</code> in <code>my.ini</code> for timestamp-level PITR replay.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('pitr')}
                className="px-3 py-1 rounded-lg bg-[#F97316] text-white font-semibold"
              >
                View Setup Steps
              </button>
            </div>
          )}

          {alerts.map((al) => (
            <div
              key={al.id}
              className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-4 py-3 flex items-center justify-between gap-3 text-xs"
            >
              <div className="text-[#DC2626] dark:text-red-300">
                <strong>{al.title}:</strong> {al.message}
              </div>
              <button
                type="button"
                onClick={() => handleResolveAlert(al.id)}
                className="px-3 py-1 rounded-lg border border-red-300 dark:border-red-700 font-semibold text-[#DC2626] hover:bg-red-100 dark:hover:bg-red-900/50 shrink-0"
              >
                Resolve
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Real Database Dashboard Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total / Successful"
          value={`${summary.total_backups ?? 0} / ${summary.successful_backups ?? 0}`}
          subtitle={
            lastSuccess
              ? `Last: ${formatDateTime(lastSuccess.completed_at || lastSuccess.created_at)}`
              : 'No successful backup yet'
          }
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Verified Archives"
          value={summary.verified_backups ?? 0}
          subtitle={`${summary.failed_backups ?? 0} failed / corrupted`}
          icon={ShieldCheck}
          accent={Number(summary.failed_backups) > 0 ? 'red' : 'yellow'}
        />
        <StatCard
          title="Vault Storage Used"
          value={formatBytes(summary.total_storage_bytes)}
          subtitle={`${summary.binlog_archives_count ?? 0} archived binlog file(s)`}
          icon={HardDrive}
          accent="orange"
        />
        <StatCard
          title="Next Scheduled Backup"
          value={nextSchedule ? String(nextSchedule.run_at_time).slice(0, 5) : 'Paused'}
          subtitle={
            nextSchedule
              ? `${nextSchedule.frequency} — ${formatDateTime(nextSchedule.next_run_at)}`
              : 'Enable an automated schedule'
          }
          icon={Clock}
          accent="red"
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                active
                  ? 'bg-[#DC2626] text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'backups' && (
        <DataTable
          columns={[
            {
              key: 'id',
              header: 'Backup Archive',
              render: (r) => (
                <div>
                  <div className="font-bold text-[#1E293B] dark:text-white flex items-center gap-1.5">
                    #{r.id} &bull; {String(r.backup_scope).toUpperCase()}
                    {Number(r.is_encrypted) === 1 && <Lock className="w-3.5 h-3.5 text-[#F97316]" title="AES-256-GCM Encrypted" />}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {String(r.job_uuid).slice(0, 12)} &bull; {r.job_type}
                  </div>
                </div>
              ),
            },
            {
              key: 'storage_name',
              header: 'Storage & Contents',
              render: (r) => (
                <div className="text-xs">
                  <div className="font-medium">{r.storage_name || 'Primary Vault'}</div>
                  <div className="text-[11px] text-slate-500">
                    {r.tables_count} tables &bull; {r.files_count} files &bull; {formatBytes(r.compressed_size_bytes)}
                  </div>
                </div>
              ),
            },
            {
              key: 'verification_status',
              header: 'Integrity',
              render: (r) => (
                <div className="space-y-1">
                  <StatusBadge status={r.status} />
                  {r.checksum_sha256 && (
                    <div className="text-[10px] font-mono text-slate-400">
                      sha256:{String(r.checksum_sha256).slice(0, 10)}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'created_at',
              header: 'Created',
              render: (r) => formatDateTime(r.completed_at || r.created_at),
            },
          ]}
          data={backups}
          loading={loading}
          searchableKeys={['job_uuid', 'backup_scope', 'status', 'storage_name']}
          renderActions={(row) => (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => setInspectJob(row)}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Inspect Artifacts & Verification Logs"
              >
                <FileCheck2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={verifyingId === row.id}
                onClick={() => handleVerify(row)}
                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                title="Verify SHA-256 & Decryption Integrity"
              >
                {verifyingId === row.id ? <Spinner size="sm" /> : <ShieldCheck className="w-4 h-4" />}
              </button>
              {row.files?.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleDownloadArtifact(row, row.files[0])}
                  className="p-1.5 rounded-lg text-[#F97316] hover:bg-orange-50 dark:hover:bg-orange-950/40"
                  title="Download Decrypted Primary Archive"
                >
                  <Download className="w-4 h-4" />
                </button>
              )}
              {['Completed', 'Verified'].includes(row.status) && (
                <button
                  type="button"
                  onClick={() => setRecoveryTarget(row)}
                  className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
                  title="Recover from this Backup"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setDeleteTarget(row)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                title="Delete Backup Archive"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        />
      )}

      {activeTab === 'pitr' && <BackupPitrTab pitr={pitr} onReload={loadAll} />}

      {activeTab === 'recovery' && (
        <BackupRecoveryTab
          recoveries={recoveries}
          backups={backups}
          pitr={pitr}
          onReload={loadAll}
          openModalForBackup={(b) => setRecoveryTarget(b)}
        />
      )}

      {(activeTab === 'schedules' || activeTab === 'storage') && (
        <BackupStorageSchedulesTab
          storageLocations={dashboard?.storage_locations || []}
          schedules={dashboard?.schedules || []}
          retentionPolicies={dashboard?.retention_policies || []}
          settings={dashboard?.settings || {}}
          onReload={loadAll}
          activeSection={activeTab}
        />
      )}

      {/* Manual Backup Modal */}
      <Modal
        isOpen={createOpen}
        onClose={creating ? undefined : () => setCreateOpen(false)}
        title="Create Verified Backup Archive"
        subtitle="Executes mysqldump + coordinated uploads tar.gz + AES-256-GCM encryption + integrity verification."
      >
        <form onSubmit={handleCreateBackup} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Backup Scope</label>
            <select
              value={createForm.backup_scope}
              onChange={(e) => setCreateForm((p) => ({ ...p, backup_scope: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              <option value="full">Full System (MySQL Database + Media & Uploads)</option>
              <option value="database">MySQL Database Only</option>
              <option value="files">Media, Certificates, Receipts & Uploads Only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Storage Target</label>
            <select
              value={createForm.storage_location_id}
              onChange={(e) => setCreateForm((p) => ({ ...p, storage_location_id: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {(dashboard?.storage_locations || []).map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name} ({loc.storage_type})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={createForm.compress}
                onChange={(e) => setCreateForm((p) => ({ ...p, compress: e.target.checked }))}
              />
              Compress archives (.sql.gz / .tar.gz)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={createForm.encrypt}
                onChange={(e) => setCreateForm((p) => ({ ...p, encrypt: e.target.checked }))}
              />
              Encrypt with AES-256-GCM server key
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={createForm.verify}
                onChange={(e) => setCreateForm((p) => ({ ...p, verify: e.target.checked }))}
              />
              Run full checksum, GCM tag & readability verification immediately
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={creating}
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
            >
              {creating && <Spinner size="sm" />}
              {creating ? 'Backing Up & Verifying...' : 'Start Backup'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Inspect Backup Artifacts Modal */}
      <Modal
        isOpen={Boolean(inspectJob)}
        onClose={() => setInspectJob(null)}
        title={`Backup Manifest #${inspectJob?.id || ''}`}
        subtitle={inspectJob?.job_uuid}
        size="lg"
      >
        {inspectJob && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <span className="text-slate-400 block">Status</span>
                <strong className="text-sm">{inspectJob.status}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <span className="text-slate-400 block">MySQL / MariaDB</span>
                <strong>{inspectJob.mysql_version || 'N/A'}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <span className="text-slate-400 block">Raw / Stored Size</span>
                <strong>
                  {formatBytes(inspectJob.total_size_bytes)} / {formatBytes(inspectJob.compressed_size_bytes)}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <span className="text-slate-400 block">Binlog Position</span>
                <strong>
                  {inspectJob.binlog_file ? `${inspectJob.binlog_file}:${inspectJob.binlog_position}` : 'log_bin OFF'}
                </strong>
              </div>
            </div>

            <div>
              <h4 className="font-bold mb-2">Archived Files & Checksums</h4>
              <div className="space-y-2">
                {(inspectJob.files || []).map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold flex items-center gap-1.5">
                        {f.file_name}
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px]">
                          {f.artifact_type}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        SHA-256: {f.sha256_checksum} &bull; {formatBytes(f.size_bytes)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadArtifact(inspectJob, f)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F97316] text-white font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Safe Recovery Wizard Modal */}
      <ExecuteRecoveryModal
        isOpen={Boolean(recoveryTarget)}
        backupJob={recoveryTarget}
        pitr={pitr}
        onClose={() => setRecoveryTarget(null)}
        onCompleted={() => loadAll()}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Backup Archive"
        message={`Remove encrypted backup archive #${deleteTarget?.id || ''} from protected vault storage? Audit logs will be preserved.`}
        confirmLabel="Delete Archive"
      />
    </div>
  );
}
