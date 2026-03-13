import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DataSyncService, SyncStatus } from '../../services/data-sync.service';
import { OfflineQueueService, QueueStats } from '../../services/offline-queue.service';

@Component({
  selector: 'app-sync-status',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sync-status.component.html',
  styleUrls: ['./sync-status.component.css']
})
export class SyncStatusComponent {
  private dataSyncService = inject(DataSyncService);
  private queueService = inject(OfflineQueueService);

  // Reactive signals
  syncStatus = this.dataSyncService.syncStatus;
  queueStats = this.queueService.queueStats;
  isOnline = this.queueService.isOnline;

  // Computed signals
  isSyncing = signal(false);

  // Computed status class
  getStatusClass = computed(() => {
    const status = this.syncStatus();
    if (!status.isOnline) return 'status-offline';
    if (this.queueStats().pending > 0) return 'status-syncing';
    return 'status-online';
  });

  // Computed status text
  getStatusText = computed(() => {
    const status = this.syncStatus();
    if (!status.isOnline) return 'Offline';
    if (this.queueStats().pending > 0) return 'Syncing';
    return 'Online';
  });

  async manualSync() {
    if (!this.syncStatus().isOnline) return;

    this.isSyncing.set(true);
    try {
      await this.dataSyncService.syncNow();
    } catch (error) {
      console.error('Manual sync failed:', error);
    } finally {
      this.isSyncing.set(false);
    }
  }
}