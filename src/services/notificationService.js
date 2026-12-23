import apiClient from './apiClient';

const notificationService = {
  // Authenticated user notifications
  getMyNotifications: (params = {}) => apiClient.get('/notifications', { params }),
  markAsRead: (id) => apiClient.patch(`/notifications/${id}/read`),
  markAllAsRead: () => apiClient.patch('/notifications/read-all'),
  deleteNotification: (id) => apiClient.delete(`/notifications/${id}`),

  // Shared Direct & Group Messaging / Conversations / Real-Time / Attachments
  getMessageRecipients: (params = {}) => apiClient.get('/messages/recipients', { params }),
  getConversations: (params = {}) => apiClient.get('/conversations', { params }),
  syncRealtime: (params = {}) => apiClient.get('/conversations/sync', { params }),
  getConversation: (id, params = {}) => apiClient.get(`/conversations/${id}`, { params }),
  leaveGroup: (id) => apiClient.post(`/conversations/${id}/leave`),
  getMessages: (params = {}) => apiClient.get('/messages', { params }),
  getMessage: (id) => apiClient.get(`/messages/${id}`),
  editMessage: (id, body) => apiClient.put(`/messages/${id}`, { body }),
  deleteMessage: (id, reason = '') =>
    apiClient.delete(`/messages/${id}`, { data: { reason } }),
  markMessageRead: (id, isRead = true) =>
    apiClient.patch(`/messages/${id}/read`, { is_read: isRead }),
  sendMessage: (payload) =>
    payload instanceof FormData
      ? apiClient.post('/messages', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      : apiClient.post('/messages', payload),
  downloadAttachment: (id) =>
    apiClient.get(`/communication/attachments/${id}/download`, { responseType: 'blob' }),

  // Admin Group Management (Full CRUD) & Message Moderation
  getGroups: (params = {}) => apiClient.get('/admin/communication/groups', { params }),
  getGroupDetails: (id) => apiClient.get(`/admin/communication/groups/${id}`),
  createGroup: (payload) =>
    payload instanceof FormData
      ? apiClient.post('/admin/communication/groups', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      : apiClient.post('/admin/communication/groups', payload),
  updateGroup: (id, payload) =>
    payload instanceof FormData
      ? apiClient.put(`/admin/communication/groups/${id}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      : apiClient.put(`/admin/communication/groups/${id}`, payload),
  uploadGroupAvatar: (id, formData) =>
    apiClient.post(`/admin/communication/groups/${id}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  removeGroupAvatar: (id) => apiClient.delete(`/admin/communication/groups/${id}/avatar`),
  updateGroupStatus: (id, status) =>
    apiClient.patch(`/admin/communication/groups/${id}/status`, { status }),
  addGroupMembers: (id, memberIds) =>
    apiClient.post(`/admin/communication/groups/${id}/members`, { member_ids: memberIds }),
  updateGroupMemberRole: (id, userId, role) =>
    apiClient.patch(`/admin/communication/groups/${id}/members/${userId}/role`, {
      participant_role: role,
    }),
  removeGroupMember: (id, userId) =>
    apiClient.delete(`/admin/communication/groups/${id}/members/${userId}`),
  restoreGroup: (id) => apiClient.post(`/admin/communication/groups/${id}/restore`),
  deleteGroup: (id, permanent = false) =>
    apiClient.delete(`/admin/communication/groups/${id}`, {
      params: permanent ? { permanent: 1 } : {},
    }),
  getAdminModerationMessages: (params = {}) =>
    apiClient.get('/admin/communication/messages', { params }),
  adminEditMessage: (id, body) => apiClient.put(`/admin/messages/${id}`, { body }),
  adminDeleteMessage: (id, permanent = false, reason = '') =>
    apiClient.delete(`/admin/messages/${id}`, {
      params: permanent ? { permanent: 1 } : {},
      data: { reason },
    }),

  // Recipient Announcements (Students & Admins)
  getMyAnnouncements: (params = {}) => apiClient.get('/announcements/received', { params }),
  getAnnouncementDetails: (id, isAdmin = false) =>
    apiClient.get(isAdmin ? `/admin/announcements/${id}` : `/announcements/${id}`),
  markAnnouncementRead: (id) => apiClient.patch(`/announcements/${id}/read`),

  // Admin Communication & Notifications
  getCommunicationStats: () => apiClient.get('/admin/communication/stats'),
  getAdminNotifications: (params = {}) =>
    apiClient.get('/admin/notifications', { params }),
  sendNotification: (payload) => apiClient.post('/admin/notifications', payload),
  getAnnouncements: (params = {}) => apiClient.get('/admin/announcements', { params }),
  createAnnouncement: (payload) =>
    payload instanceof FormData
      ? apiClient.post('/admin/announcements', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      : apiClient.post('/admin/announcements', payload),
  updateAnnouncement: (id, payload) =>
    payload instanceof FormData
      ? apiClient.put(`/admin/announcements/${id}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      : apiClient.put(`/admin/announcements/${id}`, payload),
  updateAnnouncementStatus: (id, status) =>
    apiClient.patch(`/admin/announcements/${id}/status`, { status }),
  deleteAnnouncement: (id) => apiClient.delete(`/admin/announcements/${id}`),

  // Admin Messages & Contact Inquiries
  getAdminMessages: (params = {}) => apiClient.get('/admin/messages', { params }),
  getContactInquiries: () => apiClient.get('/admin/contact-messages'),
  replyAdminMessage: (id, payload) => apiClient.post(`/admin/contact-messages/${id}/reply`, payload),
  getAdminSupportTickets: (params = {}) =>
    apiClient.get('/admin/support-tickets', { params }),
  updateSupportTicket: (id, payload) =>
    apiClient.patch(`/admin/support-tickets/${id}`, payload),
  getNewsletterSubscribers: (params = {}) =>
    apiClient.get('/admin/newsletter-subscribers', { params }),
  deleteNewsletterSubscriber: (id) =>
    apiClient.delete(`/admin/newsletter-subscribers/${id}`),
};

export default notificationService;
