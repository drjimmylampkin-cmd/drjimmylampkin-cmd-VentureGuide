import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import { StorageService } from "../platform/storage";

export type Palette = {
  background: string;
  surface: string;
  elevated: string;
  border: string;
  text: string;
  subtext: string;
  muted: string;
  accent: string;
  accentSoft: string;
  header: string;
  headerText: string;
  danger: string;
  success: string;
};

const lightPalette: Palette = {
  background: "#f8fafc",
  surface: "#ffffff",
  elevated: "#eef2ff",
  border: "#e2e8f0",
  text: "#1e293b",
  subtext: "#64748b",
  muted: "#94a3b8",
  accent: "#2563eb",
  accentSoft: "#dbeafe",
  header: "#1e3a5f",
  headerText: "#ffffff",
  danger: "#ef4444",
  success: "#16a34a",
};

const darkPalette: Palette = {
  background: "#020617",
  surface: "#0f172a",
  elevated: "#111827",
  border: "#334155",
  text: "#f8fafc",
  subtext: "#cbd5e1",
  muted: "#94a3b8",
  accent: "#60a5fa",
  accentSoft: "#1e3a5f",
  header: "#020617",
  headerText: "#f8fafc",
  danger: "#f87171",
  success: "#4ade80",
};

type ThemePreferenceContextValue = {
  isDark: boolean;
  darkModeEnabled: boolean;
  isReady: boolean;
  palette: Palette;
  toggleDarkMode: (enabled: boolean) => Promise<void>;
};

const ThemePreferenceContext = createContext<
  ThemePreferenceContextValue | undefined
>(undefined);

export function ThemePreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const [darkModeEnabled, setDarkModeEnabled] = useState(
    systemScheme === "dark",
  );
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function hydrateThemePreference() {
      const savedPreference = await StorageService.get("darkMode");
      if (!mounted) return;

      if (savedPreference === "true") {
        setDarkModeEnabled(true);
      } else if (savedPreference === "false") {
        setDarkModeEnabled(false);
      } else {
        setDarkModeEnabled(systemScheme === "dark");
      }

      setIsReady(true);
    }

    void hydrateThemePreference();

    return () => {
      mounted = false;
    };
  }, [systemScheme]);

  const toggleDarkMode = async (enabled: boolean) => {
    setDarkModeEnabled(enabled);
    await StorageService.set("darkMode", enabled ? "true" : "false");
  };

  const palette = darkModeEnabled ? darkPalette : lightPalette;

  const value = useMemo(
    () => ({
      isDark: darkModeEnabled,
      darkModeEnabled,
      isReady,
      palette,
      toggleDarkMode,
    }),
    [darkModeEnabled, isReady, palette],
  );

  return React.createElement(
    ThemePreferenceContext.Provider,
    { value },
    children,
  );
}

export function useThemePreference(): ThemePreferenceContextValue {
  const context = useContext(ThemePreferenceContext);
  const systemScheme = useColorScheme();

  if (context) {
    return context;
  }

  const isDark = systemScheme === "dark";
  return {
    isDark,
    darkModeEnabled: isDark,
    isReady: true,
    palette: isDark ? darkPalette : lightPalette,
    toggleDarkMode: async () => {},
  };
}
