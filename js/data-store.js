(function () {
  const storage = window.localStorage;
  const ownerKey = '__soft_manager_mysql_user';
  const original = {
    clear: Storage.prototype.clear,
    getItem: Storage.prototype.getItem,
    key: Storage.prototype.key,
    removeItem: Storage.prototype.removeItem,
    setItem: Storage.prototype.setItem
  };
  const writes = new Map();
  const pending = new Set();
  let errorBanner;
  let activeUsername;

  // Supabase configuration
  const SUPABASE_URL = (typeof window !== 'undefined' && window.ENV_CONFIG && window.ENV_CONFIG.SUPABASE_URL) || 'https://your-project-ref.supabase.co';
  const SUPABASE_ANON_KEY = (typeof window !== 'undefined' && window.ENV_CONFIG && window.ENV_CONFIG.SUPABASE_ANON_KEY) || 'your-anon-key';
  let supabaseClient = null;

  function initSupabase() {
    if (typeof window.supabase === 'undefined') {
      console.warn('Supabase client not loaded. Make sure to include the Supabase JS library.');
      return null;
    }

    if (!supabaseClient && SUPABASE_URL && SUPABASE_ANON_KEY &&
        !SUPABASE_URL.includes('your-project-ref') &&
        !SUPABASE_ANON_KEY.includes('your-anon-key')) {
      supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }

    return supabaseClient;
  }

  function getSupabase() {
    return supabaseClient;
  }

  window.SUPABASE_CONFIG = {
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
    init: initSupabase,
    getClient: getSupabase,
    isConfigured: () => !SUPABASE_URL.includes('your-project-ref') && !SUPABASE_ANON_KEY.includes('your-anon-key')
  };

  function showStorageError(message) {
    if (!errorBanner) {
      errorBanner = document.createElement('div');
      errorBanner.setAttribute('role', 'alert');
      errorBanner.style.cssText = 'position:fixed;z-index:10000;top:0;left:0;right:0;padding:12px 18px;background:#8a1c1c;color:#fff;font:14px/1.4 sans-serif;text-align:center;';
      (document.body || document.documentElement).prepend(errorBanner);
    }
    errorBanner.textContent = message;
  }

  // LocalStorage-only mode - no MySQL backend
  function installStorageSync() {
    const enqueue = (key, operation) => {
      const previous = writes.get(key) || Promise.resolve();
      const current = previous.catch(() => {}).then(operation).catch((error) => {
        showStorageError(`Save failed: ${error.message}`);
      });
      writes.set(key, current);
      pending.add(current);
      current.finally(() => pending.delete(current));
    };

    Object.defineProperty(Storage.prototype, 'setItem', {
      configurable: true,
      value(key, value) {
        original.setItem.call(this, key, value);
        if (this !== storage) return;
        const normalizedKey = String(key);
        if (normalizedKey === ownerKey) return;
        // No-op for localStorage-only mode
      }
    });

    Object.defineProperty(Storage.prototype, 'removeItem', {
      configurable: true,
      value(key) {
        original.removeItem.call(this, key);
        if (this !== storage) return;
        const normalizedKey = String(key);
        if (normalizedKey === ownerKey) {
          if (activeUsername) original.setItem.call(storage, ownerKey, activeUsername);
          return;
        }
        // No-op for localStorage-only mode
      }
    });

    Object.defineProperty(Storage.prototype, 'clear', {
      configurable: true,
      value() {
        if (this !== storage) {
          original.clear.call(this);
          return;
        }
        const keys = [];
        const owner = original.getItem.call(storage, ownerKey);
        for (let index = 0; index < storage.length; index += 1) {
          keys.push(original.key.call(storage, index));
        }
        original.clear.call(storage);
        if (owner) original.setItem.call(storage, ownerKey, owner);
        // No-op for localStorage-only mode
      }
    });

    window.APP_STORAGE = {
      flush: () => Promise.all([...pending]),
      isConnected: false,
      mode: 'local'
    };
  }

  const originalAddEventListener = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (type !== 'DOMContentLoaded' || !listener || (this !== document && this !== window)) {
      return originalAddEventListener.call(this, type, listener, options);
    }
    const target = this;
    const wrapped = function (event) {
      window.APP_STORAGE_READY.then(() => {
        if (typeof listener === 'function') listener.call(target, event);
        else listener.handleEvent.call(listener, event);
      }, () => {});
    };
    return originalAddEventListener.call(target, type, wrapped, options);
  };

  window.APP_STORAGE_READY = (async () => {
    const owner = original.getItem.call(storage, ownerKey);
    const localRecords = {};
    for (let index = 0; index < storage.length; index += 1) {
      const key = original.key.call(storage, index);
      if (key !== null && key !== ownerKey) {
        localRecords[key] = original.getItem.call(storage, key);
      }
    }

    // LocalStorage-only mode - no MySQL backend
    activeUsername = 'local-user';
    if (owner && owner !== activeUsername) original.clear.call(storage);
    original.setItem.call(storage, ownerKey, activeUsername);
    installStorageSync();
    return { imported: false, records: localRecords, storage: 'local' };
  })();
})();
