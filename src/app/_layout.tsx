import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { TimerProvider } from '../context/TimerContext';

export default function RootLayout() {
  return (
    <TimerProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#0f172a',
            borderTopColor: 'rgba(255,255,255,0.1)',
          },
          tabBarActiveTintColor: '#22c55e',
          tabBarInactiveTintColor: '#94a3b8',
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Timer',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="timer-outline" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="presets"
          options={{
            title: 'Presets',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="options-outline" size={size} color={color} />
            ),
          }}
        />
      </Tabs>
    </TimerProvider>
  );
}