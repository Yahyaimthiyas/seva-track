import { Stack, useNavigation } from "expo-router";
import { TouchableOpacity } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { DrawerActions } from "@react-navigation/native";

export default function TabsLayout() {
  const navigation = useNavigation();

  return (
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
      <Stack.Screen
        name="home"
        options={{
          title: "Seva Track",
          headerLeft: () => (
            <TouchableOpacity 
              style={{ marginLeft: 15 }} 
              onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
            >
              <MaterialCommunityIcons
                name="menu"
                size={28}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          ),
        }}
      />
      <Stack.Screen
        name="report"
        options={{
          title: "Report an Issue",
          presentation: "modal",
        }}
      />
    </Stack>
  );
}
