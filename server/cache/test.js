'use strict';
const assert = require('node:assert/strict');
const cache = require('./index');
(async () => {
  assert.ok(process.env.REDIS_URL);
  const stores = ['api', 'api', 'otp'].map(name => cache.store(name).store);
  for (const store of stores) store.init({ windowMs: 60000 });
  await cache.check();
  for (const [i, expected] of [1,2,1].entries()) {
    assert.equal((await stores[i].increment('test')).totalHits, expected);
  }
  console.log('Shared counts and independent namespaces passed');
  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
