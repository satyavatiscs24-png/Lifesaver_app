
import '@/i18n';
import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { EmergencyDraftProvider } from '@/context/EmergencyDraftContext';
import { RolesProvider, useRoles } from '@/context/RolesContext';
import { ToastProvider } from '@/context/ToastContext';
import { config } from '@/services/config';
import { canOpenSegment, homeRouteForRoles } from '@/utils/roles';

/**
 * Redirects based on sign-in state.
 * - Signed out users can only see the splash, the (auth) screens and /dev.
 * - Signed in users are moved out of (auth) to /home.
 * - Role workspaces (/admin, /dispatch, /driver, /hospital) need
 *   the matching role from the database.
 * - Citizens land on Home.
 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const { roles, status: rolesStatus } = useRoles();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading || config.devBypassAuth) return;

    // Convert route segments into a regular string array.
    const parts: readonly string[] = segments;
    const first = parts[0] ?? '';
    const second = parts[1] ?? '';

    const inAuth = first === '(auth)';
    const isPublic = first === '' || first === 'dev';

    // Verification screens must not be interrupted by a redirect.
    const inVerificationFlow = [
      'verify-mobile',
      'verified',
      'reset-verify',
      'new-password',
    ].includes(second);

    if (!session && !inAuth && !isPublic) {
      router.replace('/login');
    } else if (session && inAuth && !inVerificationFlow) {
      if (rolesStatus === 'loading') return;

      router.replace(homeRouteForRoles(roles) as never);
    } else if (
      session &&
      rolesStatus === 'ready' &&
      !canOpenSegment(roles, first)
    ) {
      router.replace('/home');
    }
  }, [session, loading, segments, router, roles, rolesStatus]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <ToastProvider>
            <RolesProvider>
              <EmergencyDraftProvider>
                <AuthGate>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      animation: 'slide_from_right',
                    }}
                  />
                </AuthGate>
              </EmergencyDraftProvider>
            </RolesProvider>
          </ToastProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
