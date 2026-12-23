const MEDIA_BASE = import.meta.env.VITE_MEDIA_BASE_URL || '';

export function formatCurrency(amount, currency = 'USD') {
  const num = Number(amount);
  if (Number.isNaN(num)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDuration(minutesOrText) {
  if (minutesOrText === null || minutesOrText === undefined || minutesOrText === '') return '—';
  if (typeof minutesOrText === 'string' && Number.isNaN(Number(minutesOrText))) {
    return minutesOrText;
  }
  const totalMins = Number(minutesOrText);
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function formatPercentage(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '0%';
  return `${Math.min(100, Math.max(0, Math.round(num)))}%`;
}

export function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function truncateText(text = '', maxLength = 120) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}...`;
}

export function getInitials(name = 'User') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function resolveMediaUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:|\/)/i.test(path)) return path;
  if (!MEDIA_BASE) return path;
  return `${MEDIA_BASE.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export function extractApiError(error, fallback = 'An unexpected error occurred.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  const responseData = error.response?.data;
  if (responseData) {
    if (typeof responseData === 'string') return responseData;
    if (responseData.message) return responseData.message;
    if (responseData.error) return responseData.error;
    if (Array.isArray(responseData.errors) && responseData.errors.length > 0) {
      return responseData.errors[0]?.message || String(responseData.errors[0]);
    }
    if (responseData.errors && typeof responseData.errors === 'object') {
      const firstKey = Object.keys(responseData.errors)[0];
      const val = responseData.errors[firstKey];
      return Array.isArray(val) ? val[0] : String(val);
    }
  }
  return error.message || fallback;
}

export function normalizeArrayResponse(res, keys = ['items', 'data', 'records', 'rows']) {
  const payload = res?.data ?? res;
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    for (const k of keys) {
      if (Array.isArray(payload[k])) return payload[k];
      if (payload.data && Array.isArray(payload.data[k])) return payload.data[k];
    }
  }
  return [];
}

export function normalizeObjectResponse(res) {
  const payload = res?.data ?? res;
  if (payload && typeof payload === 'object' && 'data' in payload && !Array.isArray(payload.data)) {
    return payload.data ?? {};
  }
  return payload ?? {};
}
