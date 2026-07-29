import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../shared/AuthContext";
import { WEB_BASE_URL } from "../shared/api";
import { useThemePreference, type Palette } from "../shared/theme";

export default function LoginScreen() {
  const {
    cancelSecurityStep,
    login,
    mfaRequired,
    setupRequired,
    verifyMfa,
  } = useAuth();
  const { palette } = useThemePreference();
  const styles = createStyles(palette);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      setError("Please enter your username/email and password.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await login(identifier.trim(), password);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMfa = async () => {
    const code = mfaCode.trim();
    if (!code) {
      setError("Enter an authenticator code or recovery code.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await verifyMfa(code);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "MFA verification failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const resetSecurityStep = () => {
    cancelSecurityStep();
    setMfaCode("");
    setPassword("");
    setError(null);
  };

  const openMfaSetup = async () => {
    await Linking.openURL(
      `${WEB_BASE_URL}/login?next=${encodeURIComponent("/mfa-setup")}`,
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>VentureGuide</Text>
          <Text style={styles.subtitle}>
            Launch your business in minutes, not weeks.
          </Text>
        </View>

        <View style={styles.form}>
          {setupRequired ? (
            <>
              <Text style={styles.stepTitle}>Secure your account</Text>
              <Text style={styles.info}>
                Your role requires MFA. Open VentureGuide in your browser,
                sign in, and finish MFA setup before using the mobile app.
              </Text>
              <TouchableOpacity
                style={styles.button}
                onPress={() => void openMfaSetup()}
                activeOpacity={0.8}
              >
                <Text style={styles.buttonText}>Open MFA setup</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={resetSecurityStep}
              >
                <Text style={styles.secondaryButtonText}>Back to sign in</Text>
              </TouchableOpacity>
            </>
          ) : mfaRequired ? (
            <>
              <Text style={styles.stepTitle}>Verify it’s you</Text>
              <Text style={styles.info}>
                Enter the six-digit code from your authenticator app, or one
                of your recovery codes.
              </Text>
              <Text style={styles.label}>Authenticator or recovery code</Text>
              <TextInput
                style={styles.input}
                value={mfaCode}
                onChangeText={setMfaCode}
                placeholder="Enter code"
                placeholderTextColor={palette.subtext}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="oneTimeCode"
                returnKeyType="done"
                onSubmitEditing={() => void handleMfa()}
              />
              {error && <Text style={styles.error}>{error}</Text>}
              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={() => void handleMfa()}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Verify and sign in</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={resetSecurityStep}
                disabled={loading}
              >
                <Text style={styles.secondaryButtonText}>Back to sign in</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.label}>Username or Email</Text>
              <TextInput
                style={styles.input}
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="Enter your username or email"
                placeholderTextColor={palette.subtext}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
                returnKeyType="next"
              />

              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={palette.subtext}
                secureTextEntry
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={() => void handleLogin()}
              />

              {error && <Text style={styles.error}>{error}</Text>}

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={() => void handleLogin()}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Sign In</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (palette: Palette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.background,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: "center",
      padding: 24,
    },
    header: {
      alignItems: "center",
      marginBottom: 40,
    },
    title: {
      fontSize: 32,
      fontWeight: "bold",
      color: palette.accent,
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 16,
      color: palette.subtext,
      textAlign: "center",
    },
    form: {
      width: "100%",
    },
    stepTitle: {
      color: palette.text,
      fontSize: 22,
      fontWeight: "700",
      marginBottom: 8,
      textAlign: "center",
    },
    info: {
      color: palette.subtext,
      fontSize: 15,
      lineHeight: 22,
      marginBottom: 12,
      textAlign: "center",
    },
    label: {
      fontSize: 14,
      fontWeight: "600",
      color: palette.text,
      marginBottom: 6,
      marginTop: 16,
    },
    input: {
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: 8,
      padding: 14,
      fontSize: 16,
      color: palette.text,
    },
    error: {
      color: palette.danger,
      fontSize: 14,
      marginTop: 12,
      textAlign: "center",
    },
    button: {
      backgroundColor: palette.accent,
      borderRadius: 8,
      padding: 16,
      alignItems: "center",
      marginTop: 24,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    buttonText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "bold",
    },
    secondaryButton: {
      alignItems: "center",
      marginTop: 16,
      padding: 8,
    },
    secondaryButtonText: {
      color: palette.accent,
      fontSize: 15,
      fontWeight: "600",
    },
  });
