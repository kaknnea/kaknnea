import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CacheService, CacheEntry } from './cache.service';
import { ApiService } from './api.service';
import { ProductService } from '../../pos/services/product.service';
import { CustomerService } from 'src/app/pos/services/customer.service';
// import { CustomerService } from '../../pos/services/customer.service'; // Removed: Module not found

export interface SyncStatus {
  isOnline: boolean;
  lastSync: Date | null;
  pendingItems: number;
  errors: string[];
}

export interface SyncConfig {
  enabled: boolean;
  autoSync: boolean;
  syncInterval: number; // minutes
  cacheExpiry: number; // hours
}

@Injectable({
  providedIn: 'root'
})
export class DataSyncService {
  private cacheService = inject(CacheService);
  private apiService = inject(ApiService);
  private productService = inject(ProductService);
  private customerService = inject(CustomerService);

  // Sync status signals
  syncStatus = signal<SyncStatus>({
    isOnline: navigator.onLine,
    lastSync: null,
    pendingItems: 0,
    errors: []
  });

  syncConfig = signal<SyncConfig>({
    enabled: true,
    autoSync: true,
    syncInterval: 15, // 15 minutes
    cacheExpiry: 24 // 24 hours
  });

  // Cache database config
  private readonly DB_CONFIG = {
    name: 'kaknnea_cache',
    version: 1,
    stores: {
      products: {
        keyPath: 'key',
        indexes: [
          { name: 'timestamp', keyPath: 'timestamp' },
          { name: 'version', keyPath: 'version' }
        ]
      },
      customers: {
        keyPath: 'key',
        indexes: [
          { name: 'timestamp', keyPath: 'timestamp' },
          { name: 'version', keyPath: 'version' }
        ]
      },
      categories: {
        keyPath: 'key',
        indexes: [
          { name: 'timestamp', keyPath: 'timestamp' },
          { name: 'version', keyPath: 'version' }
        ]
      },
      permissions: {
        keyPath: 'key',
        indexes: [
          { name: 'timestamp', keyPath: 'timestamp' },
          { name: 'version', keyPath: 'version' }
        ]
      }
    }
  };

  private syncIntervalId: number | null = null;

  constructor() {
    this.initService();
  }

  private async initService() {
    try {
      // Initialize IndexedDB
      await this.cacheService.initDatabase(this.DB_CONFIG);

      // Set up network monitoring
      this.setupNetworkMonitoring();

      // Load cached data on startup
      await this.loadCachedData();

      // Start auto-sync if enabled
      if (this.syncConfig().autoSync) {
        this.startAutoSync();
      }
    } catch (error) {
      console.error('Failed to initialize data sync service:', error);
      this.addError('Failed to initialize cache database');
    }
  }

  private setupNetworkMonitoring() {
    window.addEventListener('online', () => {
      this.updateOnlineStatus(true);
      this.performFullSync();
    });

    window.addEventListener('offline', () => {
      this.updateOnlineStatus(false);
    });
  }

  private updateOnlineStatus(isOnline: boolean) {
    this.syncStatus.update(status => ({ ...status, isOnline }));
  }

  private addError(error: string) {
    this.syncStatus.update(status => ({
      ...status,
      errors: [...status.errors.slice(-4), error] // Keep last 5 errors
    }));
  }

  private clearErrors() {
    this.syncStatus.update(status => ({ ...status, errors: [] }));
  }

  /**
   * Load cached data into services on app startup
   */
  private async loadCachedData() {
    try {
      // Load cached products
      const cachedProducts = await this.cacheService.getAll('kaknnea_cache', 'products');
      if (cachedProducts.length > 0) {
        const validProducts = cachedProducts
          .filter(entry => this.cacheService.isValidEntry(entry, this.syncConfig().cacheExpiry * 60 * 60 * 1000))
          .map(entry => entry.data as any[]);

        if (validProducts.length > 0) {
          this.productService.products.set(validProducts.flat());
        }
      }

      // Load cached customers
      const cachedCustomers = await this.cacheService.getAll('kaknnea_cache', 'customers');
      if (cachedCustomers.length > 0) {
        const validCustomers = cachedCustomers
          .filter(entry => this.cacheService.isValidEntry(entry, this.syncConfig().cacheExpiry * 60 * 60 * 1000))
          .map(entry => entry.data as any[]);

        if (validCustomers.length > 0) {
          this.customerService.customers.set(validCustomers.flat());
        }
      }

      // Load cached categories
      const cachedCategories = await this.cacheService.getAll('kaknnea_cache', 'categories');
      if (cachedCategories.length > 0) {
        const validCategories = cachedCategories
          .filter(entry => this.cacheService.isValidEntry(entry, this.syncConfig().cacheExpiry * 60 * 60 * 1000))
          .map(entry => entry.data as any[]);

        if (validCategories.length > 0) {
          this.productService.categories.set(validCategories.flat());
        }
      }

    } catch (error) {
      console.error('Failed to load cached data:', error);
      this.addError('Failed to load cached data');
    }
  }

