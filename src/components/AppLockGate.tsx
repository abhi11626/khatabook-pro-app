import { useEffect, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

export function AppLockGate({ children, enabled = false }: PropsWithChildren<{ enabled?: boolean }>) {
  const [locked, setLocked] = useState(enabled);
  const [checking, setChecking] = useState(enabled);
  const [message, setMessage] = useState('');

  const unlock = async () => {
    setChecking(true);
    setMessage('');
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock KhataBook Pro',
      disableDeviceFallback: false,
    });
    setLocked(!result.success);
    if (!result.success) setMessage('Unlock cancelled. Try again.');
    setChecking(false);
  };

  useEffect(() => { if (enabled) void unlock(); }, [enabled]);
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
