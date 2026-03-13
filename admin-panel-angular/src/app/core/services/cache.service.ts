import { Injectable } from '@angular/core';

export interface CacheEntry<T = any> {
  key: string;
  data: T;
  timestamp: number;
  expiresAt?: number;
  version?: string;
}

export interface CacheConfig {
  name: string;
  version: number;
  stores: {
    [storeName: string]: {
      keyPath: string;
      indexes?: { name: string; keyPath: string; unique?: boolean }[];
    };
  };
}

@Injectable({
  providedIn: 'root'
})
export class CacheService {
  private dbInstances = new Map<string, IDBDatabase>();

  constructor() {}

  /**
   * Initialize IndexedDB database
   */
  async initDatabase(config: CacheConfig): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(config.name, config.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.dbInstances.set(config.name, request.result);
        resolve(request.result);
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        Object.entries(config.stores).forEach(([storeName, storeConfig]) => {
          if (!db.objectStoreNames.contains(storeName)) {
            const store = db.createObjectStore(storeName, { keyPath: storeConfig.keyPath });

            // Create indexes
            storeConfig.indexes?.forEach(index => {
              store.createIndex(index.name, index.keyPath, { unique: index.unique });
            });
          }
        });
      };
    });
  }

  /**
   * Get database instance
   */
  private getDatabase(name: string): IDBDatabase | null {
    return this.dbInstances.get(name) || null;
  }

  /**
   * Store data in cache
   */
  async set<T>(dbName: string, storeName: string, entry: CacheEntry<T>): Promise<void> {
    const db = this.getDatabase(dbName);
    if (!db) throw new Error(`Database ${dbName} not initialized`);

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(entry);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  /**
   * Get data from cache
   */
  async get<T>(dbName: string, storeName: string, key: string): Promise<CacheEntry<T> | null> {
    const db = this.getDatabase(dbName);
    if (!db) return null;

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(key);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const entry = request.result as CacheEntry<T> | undefined;
        resolve(entry || null);
      };
    });
  }

  /**
   * Get all entries from a store
   */
  async getAll<T>(dbName: string, storeName: string): Promise<CacheEntry<T>[]> {
    const db = this.getDatabase(dbName);
    if (!db) return [];

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  }

  /**
   * Delete entry from cache
   */
  async delete(dbName: string, storeName: string, key: string): Promise<void> {
    const db = this.getDatabase(dbName);
    if (!db) return;

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  /**
   * Clear entire store
   */
  async clear(dbName: string, storeName: string): Promise<void> {
    const db = this.getDatabase(dbName);
    if (!db) return;

    return new Promise((resolve, reject) => {
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  /**
   * Check if entry exists and is not expired
   */
  isValidEntry(entry: CacheEntry | null, maxAge?: number): boolean {
    if (!entry) return false;
    if (entry.expiresAt && Date.now() > entry.expiresAt) return false;
    if (maxAge && Date.now() - entry.timestamp > maxAge) return false;
    return true;
  }

  /**
   * Clean expired entries
   */
  async cleanExpired(dbName: string, storeName: string): Promise<void> {
    const db = this.getDatabase(dbName);
    if (!db) return;

    const entries = await this.getAll(dbName, storeName);
    const expiredKeys = entries
      .filter(entry => !this.isValidEntry(entry))
      .map(entry => entry.key);

    for (const key of expiredKeys) {
      await this.delete(dbName, storeName, key);
    }
  }
}