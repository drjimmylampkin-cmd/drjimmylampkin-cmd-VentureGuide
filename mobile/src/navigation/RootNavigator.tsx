import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import HomeScreen from '../screens/HomeScreen';
import FormationScreen from '../screens/FormationScreen';
import ResourcesScreen from '../screens/ResourcesScreen';
import FundingScreen from '../screens/FundingScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ChatScreen from '../screens/ChatScreen';
import CompetitorDetailScreen from '../screens/CompetitorDetailScreen';
import StepDetailScreen from '../screens/StepDetailScreen';

export type RootStackParamList = {
  MainTabs: undefined;
  Chat: undefined;
  CompetitorDetail: { competitorId: string };
  StepDetail: { stepId: number };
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
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          switch (route.name) {
            case 'Home':
              iconName = focused ? 'home' : 'home-outline';
              break;
            case 'Formation':
              iconName = focused ? 'rocket' : 'rocket-outline';
              break;
            case 'Resources':
              iconName = focused ? 'book' : 'book-outline';
              break;
            case 'Funding':
              iconName = focused ? 'cash' : 'cash-outline';
              break;
            case 'Settings':
              iconName = focused ? 'settings' : 'settings-outline';
              break;
            default:
              iconName = 'ellipse';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#1e3a5f',
        tabBarInactiveTintColor: 'gray',
        headerStyle: {
          backgroundColor: '#1e3a5f',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      })}
    >
      <Tab.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'VentureGuide' }}
      />
      <Tab.Screen 
        name="Formation" 
        component={FormationScreen}
        options={{ title: 'Start Business' }}
      />
      <Tab.Screen 
        name="Resources" 
        component={ResourcesScreen}
        options={{ title: 'Resources' }}
      />
      <Tab.Screen 
        name="Funding" 
        component={FundingScreen}
        options={{ title: 'Funding' }}
      />
      <Tab.Screen 
        name="Settings" 
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: '#1e3a5f',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen 
        name="MainTabs" 
        component={MainTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen 
        name="Chat" 
        component={ChatScreen}
        options={{ title: 'AI Assistant' }}
      />
      <Stack.Screen 
        name="CompetitorDetail" 
        component={CompetitorDetailScreen}
        options={{ title: 'Service Details' }}
      />
      <Stack.Screen 
        name="StepDetail" 
        component={StepDetailScreen}
        options={{ title: 'Step Details' }}
      />
    </Stack.Navigator>
  );
}
