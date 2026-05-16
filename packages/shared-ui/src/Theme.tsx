import React, { createContext, useContext, useMemo } from "react";
import { colors } from "./tokens";

export type ColorScheme = "light" | "dark";

export interface SurfacePalette {
  background: string;
  foreground: string;
  muted: string;
  mutedForeground: string;
  border: string;
}

export interface SharedUITheme {
  scheme: ColorScheme;
  surface: SurfacePalette;
}

const SharedUIThemeContext = createContext<SharedUITheme>({
  scheme: "light",
  surface: colors.surface,
});

export interface SharedUIThemeProviderProps {
  scheme?: ColorScheme;
  children: React.ReactNode;
}

export function SharedUIThemeProvider({
  scheme = "light",
  children,
}: SharedUIThemeProviderProps) {
  const value = useMemo<SharedUITheme>(
    () => ({
      scheme,
      surface: scheme === "dark" ? colors.surfaceDark : colors.surface,
    }),
    [scheme],
  );
  return (
    <SharedUIThemeContext.Provider value={value}>
      {children}
    </SharedUIThemeContext.Provider>
  );
}

export function useSharedUITheme(): SharedUITheme {
  return useContext(SharedUIThemeContext);
}
