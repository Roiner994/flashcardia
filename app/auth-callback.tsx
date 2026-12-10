import { useTheme } from '@hooks/useThemeColor';
import { completeGoogleWeb } from '@lib/auth';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';

export default function AuthCallback() {
  const colors = useTheme();
  const router = useRouter();

  useEffect(() => {
    completeGoogleWeb()
      .catch((error) => console.error(error))
      .finally(() => router.replace('/'));
  }, [router]);

  return <ActivityIndicator color={colors.primary} />;
}
