import apiClient from './apiClient';

const recycleBinService = {
  getItems: (type = 'all') => apiClient.get('/admin/recycle-bin', { params: { type } }),
  restoreItem: (type, id) => apiClient.post(`/admin/recycle-bin/${type}/${id}/restore`),
  permanentlyDeleteItem: (type, id) => apiClient.delete(`/admin/recycle-bin/${type}/${id}`),
  purgeExpired: () => apiClient.post('/admin/recycle-bin/purge-expired'),
};

export default recycleBinService;
