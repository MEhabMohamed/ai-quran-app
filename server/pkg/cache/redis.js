export class RedisCacheProvider {
  constructor(client) {
    this.client = client;
  }

  async get(key) {
    return this.client.get(key);
  }

  async set(key, value, ttlSeconds) {
    if (ttlSeconds) {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key) {
    return this.client.del(key);
  }

  async incr(key) {
    return this.client.incr(key);
  }

  async expire(key, ttlSeconds) {
    await this.client.expire(key, ttlSeconds);
  }
}

