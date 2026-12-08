import React from "react";
import { LogBox } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./services/AuthContext";
import { ThemeProvider } from "./services/ThemeContext";
import { NotificationProvider } from "./services/NotificationContext";
import RootNavigator from "./navigation/RootNavigator";
import { PushNotificationsInitializer } from "./components/PushNotificationsInitializer";

// ✅ Export queryClient for global access (e.g., invalidating cache from services)
export const queryClient = new QueryClient();

if (__DEV__) {
  LogBox.ignoreLogs([
    "props.pointerEvents is deprecated. Use style.pointerEvents",
  ]);

  if (typeof window !== "undefined") {
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      const message = String(args[0] ?? "");
      if (message.includes("props.pointerEvents is deprecated. Use style.pointerEvents")) {
        return;
      }
      originalWarn(...args);
    };
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <NotificationProvider>
              <NavigationContainer>
                <PushNotificationsInitializer>
                  <RootNavigator />
                </PushNotificationsInitializer>
              </NavigationContainer>
            </NotificationProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
