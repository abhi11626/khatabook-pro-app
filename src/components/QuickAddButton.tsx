import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
export function QuickAddButton({ entryDate }: { entryDate?: string } = {}) { return <Pressable accessibilityLabel="Quick Add" style={styles.button} onPress={() => router.push({ pathname: '/modal/quick-add', params: entryDate ? { entryDate } : undefined })}><Text style={styles.text}>+ Quick Add</Text></Pressable>; }
const styles = StyleSheet.create({ button: { position: 'absolute', right: 18, bottom: 18, backgroundColor: '#0F172A', paddingHorizontal: 18, paddingVertical: 14, borderRadius: 999, elevation: 4 }, text: { color: '#FFF', fontWeight: '800' } });
