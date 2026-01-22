import React from "react";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Tabs } from "expo-router";

function TabBarIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>["name"];
  color: string;
}) {
  return <FontAwesome size={24} style={{ marginBottom: -3 }} {...props} />;
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: "white",
        tabBarInactiveTintColor: "rgba(255, 255, 255, 0.7)",
        tabBarStyle: {
          backgroundColor: "#2C2C2C",
          height: 70,
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarLabelStyle: {
          fontFamily: "Ndot",
          fontSize: 12,
          textAlign: "center",
        },
        tabBarAllowFontScaling: false,
        tabBarIconStyle: {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        },
      }}>
      <Tabs.Screen
        name='index'
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <TabBarIcon name='home' color={color} />,
        }}
      />
      <Tabs.Screen
        name='tab1'
        options={{
          title: "Calendar",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name='calendar-o' color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name='tab2'
        options={{
          title: "Apps",
          tabBarIcon: ({ color }) => <TabBarIcon name='th' color={color} />,
        }}
      />
      <Tabs.Screen
        name='tab3'
        options={{
          title: "Routines",
          tabBarIcon: ({ color }) => (
            <TabBarIcon name='clock-o' color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
