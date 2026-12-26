import { createClient } from '@supabase/supabase-js';

const isLocalDesignPreview = ['/purchase-indent.html', '/voucher-create.html'].includes(window.location.pathname) &&
  ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname) &&
  new URLSearchParams(window.location.search).get('preview') === '1';

window.BUSINESSOS_PREVIEW_MODE = isLocalDesignPreview;

if (isLocalDesignPreview) {
  window.APP_STORAGE_READY = Promise.resolve();
  window.APP_STORAGE = {
    mode: 'preview',
    organizationId: null,
    organizationName: 'Design preview',
    isConnected: false,
    lastError: null,
    flush: async () => {},
    signOut: async () => window.location.replace('/login.html')
  };

  const notice = document.createElement('div');
  notice.setAttribute('role', 'status');
  notice.textContent = 'Design preview only — voucher saving is disabled.';
  notice.style.cssText = 'margin:0 0 16px;padding:10px 14px;border:1px solid #bfdbfe;border-radius:8px;background:#eff6ff;color:#1e40af;font:500 14px/1.4 system-ui,sans-serif;';
  document.querySelector('.erp-content')?.prepend(notice);
} else {
const config = window.ENV_CONFIG;
const url = config?.SUPABASE_URL;
const publishableKey = config?.SUPABASE_ANON_KEY;

if (!url || !publishableKey || url.includes('your-project-ref') ||
    publishableKey.includes('your-anon-key') || publishableKey.includes('your-publishable-key')) {
  throw new Error('Supabase configuration is missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
}

const client = createClient(url, publishableKey, {
  auth: {
    autoRefreshToken: true,
    detectSessionInUrl: true,
    persistSession: true
  }
});

window.SUPABASE_CLIENT = client;
window.SUPABASE_CONFIG = {
  url,
  getClient: () => client,
  init: () => client,
  isConfigured: () => true
};

if (/\/login\.html$/.test(window.location.pathname) ||
    ['/', '/html/index.html'].includes(window.location.pathname)) {
  window.APP_STORAGE_READY = Promise.resolve();
} else {
  const storage = window.localStorage;
  const storagePrototype = Storage.prototype;
  const original = {
    clear: storagePrototype.clear,
    getItem: storagePrototype.getItem,
    key: storagePrototype.key,
    removeItem: storagePrototype.removeItem,
    setItem: storagePrototype.setItem,
    length: Object.getOwnPropertyDescriptor(storagePrototype, 'length')
  };
  const localOnlyKeys = new Set([
    'softManagerUser',
    'softManagerLoggedIn',
    '__soft_manager_mysql_user',
    'erpSidebarWidth',
    'businessos_access_token',
    'businessos_org_context'
  ]);
  const queuedBeforeAuth = new Map();
  let userId = null;
  let organizationId = null;
  let organizationName = '';
  let organizationPrefix = '';
  let isConnected = false;
  let writeQueue = Promise.resolve();
  let lastWriteError = null;

  const status = document.createElement('div');
  const statusText = document.createElement('span');
  status.className = 'database-connection-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.style.cssText = 'position:fixed;z-index:10001;top:12px;right:16px;display:flex;align-items:center;gap:8px;max-width:min(440px,calc(100vw - 32px));padding:8px 12px;border:1px solid #d5dce3;border-radius:8px;background:#fff;color:#475569;box-shadow:0 2px 8px rgb(15 23 42 / 10%);font:500 13px/1.4 system-ui,sans-serif;';
  status.append(statusText);
  if (document.body) document.body.append(status);
  else document.addEventListener('DOMContentLoaded', () => document.body.append(status), { once: true });

  function setStatus(state, message) {
    status.dataset.state = state;
    statusText.textContent = message;
    statusText.hidden = state === 'connected';
    status.style.display = state === 'connected' && !status.querySelector('select') ? 'none' : 'flex';
    status.style.color = state === 'connected' ? '#176b36' : state === 'error' || state === 'warning' ? '#8a1c1c' : '#475569';
    status.style.borderColor = state === 'connected' ? '#b7dfc3' : state === 'error' || state === 'warning' ? '#e2a8a8' : '#d5dce3';
  }

  function reportError(error) {
    isConnected = false;
    lastWriteError = error;
    const message = error?.message || 'Unknown database error';
    setStatus('error', `Database connection failed: ${message}`);
  }

  function isAuthKey(key) {
    return key.startsWith('sb-');
  }

  function isLocalOnlyKey(key) {
    return localOnlyKeys.has(key) || key.startsWith('businessos_org_context:');
  }

  function isCloudKey(key) {
    return !isAuthKey(key) && !isLocalOnlyKey(key);
  }

  function logicalKeys() {
    if (!organizationPrefix) return [];
    const keys = [];
    const length = original.length.get.call(storage);
    for (let index = 0; index < length; index += 1) {
      const key = original.key.call(storage, index);
      if (key?.startsWith(organizationPrefix)) keys.push(key.slice(organizationPrefix.length));
    }
    return keys;
  }

  function rawLocalKeys() {
    const keys = [];
    const length = original.length.get.call(storage);
    for (let index = 0; index < length; index += 1) {
      const key = original.key.call(storage, index);
      if (key) keys.push(key);
    }
    return keys;
  }

  function parseValue(value) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  function enqueueWrite(operation) {
    const next = writeQueue.catch(() => {}).then(operation).then(() => {
      lastWriteError = null;
      isConnected = true;
      setStatus('connected', 'Database connected');
    });
    writeQueue = next;
    next.catch(reportError);
    return next;
  }

  function saveKey(key, rawValue) {
    if (!isConnected || !isCloudKey(key)) return Promise.resolve();
    return enqueueWrite(async () => {
      const { error } = await client.from('app_data').upsert({
        organization_id: organizationId,
        key,
        value: parseValue(rawValue),
        updated_at: new Date().toISOString()
      }, { onConflict: 'organization_id,key' });
      if (error) throw error;
    });
  }

  function removeKey(key) {
    if (!isConnected || !isCloudKey(key)) return Promise.resolve();
    return enqueueWrite(async () => {
      const { error } = await client.from('app_data')
        .delete()
        .eq('organization_id', organizationId)
        .eq('key', key);
      if (error) throw error;
    });
  }

  function restoreLocalCache(records) {
    const keys = logicalKeys();
    keys.forEach((key) => {
      if (isCloudKey(key) && !records.has(key)) {
        original.removeItem.call(storage, `${organizationPrefix}${key}`);
      }
    });
    records.forEach((value, key) => {
      original.setItem.call(storage, `${organizationPrefix}${key}`, JSON.stringify(value));
    });
  }

  function readLegacyData(sessionEmail) {
    const savedProfile = parseValue(original.getItem.call(storage, 'softManagerUser') || 'null');
    if (!savedProfile?.email || !sessionEmail ||
        savedProfile.email.trim().toLowerCase() !== sessionEmail.trim().toLowerCase()) {
      return null;
    }

    const values = new Map();
    rawLocalKeys().forEach((key) => {
      if (key.startsWith('sb-') || key.startsWith('businessos:org:') || !isCloudKey(key)) return;
      const rawValue = original.getItem.call(storage, key);
      if (rawValue !== null) values.set(key, parseValue(rawValue));
    });
    return values;
  }

  async function bootstrapStorage() {
    setStatus('connecting', 'Connecting to database');
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      setStatus('warning', 'Sign in required');
      window.location.replace(new URL('/login.html', window.location.origin).href);
      throw new Error('No Supabase session is active.');
    }

    const user = sessionData.session.user;
    userId = user.id;
    const savedContext = parseValue(
      original.getItem.call(storage, `businessos_org_context:${userId}`) ||
      original.getItem.call(storage, 'businessos_org_context') ||
      original.getItem.call(storage, `businessos:user:${userId}:businessos_org_context`) ||
      'null'
    );
    const { data: memberships, error: membershipError } = await client.from('organization_members')
      .select('organization_id, role, organizations(id, name)')
      .eq('user_id', userId);
    if (membershipError) throw membershipError;

    const availableOrganizations = (memberships || []).map((membership) => {
      const organization = Array.isArray(membership.organizations)
        ? membership.organizations[0]
        : membership.organizations;
      return {
        id: membership.organization_id,
        name: organization?.name || 'Organization'
      };
    });
    const savedOrganizationId = savedContext?.orgId || savedContext?.organization_id;
    const selectedOrganization = availableOrganizations.find((organization) =>
      organization.id === savedOrganizationId
    ) || availableOrganizations[0];
    if (!selectedOrganization) {
      throw new Error('No organization is assigned to this account. Ask an administrator to add it to organization_members.');
    }

    organizationId = selectedOrganization.id;
    organizationName = selectedOrganization.name;
    organizationPrefix = `businessos:org:${organizationId}:`;

    const { data: rows, error: queryError } = await client.from('app_data')
      .select('key,value')
      .eq('organization_id', organizationId);
    if (queryError) throw queryError;

    const records = new Map((rows || []).map((row) => [row.key, row.value]));
    const legacyData = availableOrganizations.length === 1 ||
      availableOrganizations.some((organization) => organization.id === savedOrganizationId)
      ? readLegacyData(user.email)
      : null;
    if (legacyData) {
      const missingRecords = [...legacyData]
        .filter(([key]) => !records.has(key))
        .map(([key, value]) => ({
          organization_id: organizationId,
          key,
          value,
          updated_at: new Date().toISOString()
        }));
      if (missingRecords.length) {
        const { error } = await client.from('app_data').upsert(missingRecords, {
          onConflict: 'organization_id,key'
        });
        if (error) throw error;
        missingRecords.forEach((row) => records.set(row.key, row.value));
      }
    }

    restoreLocalCache(records);
    original.setItem.call(storage, 'softManagerUser', JSON.stringify({
      username: user.email || user.id,
      fullName: user.user_metadata?.full_name || user.email || 'User',
      email: user.email || '',
      role: user.app_metadata?.role || 'User'
    }));
    original.setItem.call(storage, 'softManagerLoggedIn', 'true');

    isConnected = true;
    setStatus('connected', `Database connected - ${organizationName}`);
    if (availableOrganizations.length > 1) {
      const organizationSelect = document.createElement('select');
      organizationSelect.setAttribute('aria-label', 'Active organization');
      availableOrganizations.forEach((organization) => {
        organizationSelect.add(new Option(organization.name, organization.id));
      });
      organizationSelect.value = organizationId;
      organizationSelect.addEventListener('change', async () => {
        organizationSelect.disabled = true;
        try {
          await window.APP_STORAGE.flush();
          original.setItem.call(storage, `businessos_org_context:${userId}`, JSON.stringify({
            orgId: organizationSelect.value
          }));
          window.location.reload();
        } catch (error) {
          reportError(error);
          organizationSelect.disabled = false;
        }
      });
      status.append(organizationSelect);
      status.style.display = 'flex';
    }
    queuedBeforeAuth.forEach((value, key) => {
      if (value === null) removeKey(key);
      else saveKey(key, value);
    });
    queuedBeforeAuth.clear();
  }

  storagePrototype.getItem = function (key) {
    const normalizedKey = String(key);
    if (this !== storage || isAuthKey(normalizedKey) || isLocalOnlyKey(normalizedKey)) {
      return original.getItem.call(this, normalizedKey);
    }
    if (!organizationPrefix) return queuedBeforeAuth.get(normalizedKey) ?? null;
    return original.getItem.call(storage, `${organizationPrefix}${normalizedKey}`);
  };

  storagePrototype.setItem = function (key, value) {
    const normalizedKey = String(key);
    const normalizedValue = String(value);
    if (this !== storage || isAuthKey(normalizedKey) || isLocalOnlyKey(normalizedKey)) {
      return original.setItem.call(this, normalizedKey, normalizedValue);
    }
    if (!organizationPrefix) {
      queuedBeforeAuth.set(normalizedKey, normalizedValue);
      return;
    }
    original.setItem.call(storage, `${organizationPrefix}${normalizedKey}`, normalizedValue);
    saveKey(normalizedKey, normalizedValue).catch(() => {});
  };

  storagePrototype.removeItem = function (key) {
    const normalizedKey = String(key);
    if (this !== storage || isAuthKey(normalizedKey) || isLocalOnlyKey(normalizedKey)) {
      return original.removeItem.call(this, normalizedKey);
    }
    if (!organizationPrefix) {
      queuedBeforeAuth.set(normalizedKey, null);
      return;
    }
    original.removeItem.call(storage, `${organizationPrefix}${normalizedKey}`);
    removeKey(normalizedKey).catch(() => {});
  };

  storagePrototype.clear = function () {
    if (this !== storage) return original.clear.call(this);
    if (!organizationPrefix) {
      queuedBeforeAuth.clear();
      return;
    }
    logicalKeys().forEach((key) => original.removeItem.call(storage, `${organizationPrefix}${key}`));
    enqueueWrite(async () => {
      const { error } = await client.from('app_data').delete().eq('organization_id', organizationId);
      if (error) throw error;
    }).catch(() => {});
  };

  storagePrototype.key = function (index) {
    if (this !== storage) return original.key.call(this, index);
    return logicalKeys()[index] ?? null;
  };

  Object.defineProperty(storagePrototype, 'length', {
    configurable: true,
    enumerable: true,
    get() {
      if (this !== storage) return original.length.get.call(this);
      return logicalKeys().length;
    }
  });

  const nativeAddEventListener = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (type !== 'DOMContentLoaded' || !listener || (this !== document && this !== window)) {
      return nativeAddEventListener.call(this, type, listener, options);
    }
    const target = this;
    const wrapped = function (event) {
      window.APP_STORAGE_READY.then(() => {
        if (typeof listener === 'function') listener.call(target, event);
        else listener.handleEvent.call(listener, event);
      }, reportError);
    };
    return nativeAddEventListener.call(target, type, wrapped, options);
  };

  window.APP_STORAGE = {
    mode: 'supabase',
    get organizationId() {
      return organizationId;
    },
    get organizationName() {
      return organizationName;
    },
    get isConnected() {
      return isConnected;
    },
    get lastError() {
      return lastWriteError;
    },
    flush: async () => {
      await writeQueue;
      if (lastWriteError) throw lastWriteError;
    },
    signOut: async () => {
      await window.APP_STORAGE.flush();
      const { error } = await client.auth.signOut();
      if (error) throw error;
      window.location.replace(new URL('/login.html', window.location.origin).href);
    }
  };

  window.APP_STORAGE_READY = bootstrapStorage().catch((error) => {
    reportError(error);
    throw error;
  });

  client.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') {
      window.location.replace(new URL('/login.html', window.location.origin).href);
    }
  });
}
}
