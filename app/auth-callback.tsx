import { goalRoute, isGoal } from '@components/onboarding/goals';
import { useTheme } from '@hooks/useThemeColor';
import { completeGoogleWeb } from '@lib/auth';
import { takePendingReturn } from '@lib/authReturn';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';

export default function AuthCallback() {
  const colors = useTheme();
  const router = useRouter();

  useEffect(() => {
    const p = takePendingReturn();
    completeGoogleWeb()
      .catch((error) => console.error(error))
      .finally(() => {
        if (p?.welcome) {
          router.replace('/(tabs)');
          const route = isGoal(p.goal) ? goalRoute(p.goal) : null;
          if (route) setTimeout(() => router.push(route as never), 0);
          return;
        }
        router.replace((p?.next ?? '/') as never);
      });
  }, [router]);

  return <ActivityIndicator color={colors.primary} />;
}
