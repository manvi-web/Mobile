import { Stack } from 'expo-router';
import React from 'react';

// The Numen web app supplies its own navigation/header/chatbot, so the shell is
// a single full-screen route (no native tab bar).
export default function TabsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
