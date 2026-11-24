import { router } from 'expo-router';
import { EmptyState, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <Screen>
      <EmptyState emoji="🏜️" title="Page not found" message="This screen doesn't exist."
        actionLabel="Go to home" onAction={() => router.replace('/')} />
    </Screen>
  );
}
