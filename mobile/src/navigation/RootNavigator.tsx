import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, View } from "react-native";

import LoginScreen from "../screens/LoginScreen";
import HomeScreen from "../screens/HomeScreen";
import FormationScreen from "../screens/FormationScreen";
import ResourcesScreen from "../screens/ResourcesScreen";
import FundingScreen from "../screens/FundingScreen";
import SettingsScreen from "../screens/SettingsScreen";
import ChatScreen from "../screens/ChatScreen";
import CompetitorDetailScreen from "../screens/CompetitorDetailScreen";
import StepDetailScreen from "../screens/StepDetailScreen";
import ChecklistScreen from "../screens/ChecklistScreen";
import ComplianceScreen from "../screens/ComplianceScreen";
import DocumentsScreen from "../screens/DocumentsScreen";
import PartnersScreen from "../screens/PartnersScreen";
import { useThemePreference } from "../shared/theme";
import { useAuth } from "../shared/AuthContext";

export type RootStackParamList = {
  Login: undefined;
  MainTabs: undefined;
  Chat: undefined;
  CompetitorDetail: { competitorId: string };
  StepDetail: { stepId: number };
  Checklist: undefined;
  Compliance: undefined;
  Documents: undefined;
  Partners: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Formation: undefined;
  Resources: undefined;
  Funding: undefined;
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

function MainTabs() {
  const { palette } = useThemePreference();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          switch (route.name) {
            case "Home":
              iconName = focused ? "home" : "home-outline";
              break;
            case "Formation":
              iconName = focused ? "rocket" : "rocket-outline";
              break;
            case "Resources":
              iconName = focused ? "book" : "book-outline";
              break;
            case "Funding":
              iconName = focused ? "cash" : "cash-outline";
              break;
            case "Settings":
              iconName = focused ? "settings" : "settings-outline";
              break;
            default:
              iconName = "ellipse";
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.subtext,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
        },
        headerStyle: {
          backgroundColor: palette.header,
        },
        headerTintColor: palette.headerText,
        headerTitleStyle: {
          fontWeight: "bold",
        },
        sceneStyle: {
          backgroundColor: palette.background,
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: "VentureGuide" }}
      />
      <Tab.Screen
        name="Formation"
        component={FormationScreen}
        options={{ title: "Start Business" }}
      />
      <Tab.Screen
        name="Resources"
        component={ResourcesScreen}
        options={{ title: "Resources" }}
      />
      <Tab.Screen
        name="Funding"
        component={FundingScreen}
        options={{ title: "Funding" }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: "Settings" }}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { palette } = useThemePreference();
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: palette.background }}>
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: palette.header,
        },
        headerTintColor: palette.headerText,
        headerTitleStyle: {
          fontWeight: "bold",
        },
        contentStyle: {
          backgroundColor: palette.background,
        },
      }}
    >
      {!isAuthenticated ? (
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
      ) : (
        <>
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Chat"
            component={ChatScreen}
            options={{ title: "AI Assistant" }}
          />
          <Stack.Screen
            name="Checklist"
            component={ChecklistScreen}
            options={{ title: "Checklist" }}
          />
          <Stack.Screen
            name="Compliance"
            component={ComplianceScreen}
            options={{ title: "Compliance" }}
          />
          <Stack.Screen
            name="Documents"
            component={DocumentsScreen}
            options={{ title: "Documents" }}
          />
          <Stack.Screen
            name="Partners"
            component={PartnersScreen}
            options={{ title: "Partners" }}
          />
          <Stack.Screen
            name="CompetitorDetail"
            component={CompetitorDetailScreen}
            options={{ title: "Service Details" }}
          />
          <Stack.Screen
            name="StepDetail"
            component={StepDetailScreen}
            options={{ title: "Step Details" }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
