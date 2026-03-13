import { Injectable, inject, signal } from '@angular/core';
import { CacheService, CacheEntry } from './cache.service';
import { ApiService } from './api.service';

export interface QueueItem {
  id: string;
  type: 'sale' | 'payment' | 'inventory' | 'customer';
  action: 'create' | 'update' | 'delete';
  data: any;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error?: string;
  priority: 'low' | 'normal' | 'high' | 'critical';
}

export interface QueueStats {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
}

@Injectable({
  providedIn: 'root'
})
export class OfflineQueueService {
  private cacheService = inject(CacheService);
  private apiService = inject(ApiService);

  // Queue signals
  queueItems = signal<QueueItem[]>([]);
  queueStats = signal<QueueStats>({
    total: 0,
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0
  });

  isOnline = signal(navigator.onLine);
  isProcessing = signal(false);

  // Queue database config
  private readonly QUEUE_DB_CONFIG = {
    name: 'kaknnea_queue',
    version: 1,
    stores: {
      queue: {
        keyPath: 'id',
        indexes: [
          { name: 'status', keyPath: 'status' },
          { name: 'type', keyPath: 'type' },
          { name: 'timestamp', keyPath: 'timestamp' },
          { name: 'priority', keyPath: 'priority' }
        ]
      }
    }
  };

  constructor() {
    this.initService();
  }

  private async initService() {
    try {
      // Initialize queue database
      await this.cacheService.initDatabase(this.QUEUE_DB_CONFIG);

      // Load existing queue items
      await this.loadQueueItems();

      // Set up network monitoring
      this.setupNetworkMonitoring();

      // Start processing if online
      if (this.isOnline()) {
        this.startProcessing();
      }

    } catch (error) {
      console.error('Failed to initialize offline queue:', error);
    }
  }

  private setupNetworkMonitoring() {
    window.addEventListener('online', () => {
      this.isOnline.set(true);
      this.startProcessing();
    });

    window.addEventListener('offline', () => {
      this.isOnline.set(false);
    });
  }

  /**
   * Load queue items from IndexedDB
   */
  private async loadQueueItems() {
    try {
      const items = await this.cacheService.getAll<QueueItem>('kaknnea_queue', 'queue');
      const queueItems = items.map(entry => entry.data);
      this.queueItems.set(queueItems);
      this.updateQueueStats();
    } catch (error) {
      console.error('Failed to load queue items:', error);
    }
  }

  /**
   * Update queue statistics
   */
  private updateQueueStats() {
    const items = this.queueItems();
    const stats: QueueStats = {
      total: items.length,
      pending: items.filter(item => item.status === 'pending').length,
      processing: items.filter(item => item.status === 'processing').length,
      completed: items.filter(item => item.status === 'completed').length,
      failed: items.filter(item => item.status === 'failed').length
    };
    this.queueStats.set(stats);
  }

  /**
   * Add item to queue
   */
  async addToQueue(
    type: QueueItem['type'],
    action: QueueItem['action'],
    data: any,
    priority: QueueItem['priority'] = 'normal'
  ): Promise<string> {
    const queueItem: QueueItem = {
      id: this.generateId(),
      type,
      action,
      data,
      timestamp: Date.now(),
      retryCount: 0,
      maxRetries: 3,
      status: 'pending',
      priority
    };

    try {
      const cacheEntry: CacheEntry<QueueItem> = {
        key: queueItem.id,
        data: queueItem,
        timestamp: Date.now()
      };

      await this.cacheService.set('kaknnea_queue', 'queue', cacheEntry);

      // Update local signal
      this.queueItems.update(items => [...items, queueItem]);
      this.updateQueueStats();

      // Start processing if online
      if (this.isOnline() && !this.isProcessing()) {
        this.startProcessing();
      }

      return queueItem.id;

    } catch (error) {
      console.error('Failed to add item to queue:', error);
      throw error;
    }
  }

  /**
   * Start processing queue items
   */
  private async startProcessing() {
    if (this.isProcessing() || !this.isOnline()) {
      return;
    }

    this.isProcessing.set(true);

    try {
      const pendingItems = this.queueItems()
        .filter(item => item.status === 'pending')
        .sort((a, b) => {
          // Sort by priority (critical > high > normal > low) then by timestamp
          const priorityOrder = { critical: 4, high: 3, normal: 2, low: 1 };
          const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
          return priorityDiff !== 0 ? priorityDiff : a.timestamp - b.timestamp;
        });

      for (const item of pendingItems) {
        await this.processQueueItem(item);
      }

    } catch (error) {
      console.error('Queue processing error:', error);
    } finally {
      this.isProcessing.set(false);
    }
  }

