import '../polyfills';
import { Stack } from "expo-router";
import { TouchableOpacity } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { MenuProvider, MenuContext } from './menuContext';
import SideMenu from './SideMenu';
import React, { useContext } from 'react';

function HamburgerButton() {
  const { open } = useContext(MenuContext);
  return (
    <TouchableOpacity onPress={open} style={{ marginLeft: 15 }}>
      <MaterialCommunityIcons name="menu" size={28} color="#FFFFFF" />
    </TouchableOpacity>
  );
}
export default function AppLayout() {
  return (
    <MenuProvider>
      <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: "#FF9933", // Saffron color
        },
        headerTintColor: "#FFFFFF",
        headerTitleStyle: {
          fontWeight: "bold",
        },
        headerTitleAlign: "center",
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="signup" options={{ headerShown: false }} />
      <Stack.Screen
        name="home"
        options={{
          title: "Seva Track",
          headerBackVisible: false,
          headerLeft: () => <HamburgerButton />,
        }}
      />
      <Stack.Screen
        name="report"
        options={{
          title: "Report an Issue",
          presentation: "modal",
        }}
      />
       <Stack.Screen
        name="my-reports"
        options={{
          title: "My Reports",
        }}
      />
       <Stack.Screen
        name="report-detail"
        options={{
          title: "Report Details",
        }}
      />
      <Stack.Screen
        name="leaderboard"
        options={{
          title: "Leaderboard",
          headerLeft: () => <HamburgerButton />,
        }}
      />
      <Stack.Screen
        name="community"
        options={{
          title: "Community Reports",
          headerLeft: () => <HamburgerButton />,
        }}
      />
      <Stack.Screen
        name="(tabs)"
        options={{
          headerShown: false,
        }}
      />
    </Stack>
      <SideMenu />
    </MenuProvider>
  );
}
