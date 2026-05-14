import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";

import { RootStackParamList } from "../navigation/RootNavigator";
import { FORMATION_STEPS } from "../shared/data";
import { StorageService } from "../platform/storage";
import { NotificationService } from "../platform/notifications";
import { api } from "../shared/api";
import type { WizardState, FormationData } from "../shared/types";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const initialState: WizardState = {
  currentStep: 1,
  data: {},
  completed: Array(8).fill(false),
};

export default function FormationScreen() {
  const navigation = useNavigation<NavigationProp>();
  const [wizardState, setWizardState] = useState<WizardState>(initialState);
  const [inputValue, setInputValue] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    loadSavedProgress();
  }, []);

  useEffect(() => {
    if (isLoaded) {
      saveProgress();
    }
  }, [wizardState, isLoaded]);

  const loadSavedProgress = async () => {
    let saved =
      await StorageService.getObject<WizardState>("formationProgress");
    try {
      const response = await api.get<{ data: { currentStep: number; data: FormationData; completed: boolean } | null }>(
        "/api/wizard/progress",
      );
      if (response.data) {
        saved = {
          currentStep: response.data.currentStep,
          data: response.data.data,
          completed: Array(8).fill(response.data.completed),
        };
      }
    } catch (syncError) {
      console.info("Formation sync load skipped", syncError);
    }
    if (saved) {
      setWizardState(saved);
    }
    setIsLoaded(true);
  };

  const saveProgress = async () => {
    await StorageService.setObject("formationProgress", wizardState);
    try {
      await api.put("/api/wizard/progress", {
        currentStep: wizardState.currentStep,
        data: wizardState.data,
        completed: wizardState.completed.every(Boolean),
      });
    } catch (syncError) {
      console.info("Formation sync save skipped", syncError);
    }
  };

  const currentStepData = FORMATION_STEPS[wizardState.currentStep - 1];

  const handleNext = () => {
    if (!inputValue.trim() && wizardState.currentStep !== 7) {
      Alert.alert("Required", "Please complete this step before continuing.");
      return;
    }

    const newData: Partial<FormationData> = { ...wizardState.data };
    const stepKey = getStepKey(wizardState.currentStep);
    if (stepKey) {
      newData[stepKey as keyof FormationData] = inputValue;
    }

    const newCompleted = [...wizardState.completed];
    newCompleted[wizardState.currentStep - 1] = true;

    if (wizardState.currentStep < 8) {
      setWizardState({
        currentStep: wizardState.currentStep + 1,
        data: newData,
        completed: newCompleted,
      });
      setInputValue("");
    } else {
      setWizardState({
        ...wizardState,
        data: newData,
        completed: newCompleted,
      });
      Alert.alert(
        "Congratulations!",
        "You have completed all the steps for business formation.",
        [{ text: "OK" }],
      );
    }
  };

  const handleBack = () => {
    if (wizardState.currentStep > 1) {
      setWizardState({
        ...wizardState,
        currentStep: wizardState.currentStep - 1,
      });
      setInputValue("");
    }
  };

  const getStepKey = (step: number): string | null => {
    const keys: string[] = [
      "businessName",
      "businessType",
      "state",
      "address",
      "naicsCode",
      "email",
      "directoryListing",
      "bankAccount",
    ];
    return keys[step - 1] || null;
  };

  const handleScheduleReminder = async () => {
    await NotificationService.scheduleFormationReminder(currentStepData.title);
    Alert.alert("Reminder Set", "We'll remind you to continue tomorrow!");
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${(wizardState.currentStep / 8) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          Step {wizardState.currentStep} of 8
        </Text>
      </View>

      <View style={styles.stepsOverview}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {FORMATION_STEPS.map((step, index) => (
            <TouchableOpacity
              key={step.id}
              style={[
                styles.stepBadge,
                wizardState.completed[index] && styles.stepBadgeCompleted,
                wizardState.currentStep === step.id && styles.stepBadgeCurrent,
              ]}
              onPress={() =>
                navigation.navigate("StepDetail", { stepId: step.id })
              }
            >
              <Text
                style={[
                  styles.stepBadgeText,
                  (wizardState.completed[index] ||
                    wizardState.currentStep === step.id) &&
                    styles.stepBadgeTextActive,
                ]}
              >
                {step.id}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.currentStep}>
        <Text style={styles.stepTitle}>{currentStepData.title}</Text>
        <Text style={styles.stepDescription}>
          {currentStepData.description}
        </Text>

        <View style={styles.tips}>
          <Text style={styles.tipsTitle}>Tips:</Text>
          {currentStepData.tips.map((tip, index) => (
            <View key={index} style={styles.tipItem}>
              <Ionicons name="bulb-outline" size={16} color="#f59e0b" />
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))}
        </View>

        <TextInput
          style={styles.input}
          placeholder={`Enter your ${currentStepData.title.toLowerCase()}...`}
          value={inputValue}
          onChangeText={setInputValue}
          multiline={wizardState.currentStep === 4}
        />

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, styles.buttonSecondary]}
            onPress={handleBack}
            disabled={wizardState.currentStep === 1}
          >
            <Ionicons name="arrow-back" size={20} color="#64748b" />
            <Text style={styles.buttonSecondaryText}>Back</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.buttonPrimary]}
            onPress={handleNext}
          >
            <Text style={styles.buttonPrimaryText}>
              {wizardState.currentStep === 8 ? "Complete" : "Next"}
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.reminderButton}
          onPress={handleScheduleReminder}
        >
          <Ionicons name="notifications-outline" size={20} color="#3b82f6" />
          <Text style={styles.reminderText}>Remind me later</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  progressContainer: {
    padding: 20,
  },
  progressBar: {
    height: 8,
    backgroundColor: "#e2e8f0",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#3b82f6",
    borderRadius: 4,
  },
  progressText: {
    marginTop: 8,
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
  },
  stepsOverview: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  stepBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  stepBadgeCompleted: {
    backgroundColor: "#22c55e",
  },
  stepBadgeCurrent: {
    backgroundColor: "#3b82f6",
  },
  stepBadgeText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#64748b",
  },
  stepBadgeTextActive: {
    color: "#fff",
  },
  currentStep: {
    padding: 20,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 8,
  },
  stepDescription: {
    fontSize: 16,
    color: "#64748b",
    marginBottom: 20,
  },
  tips: {
    backgroundColor: "#fef3c7",
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#92400e",
    marginBottom: 8,
  },
  tipItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  tipText: {
    fontSize: 14,
    color: "#92400e",
    marginLeft: 8,
    flex: 1,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    padding: 16,
    fontSize: 16,
    marginBottom: 20,
    minHeight: 50,
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  buttonPrimary: {
    backgroundColor: "#3b82f6",
  },
  buttonSecondary: {
    backgroundColor: "#f1f5f9",
  },
  buttonPrimaryText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    marginRight: 8,
  },
  buttonSecondaryText: {
    color: "#64748b",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 8,
  },
  reminderButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  reminderText: {
    color: "#3b82f6",
    fontSize: 14,
    marginLeft: 8,
  },
});
