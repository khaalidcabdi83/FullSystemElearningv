import React, { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  History,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import Modal from '../../../components/common/Modal';
import StatusBadge from '../../../components/common/StatusBadge';
import { Spinner } from '../../../components/common/LoadingScreen';
import { useToast } from '../../../context/ToastContext';
import backupService from '../../../services/backupService';
import { extractApiError, formatDateTime } from '../../../utils/formatters';

export function BackupPitrTab({ pitr = {}, onReload }) {
  const { toast } = useToast();
  const [archiving, setArchiving] = useState(false);

  const handleArchiveBinlogs = async () => {
    setArchiving(true);
    try {
      const res = await backupService.archiveBinlogs(true);
      const d = res.data?.data || res.data;
      toast.success(`Archived ${d.archived_count ?? 0} binary log(s) securely.`);
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live MySQL Binary Logging Status Card */}
      <div
        className={`rounded-2xl border p-5 ${
          pitr.pitr_supported
            ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
            : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {pitr.pitr_supported ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[#F97316]" />
              )}
              <h2 className="text-base font-extrabold text-[#1E293B] dark:text-white">
                Point-in-Time Recovery (PITR) Engine:{' '}
                {pitr.pitr_supported ? 'ENABLED & READY' : 'REQUIRES SERVER CONFIGURATION'}
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Engine: <strong>{pitr.mysql_version || 'Unknown'}</strong> &bull;{' '}
              <code>log_bin</code>: <strong>{pitr.log_bin || 'OFF'}</strong> &bull;{' '}
              <code>binlog_format</code>: <strong>{pitr.binlog_format || 'N/A'}</strong> &bull;{' '}
              <code>server_id</code>: <strong>{pitr.server_id || 'N/A'}</strong> &bull;{' '}
              <code>mysqlbinlog</code>:{' '}
              <strong>{pitr.mysqlbinlog_path ? 'Detected' : 'Missing'}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={archiving || !pitr.pitr_supported}
            onClick={handleArchiveBinlogs}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] text-white text-xs font-semibold disabled:opacity-50"
          >
            {archiving ? <Spinner size="sm" /> : <Archive className="w-4 h-4" />}
            Flush & Archive Binary Logs
          </button>
        </div>

        {!pitr.pitr_supported && (
          <div className="mt-4 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 p-4 space-y-3">
            <p className="text-xs font-bold text-[#DC2626]">
              Missing Requirements Detected (AQOONLEARN never simulates PITR when binary logging is OFF):
            </p>
            <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
              {(pitr.missing_requirements || []).map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
            <div>
              <p className="text-xs font-semibold text-[#1E293B] dark:text-white mb-1">
                Required Directives for <code>{pitr.setup_instructions?.xampp_config_file || 'my.ini / my.cnf'}</code>:
              </p>
              <pre className="text-[11px] bg-slate-950 text-emerald-300 p-3 rounded-xl overflow-x-auto">
                {(pitr.setup_instructions?.required_directives || []).join('\n')}
              </pre>
            </div>
            <ol className="list-decimal pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
              {(pitr.setup_instructions?.steps || []).map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Recovery Points & Archived Binary Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-sm mb-3">Available Recovery Points ({(pitr.recovery_points || []).length})</h3>
          {(pitr.recovery_points || []).length === 0 ? (
            <p className="text-xs text-slate-500">Create a verified base backup to register consistent recovery points.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(pitr.recovery_points || []).map((rp) => (
                <div
                  key={rp.id}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-[#1E293B] dark:text-white">{rp.label}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatDateTime(rp.point_timestamp)} &bull; {rp.notes}
                    </div>
                  </div>
                  <StatusBadge status={rp.backup_status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-sm mb-3">
            Archived MySQL Binary Logs ({(pitr.archived_binlogs || []).length})
          </h3>
          {(pitr.archived_binlogs || []).length === 0 ? (
            <p className="text-xs text-slate-500">
              {pitr.pitr_supported
                ? 'No rotated binary logs archived yet. Click "Flush & Archive Binary Logs".'
                : 'Binary log archives populate once log_bin=ON is enabled on the MySQL/MariaDB server.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(pitr.archived_binlogs || []).map((bl) => (
                <div
                  key={bl.id}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold">{bl.binlog_filename}</div>
                    <div className="text-[11px] text-slate-500">
                      Window: {formatDateTime(bl.first_event_at)} &rarr; {formatDateTime(bl.last_event_at)}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {(Number(bl.file_size_bytes) / 1024).toFixed(1)} KB
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function BackupRecoveryTab({
  recoveries = [],
  backups = [],
  onReload,
  openModalForBackup,
}) {
  const { toast } = useToast();
  const [selectedLogJob, setSelectedLogJob] = useState(null);

  const handleDropStaging = async (dbName) => {
    try {
      await backupService.dropStagingDatabase(dbName);
      toast.success(`Staging database '${dbName}' cleaned up.`);
      onReload();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const restorableBackups = backups.filter((b) => ['Completed', 'Verified'].includes(b.status));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
            <History className="w-5 h-5 text-[#DC2626]" />
            Recovery Center & Verification Audit Trail
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Test restores inside an isolated staging database first, or run password-confirmed live recovery with automatic pre-restore safety snapshots.
          </p>
        </div>
        {restorableBackups.length > 0 && (
          <button
            type="button"
            onClick={() => openModalForBackup(restorableBackups[0])}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white text-xs font-semibold"
          >
            <RotateCcw className="w-4 h-4" /> Start Recovery Wizard
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Recovery ID</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Target DB</th>
              <th className="px-4 py-3">Verified Summary</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Completed</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {recoveries.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  No recovery operations executed yet. Select any verified backup to test staging recovery safely.
                </td>
              </tr>
            ) : (
              recoveries.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-[11px]">
                    #{rec.id} &bull; {String(rec.recovery_uuid).slice(0, 8)}
                    {rec.pre_restore_backup_id && (
                      <div className="text-[10px] text-emerald-600">
                        Safety Snapshot #{rec.pre_restore_backup_id}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold uppercase">{String(rec.recovery_mode).replace('_', ' ')}</td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {rec.target_database}
                    {rec.pitr_target_datetime && (
                      <div className="text-[10px] text-[#F97316]">PITR: {formatDateTime(rec.pitr_target_datetime)}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">{rec.verification_summary || rec.error_message || '-'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={rec.status} />
                  </td>
                  <td className="px-4 py-3">{formatDateTime(rec.completed_at || rec.started_at)}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setSelectedLogJob(rec)}
                      className="text-[#F97316] font-semibold hover:underline"
                    >
                      Logs
                    </button>
                    {String(rec.target_database || '').includes('staging') && (
                      <button
                        type="button"
                        onClick={() => handleDropStaging(rec.target_database)}
                        className="inline-flex items-center gap-1 text-red-600 font-semibold hover:underline"
                      >
                        <Trash2 className="w-3 h-3" /> Drop Staging
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={Boolean(selectedLogJob)}
        onClose={() => setSelectedLogJob(null)}
        title={`Recovery Audit Logs (#${selectedLogJob?.id || ''})`}
        subtitle={selectedLogJob?.target_database}
        size="lg"
      >
        <div className="space-y-2">
          {(selectedLogJob?.logs || []).map((l) => (
            <div
              key={l.id}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-xs flex items-start gap-3"
            >
              <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">
                #{l.step_order} {l.phase}
              </span>
              <span className={l.log_level === 'ERROR' ? 'text-[#DC2626] font-semibold' : ''}>
                {l.message}
              </span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

export function ExecuteRecoveryModal({ isOpen, backupJob, pitr = {}, onClose, onCompleted }) {
  const { toast } = useToast();
  const [mode, setMode] = useState('full_staging');
  const [pitrDatetime, setPitrDatetime] = useState('');
  const [restoreFiles, setRestoreFiles] = useState(true);
  const [confirmationPhrase, setConfirmationPhrase] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!backupJob) return null;

  const isLive = mode === 'full_live' || mode === 'pitr_live';
  const expectedPhrase = isLive ? 'RESTORE LIVE DATABASE' : mode === 'files_only' ? 'RESTORE FILES' : 'RESTORE STAGING';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await backupService.executeRecovery({
        backup_job_id: backupJob.id,
        recovery_mode: mode,
        pitr_target_datetime: pitrDatetime || undefined,
        restore_files: restoreFiles,
        confirmation_phrase: confirmationPhrase,
        admin_password: adminPassword,
      });
      const result = res.data?.data || res.data;
      toast.success(`Recovery completed: ${result.verification_summary}`);
      setConfirmationPhrase('');
      setAdminPassword('');
      onCompleted?.(result);
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, 'Recovery operation failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      title="Execute Verified Backup Recovery"
      subtitle={`Source Backup #${backupJob.id} (${String(backupJob.job_uuid).slice(0, 8)}) — ${backupJob.tables_count} tables, ${backupJob.files_count} files`}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
          <div className="flex items-center gap-2 font-bold">
            <Database className="w-4 h-4 text-[#F97316]" />
            Backup Integrity Checksum: <code>{String(backupJob.checksum_sha256 || '').slice(0, 24)}...</code>
          </div>
          <p className="text-slate-500">
            Scope: <strong>{backupJob.backup_scope}</strong> &bull; Created:{' '}
            {formatDateTime(backupJob.created_at)} &bull; Binlog Coordinate:{' '}
            {backupJob.binlog_file ? `${backupJob.binlog_file}:${backupJob.binlog_position}` : 'N/A (log_bin OFF)'}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Recovery Environment & Mode</label>
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setConfirmationPhrase('');
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            <option value="full_staging">Isolated Staging Database (Safe — Zero Production Impact)</option>
            <option value="pitr_staging" disabled={!pitr.pitr_supported}>
              Point-in-Time Recovery to Staging {pitr.pitr_supported ? '' : '(Requires log_bin=ON)'}
            </option>
            <option value="files_only">Restore Media & Uploads Files Only</option>
            <option value="full_live">Overwrite Live Production Database (Requires Password + Safety Snapshot)</option>
            <option value="pitr_live" disabled={!pitr.pitr_supported}>
              Point-in-Time Recovery Overwriting Live DB {pitr.pitr_supported ? '' : '(Requires log_bin=ON)'}
            </option>
          </select>
        </div>

        {(mode === 'pitr_staging' || mode === 'pitr_live') && (
          <div>
            <label className="block text-xs font-semibold mb-1">PITR Target Timestamp (YYYY-MM-DD HH:MM:SS) *</label>
            <input
              type="datetime-local"
              step="1"
              required
              value={pitrDatetime}
              onChange={(e) => setPitrDatetime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </div>
        )}

        {mode !== 'files_only' && (
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={restoreFiles}
              onChange={(e) => setRestoreFiles(e.target.checked)}
            />
            Validate / Restore coordinated media & uploaded files archive alongside database
          </label>
        )}

        {isLive && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-[#DC2626] flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <strong>Production Overwrite Warning:</strong> AQOONLEARN will automatically create an encrypted pre-restore safety snapshot before importing into the live database. Re-enter your administrator password below to authorize.
            </div>
          </div>
        )}

        {(isLive || mode === 'files_only') && (
          <div>
            <label className="block text-xs font-semibold mb-1">Confirm Administrator Password *</label>
            <input
              type="password"
              required
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Enter your admin password"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1">
            Type <code>{expectedPhrase}</code> to confirm *
          </label>
          <input
            required
            value={confirmationPhrase}
            onChange={(e) => setConfirmationPhrase(e.target.value)}
            placeholder={expectedPhrase}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm font-mono"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || confirmationPhrase.trim().toUpperCase() !== expectedPhrase}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-60 ${
              isLive ? 'bg-[#DC2626] hover:bg-red-700' : 'bg-[#F97316] hover:bg-orange-600'
            }`}
          >
            {submitting && <Spinner size="sm" />}
            {submitting ? 'Executing Verified Restore...' : 'Execute Recovery'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
