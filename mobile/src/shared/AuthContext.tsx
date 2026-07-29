import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  type MobileUser,
  getCurrentUser,
  login as apiLogin,
  logout as apiLogout,
  verifyMfaLogin,
} from "./auth";

interface AuthState {
  user: MobileUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  mfaRequired: boolean;
  setupRequired: boolean;
}

interface AuthContextValue extends AuthState {
  login: (identifier: string, password: string) => Promise<void>;
  verifyMfa: (code: string) => Promise<void>;
  cancelSecurityStep: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const signedOutState: AuthState = {
  user: null,
  isLoading: false,
  isAuthenticated: false,
  mfaRequired: false,
  setupRequired: false,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    ...signedOutState,
    isLoading: true,
  });
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(
    null,
  );

  const refreshUser = useCallback(async () => {
    const user = await getCurrentUser();
    setState(
      user
        ? {
            user,
            isLoading: false,
            isAuthenticated: true,
            mfaRequired: false,
            setupRequired: false,
          }
        : signedOutState,
    );
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (identifier: string, password: string) => {
    const result = await apiLogin(identifier, password);
    if (result.status === "mfa_required") {
      setMfaChallengeToken(result.challengeToken);
      setState({
        ...signedOutState,
        mfaRequired: true,
      });
      return;
    }
    if (result.status === "setup_required") {
      setMfaChallengeToken(null);
      setState({
        ...signedOutState,
        setupRequired: true,
      });
      return;
    }
    setMfaChallengeToken(null);
    setState({
      user: result.user,
      isLoading: false,
      isAuthenticated: true,
      mfaRequired: false,
      setupRequired: false,
    });
  }, []);

  const verifyMfa = useCallback(
    async (code: string) => {
      if (!mfaChallengeToken) {
        throw new Error("Your MFA challenge expired. Sign in again.");
      }
      const user = await verifyMfaLogin(mfaChallengeToken, code);
      setMfaChallengeToken(null);
      setState({
        user,
        isLoading: false,
        isAuthenticated: true,
        mfaRequired: false,
        setupRequired: false,
      });
    },
    [mfaChallengeToken],
  );

  const cancelSecurityStep = useCallback(() => {
    setMfaChallengeToken(null);
    setState(signedOutState);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      setMfaChallengeToken(null);
      setState(signedOutState);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        verifyMfa,
        cancelSecurityStep,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
