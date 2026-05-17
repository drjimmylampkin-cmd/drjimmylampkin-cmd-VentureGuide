import { OfflineSyncService } from "../src/platform/offlineSync";
import { StorageService } from "../src/platform/storage";

jest.mock("../src/platform/storage", () => ({
  StorageService: {
    getObject: jest.fn(),
    setObject: jest.fn(),
  },
}));

jest.mock("@react-native-community/netinfo", () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(),
}));

describe("OfflineSyncService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("enqueue", () => {
    it("should add action to queue", async () => {
      (StorageService.getObject as jest.Mock).mockResolvedValue([]);

      await OfflineSyncService.enqueue({
        method: "POST",
        endpoint: "/api/test",
        body: { foo: "bar" },
      });

      expect(StorageService.setObject).toHaveBeenCalledWith(
        "offline_sync_queue",
        expect.arrayContaining([
          expect.objectContaining({
            method: "POST",
            endpoint: "/api/test",
            body: { foo: "bar" },
          }),
        ]),
      );
    });
  });

  describe("flush", () => {
    it("should execute pending actions and remove successful ones", async () => {
      const actions = [
        { id: "1", method: "POST" as const, endpoint: "/api/a", createdAt: new Date().toISOString() },
        { id: "2", method: "PUT" as const, endpoint: "/api/b", createdAt: new Date().toISOString() },
      ];
      (StorageService.getObject as jest.Mock).mockResolvedValue(actions);

      const executor = jest.fn().mockResolvedValue(true);
      const result = await OfflineSyncService.flush(executor);

      expect(executor).toHaveBeenCalledTimes(2);
      expect(result).toEqual({ succeeded: 2, failed: 0 });
      expect(StorageService.setObject).toHaveBeenCalledWith("offline_sync_queue", []);
    });

    it("should keep failed actions in queue", async () => {
      const actions = [
        { id: "1", method: "POST" as const, endpoint: "/api/a", createdAt: new Date().toISOString() },
        { id: "2", method: "PUT" as const, endpoint: "/api/b", createdAt: new Date().toISOString() },
      ];
      (StorageService.getObject as jest.Mock).mockResolvedValue(actions);

      const executor = jest.fn()
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);

      const result = await OfflineSyncService.flush(executor);

      expect(result).toEqual({ succeeded: 1, failed: 1 });
      expect(StorageService.setObject).toHaveBeenCalledWith(
        "offline_sync_queue",
        [expect.objectContaining({ id: "2" })],
      );
    });

    it("should return zero counts when queue is empty", async () => {
      (StorageService.getObject as jest.Mock).mockResolvedValue([]);

      const executor = jest.fn();
      const result = await OfflineSyncService.flush(executor);

      expect(executor).not.toHaveBeenCalled();
      expect(result).toEqual({ succeeded: 0, failed: 0 });
    });
  });

  describe("getPendingCount", () => {
    it("should return count of queued actions", async () => {
      (StorageService.getObject as jest.Mock).mockResolvedValue([
        { id: "1" }, { id: "2" }, { id: "3" },
      ]);

      const count = await OfflineSyncService.getPendingCount();
      expect(count).toBe(3);
    });
  });

  describe("cacheData / getCachedData", () => {
    it("should cache and retrieve data", async () => {
      await OfflineSyncService.cacheData("test-key", { hello: "world" });

      expect(StorageService.setObject).toHaveBeenCalledWith(
        "cache_test-key",
        expect.objectContaining({ data: { hello: "world" } }),
      );
    });

    it("should return null for expired cache", async () => {
      (StorageService.getObject as jest.Mock).mockResolvedValue({
        data: { hello: "world" },
        timestamp: Date.now() - 1000 * 60 * 60, // 1 hour old
      });

      const result = await OfflineSyncService.getCachedData("test-key", 1000 * 60 * 30);
      expect(result).toBeNull();
    });

    it("should return data for fresh cache", async () => {
      (StorageService.getObject as jest.Mock).mockResolvedValue({
        data: { hello: "world" },
        timestamp: Date.now() - 1000 * 60 * 5, // 5 min old
      });

      const result = await OfflineSyncService.getCachedData("test-key", 1000 * 60 * 30);
      expect(result).toEqual({ hello: "world" });
    });
  });
});
