import { MaterialIcons } from '@react-native-vector-icons/material-icons';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import React from 'react';

import { type ColorValue, Platform, StyleSheet, View } from 'react-native';

import { Tabs } from 'expo-router';

import { HapticTab } from '@/components/HapticTab';
import { Colors } from '@/constants/Colors';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useTranslation } from '@/hooks/useTranslation';

export const unstable_settings = {
  anchor: 'schedule',
};

// Custom tab bar label component with animation
interface AnimatedTabBarLabelProps {
  focused: boolean;
  color: ColorValue;
  position: 'below-icon' | 'beside-icon';
  children: React.ReactNode;
}

function AnimatedTabBarLabel({ focused, color, children, position }: AnimatedTabBarLabelProps) {
  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: withSpring(focused ? 1.1 : 1) }],
      opacity: withSpring(focused ? 1 : 0.8),
    };
  });

  return (
    <Animated.Text
      style={[
        {
          color,
          fontSize: 11,
          textAlign: 'center',
          marginTop: position === 'below-icon' ? 3 : 0,
          marginLeft: position === 'beside-icon' ? 4 : 0,
          height: 16,
          lineHeight: 16,
        },
        animatedStyle,
      ]}
    >
      {children}
    </Animated.Text>
  );
}

// Custom tab bar icon component with animation
interface AnimatedTabBarIconProps {
  focused: boolean;
  color: ColorValue;
  name: React.ComponentProps<typeof MaterialIcons>['name'];
}

function AnimatedTabBarIcon({ focused, color, name }: AnimatedTabBarIconProps) {
  const iconColor = typeof color === 'string' ? color : undefined;

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: withSpring(focused ? 1.2 : 1) }],
    };
  });

  const indicatorStyle = useAnimatedStyle(() => {
    return {
      width: withSpring(focused ? 20 : 0),
      opacity: withSpring(focused ? 1 : 0),
    };
  });

  return (
    <View
      style={{
        alignItems: 'center',
        height: 36,
        width: 36,
        justifyContent: 'center',
      }}
    >
      <Animated.View style={animatedStyle}>
        <MaterialIcons name={name} size={24} color={iconColor} />
      </Animated.View>
      <Animated.View
        style={[
          {
            marginTop: 4,
            height: 3,
            borderRadius: 1.5,
            backgroundColor: color,
          },
          indicatorStyle,
        ]}
      />
    </View>
  );
}

export default function TabLayout() {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  const { isCompactHeight } = useResponsiveLayout();

  const theme = Colors.dark;
  const backgroundColor = theme.backgroundApp;

  type TabBarLabelProps = {
    focused: boolean;
    color: ColorValue;
    position: 'below-icon' | 'beside-icon';
    children: string;
  };

  return (
    <View style={[styles.container, { backgroundColor }]}>
      {/* Full-screen background that extends under the tab bar */}
      <View style={[styles.fullScreenBackground, { backgroundColor }]} />

      <Tabs
        backBehavior="initialRoute"
        screenOptions={{
          tabBarActiveTintColor: theme.tabIconSelected,
          tabBarInactiveTintColor: theme.tabIconDefault,
          headerShown: false,
          tabBarButton: (props: Parameters<typeof HapticTab>[0]) => <HapticTab {...props} />,
          tabBarStyle: {
            height: (isCompactHeight ? 54 : 78) + bottom,
            paddingBottom: (isCompactHeight ? 4 : 8) + bottom,
            paddingTop: isCompactHeight ? 4 : 6,
            backgroundColor: backgroundColor,
            borderTopWidth: 0,
            ...(Platform.OS === 'ios'
              ? {
                  shadowColor: theme.shadow,
                  shadowOffset: { width: 0, height: -2 },
                  shadowOpacity: 0.1,
                  shadowRadius: 4,
                }
              : {
                  elevation: 8,
                  borderTopLeftRadius: 16,
                  borderTopRightRadius: 16,
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderBottomWidth: 1,
                  borderColor: backgroundColor,
                }),
          },
          tabBarItemStyle: {
            paddingVertical: 4,
            height: isCompactHeight ? 46 : 60,
            justifyContent: 'center',
          },
          tabBarIconStyle: { width: 36, height: 36 },
          tabBarLabelPosition: isCompactHeight ? 'beside-icon' : 'below-icon',
          tabBarLabel: ({ focused, color, children, position }: TabBarLabelProps) => (
            <AnimatedTabBarLabel focused={focused} color={color} position={position}>
              {children}
            </AnimatedTabBarLabel>
          ),
        }}
        screenListeners={{}}
      >
        <Tabs.Screen
          name="schedule"
          options={{
            title: t('tabs').schedule,
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabBarIcon focused={focused} color={color} name="calendar-month" />
            ),
            tabBarAccessibilityLabel: t('tabs').schedule,
          }}
        />
        <Tabs.Screen
          name="grades"
          options={{
            title: t('tabs').grades,
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabBarIcon focused={focused} color={color} name="school" />
            ),
            tabBarAccessibilityLabel: t('tabs').grades,
          }}
        />
        <Tabs.Screen
          name="assignments"
          options={{
            title: t('tabs').assignments,
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabBarIcon focused={focused} color={color} name="assignment" />
            ),
            tabBarAccessibilityLabel: t('tabs').assignments,
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: t('tabs').settings,
            tabBarIcon: ({ color, focused }) => (
              <AnimatedTabBarIcon focused={focused} color={color} name="settings" />
            ),
            tabBarAccessibilityLabel: t('tabs').settings,
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fullScreenBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
