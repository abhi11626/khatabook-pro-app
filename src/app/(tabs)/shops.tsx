import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { WorkspaceHeader } from '../../components/WorkspaceHeader';
import { WORKSPACES } from '../../constants/workspaces';
import { getTransactions } from '../../db/queries/transactions';
import { DailyRegisterTable } from '../../components/DailyRegisterTable';
import { QuickAddButton } from '../../components/QuickAddButton';
import { getVendors } from '../../db/queries/vendors';
import { useRoleStore } from '../../state/role';

export default function ShopsScreen() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [shop, setShop] = useState<'shop_vastralaya' | 'shop_sarees'>('shop_vastralaya');
  const [refresh, setRefresh] = useState(0);
  const { role } = useRoleStore();
  useFocusEffect(useCallback(() => { setRefresh((current) => current + 1); }, []));
  const rows = getTransactions(shop, date);
  const vendors = getVendors(shop);
  void refresh;
  return <View style={styles.page}>
    <WorkspaceHeader title="Shops" color={WORKSPACES[shop].color} workspaceId={shop} />
    <View style={styles.tabs}><Pressable onPress={() => setShop('shop_vastralaya')}><Text style={[styles.tab, shop === 'shop_vastralaya' && styles.active]}>Avantika Vastralaya</Text></Pressable><Pressable onPress={() => setShop('shop_sarees')}><Text style={[styles.tab, shop === 'shop_sarees' && styles.active]}>Avantika Sarees</Text></Pressable></View>
    <Pressable onPress={() => setDate(new Date(Date.parse(date + 'T00:00:00') - 86400000).toISOString().slice(0, 10))}><Text style={styles.date}>Date: {date} (tap for previous day)</Text></Pressable>
    <ScrollView><DailyRegisterTable transactions={rows} /><View style={styles.vendorHeader}><Text style={styles.section}>Vendor Khata</Text>{role === 'admin' ? <Pressable onPress={() => router.push({ pathname: '/modal/vendor-detail', params: { shopId: shop } })}><Text style={styles.add}>＋ Add Vendor</Text></Pressable> : null}</View>{vendors.length === 0 ? <Text style={styles.empty}>No vendors for this shop.</Text> : vendors.map((vendor) => <Pressable key={vendor.id} style={styles.vendor} onPress={() => router.push({ pathname: '/modal/vendor-detail', params: { vendorId: vendor.id, shopId: shop } })}><View><Text style={styles.vendorName}>{vendor.name}</Text><Text style={styles.muted}>{vendor.shop_id === 'both' ? 'Both shops' : 'This shop'} · Opening ₹{vendor.opening_due.toFixed(2)}</Text></View><Text style={styles.due}>₹{vendor.pending_due.toFixed(2)} due</Text></Pressable>)}</ScrollView><QuickAddButton />
  </View>;
}
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F8FAFC' }, tabs: { flexDirection: 'row', gap: 16, padding: 16, backgroundColor: '#FFF' }, tab: { color: '#64748B', fontWeight: '700' }, active: { color: '#1E3A8A' }, date: { padding: 16, color: '#475569' }, vendorHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 16, marginTop: 8 }, section: { fontSize: 20, fontWeight: '800', color: '#0F172A' }, add: { color: '#1E3A8A', fontWeight: '800' }, empty: { margin: 16, color: '#64748B' }, vendor: { marginHorizontal: 16, marginTop: 10, padding: 14, borderRadius: 10, backgroundColor: '#FFF', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, vendorName: { fontWeight: '800', color: '#0F172A' }, muted: { marginTop: 4, color: '#64748B', fontSize: 12 }, due: { fontWeight: '800', color: '#991B1B' } });