  /**
   * Perform full data synchronization
   */
  async performFullSync(): Promise<void> {
    if (!this.syncStatus().isOnline || !this.syncConfig().enabled) {
      return;
    }

    try {
      this.clearErrors();

      // Sync products
      await this.syncProducts();

      // Sync customers
      await this.syncCustomers();

      // Sync categories
      await this.syncCategories();

      // Update last sync time
      this.syncStatus.update(status => ({ ...status, lastSync: new Date() }));

    } catch (error) {
      console.error('Full sync failed:', error);
      this.addError('Full synchronization failed');
    }
  }

  /**
   * Sync products data
   */
  private async syncProducts(): Promise<void> {
    try {
      const response = await firstValueFrom(this.apiService.get<any>('/api/products?page=0&size=1000'));
      const products = (response as any)?.content || (response as any) || [];

      const cacheEntry: CacheEntry = {
        key: 'all_products',
        data: products,
        timestamp: Date.now(),
        expiresAt: Date.now() + (this.syncConfig().cacheExpiry * 60 * 60 * 1000),
        version: '1.0'
      };

      await this.cacheService.set('kaknnea_cache', 'products', cacheEntry);
      this.productService.products.set(products);

    } catch (error) {
      console.error('Product sync failed:', error);
      throw error;
    }
  }

  /**
   * Sync customers data
   */
  private async syncCustomers(): Promise<void> {
    try {
      const customers = await firstValueFrom(this.apiService.get<any>('/api/customers'));
      const customerList = (customers as any)?.content || (customers as any) || [];

      const cacheEntry: CacheEntry = {
        key: 'all_customers',
        data: customerList,
        timestamp: Date.now(),
        expiresAt: Date.now() + (this.syncConfig().cacheExpiry * 60 * 60 * 1000),
        version: '1.0'
      };

      await this.cacheService.set('kaknnea_cache', 'customers', cacheEntry);
      this.customerService.customers.set(customerList);

    } catch (error) {
      console.error('Customer sync failed:', error);
      throw error;
    }
  }

  /**
   * Sync categories data
   */
  private async syncCategories(): Promise<void> {
    try {
      const categories = await firstValueFrom(this.apiService.get<any>('/api/categories'));

      const cacheEntry: CacheEntry = {
        key: 'all_categories',
        data: (categories as any) || [],
        timestamp: Date.now(),
        expiresAt: Date.now() + (this.syncConfig().cacheExpiry * 60 * 60 * 1000),
        version: '1.0'
      };

      await this.cacheService.set('kaknnea_cache', 'categories', cacheEntry);
      this.productService.categories.set((categories as any) || []);

    } catch (error) {
      console.error('Category sync failed:', error);
      throw error;
    }
  }

  /**
   * Start automatic synchronization
   */
  startAutoSync(): void {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
    }

    this.syncIntervalId = window.setInterval(() => {
      this.performFullSync();
    }, this.syncConfig().syncInterval * 60 * 1000);
  }

  /**
   * Stop automatic synchronization
   */
  stopAutoSync(): void {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
    }
  }

  /**
   * Manually trigger sync
   */
  async syncNow(): Promise<void> {
    await this.performFullSync();
  }

  /**
   * Clear all cached data
   */
  async clearCache(): Promise<void> {
    try {
      await this.cacheService.clear('kaknnea_cache', 'products');
      await this.cacheService.clear('kaknnea_cache', 'customers');
      await this.cacheService.clear('kaknnea_cache', 'categories');
      await this.cacheService.clear('kaknnea_cache', 'permissions');

      // Reload fresh data
      await this.loadCachedData();

    } catch (error) {
      console.error('Failed to clear cache:', error);
      this.addError('Failed to clear cache');
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{
    products: number;
    customers: number;
    categories: number;
    totalSize: number;
  }> {
    try {
      const [products, customers, categories] = await Promise.all([
        this.cacheService.getAll<any>('kaknnea_cache', 'products'),
        this.cacheService.getAll<any>('kaknnea_cache', 'customers'),
        this.cacheService.getAll<any>('kaknnea_cache', 'categories')
      ]);

      return {
        products: products.length,
        customers: customers.length,
        categories: categories.length,
        totalSize: products.length + customers.length + categories.length
      };
    } catch (error) {
      return { products: 0, customers: 0, categories: 0, totalSize: 0 };
    }
  }
}