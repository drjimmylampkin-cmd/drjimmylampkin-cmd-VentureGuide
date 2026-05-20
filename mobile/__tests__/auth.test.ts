import { login, logout, getCurrentUser } from "../src/shared/auth";
import { StorageService } from "../src/platform/storage";

// Mock the API module
jest.mock("../src/shared/api", () => ({
  api: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

jest.mock("../src/platform/storage", () => ({
  StorageService: {
    setObject: jest.fn(),
    getObject: jest.fn(),
    remove: jest.fn(),
  },
}));

const { api } = require("../src/shared/api");

describe("Mobile Auth", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("login", () => {
    it("should call API and store user on success", async () => {
      const mockUser = { id: "1", username: "testuser", email: "test@example.com", role: "user" };
      api.post.mockResolvedValue({ user: mockUser });

      const user = await login("testuser", "password123");

      expect(api.post).toHaveBeenCalledWith("/api/mobile/auth/login", {
        username: "testuser",
        password: "password123",
      });
      expect(StorageService.setObject).toHaveBeenCalledWith("mobileUser", mockUser);
      expect(user).toEqual(mockUser);
    });

    it("should propagate API errors", async () => {
      api.post.mockRejectedValue(new Error("401: Invalid credentials"));

      await expect(login("baduser", "badpass")).rejects.toThrow("401: Invalid credentials");
    });
  });

  describe("logout", () => {
    it("should call API and remove stored user", async () => {
      api.post.mockResolvedValue({ success: true });

      await logout();

      expect(api.post).toHaveBeenCalledWith("/api/mobile/auth/logout", {});
      expect(StorageService.remove).toHaveBeenCalledWith("mobileUser");
    });
  });

  describe("getCurrentUser", () => {
    it("should return user from API and cache it", async () => {
      const mockUser = { id: "1", username: "testuser", email: "test@example.com", role: "user" };
      api.get.mockResolvedValue({ user: mockUser });

      const user = await getCurrentUser();

      expect(api.get).toHaveBeenCalledWith("/api/mobile/me");
      expect(StorageService.setObject).toHaveBeenCalledWith("mobileUser", mockUser);
      expect(user).toEqual(mockUser);
    });

    it("should fall back to cached user when API fails", async () => {
      const cachedUser = { id: "1", username: "cached", email: "cached@example.com", role: "user" };
      api.get.mockRejectedValue(new Error("Network error"));
      (StorageService.getObject as jest.Mock).mockResolvedValue(cachedUser);

      const user = await getCurrentUser();

      expect(user).toEqual(cachedUser);
    });

    it("should return null when API fails and no cached user", async () => {
      api.get.mockRejectedValue(new Error("Network error"));
      (StorageService.getObject as jest.Mock).mockResolvedValue(null);

      const user = await getCurrentUser();

      expect(user).toBeNull();
    });
  });
});
