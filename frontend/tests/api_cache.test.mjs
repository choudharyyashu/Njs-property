import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

const storageMap = new Map();
const windowTarget = new EventTarget();
windowTarget.location = { hostname: 'localhost', pathname: '/admin/contacts', search: '' };

globalThis.window = windowTarget;
globalThis.document = undefined;
globalThis.localStorage = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear(),
};

const {
  api,
  apiRequest,
  clearApiCache,
  setAuthToken,
  clearAuthToken,
  API_CACHE_UPDATED_EVENT,
} = await import('../src/api/apiClient.js');

const originalFetch = globalThis.fetch;

function makeJsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (h) => (String(h).toLowerCase() === 'content-type' ? 'application/json' : null),
    },
    json: async () => ({ success: status < 300, data }),
    text: async () => JSON.stringify({ success: status < 300, data }),
  };
}

describe('Frontend SWR GET Cache (apiClient)', () => {
  beforeEach(() => {
    storageMap.clear();
    clearApiCache();
    setAuthToken('token-user-a-1234567890abcdef');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearApiCache();
  });

  it('1. Serves warm cache immediately, silently revalidates after threshold, and emits API_CACHE_UPDATED_EVENT only on data change', async () => {
    let fetchCount = 0;
    let payloadVersion = 1;
    globalThis.fetch = async () => {
      fetchCount += 1;
      return makeJsonResponse({ items: [{ id: payloadVersion, name: `Contact ${payloadVersion}` }], total: payloadVersion });
    };

    const first = await api.get('/contacts?page=1');
    assert.equal(first.total, 1);
    assert.equal(fetchCount, 1);

    // Immediate hit within 3s revalidation window -> 0 extra fetch calls
    const second = await api.get('/contacts?page=1');
    assert.equal(second.total, 1);
    assert.equal(fetchCount, 1);

    // Wait just past GET_REVALIDATE_AFTER_MS (3000ms) so SWR triggers silent revalidation
    const events = [];
    const onUpdated = (e) => events.push(e.detail);
    windowTarget.addEventListener(API_CACHE_UPDATED_EVENT, onUpdated);

    const realNow = Date.now;
    let offset = 3500;
    Date.now = () => realNow() + offset;
    try {
      // Unchanged backend payload -> should fetch in background, NOT emit update event
      const third = await api.get('/contacts?page=1');
      assert.equal(third.total, 1);
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(fetchCount, 2);
      assert.equal(events.length, 0);

      // Changed backend payload -> should advance past 3s window again, emit update event, and return fresh data next read
      offset += 4000;
      payloadVersion = 2;
      const fourth = await api.get('/contacts?page=1');
      assert.equal(fourth.total, 1); // instant cached return
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(fetchCount, 3);
      assert.equal(events.length, 1);
      assert.equal(events[0].endpoint, '/contacts?page=1');

      const fifth = await api.get('/contacts?page=1');
      assert.equal(fifth.total, 2);
      assert.equal(fifth.items[0].name, 'Contact 2');
    } finally {
      Date.now = realNow;
      windowTarget.removeEventListener(API_CACHE_UPDATED_EVENT, onUpdated);
    }
  });

  it('2. Invalidates cache automatically after any successful POST/PATCH/DELETE mutation', async () => {
    let contacts = [{ id: 1, name: 'Initial' }];
    let getCalls = 0;
    globalThis.fetch = async (url, init) => {
      if ((init?.method || 'GET') === 'POST') {
        contacts = [...contacts, { id: 2, name: 'Newly Added' }];
        return makeJsonResponse({ contact: contacts[1] }, 201);
      }
      getCalls += 1;
      return makeJsonResponse({ items: contacts, total: contacts.length });
    };

    const res1 = await api.get('/contacts?page=1');
    assert.equal(res1.total, 1);
    assert.equal(getCalls, 1);

    await api.post('/contacts', { name: 'Newly Added' });

    const res2 = await api.get('/contacts?page=1');
    assert.equal(res2.total, 2);
    assert.equal(getCalls, 2);
  });

  it('3. Isolates cache across token changes, clears on clearAuthToken(), and clears on HTTP 401', async () => {
    let calls = 0;
    let force401 = false;
    globalThis.fetch = async () => {
      calls += 1;
      if (force401) {
        return {
          ok: false,
          status: 401,
          headers: { get: () => 'application/json' },
          json: async () => ({ message: 'Token expired' }),
          text: async () => JSON.stringify({ message: 'Token expired' }),
        };
      }
      return makeJsonResponse({ call: calls });
    };

    const a1 = await api.get('/dashboard/summary');
    assert.equal(a1.call, 1);

    // Changing auth token must clear & isolate cache
    setAuthToken('token-user-b-0987654321fedcba');
    const b1 = await api.get('/dashboard/summary');
    assert.equal(b1.call, 2);

    // HTTP 401 must clear cache and remove auth token
    force401 = true;
    await assert.rejects(() => api.get('/contacts'), { status: 401 });
    assert.equal(storageMap.get('property_group_auth_token'), undefined);

    force401 = false;
    setAuthToken('token-user-b-0987654321fedcba');
    const b2 = await api.get('/dashboard/summary');
    assert.equal(b2.call, 4);

    clearAuthToken();
    const anon1 = await api.get('/public/sample');
    assert.equal(anon1.call, 5);
  });

  it('4. Bypasses cache for /auth/*, /health, cache:false, and refresh=true, and dedupes concurrent identical GETs', async () => {
    let calls = 0;
    globalThis.fetch = async (url) => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return makeJsonResponse({ url, calls });
    };

    // Concurrent identical GETs -> single fetch call
    const [c1, c2] = await Promise.all([api.get('/leads?page=1'), api.get('/leads?page=1')]);
    assert.equal(calls, 1);
    assert.equal(c1.calls, c2.calls);

    // /auth/* and /health always bypass cache
    await api.get('/auth/me');
    await api.get('/auth/me');
    assert.equal(calls, 3);

    await api.get('/health');
    await api.get('/health');
    assert.equal(calls, 5);

    // cache: false bypasses cache
    await apiRequest('/leads?page=1', { method: 'GET', cache: false });
    assert.equal(calls, 6);

    // refresh=true bypasses cache and updates non-refresh entry
    await api.get('/leads?page=1&refresh=true');
    assert.equal(calls, 7);
    const afterRefresh = await api.get('/leads?page=1');
    assert.equal(afterRefresh.calls, 7);
    assert.equal(calls, 7);
  });
});
