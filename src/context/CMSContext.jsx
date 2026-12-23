import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import contentService from '../services/contentService';
import { normalizeObjectResponse } from '../utils/formatters';

const CMSContext = createContext(null);

export function CMSProvider({ children }) {
  const [bootstrap, setBootstrap] = useState({
    site: {},
    navigation: [],
    footer: {},
    seo: {},
    banners: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await contentService.getSiteBootstrap();
      const data = normalizeObjectResponse(res);
      setBootstrap({
        site: data.site || {},
        navigation: Array.isArray(data.navigation) ? data.navigation : [],
        footer: data.footer || {},
        seo: data.seo || {},
        banners: Array.isArray(data.banners) ? data.banners : [],
      });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  return (
    <CMSContext.Provider value={{ ...bootstrap, loading, error, refreshCMS: loadBootstrap }}>
      {children}
    </CMSContext.Provider>
  );
}

export function useCMS() {
  const ctx = useContext(CMSContext);
  if (!ctx) throw new Error('useCMS must be used inside CMSProvider');
  return ctx;
}
