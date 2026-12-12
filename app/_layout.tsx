import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useEffect, useRef, useState } from 'react';

import { useColorScheme } from 'react-native';

import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { SplashScreen, Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';

import LoginNotification from '@/components/LoginNotification';
import NativeUpdateBanner from '@/components/NativeUpdateBanner';
import { AuthProvider } from '@/components/auth/AuthContext';
import { Colors } from '@/constants/Colors';
import { useTranslation } from '@/hooks/useTranslation';
import { gradesDataService } from '@/services/gradesService';
import { scheduleService } from '@/services/scheduleService';
import { secureStorageService } from '@/services/secureStorageService';
import { updateService } from '@/services/updateService';
import { getAssignments, refreshAssignmentCounts } from '@/utils/assignmentStorage';
import { initializeNotifications, scheduleAllNotifications } from '@/utils/notificationUtils';

import authService from '../services/authService';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on /modal/... URLs loads the tab navigator
  anchor: '(tabs)',
};

// Constants
const USER_CACHE_KEY = '@planner_user_cache';
const SKIP_LOGIN_KEY = '@planner_skip_login';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { currentLanguage } = useTranslation();
  const notificationSetup = useRef(Promise.resolve());
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });
  const [startupReady, setStartupReady] = useState(false);

  const colorScheme = useColorScheme();
  useEffect(() => {
    const theme = Colors[colorScheme === 'dark' ? 'dark' : 'light'];
    SystemUI.setBackgroundColorAsync(theme.backgroundApp);
  }, [colorScheme]);

  // Pre-load auth state values for faster app startup
  useEffect(() => {
    const preloadAuthState = async () => {
      try {
        // Preload values in memory for faster access later
        await Promise.all([
          AsyncStorage.getItem(USER_CACHE_KEY),
          AsyncStorage.getItem(SKIP_LOGIN_KEY),
        ]);

        // Start loading user data in background after preloading is done
        setTimeout(() => {
          authService.loadUserData();
        }, 100);
      } catch {
        // Silent error handling
      }
    };

    preloadAuthState();
  }, []);

  // Rebuild scheduled copy and channel names when the language changes. Serialize work so
  // an older language cannot overwrite newer notifications after asynchronous storage reads.
  useEffect(() => {
    if (!loaded) return;
    let active = true;
    notificationSetup.current = notificationSetup.current.then(async () => {
      try {
        await scheduleService.ready();
        if (!active) return;
        await initializeNotifications();
        const assignments = await getAssignments();
        if (!active) return;
        await scheduleAllNotifications(assignments);
      } catch (error) {
        console.error('Error setting up notifications:', error);
      }
    });
    return () => {
      active = false;
    };
  }, [loaded, currentLanguage]);

  // Setup period times sync interval at a random offset to avoid server stress
  useEffect(() => {
    if (loaded) {
      // Initial sync with random delay between 0-60 seconds to distribute load
      const initialDelay = Math.random() * 60 * 1000;
      let periodSyncInterval: ReturnType<typeof setInterval> | null = null;
      const syncTimer = setTimeout(() => {
        scheduleService.syncPeriodTimes();

        // Then sync every 24 hours at a random minute to distribute load
        periodSyncInterval = setInterval(
          () => {
            scheduleService.syncPeriodTimes();
          },
          24 * 60 * 60 * 1000,
        );
      }, initialDelay);

      return () => {
        clearTimeout(syncTimer);
        if (periodSyncInterval) {
          clearInterval(periodSyncInterval);
        }
      };
    }
  }, [loaded]);

  // Initialize schedule on app startup in Expo Router entrypoint
  useEffect(() => {
    if (!loaded) return;

    const bootstrapSchedule = async () => {
      try {
        await scheduleService.ready();
        await refreshAssignmentCounts();
        await scheduleService.refreshGroups(true);
        await scheduleService.ensureSelectedGroup();
        await scheduleService.refreshSchedule(true);

        // Trigger background grades refresh on app load when IDNP is available.
        const idnp = await secureStorageService.getIdnp();
        if (idnp) {
          gradesDataService.silentRefresh(idnp).catch(() => {
            // Silent fallback to cached grades data
          });
        }
      } catch {
        // Silent fallback to cached data paths
      }
    };

    bootstrapSchedule();
  }, [loaded]);

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (!loaded) {
      return;
    }

    let isMounted = true;

    const detachUpdates = updateService.attachUpdateLifecycle();

    const runStartupUpdates = async () => {
      try {
        await updateService.initializeUpdates();
      } catch (updateError) {
        console.error('Error during update startup flow:', updateError);
      } finally {
        if (isMounted) {
          setStartupReady(true);
        }
      }
    };

    void runStartupUpdates();

    return () => {
      isMounted = false;
      detachUpdates();
    };
  }, [loaded]);

  useEffect(() => {
    if (loaded && startupReady) {
      SplashScreen.hideAsync();
    }
  }, [loaded, startupReady]);

  useEffect(() => {
    if (!loaded || !startupReady) return;
    void updateService
      .enableNativeUpdatePrompts()
      .catch((updateError) => console.warn('Could not show Play update consent:', updateError));
  }, [loaded, startupReady]);

  if (!loaded || !startupReady) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = Colors[isDark ? 'dark' : 'light'];

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
        <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
          <StatusBar style="light" hidden={false} />
          <NavigationBar style="light" hidden={false} />
          <AuthProvider>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'default',
                presentation: 'containedTransparentModal',
                headerTransparent: true,
                headerTintColor: isDark ? theme.white : theme.black,
                contentStyle: { backgroundColor: theme.backgroundApp },
              }}
            >
              <Stack.Screen name="index" options={{ animation: 'none', presentation: 'card' }} />
              <Stack.Screen name="(tabs)" options={{ presentation: 'card' }} />
              <Stack.Screen name="auth" options={{ presentation: 'card' }} />
              <Stack.Screen name="signup" options={{ headerShown: false, presentation: 'card' }} />
              <Stack.Screen
                name="forgot-password"
                options={{
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="reset-password"
                options={{
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="privacy-policy"
                options={{
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="new-assignment"
                options={{
                  headerShown: false,
                }}
              />
              <Stack.Screen
                name="edit-assignment"
                options={{
                  headerShown: false,
                }}
              />
            </Stack>
            <LoginNotification />
            <NativeUpdateBanner />
          </AuthProvider>
        </ThemeProvider>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}
