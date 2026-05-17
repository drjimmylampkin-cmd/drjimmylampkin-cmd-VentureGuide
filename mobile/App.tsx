import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
} from "@react-navigation/native";
import { Image, StyleSheet, Animated } from "react-native";

import RootNavigator from "./src/navigation/RootNavigator";
import { NotificationService } from "./src/platform/notifications";
import { StorageService } from "./src/platform/storage";
import { initializeMobileMonitoring } from "./src/shared/monitoring";
import {
  ThemePreferenceProvider,
  useThemePreference,
} from "./src/shared/theme";
import { AuthProvider } from "./src/shared/AuthContext";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 2,
    },
  },
});

function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => onComplete());
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View
      style={[
        styles.splashContainer,
        { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
      ]}
    >
      <Image
        source={require("./assets/icon.png")}
        style={styles.splashLogo}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

function AppShell({
  showSplash,
  handleSplashComplete,
}: {
  showSplash: boolean;
  handleSplashComplete: () => Promise<void>;
}) {
  const { isDark } = useThemePreference();

  const navigationTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: "#020617",
          card: "#0f172a",
          border: "#334155",
          primary: "#60a5fa",
          text: "#f8fafc",
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: "#f8fafc",
          card: "#ffffff",
          border: "#e2e8f0",
          primary: "#1e3a5f",
          text: "#1e293b",
        },
      };

  if (showSplash) {
    return <SplashScreen onComplete={() => void handleSplashComplete()} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <NavigationContainer theme={navigationTheme}>
            <RootNavigator />
            <StatusBar style={isDark ? "light" : "dark"} />
          </NavigationContainer>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function initialize() {
      initializeMobileMonitoring();
      await NotificationService.initialize();
      const hasSeenSplash = await StorageService.get("hasSeenSplash");
      if (hasSeenSplash) {
        setShowSplash(false);
      }
      setIsReady(true);
    }
    void initialize();
  }, []);

  const handleSplashComplete = async () => {
    await StorageService.set("hasSeenSplash", "true");
    setShowSplash(false);
  };

  if (!isReady) {
    return null;
  }

  return (
    <ThemePreferenceProvider>
      <AuthProvider>
        <AppShell
          showSplash={showSplash}
          handleSplashComplete={handleSplashComplete}
        />
      </AuthProvider>
    </ThemePreferenceProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: "#1e3a5f",
    justifyContent: "center",
    alignItems: "center",
  },
  splashLogo: {
    width: 150,
    height: 150,
  },
});