  /**
   * Process a single queue item
   */
  private async processQueueItem(item: QueueItem): Promise<void> {
    // Update status to processing
    await this.updateQueueItemStatus(item.id, 'processing');

    try {
      const success = await this.executeQueueItem(item);

      if (success) {
        await this.updateQueueItemStatus(item.id, 'completed');
      } else {
        await this.handleQueueItemFailure(item);
      }

    } catch (error) {
      console.error(`Failed to process queue item ${item.id}:`, error);
      await this.handleQueueItemFailure(item);
    }
  }

  /**
   * Execute the actual API call for a queue item
   */
  private async executeQueueItem(item: QueueItem): Promise<boolean> {
    const endpoint = this.getEndpointForItem(item);

    try {
      switch (item.action) {
        case 'create':
          await this.apiService.post(endpoint, item.data).toPromise();
          break;
        case 'update':
          await this.apiService.put(`${endpoint}/${item.data.id}`, item.data).toPromise();
          break;
        case 'delete':
          await this.apiService.delete(`${endpoint}/${item.data.id}`).toPromise();
          break;
      }
      return true;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get API endpoint for queue item type
   */
  private getEndpointForItem(item: QueueItem): string {
    switch (item.type) {
      case 'sale': return '/api/pos/sales';
      case 'payment': return '/api/payments';
      case 'inventory': return '/api/inventory/stocks';
      case 'customer': return '/api/customers';
      default: return '';
    }
  }

  /**
   * Handle queue item failure with retry logic
   */
  private async handleQueueItemFailure(item: QueueItem): Promise<void> {
    item.retryCount++;

    if (item.retryCount >= item.maxRetries) {
      // Mark as failed
      await this.updateQueueItemStatus(item.id, 'failed', 'Max retries exceeded');
    } else {
      // Reset to pending for retry
      await this.updateQueueItemStatus(item.id, 'pending');
    }
  }

  /**
   * Update queue item status
   */
  private async updateQueueItemStatus(
    id: string,
    status: QueueItem['status'],
    error?: string
  ): Promise<void> {
    try {
      const cacheEntry = await this.cacheService.get<QueueItem>('kaknnea_queue', 'queue', id);
      if (cacheEntry) {
        cacheEntry.data.status = status;
        if (error) {
          cacheEntry.data.error = error;
        }
        await this.cacheService.set('kaknnea_queue', 'queue', cacheEntry);

        // Update local signal
        this.queueItems.update(items =>
          items.map(item =>
            item.id === id
              ? { ...item, status, error: error || item.error }
              : item
          )
        );
        this.updateQueueStats();
      }
    } catch (error) {
      console.error('Failed to update queue item status:', error);
    }
  }

  /**
   * Retry failed items
   */
  async retryFailedItems(): Promise<void> {
    const failedItems = this.queueItems().filter(item => item.status === 'failed');

    for (const item of failedItems) {
      await this.updateQueueItemStatus(item.id, 'pending');
    }

    if (this.isOnline()) {
      this.startProcessing();
    }
  }

  /**
   * Remove completed items from queue
   */
  async clearCompletedItems(): Promise<void> {
    const completedItems = this.queueItems().filter(item => item.status === 'completed');

    for (const item of completedItems) {
      await this.cacheService.delete('kaknnea_queue', 'queue', item.id);
    }

    this.queueItems.update(items => items.filter(item => item.status !== 'completed'));
    this.updateQueueStats();
  }

  /**
   * Remove specific item from queue
   */
  async removeFromQueue(id: string): Promise<void> {
    await this.cacheService.delete('kaknnea_queue', 'queue', id);
    this.queueItems.update(items => items.filter(item => item.id !== id));
    this.updateQueueStats();
  }

  /**
   * Clear entire queue
   */
  async clearQueue(): Promise<void> {
    await this.cacheService.clear('kaknnea_queue', 'queue');
    this.queueItems.set([]);
    this.updateQueueStats();
  }

  /**
   * Generate unique ID for queue items
   */
  private generateId(): string {
    return `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get queue items by status
   */
  getItemsByStatus(status: QueueItem['status']): QueueItem[] {
    return this.queueItems().filter(item => item.status === status);
  }

  /**
   * Get queue items by type
   */
  getItemsByType(type: QueueItem['type']): QueueItem[] {
    return this.queueItems().filter(item => item.type === type);
  }
}