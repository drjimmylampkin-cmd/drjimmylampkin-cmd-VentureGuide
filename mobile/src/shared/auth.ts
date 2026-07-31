import { api } from "./api";
import { StorageService } from "../platform/storage";

export interface MobileUser {
  id: string;
  username: string;
  email: string;
  role: string;
  subscriptionStatus?: string;
  emailVerified: boolean;
  mfaVerified?: boolean;
  mfaEnrollmentRequired?: boolean;
}

export type MobileLoginResult =
  | {
      status: "authenticated";
      user: MobileUser;
    }
  | {
      status: "mfa_required";
      challengeToken: string;
      expiresAt?: string;
    }
  | {
      status: "setup_required";
    };

interface LoginResponse {
  success?: boolean;
  user?: MobileUser;
  mfaRequired?: boolean;
  challengeToken?: string;
  expiresAt?: string;
  mfaEnrollmentRequired?: boolean;
}

async function storeAuthenticatedUser(user: MobileUser): Promise<MobileUser> {
  await StorageService.setObject("mobileUser", user);
  return user;
}

export async function login(
  identifier: string,
  password: string,
): Promise<MobileLoginResult> {
  const response = await api.post<LoginResponse>("/api/auth/login", {
    username: identifier,
    password,
  });

  if (response.mfaRequired && response.challengeToken) {
    return {
      status: "mfa_required",
      challengeToken: response.challengeToken,
      expiresAt: response.expiresAt,
    };
  }

  if (response.mfaEnrollmentRequired || response.user?.mfaEnrollmentRequired) {
    try {
      await logout();
    } catch (error) {
      // The app still must remain signed out locally and show the web setup
      // gate even if the cleanup request loses connectivity.
      console.warn("Sign-out during MFA enrollment gating failed.", error);
    }
    return { status: "setup_required" };
  }

  if (!response.user) {
    throw new Error("The server returned an invalid sign-in response.");
  }

  return {
    status: "authenticated",
    user: await storeAuthenticatedUser(response.user),
  };
}

export async function verifyMfaLogin(
  challengeToken: string,
  code: string,
): Promise<MobileUser> {
  const response = await api.post<{ user?: MobileUser }>(
    "/api/auth/mfa/verify-login",
    { challengeToken, code },
  );
  if (!response.user) {
    throw new Error("The server returned an invalid MFA response.");
  }
  return storeAuthenticatedUser(response.user);
}

export async function logout(): Promise<void> {
  try {
    await api.post<{ success: boolean }>("/api/auth/logout", {});
  } finally {
    await StorageService.remove("mobileUser");
  }
}

export async function getCurrentUser(): Promise<MobileUser | null> {
  try {
    const response = await api.get<{ user: MobileUser }>("/api/auth/me");
    if (response.user.mfaEnrollmentRequired) {
      await logout();
      return null;
    }
    return storeAuthenticatedUser(response.user);
  } catch {
    // A cached profile is display data, not proof of a live server session.
    await StorageService.remove("mobileUser");
    return null;
  }
}
