import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
export function LaunchSplash({ onDone }: { onDone: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => { const timer = setTimeout(() => Animated.timing(opacity, { toValue: 0, duration: 280, useNativeDriver: true }).start(onDone), 1250); return () => clearTimeout(timer); }, [onDone, opacity]);
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity, zIndex: 10 }]}><LinearGradient colors={['#0F172A', '#1E3A8A']} style={styles.page}><View style={styles.badge}><Text style={styles.badgeText}>₹</Text></View><Text style={styles.title}>KhataBook Pro</Text><Text style={styles.subtitle}>Multi-Business & Household Ledger</Text><ActivityIndicator color="#FFFFFF" style={styles.loader} /></LinearGradient></Animated.View>;
}
const styles = StyleSheet.create({ page: { flex: 1, alignItems: 'center', justifyContent: 'center' }, badge: { width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF1F', borderWidth: 1, borderColor: '#FFFFFF55' }, badgeText: { fontSize: 40, fontWeight: '900', color: '#FFFFFF' }, title: { marginTop: 22, color: '#FFFFFF', fontSize: 32, fontWeight: '900' }, subtitle: { marginTop: 8, color: '#CBD5E1', fontSize: 14 }, loader: { marginTop: 30 } });
