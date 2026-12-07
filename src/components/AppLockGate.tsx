import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

const appLockSuppressionRef = { current: false };
let appLockSuppressionGraceUntil = 0;

export function setSuppressAppLock(suppress: boolean): void {
  appLockSuppressionRef.current = suppress;
  appLockSuppressionGraceUntil = suppress ? 0 : Date.now() + 1500;
}

function isAppLockSuppressed(): boolean {
  return appLockSuppressionRef.current || Date.now() < appLockSuppressionGraceUntil;
}

export function AppLockGate({ children, enabled = false }: PropsWithChildren<{ enabled?: boolean }>) {
  const [locked, setLocked] = useState(enabled);
  const [checking, setChecking] = useState(enabled);
  const [message, setMessage] = useState('');
  const currentState = useRef(AppState.currentState);
  const hasMounted = useRef(false);
  const isAuthenticatingRef = useRef(false);
  const lastUnlockedAtRef = useRef(0);

  const unlock = async () => {
    if (isAuthenticatingRef.current) return;
    isAuthenticatingRef.current = true;
    setChecking(true);
    setMessage('');
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock KhataBook Pro',
        disableDeviceFallback: false,
      });
      setLocked(!result.success);
      if (result.success) lastUnlockedAtRef.current = Date.now();
      if (!result.success) setMessage('Unlock cancelled. Try again.');
    } catch (error) {
      setLocked(true);
      setMessage(error instanceof Error ? error.message : 'Unlock failed. Try again.');
    } finally {
      isAuthenticatingRef.current = false;
      setChecking(false);
    }
  };

  useEffect(() => {
    if (!enabled) {
      setLocked(false);
      setChecking(false);
      setMessage('');
      return;
    }
    const authenticateOnMount = !hasMounted.current;
    hasMounted.current = true;
    if (authenticateOnMount) {
      setLocked(true);
      void unlock();
    }
    const subscription = AppState.addEventListener('change', (nextState) => {
      const wasBackgrounded = currentState.current === 'background';
      currentState.current = nextState;
      const withinUnlockCooldown = Date.now() - lastUnlockedAtRef.current < 2500;
      if (nextState === 'active' && wasBackgrounded && !isAppLockSuppressed() && !withinUnlockCooldown && !isAuthenticatingRef.current) {
        setLocked(true);
        void unlock();
      }
    });
    return () => subscription.remove();
  }, [enabled]);
  if (!locked) return <>{children}</>;
  return (
    <View style={styles.container}>
      {checking ? <ActivityIndicator size="large" color="#1E3A8A" /> : null}
      <Text style={styles.title}>KhataBook Pro is locked</Text>
      <Text style={styles.message}>{message || 'Use your Android biometric or device PIN.'}</Text>
      <Pressable style={styles.button} onPress={() => void unlock()}><Text style={styles.buttonText}>Unlock</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14, backgroundColor: '#F8FAFC' },
  title: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  message: { textAlign: 'center', color: '#475569' },
  button: { borderRadius: 10, backgroundColor: '#1E3A8A', paddingHorizontal: 24, paddingVertical: 12 },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
});
