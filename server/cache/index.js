'use strict';

let client, connected;
function store(prefix) {
  if (!process.env.REDIS_URL) return {};
  const { RedisStore } = require('rate-limit-redis');
  if (!client) {
    client = require('redis').createClient({
      url: process.env.REDIS_URL,
      disableOfflineQueue: true,
      socket: { connectTimeout: 5000 },
    });
    client.on('error', () => console.error('Redis connection unavailable'));
    connected = client.connect().catch(() => console.error('Redis initialization failed'));
  }
  return { store: new RedisStore({
    prefix: 'tutehop:' + prefix + ':',
    sendCommand: async (...args) => {
      await connected;
      if (!client.isReady) throw Error('Redis unavailable');
      return client.sendCommand(args);
    },
  }) };
}
module.exports = { store, ready: () => !process.env.REDIS_URL || Boolean(client?.isReady) };

module.exports.check = async () => {
  if (!process.env.REDIS_URL) {
    if (process.env.RENDER === 'true') throw Error('REDIS_URL missing on Render');
    return;
  }
  await connected;
  if (!client?.isReady || await client.ping() !== 'PONG') throw Error('Redis unavailable');
};
