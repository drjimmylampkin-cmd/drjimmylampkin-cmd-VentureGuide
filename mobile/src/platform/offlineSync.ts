import NetInfo, { NetInfoState } from "@react-native-community/netinfo";
import { StorageService } from "./storage";

const QUEUE_KEY = "offline_sync_queue";

export interface PendingAction {
  id: string;
  method: "POST" | "PUT" | "DELETE";
  endpoint: string;
  body?: unknown;
  createdAt: string;
}

async function getQueue(): Promise<PendingAction[]> {
  const queue = await StorageService.getObject<PendingAction[]>(QUEUE_KEY);
  return queue ?? [];
}

async function saveQueue(queue: PendingAction[]): Promise<void> {
  await StorageService.setObject(QUEUE_KEY, queue);
}

export const OfflineSyncService = {
  async enqueue(action: Omit<PendingAction, "id" | "createdAt">): Promise<void> {
    const queue = await getQueue();
    queue.push({
      ...action,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      createdAt: new Date().toISOString(),
    });
    await saveQueue(queue);
  },

  async flush(
    executor: (action: PendingAction) => Promise<boolean>,
  ): Promise<{ succeeded: number; failed: number }> {
    const queue = await getQueue();
    if (queue.length === 0) return { succeeded: 0, failed: 0 };

    const remaining: PendingAction[] = [];
    let succeeded = 0;
    let failed = 0;

    for (const action of queue) {
      try {
        const ok = await executor(action);
        if (ok) {
          succeeded++;
        } else {
          remaining.push(action);
          failed++;
        }
      } catch {
        remaining.push(action);
        failed++;
      }
    }

    await saveQueue(remaining);
    return { succeeded, failed };
  },

  async getPendingCount(): Promise<number> {
    const queue = await getQueue();
    return queue.length;
  },

  async clear(): Promise<void> {
    await saveQueue([]);
  },

  subscribeToConnectivity(
    onOnline: () => void,
    onOffline: () => void,
  ): () => void {
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        onOnline();
      } else {
        onOffline();
      }
    });
    return unsubscribe;
  },

  async isOnline(): Promise<boolean> {
    const state = await NetInfo.fetch();
    return !!(state.isConnected && state.isInternetReachable !== false);
  },

  async cacheData(key: string, data: unknown): Promise<void> {
    await StorageService.setObject(`cache_${key}`, {
      data,
      timestamp: Date.now(),
    });
  },

  async getCachedData<T>(key: string, maxAgeMs = 1000 * 60 * 30): Promise<T | null> {
    const cached = await StorageService.getObject<{ data: T; timestamp: number }>(`cache_${key}`);
    if (!cached) return null;
    if (Date.now() - cached.timestamp > maxAgeMs) return null;
    return cached.data;
  },
};
