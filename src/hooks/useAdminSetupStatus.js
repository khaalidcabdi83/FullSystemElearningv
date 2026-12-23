import { useCallback, useEffect, useState } from 'react';
import authService from '../services/authService';
import { extractApiError, normalizeObjectResponse } from '../utils/formatters';

function resolveNeedsSetup(data) {
  if (!data || typeof data !== 'object') return false;
  if (typeof data.needs_setup === 'boolean') return data.needs_setup;
  if (typeof data.super_admin_exists === 'boolean') return !data.super_admin_exists;
  if (typeof data.has_super_admin === 'boolean') return !data.has_super_admin;
  if (typeof data.initialized === 'boolean') return !data.initialized;
  return false;
}

/**
 * Verifies with the backend API whether the system requires initial Super Admin setup.
 * Fails closed (needsSetup = false) unless the backend explicitly reports no Super Admin exists.
 */
export function useAdminSetupStatus(enabled = true) {
  const [checking, setChecking] = useState(Boolean(enabled));
  const [needsSetup, setNeedsSetup] = useState(false);
  const [error, setError] = useState('');

  const recheck = useCallback(async () => {
    if (!enabled) {
      setChecking(false);
      return false;
    }
    setChecking(true);
    setError('');
    try {
      const res = await authService.getSetupStatus();
      const data = normalizeObjectResponse(res);
      const needed = resolveNeedsSetup(data);
      setNeedsSetup(needed);
      return needed;
    } catch (err) {
      setNeedsSetup(false);
      setError(extractApiError(err, 'Unable to verify Super Admin setup status with the server.'));
      return false;
    } finally {
      setChecking(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (enabled) {
      recheck();
    }
  }, [enabled, recheck]);

  return { checking, needsSetup, error, recheck };
}
