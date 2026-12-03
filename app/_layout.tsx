import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar
        style="dark"
        backgroundColor="#F3F7F5"
        translucent={false}
      />
      <SafeAreaView
        style={{ flex: 1, backgroundColor: "#F3F7F5" }}
        edges={["top"]}
      >
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "#F3F7F5" },
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
