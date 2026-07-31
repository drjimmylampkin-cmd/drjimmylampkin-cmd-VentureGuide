import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  subscriptionStatus: string;
  emailVerified: boolean;
  mfaVerified: boolean;
  mfaEnrollmentRequired: boolean;
}

export interface LoginResult {
  success: boolean;
  user?: User;
  error?: string;
  code?: string;
  mfaRequired?: boolean;
  challengeToken?: string;
  expiresAt?: string;
  emailVerificationRequired?: boolean;
  maskedEmail?: string;
}

export interface RegistrationResult {
  success: boolean;
  error?: string;
  code?: string;
  emailVerificationRequired?: boolean;
  verificationDelivery?: "email" | "admin-review";
  user?: Pick<
    User,
    "id" | "username" | "email" | "role" | "emailVerified"
  >;
  debug?: { verificationUrl?: string };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (username: string, password: string) => Promise<LoginResult>;
  verifyMfaLogin: (
    challengeToken: string,
    code: string,
  ) => Promise<LoginResult>;
  register: (
    username: string,
    email: string,
    password: string,
  ) => Promise<RegistrationResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

async function responseJson(
  response: Response,
): Promise<Record<string, unknown>> {
  const contentType = response.headers.get("content-type");
  if (!contentType?.includes("application/json")) return {};
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function errorMessage(
  data: Record<string, unknown>,
  fallback: string,
): string {
  return typeof data.error === "string" ? data.error : fallback;
}

function loginResultFrom(
  response: Response,
  data: Record<string, unknown>,
): LoginResult {
  if (data.mfaRequired === true) {
    return {
      success: false,
      mfaRequired: true,
      challengeToken:
        typeof data.challengeToken === "string"
          ? data.challengeToken
          : undefined,
      expiresAt:
        typeof data.expiresAt === "string" ? data.expiresAt : undefined,
    };
  }
  if (!response.ok) {
    return {
      success: false,
      error: errorMessage(data, "Sign in failed. Please try again."),
      code: typeof data.code === "string" ? data.code : undefined,
      emailVerificationRequired:
        data.emailVerificationRequired === true,
      maskedEmail:
        typeof data.maskedEmail === "string" ? data.maskedEmail : undefined,
    };
  }
  const user =
    data.user && typeof data.user === "object"
      ? (data.user as User)
      : undefined;
  if (!user) {
    return {
      success: false,
      error: "The server did not complete sign in. Please try again.",
    };
  }
  return { success: true, user };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "include",
      });
      const data = await responseJson(response);
      setUser(
        response.ok && data.user && typeof data.user === "object"
          ? (data.user as User)
          : null,
      );
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const login = useCallback(
    async (username: string, password: string): Promise<LoginResult> => {
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ username, password }),
        });
        const result = loginResultFrom(
          response,
          await responseJson(response),
        );
        if (result.success && result.user) setUser(result.user);
        return result;
      } catch {
        return {
          success: false,
          error: "Network error. Please try again.",
        };
      }
    },
    [],
  );

  const verifyMfaLogin = useCallback(
    async (
      challengeToken: string,
      code: string,
    ): Promise<LoginResult> => {
      try {
        const response = await fetch("/api/auth/mfa/verify-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ challengeToken, code }),
        });
        const result = loginResultFrom(
          response,
          await responseJson(response),
        );
        if (result.success && result.user) setUser(result.user);
        return result;
      } catch {
        return {
          success: false,
          error: "Network error. Please try again.",
        };
      }
    },
    [],
  );

  const register = useCallback(
    async (
      username: string,
      email: string,
      password: string,
    ): Promise<RegistrationResult> => {
      try {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ username, email, password }),
        });
        const data = await responseJson(response);
        if (!response.ok) {
          return {
            success: false,
            error: errorMessage(
              data,
              "Registration failed. Please try again.",
            ),
            code: typeof data.code === "string" ? data.code : undefined,
          };
        }
        // Registration intentionally does not create an authenticated
        // session. Do not put the returned identity into global auth state.
        return {
          success: true,
          emailVerificationRequired:
            data.emailVerificationRequired === true,
          verificationDelivery:
            data.verificationDelivery === "email" ||
            data.verificationDelivery === "admin-review"
              ? data.verificationDelivery
              : undefined,
          user:
            data.user && typeof data.user === "object"
              ? (data.user as RegistrationResult["user"])
              : undefined,
          debug:
            data.debug && typeof data.debug === "object"
              ? (data.debug as RegistrationResult["debug"])
              : undefined,
        };
      } catch {
        return {
          success: false,
          error: "Network error. Please try again.",
        };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      // Local auth state must still be cleared when the network is down.
      console.warn("Logout request failed; clearing local session anyway.", error);
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refresh: checkSession,
        login,
        verifyMfaLogin,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
