import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import authService from '../services/authService';
import { SUPPORTED_LANGUAGES, translate } from '../utils/i18n';

const LanguageContext = createContext(null);
const LANG_STORAGE_PREFIX = 'aqoonlearn_lang';

function userLangKey(userId) {
  return userId ? `${LANG_STORAGE_PREFIX}_user_${userId}` : `${LANG_STORAGE_PREFIX}_guest`;
}

function readLocalLang(key) {
  try {
    const val = localStorage.getItem(key);
    if (val === 'so' || val === 'en' || val === 'ar') return val;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function LanguageProvider({ children }) {
  const { user, isAuthenticated, updateUserState } = useAuth();
  const activeUserId = isAuthenticated && user?.id ? user.id : null;

  const [language, setLanguageState] = useState(() => {
    const serverPref = user?.language_preference;
    if (activeUserId && (serverPref === 'so' || serverPref === 'en' || serverPref === 'ar')) {
      return serverPref;
    }
    return readLocalLang(userLangKey(activeUserId));
  });

  useEffect(() => {
    if (activeUserId) {
      const serverPref = user?.language_preference;
      const validServer = serverPref === 'so' || serverPref === 'en' || serverPref === 'ar' ? serverPref : null;
      const next = validServer || readLocalLang(userLangKey(activeUserId));
      setLanguageState(next);
      try {
        localStorage.setItem(userLangKey(activeUserId), next);
      } catch {
        // ignore storage errors
      }
    } else {
      setLanguageState(readLocalLang(userLangKey(null)));
    }
  }, [activeUserId, user?.language_preference]);

  useEffect(() => {
    const root = document.documentElement;
    const isRtl = language === 'ar';
    root.lang = language;
    root.dir = isRtl ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(userLangKey(activeUserId), language);
    } catch {
      // ignore storage errors
    }
  }, [language, activeUserId]);

  const setLanguage = useCallback(
    async (nextLang) => {
      const normalized = nextLang === 'so' || nextLang === 'ar' ? nextLang : 'en';
      setLanguageState(normalized);
      try {
        localStorage.setItem(userLangKey(activeUserId), normalized);
      } catch {
        // ignore storage errors
      }
      if (activeUserId) {
        updateUserState?.({ language_preference: normalized });
        try {
          await authService.updateLanguage(normalized);
        } catch {
          // keep local cache responsive
        }
      }
    },
    [activeUserId, updateUserState]
  );

  const t = useCallback((key, fallback = '') => translate(language, key, fallback), [language]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        isRtl: language === 'ar',
        dir: language === 'ar' ? 'rtl' : 'ltr',
        languages: SUPPORTED_LANGUAGES,
        setLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: 'en',
      isRtl: false,
      dir: 'ltr',
      languages: SUPPORTED_LANGUAGES,
      setLanguage: () => {},
      t: (key, fallback = '') => translate('en', key, fallback),
    };
  }
  return ctx;
}
