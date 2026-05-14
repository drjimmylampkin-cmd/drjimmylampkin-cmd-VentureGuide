import { api } from "./api";
import { StorageService } from "../platform/storage";

export interface MobileUser {
  id: string;
  username: string;
  email: string;
  role: string;
  emailVerified?: string;
}

export async function login(identifier: string, password: string): Promise<MobileUser> {
  const response = await api.post<{ user: MobileUser }>("/api/mobile/auth/login", {
    username: identifier,
    password,
  });
  await StorageService.setObject("mobileUser", response.user);
  return response.user;
}

export async function logout(): Promise<void> {
  await api.post<{ success: boolean }>("/api/mobile/auth/logout", {});
  await StorageService.remove("mobileUser");
}

export async function getCurrentUser(): Promise<MobileUser | null> {
  try {
    const response = await api.get<{ user: MobileUser }>("/api/mobile/me");
    await StorageService.setObject("mobileUser", response.user);
    return response.user;
  } catch {
    return StorageService.getObject<MobileUser>("mobileUser");
  }
}
