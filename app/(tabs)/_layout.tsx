import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const GREEN = "#087F5B";
const MUTED = "#829089";

const tabItems = {
  index: { label: "Beranda", icon: "home-outline", active: "home" },
  cashier: { label: "Kasir", icon: "cart-outline", active: "cart" },
  products: { label: "Produk", icon: "cube-outline", active: "cube" },
  reports: { label: "Laporan", icon: "bar-chart-outline", active: "bar-chart" },
  more: { label: "Lainnya", icon: "grid-outline", active: "grid" },
} as const;

function ProfessionalTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      <View style={styles.bar}>
        {state.routes.map((route: any, index: number) => {
          const item = tabItems[route.name as keyof typeof tabItems];
          if (!item) return null;

          const focused = state.index === index;
          const options = descriptors[route.key]?.options;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={
                options?.tabBarAccessibilityLabel || item.label
              }
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tab}
            >
              <View style={[styles.iconWrap, focused && styles.iconActive]}>
                <Ionicons
                  name={
                    (focused ? item.active : item.icon) as keyof typeof Ionicons.glyphMap
                  }
                  size={21}
                  color={focused ? GREEN : MUTED}
                />
              </View>

              <Text style={[styles.label, focused && styles.activeLabel]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <ProfessionalTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "#F6F8F6" },
        animation: "fade",
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="cashier" />
      <Tabs.Screen name="products" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: "transparent",
  },
  bar: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E4EAE6",
    shadowColor: "#172B25",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 5,
  },
  tab: {
    flex: 1,
    minHeight: 62,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  iconWrap: {
    width: 34,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActive: {
    backgroundColor: "#E8F4EF",
  },
  label: {
    fontSize: 10,
    color: MUTED,
    fontWeight: "500",
  },
  activeLabel: {
    color: GREEN,
    fontWeight: "700",
  },
});
