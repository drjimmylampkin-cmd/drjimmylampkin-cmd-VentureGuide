import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";

import { StorageService } from "../platform/storage";

export type ThemePreference = "system" | "light" | "dark";

interface ThemePalette {
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  subtext: string;
  border: string;
  accent: string;
  accentSoft: string;
  header: string;
  headerText: string;
}

interface ThemeContextValue {
  preference: ThemePreference;
  isDark: boolean;
  palette: ThemePalette;
  setPreference: (preference: ThemePreference) => Promise<void>;
}

const STORAGE_KEY = "themePreference";

const lightPalette: ThemePalette = {
  background: "#f8fafc",
  surface: "#ffffff",
  surfaceMuted: "#f1f5f9",
  text: "#1e293b",
  subtext: "#64748b",
  border: "#e2e8f0",
  accent: "#1e3a5f",
  accentSoft: "#dbeafe",
  header: "#1e3a5f",
  headerText: "#ffffff",
};

const darkPalette: ThemePalette = {
  background: "#020617",
  surface: "#111827",
  surfaceMuted: "#1f2937",
  text: "#f8fafc",
  subtext: "#94a3b8",
  border: "#334155",
  accent: "#60a5fa",
  accentSoft: "rgba(96, 165, 250, 0.18)",
  header: "#0f172a",
  headerText: "#f8fafc",
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemePreferenceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    let mounted = true;

    StorageService.get(STORAGE_KEY).then((storedPreference) => {
      if (!mounted) return;

      if (
        storedPreference === "light" ||
        storedPreference === "dark" ||
        storedPreference === "system"
      ) {
        setPreferenceState(storedPreference);
        return;
      }

      if (storedPreference === null) {
        StorageService.get("darkMode").then((legacyValue) => {
          if (!mounted || legacyValue === null) return;
          setPreferenceState(legacyValue === "true" ? "dark" : "light");
        });
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  const isDark =
    preference === "dark" ||
    (preference === "system" && systemScheme === "dark");

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      isDark,
      palette: isDark ? darkPalette : lightPalette,
      setPreference: async (nextPreference: ThemePreference) => {
        setPreferenceState(nextPreference);
        await StorageService.set(STORAGE_KEY, nextPreference);
        await StorageService.set("darkMode", String(nextPreference === "dark"));
      },
    }),
    [isDark, preference],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useThemePreference(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error(
      "useThemePreference must be used within ThemePreferenceProvider",
    );
  }
  return context;
}
