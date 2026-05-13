import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  Linking,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { StorageService } from "../platform/storage";
import { NotificationService } from "../platform/notifications";
import { PRIVACY_URL, TERMS_URL } from "../shared/api";
import { getCurrentUser, login, logout, type MobileUser } from "../shared/auth";
import { useThemePreference, type Palette } from "../shared/theme";

export default function SettingsScreen() {
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [mobileUser, setMobileUser] = useState<MobileUser | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const { darkModeEnabled, toggleDarkMode, palette } = useThemePreference();
  const styles = createStyles(palette);

  useEffect(() => {
    void loadSettings();
  }, []);

  const loadSettings = async () => {
    const notifications = await StorageService.get("notificationsEnabled");
    setNotificationsEnabled(notifications === "true");
    setMobileUser(await getCurrentUser());
  };

  const handleLogin = async () => {
    try {
      const user = await login(identifier, password);
      setMobileUser(user);
      setPassword("");
      Alert.alert("Signed in", `Welcome back, ${user.username}`);
    } catch (error) {
      Alert.alert("Sign in failed", error instanceof Error ? error.message : "Please try again.");
    }
  };

  const handleLogout = async () => {
    await logout();
    setMobileUser(null);
  };

  const handleNotificationToggle = async (value: boolean) => {
    if (value) {
      const granted = await NotificationService.requestPermissions();
      if (granted) {
        setNotificationsEnabled(true);
        await StorageService.set("notificationsEnabled", "true");
      } else {
        Alert.alert(
          "Notifications Disabled",
          "Please enable notifications in your device settings.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings() },
          ],
        );
      }
    } else {
      setNotificationsEnabled(false);
      await StorageService.set("notificationsEnabled", "false");
      await NotificationService.cancelAllNotifications();
    }
  };

  const handleClearProgress = async () => {
    Alert.alert(
      "Clear Progress",
      "Are you sure you want to clear your formation progress? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            await StorageService.remove("formationProgress");
            Alert.alert(
              "Progress Cleared",
              "Your formation progress has been reset.",
            );
          },
        },
      ],
    );
  };

  const handleOpenLink = async (url: string) => {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account Sync</Text>
        {mobileUser ? (
          <View style={styles.accountBox}>
            <Text style={styles.settingLabel}>{mobileUser.username}</Text>
            <Text style={styles.settingDescription}>{mobileUser.email}</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={handleLogout}>
              <Text style={styles.primaryButtonText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.accountBox}>
            <TextInput
              style={styles.input}
              placeholder="Email or username"
              placeholderTextColor={palette.muted}
              autoCapitalize="none"
              value={identifier}
              onChangeText={setIdentifier}
            />
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={palette.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity style={styles.primaryButton} onPress={handleLogin}>
              <Text style={styles.primaryButtonText}>Sign In to Sync</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>

        <View style={styles.settingRow}>
          <View style={styles.settingInfo}>
            <Ionicons
              name="notifications-outline"
              size={24}
              color={palette.subtext}
            />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Push Notifications</Text>
              <Text style={styles.settingDescription}>
                Get reminders to continue your business formation.
              </Text>
            </View>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={handleNotificationToggle}
            trackColor={{ false: palette.border, true: palette.accent }}
            thumbColor={notificationsEnabled ? "#fff" : "#f4f3f4"}
          />
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingInfo}>
            <Ionicons name="moon-outline" size={24} color={palette.subtext} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Dark Mode</Text>
              <Text style={styles.settingDescription}>
                Switch the app to a darker look for low-light use.
              </Text>
            </View>
          </View>
          <Switch
            value={darkModeEnabled}
            onValueChange={(value) => void toggleDarkMode(value)}
            trackColor={{ false: palette.border, true: palette.accent }}
            thumbColor={darkModeEnabled ? "#fff" : "#f4f3f4"}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Data</Text>

        <TouchableOpacity
          style={styles.actionRow}
          onPress={handleClearProgress}
        >
          <View style={styles.settingInfo}>
            <Ionicons name="trash-outline" size={24} color={palette.danger} />
            <View style={styles.settingText}>
              <Text style={[styles.settingLabel, { color: palette.danger }]}>
                Clear Formation Progress
              </Text>
              <Text style={styles.settingDescription}>
                Reset your business formation wizard.
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={palette.subtext} />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Legal</Text>

        <TouchableOpacity
          style={styles.actionRow}
          onPress={() => void handleOpenLink(PRIVACY_URL)}
        >
          <View style={styles.settingInfo}>
            <Ionicons
              name="shield-checkmark-outline"
              size={24}
              color={palette.subtext}
            />
            <Text style={styles.linkLabel}>Privacy Policy</Text>
          </View>
          <Ionicons name="open-outline" size={20} color={palette.subtext} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionRow}
          onPress={() => void handleOpenLink(TERMS_URL)}
        >
          <View style={styles.settingInfo}>
            <Ionicons
              name="document-text-outline"
              size={24}
              color={palette.subtext}
            />
            <Text style={styles.linkLabel}>Terms of Service</Text>
          </View>
          <Ionicons name="open-outline" size={20} color={palette.subtext} />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.aboutInfo}>
          <Text style={styles.appName}>VentureGuide</Text>
          <Text style={styles.version}>Version 1.0.0</Text>
          <Text style={styles.copyright}>
            © 2026 VentureGuide. All rights reserved.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.background,
    },
    section: {
      backgroundColor: palette.surface,
      marginTop: 20,
      paddingHorizontal: 20,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: palette.border,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "600",
      color: palette.subtext,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      paddingVertical: 12,
    },
    settingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 16,
      borderTopWidth: 1,
      borderTopColor: palette.border,
    },
    actionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 16,
      borderTopWidth: 1,
      borderTopColor: palette.border,
    },
    settingInfo: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    settingText: {
      marginLeft: 12,
      flex: 1,
    },
    settingLabel: {
      fontSize: 16,
      color: palette.text,
    },
    linkLabel: {
      fontSize: 16,
      color: palette.text,
      marginLeft: 12,
    },
    settingDescription: {
      fontSize: 13,
      color: palette.subtext,
      marginTop: 2,
    },
    accountBox: {
      paddingBottom: 16,
      gap: 10,
    },
    input: {
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: palette.text,
      backgroundColor: palette.background,
    },
    primaryButton: {
      backgroundColor: palette.accent,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
      marginTop: 4,
    },
    primaryButtonText: {
      color: "#fff",
      fontWeight: "600",
    },
    aboutInfo: {
      paddingVertical: 20,
      alignItems: "center",
    },
    appName: {
      fontSize: 18,
      fontWeight: "bold",
      color: palette.text,
      marginBottom: 4,
    },
    version: {
      fontSize: 14,
      color: palette.subtext,
      marginBottom: 8,
    },
    copyright: {
      fontSize: 12,
      color: palette.muted,
    },
  });
