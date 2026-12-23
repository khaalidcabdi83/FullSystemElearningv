import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import ConfirmDialog from '../common/ConfirmDialog';
import EmptyState from '../common/EmptyState';
import ErrorBanner from '../common/ErrorBanner';
import LoadingScreen, { Spinner } from '../common/LoadingScreen';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';
import { FormInput, FormSelect, FormTextarea } from '../forms/FormControls';
import { useToast } from '../../context/ToastContext';
import notificationService from '../../services/notificationService';
import {
  extractApiError,
  formatDateTime,
  normalizeArrayResponse,
  resolveMediaUrl,
} from '../../utils/formatters';

export default function AdminGroupManager({ onOpenConversation }) {
  const { toast } = useToast();

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showTrash, setShowTrash] = useState(false);

  const [usersDir, setUsersDir] = useState([]);

  // Create / Edit Group Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    status: 'Active',
    allow_member_leave: false,
    member_ids: [],
    avatarFile: null,
    avatarPreview: '',
  });
  const [memberSearch, setMemberSearch] = useState('');

  // Manage Members Modal
  const [membersGroup, setMembersGroup] = useState(null);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [addMemberIds, setAddMemberIds] = useState([]);
  const [addMemberSearch, setAddMemberSearch] = useState('');
  const [updatingMembers, setUpdatingMembers] = useState(false);

  // Delete / Archive Group Confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletePermanent, setDeletePermanent] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationService.getGroups({
        ...(showTrash ? { trash: 1 } : {}),
        ...(!showTrash && statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setGroups(normalizeArrayResponse(res, ['groups', 'items', 'data']));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load communication groups.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, showTrash]);

  const loadUsersDirectory = useCallback(async () => {
    try {
      const res = await notificationService.getMessageRecipients();
      setUsersDir(normalizeArrayResponse(res, ['recipients', 'items', 'data']));
    } catch {
      // ignore background error
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    loadUsersDirectory();
  }, [loadUsersDirectory]);

  const openCreateModal = () => {
    setEditingGroup(null);
    setMemberSearch('');
    setForm({
      name: '',
      description: '',
      status: 'Active',
      allow_member_leave: false,
      member_ids: [],
      avatarFile: null,
      avatarPreview: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (group) => {
    setEditingGroup(group);
    setMemberSearch('');
    setForm({
      name: group.title || group.name || '',
      description: group.description || '',
      status: group.status || 'Active',
      allow_member_leave: Boolean(Number(group.allow_member_leave)),
      member_ids: (group.members || []).map((m) => Number(m.id)),
      avatarFile: null,
      avatarPreview: resolveMediaUrl(group.avatar_path || group.avatar_url) || '',
    });
    setFormOpen(true);
  };

  const handleAvatarSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      toast.error('Please select a valid JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Group picture must be 5 MB or smaller.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      avatarFile: file,
      avatarPreview: URL.createObjectURL(file),
    }));
  };

  const handleRemoveExistingAvatar = async () => {
    if (!editingGroup) {
      setForm((p) => ({ ...p, avatarFile: null, avatarPreview: '' }));
      return;
    }
    try {
      await notificationService.removeGroupAvatar(editingGroup.id);
      toast.success('Group profile picture removed.');
      setForm((p) => ({ ...p, avatarFile: null, avatarPreview: '' }));
      setEditingGroup((prev) => (prev ? { ...prev, avatar_path: null, avatar_url: null } : prev));
      await loadGroups();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to remove group picture.'));
    }
  };

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('description', form.description);
      fd.append('status', form.status);
      fd.append('allow_member_leave', form.allow_member_leave ? '1' : '0');
      fd.append('member_ids', JSON.stringify(form.member_ids));
      if (form.avatarFile) {
        fd.append('avatar', form.avatarFile);
      }

      if (editingGroup) {
        await notificationService.updateGroup(editingGroup.id, fd);
        toast.success('Group updated successfully.');
      } else {
        await notificationService.createGroup(fd);
        toast.success('Communication group created.');
      }
      setFormOpen(false);
      await loadGroups();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save group.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (group) => {
    const next = group.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await notificationService.updateGroupStatus(group.id, next);
      toast.success(`Group status changed to ${next}.`);
      await loadGroups();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  const openMembersModal = async (group) => {
    setMembersGroup(group);
    setAddMemberIds([]);
    setAddMemberSearch('');
    setLoadingMembers(true);
    try {
      const res = await notificationService.getGroupDetails(group.id);
      setMembersGroup(res.data?.data || res.data || group);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleAddMembers = async () => {
    if (!membersGroup || addMemberIds.length === 0) return;
    setUpdatingMembers(true);
    try {
      const res = await notificationService.addGroupMembers(membersGroup.id, addMemberIds);
      setMembersGroup(res.data?.data || res.data);
      setAddMemberIds([]);
      toast.success('Member(s) added to group.');
      await loadGroups();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setUpdatingMembers(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!membersGroup) return;
    setUpdatingMembers(true);
    try {
      const res = await notificationService.removeGroupMember(membersGroup.id, userId);
      setMembersGroup(res.data?.data || res.data);
      toast.success('Member removed from group.');
      await loadGroups();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setUpdatingMembers(false);
    }
  };

  const handleDeleteGroup = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await notificationService.deleteGroup(deleteTarget.id, deletePermanent);
      toast.success(deletePermanent ? 'Group permanently deleted.' : 'Group moved to Recycle Bin.');
      setDeleteTarget(null);
      setDeletePermanent(false);
      await loadGroups();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleRestoreGroup = async (group) => {
    try {
      await notificationService.restoreGroup(group.id);
      toast.success(`Restored group "${group.title || group.name}".`);
      await loadGroups();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to restore group.'));
    }
  };

  const filteredDirectoryForForm = usersDir.filter((u) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.full_name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.username || '').toLowerCase().includes(q)
    );
  });

  const existingMemberIds = new Set((membersGroup?.members || []).map((m) => Number(m.id)));
  const availableToAdd = usersDir.filter((u) => {
    if (existingMemberIds.has(Number(u.id))) return false;
    const q = addMemberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.full_name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search groups by name or description..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            disabled={showTrash}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs disabled:opacity-50"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Archived">Archived</option>
          </select>
          <button
            type="button"
            onClick={() => setShowTrash((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              showTrash
                ? 'bg-[#DC2626] text-white border-[#DC2626]'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-[#DC2626]'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {showTrash ? 'Back to Active Groups' : 'Recycle Bin'}
          </button>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold"
        >
          <Plus className="w-4 h-4" /> Create Group
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadGroups} />}

      {loading ? (
        <LoadingScreen message="Loading communication groups..." />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No communication groups yet"
          description="Create an administrative group to communicate with multiple students and staff."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {groups.map((g) => {
            const avatar = resolveMediaUrl(g.avatar_path || g.avatar_url);
            return (
              <div
                key={g.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={g.title}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
                        <Users className="w-6 h-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[#1E293B] dark:text-white truncate">
                        {g.title || g.name}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {g.members_count} members &bull; {g.messages_count} messages
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={g.status || 'Active'} />
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 min-h-[2rem]">
                  {g.description || 'No group description provided.'}
                </p>

                <div className="text-[11px] text-slate-400 space-y-0.5">
                  <div>Created by: {g.creator_name || 'Administrator'}</div>
                  <div>Updated: {formatDateTime(g.updated_at || g.created_at)}</div>
                  <div>
                    Leave policy:{' '}
                    {Number(g.allow_member_leave) === 1 ? 'Members may leave' : 'Admin-managed only'}
                  </div>
                </div>

                <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {onOpenConversation && (
                      <button
                        type="button"
                        onClick={() => onOpenConversation(g.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DC2626] text-white text-[11px] font-semibold"
                        title="Open Group Chat"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Open Chat
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openMembersModal(g)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-[#F97316]"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#F97316]" /> Members
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {showTrash ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRestoreGroup(g)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(g);
                            setDeletePermanent(true);
                          }}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Permanently Delete Group"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(g)}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {g.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(g)}
                          className="p-1.5 rounded-lg text-[#F97316] hover:bg-orange-50 dark:hover:bg-orange-950/40"
                          title="Edit Group"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(g);
                            setDeletePermanent(false);
                          }}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Move Group to Recycle Bin"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Group Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingGroup ? 'Edit Communication Group' : 'Create Communication Group'}
        subtitle="Only authorized administrators can create or modify communication groups."
        size="lg"
      >
        <form onSubmit={handleSaveGroup} className="space-y-4">
          {/* Group Picture Upload & Preview */}
          <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            {form.avatarPreview ? (
              <img
                src={form.avatarPreview}
                alt="Group preview"
                className="w-16 h-16 rounded-xl object-cover border border-slate-300 dark:border-slate-600"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center text-slate-400">
                <ImageIcon className="w-6 h-6" />
              </div>
            )}
            <div className="space-y-1.5 flex-1">
              <p className="text-xs font-bold">Group Profile Picture</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-[#F97316] text-white text-xs font-semibold hover:bg-orange-600">
                  {form.avatarPreview ? 'Change Picture' : 'Upload Picture'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarSelect} />
                </label>
                {form.avatarPreview && (
                  <button
                    type="button"
                    onClick={handleRemoveExistingAvatar}
                    className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800 text-xs font-semibold text-[#DC2626]"
                  >
                    Remove Picture
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">JPEG, PNG, WebP, or GIF. Max 5 MB.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormInput
              label="Group Name"
              required
              className="sm:col-span-2"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., CS101 Final Year Cohort"
            />
            <FormSelect
              label="Status"
              value={form.status}
              options={['Active', 'Inactive', 'Archived']}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            />
          </div>

          <FormTextarea
            label="Group Description"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Purpose of this group and communication guidelines..."
          />

          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={form.allow_member_leave}
              onChange={(e) => setForm({ ...form, allow_member_leave: e.target.checked })}
            />
            Allow students / members to leave this group on their own
          </label>

          {/* Select Initial / Updated Members */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold">
              Group Members ({form.member_ids.length} selected)
            </label>
            <input
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search students and administrators..."
              className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
            />
            <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDirectoryForForm.map((u) => {
                const uid = Number(u.id);
                const checked = form.member_ids.includes(uid);
                return (
                  <label
                    key={uid}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm((prev) => ({
                            ...prev,
                            member_ids: checked
                              ? prev.member_ids.filter((id) => id !== uid)
                              : [...prev.member_ids, uid],
                          }))
                        }
                      />
                      <span className="font-semibold truncate">{u.full_name}</span>
                      <span className="text-slate-400 truncate">({u.email})</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 dark:bg-orange-950/60 text-[#F97316] uppercase">
                      {u.role}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving && <Spinner size="sm" />}
              {editingGroup ? 'Save Group Changes' : 'Create Group'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Group Members Management Modal */}
      <Modal
        isOpen={Boolean(membersGroup)}
        onClose={() => setMembersGroup(null)}
        title={`Manage Members — ${membersGroup?.title || ''}`}
        subtitle={`${(membersGroup?.members || []).length} active participant(s)`}
        size="lg"
      >
        {loadingMembers ? (
          <div className="py-6 text-center">
            <Spinner size="md" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Current Members */}
            <div>
              <h4 className="text-xs font-bold mb-2">Current Members</h4>
              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(membersGroup?.members || []).map((m) => (
                  <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold">{m.full_name}</span>{' '}
                      <span className="text-slate-400">({m.email} &bull; {m.role})</span>
                      {m.participant_role === 'owner' && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-[#FACC15]/25 text-yellow-800 dark:text-[#FACC15] text-[10px] font-bold">
                          CREATOR
                        </span>
                      )}
                      {m.participant_role === 'moderator' && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-[#F97316] text-[10px] font-bold">
                          GROUP ADMIN
                        </span>
                      )}
                    </div>
                    {m.participant_role !== 'owner' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={updatingMembers}
                          onClick={async () => {
                            const nextRole = m.participant_role === 'moderator' ? 'member' : 'moderator';
                            setUpdatingMembers(true);
                            try {
                              const res = await notificationService.updateGroupMemberRole(
                                membersGroup.id,
                                m.id,
                                nextRole
                              );
                              setMembersGroup(res.data?.data || res.data);
                              toast.success(
                                nextRole === 'moderator'
                                  ? `${m.full_name} promoted to Group Admin.`
                                  : `${m.full_name} changed to Member.`
                              );
                              await loadGroups();
                            } catch (err) {
                              toast.error(extractApiError(err));
                            } finally {
                              setUpdatingMembers(false);
                            }
                          }}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-semibold hover:border-[#F97316]"
                        >
                          {m.participant_role === 'moderator' ? 'Demote' : 'Make Admin'}
                        </button>
                        <button
                          type="button"
                          disabled={updatingMembers}
                          onClick={() => handleRemoveMember(m.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold"
                        >
                          <UserMinus className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Add New Members */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold">Add Members</h4>
              <input
                value={addMemberSearch}
                onChange={(e) => setAddMemberSearch(e.target.value)}
                placeholder="Search students or admins to add..."
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs"
              />
              <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {availableToAdd.length === 0 ? (
                  <p className="p-3 text-xs text-slate-400">All matching active users are already in this group.</p>
                ) : (
                  availableToAdd.map((u) => {
                    const uid = Number(u.id);
                    const checked = addMemberIds.includes(uid);
                    return (
                      <label
                        key={uid}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setAddMemberIds((prev) =>
                                checked ? prev.filter((id) => id !== uid) : [...prev, uid]
                              )
                            }
                          />
                          <span className="font-semibold">{u.full_name}</span>
                          <span className="text-slate-400">({u.email})</span>
                        </span>
                        <span className="text-[10px] font-bold uppercase text-[#F97316]">{u.role}</span>
                      </label>
                    );
                  })
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={updatingMembers || addMemberIds.length === 0}
                  onClick={handleAddMembers}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-60"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Add Selected ({addMemberIds.length})
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete / Archive Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteGroup}
        loading={deleting}
        title="Archive or Delete Group"
        message={
          <div className="space-y-3">
            <p>
              Remove group <strong>{deleteTarget?.title}</strong>? Archiving preserves full audit and message history cleanly.
            </p>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#DC2626]">
              <input
                type="checkbox"
                checked={deletePermanent}
                onChange={(e) => setDeletePermanent(e.target.checked)}
              />
              Permanently delete group and all associated messages
            </label>
          </div>
        }
        confirmLabel={deletePermanent ? 'Delete Permanently' : 'Archive Group'}
      />
    </div>
  );
}
