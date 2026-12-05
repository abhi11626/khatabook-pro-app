import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { WorkspaceHeader } from '../../components/WorkspaceHeader';
import { WORKSPACES } from '../../constants/workspaces';
import { getTransactions } from '../../db/queries/transactions';
import { DailyRegisterTable } from '../../components/DailyRegisterTable';
import { QuickAddButton } from '../../components/QuickAddButton';
import { getVendors } from '../../db/queries/vendors';
import { useRoleStore } from '../../state/role';
import { getLocalToday, shiftDate } from '../../utils/date';
import { useAppStore } from '../../state/data';

export default function ShopsScreen() {
  const [date, setDate] = useState(getLocalToday);
  const dataVersion = useAppStore((state) => state.dataVersion);
  const [shop, setShop] = useState<'shop_vastralaya' | 'shop_sarees'>('shop_vastralaya');
  const [rows, setRows] = useState(() => getTransactions(shop, date)); const [vendors, setVendors] = useState(() => getVendors(shop));
  const role = useRoleStore((state) => state.profile?.role ?? 'member');
  const reload = useCallback(() => { setRows(getTransactions(shop, date)); setVendors(getVendors(shop)); }, [shop, date]);
  useEffect(reload, [reload, dataVersion]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  return <View style={styles.page}>
    <WorkspaceHeader title="Shops" color={WORKSPACES[shop].color} workspaceId={shop} />
    <View style={styles.tabs}><Pressable onPress={() => setShop('shop_vastralaya')}><Text style={[styles.tab, shop === 'shop_vastralaya' && styles.active]}>Avantika Vastralaya</Text></Pressable><Pressable onPress={() => setShop('shop_sarees')}><Text style={[styles.tab, shop === 'shop_sarees' && styles.active]}>Avantika Sarees</Text></Pressable></View>
    <View style={styles.dateRow}><Pressable android_ripple={{ color: '#FFFFFF33' }} onPress={() => setDate((value) => shiftDate(value, -1))}><Text style={styles.dateButton}>&lt;</Text></Pressable><Text style={styles.date}>Date: {date}</Text><Pressable disabled={date >= getLocalToday()} onPress={() => setDate((value) => shiftDate(value, 1))}><Text style={[styles.dateButton, date >= getLocalToday() && styles.disabled]}>&gt;</Text></Pressable></View>
    <ScrollView><DailyRegisterTable transactions={rows} /><View style={styles.vendorHeader}><Text style={styles.section}>Vendor Khata</Text>{role === 'admin' ? <Pressable onPress={() => router.push({ pathname: '/modal/vendor-detail', params: { shopId: shop } })}><Text style={styles.add}>＋ Add Vendor</Text></Pressable> : null}</View>{vendors.length === 0 ? <Text style={styles.empty}>No vendors for this shop.</Text> : vendors.map((vendor) => <Pressable key={vendor.id} style={styles.vendor} onPress={() => router.push({ pathname: '/modal/vendor-detail', params: { vendorId: vendor.id, shopId: shop } })}><View><Text style={styles.vendorName}>{vendor.name}</Text><Text style={styles.muted}>{vendor.shop_id === 'both' ? 'Both shops' : 'This shop'} · Opening ₹{vendor.opening_due.toFixed(2)}</Text></View><Text style={styles.due}>₹{vendor.pending_due.toFixed(2)} due</Text></Pressable>)}</ScrollView><QuickAddButton />
  </View>;
}
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F8FAFC' }, tabs: { flexDirection: 'row', gap: 16, padding: 16, backgroundColor: '#FFF' }, tab: { color: '#64748B', fontWeight: '700' }, active: { color: '#1E3A8A' }, dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, date: { padding: 16, color: '#475569' }, dateButton: { padding: 16, fontSize: 24, fontWeight: '800' }, disabled: { opacity: 0.35 }, vendorHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 16, marginTop: 8 }, section: { fontSize: 20, fontWeight: '800', color: '#0F172A' }, add: { color: '#1E3A8A', fontWeight: '800' }, empty: { margin: 16, color: '#64748B' }, vendor: { marginHorizontal: 16, marginTop: 10, padding: 14, borderRadius: 10, backgroundColor: '#FFF', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, vendorName: { fontWeight: '800', color: '#0F172A' }, muted: { marginTop: 4, color: '#64748B', fontSize: 12 }, due: { fontWeight: '800', color: '#991B1B' } });
