import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMemo, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { DateRangeBar } from '../../components/DateRangeBar';
import { addVendorLedger, createVendor, getVendor, getVendorPassbook, type VendorLedgerType, type VendorShopId } from '../../db/queries/vendors';
import { WORKSPACES, type WorkspaceId } from '../../constants/workspaces';
import { useRoleStore } from '../../state/role';
import { setSuppressAppLock } from '../../components/AppLockGate';
import { shareCsv, sharePdf, vendorPassbookCsv, vendorPassbookHtml } from '../../utils/exportGenerator';
import { getLocalToday, shiftDate } from '../../utils/date';
import { supabase } from '../../lib/supabase';

export default function VendorDetailModal() {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(insets.top, StatusBar.currentHeight ?? 24) + 12;
  const params = useLocalSearchParams<{ vendorId?: string; shopId?: WorkspaceId }>();
  const vendorId = typeof params.vendorId === 'string' ? params.vendorId : undefined;
  const shopId = (typeof params.shopId === 'string' ? params.shopId : 'shop_vastralaya') as WorkspaceId;
  const profile = useRoleStore((s) => s.profile);
  const role = profile?.role ?? 'member';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [openingDue, setOpeningDue] = useState('');
  const [entryType, setEntryType] = useState<VendorLedgerType>('purchase');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'online'>('cash');
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const vendor = vendorId ? getVendor(vendorId) : null;
  const today = getLocalToday();
  const [from, setFrom] = useState(shiftDate(today, -29));
  const [to, setTo] = useState(today);
  const entries = useMemo(() => vendorId ? getVendorPassbook(vendorId, from, to) : [], [vendorId, from, to]);

  const persistBillPhoto = async (sourceUri: string): Promise<string> => {
    const documentDirectory = FileSystem.documentDirectory;
    if (!documentDirectory) throw new Error('Local document storage is unavailable.');
    const directory = `${documentDirectory}vendor-bills/`;
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    if (sourceUri.startsWith(directory)) return sourceUri;
    const destination = `${directory}${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    await FileSystem.copyAsync({ from: sourceUri, to: destination });
    return destination;
  };

  const selectPhoto = async (source: 'camera' | 'library') => {
    setSuppressAppLock(true);
    try {
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled) setPhotoUri(await persistBillPhoto(result.assets[0].uri));
    } catch (error) {
      Alert.alert('Photo unavailable', error instanceof Error ? error.message : 'Could not save the bill photo.');
    } finally {
      setSuppressAppLock(false);
    }
  };

  const choosePhoto = () => Alert.alert('Bill Photo', 'Choose how to add the bill photo.', [
    { text: 'Take Photo', onPress: () => void selectPhoto('camera') },
    { text: 'Choose from Gallery', onPress: () => void selectPhoto('library') },
    { text: 'Cancel', style: 'cancel' },
  ]);

  const openBillPhoto = async (entry: { id: string; bill_photo_uri: string | null }) => {
    setPreviewVisible(true);
    setPreviewLoading(true);
    setPreviewUri(null);
    try {
      let uri: string | null = null;
      if (entry.bill_photo_uri?.startsWith('file://')) {
        const localInfo = await FileSystem.getInfoAsync(entry.bill_photo_uri);
        if (localInfo.exists) uri = entry.bill_photo_uri;
      } else if (entry.bill_photo_uri?.startsWith('http')) {
        uri = entry.bill_photo_uri;
      } else if (entry.bill_photo_uri) {
        const signed = await supabase.storage.from('vendor-bills').createSignedUrl(entry.bill_photo_uri, 3600);
        if (signed.error) throw signed.error;
        uri = signed.data.signedUrl;
      }
      if (!uri && profile?.id) {
        const fallback = await supabase.storage.from('vendor-bills').createSignedUrl(`${profile.id}/${entry.id}.jpg`, 3600);
        if (!fallback.error) uri = fallback.data.signedUrl;
      }
      if (!uri) throw new Error('This bill photo is no longer available on this device or in cloud storage.');
      setPreviewUri(uri);
    } catch (error) {
      setPreviewVisible(false);
      Alert.alert('Photo unavailable', error instanceof Error ? error.message : 'Could not open the bill photo.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const saveVendor = () => {
    if (!name.trim() || role !== 'admin') return;
    createVendor({ shopId: shopId as VendorShopId, name, phone, openingDue: Number(openingDue) || 0, role });
    router.back();
  };
  const saveEntry = () => {
    const value = Number(amount);
    if (!vendorId || !Number.isFinite(value) || value <= 0) return;
    addVendorLedger({ vendorId, shopId, entryType, amount: value, paymentMode: entryType === 'payment' ? paymentMode : undefined, billPhotoUri: entryType === 'purchase' ? photoUri : undefined, note, entryDate: today, role });
    router.replace('/(tabs)/shops' as never);
  };
  const exportEntries = entries.map((entry) => ({ date: entry.entry_date, type: entry.entry_type, amount: entry.amount, paymentMode: entry.payment_mode, note: entry.note }));
  const exportPdf = async () => {
    try {
      await sharePdf(vendorPassbookHtml(vendor?.name ?? 'Vendor', WORKSPACES[shopId].name, vendor?.opening_due ?? 0, from, to, exportEntries), `${vendor?.name ?? 'Vendor'}_${from}_to_${to}`);
    } catch (err) {
      Alert.alert('Export Failed', err instanceof Error ? err.message : String(err));
    }
  };
  const exportCsv = async () => {
    try {
      await shareCsv(vendorPassbookCsv(vendor?.name ?? 'Vendor', WORKSPACES[shopId].name, vendor?.opening_due ?? 0, from, to, exportEntries), `vendor_${vendorId ?? 'passbook'}_${from}_to_${to}`);
    } catch (err) {
      Alert.alert('Export Failed', err instanceof Error ? err.message : String(err));
    }
  };

  if (!vendorId) {
    return <ScrollView contentContainerStyle={[styles.page, { paddingTop: topPadding, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close Add Vendor" onPress={() => router.back()} style={styles.backButton}><Text style={styles.back}>‹</Text></Pressable>
        <Text style={styles.title}>Add Vendor</Text>
      </View>
      <Text style={styles.shop}>{WORKSPACES[shopId].name}</Text>
      <View style={styles.field}><Text style={styles.label}>Vendor Name</Text><TextInput autoFocus placeholder="e.g. Sharma Textiles" placeholderTextColor="#64748B" value={name} onChangeText={setName} style={styles.input} /></View>
      <View style={styles.field}><Text style={styles.label}>Phone</Text><TextInput placeholder="e.g. 9876543210" placeholderTextColor="#64748B" value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={styles.input} /></View>
      <View style={styles.field}><Text style={styles.label}>Opening Due (₹)</Text><TextInput placeholder="0" placeholderTextColor="#64748B" value={openingDue} onChangeText={setOpeningDue} keyboardType="decimal-pad" style={styles.input} /></View>
      <Pressable style={styles.primary} onPress={saveVendor}><Text style={styles.primaryText}>Save Vendor</Text></Pressable>
    </ScrollView>;
  }

  return <>
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: topPadding, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>{vendor?.name || 'Vendor'}</Text>
      <Text style={styles.shop}>Opening due ₹{vendor?.opening_due.toFixed(2)} · Pending due ₹{vendor?.pending_due.toFixed(2)}</Text>
      <View style={styles.segment}><Pressable onPress={() => setEntryType('purchase')} style={[styles.segmentButton, entryType === 'purchase' && styles.selected]}><Text>Purchase Bill</Text></Pressable><Pressable onPress={() => setEntryType('payment')} style={[styles.segmentButton, entryType === 'payment' && styles.selected]}><Text>Partial Payment</Text></Pressable></View>
      <View style={styles.field}><Text style={styles.label}>Amount (₹)</Text><TextInput placeholder="0" placeholderTextColor="#64748B" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={styles.input} /></View>
      {entryType === 'payment' ? <View style={styles.segment}><Pressable onPress={() => setPaymentMode('cash')} style={[styles.segmentButton, paymentMode === 'cash' && styles.selected]}><Text>Cash</Text></Pressable><Pressable onPress={() => setPaymentMode('online')} style={[styles.segmentButton, paymentMode === 'online' && styles.selected]}><Text>Online</Text></Pressable></View> : <>
        <Pressable style={styles.photoButton} onPress={choosePhoto}><Text>{photoUri ? 'Bill photo selected' : 'Choose bill photo (optional)'}</Text></Pressable>
        {photoUri ? <View style={styles.photoPreview}><Image source={{ uri: photoUri }} style={styles.thumbnail} resizeMode="cover" /><View style={styles.photoActions}><Pressable onPress={choosePhoto}><Text style={styles.photoActionText}>Change Photo</Text></Pressable><Pressable onPress={() => setPhotoUri('')}><Text style={styles.removeText}>Remove</Text></Pressable></View></View> : null}
      </>}
      <View style={styles.field}><Text style={styles.label}>Optional Note</Text><TextInput placeholder="Add a note" placeholderTextColor="#64748B" value={note} onChangeText={setNote} style={styles.input} /></View>
      <Pressable style={styles.primary} onPress={saveEntry}><Text style={styles.primaryText}>Save {entryType === 'purchase' ? 'Purchase' : 'Payment'}</Text></Pressable>
      <DateRangeBar from={from} to={to} setFrom={setFrom} setTo={setTo} onPreset={() => {}} />
      <View style={styles.exportRow}><Pressable style={styles.exportButton} onPress={() => void exportPdf()}><Text style={styles.exportText}>Download / Share PDF</Text></Pressable><Pressable style={styles.exportButton} onPress={() => void exportCsv()}><Text style={styles.exportText}>Export CSV</Text></Pressable></View>
      <Text style={styles.subtitle}>Passbook</Text>
      {entries.length === 0 ? <Text style={styles.empty}>No passbook entries in this range.</Text> : entries.map((entry) => <View style={styles.entry} key={entry.id}><View style={styles.entryTop}><View style={styles.entryCopy}><Text style={styles.entryTitle}>{entry.entry_type === 'purchase' ? 'Purchase Bill' : `Payment (${entry.payment_mode})`} · ₹{entry.amount.toFixed(2)}</Text><Text style={styles.muted}>{entry.entry_date} · {entry.note || 'No note'}</Text></View>{entry.entry_type === 'purchase' && entry.bill_photo_uri ? <Pressable style={styles.viewBill} onPress={() => void openBillPhoto(entry)}><Text style={styles.viewBillText}>▣ View Bill</Text></Pressable> : null}</View></View>)}
    </ScrollView>
    <Modal visible={previewVisible} transparent animationType="fade" onRequestClose={() => setPreviewVisible(false)}>
      <View style={styles.viewer}><Pressable style={styles.viewerClose} onPress={() => setPreviewVisible(false)}><Text style={styles.viewerCloseText}>Close</Text></Pressable>{previewLoading ? <ActivityIndicator size="large" color="#FFF" /> : previewUri ? <Image source={{ uri: previewUri }} style={styles.fullImage} resizeMode="contain" /> : <Text style={styles.viewerMessage}>Photo unavailable.</Text>}</View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 12, backgroundColor: '#F8FAFC', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#E2E8F0' },
  back: { color: '#0F172A', fontSize: 32, lineHeight: 36 },
  title: { fontSize: 25, fontWeight: '800', color: '#0F172A' },
  shop: { color: '#475569' },
  field: { gap: 6 },
  label: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, padding: 13, backgroundColor: '#FFF', color: '#0F172A', fontSize: 18 },
  primary: { padding: 14, borderRadius: 9, alignItems: 'center', backgroundColor: '#0F172A' },
  primaryText: { color: '#FFF', fontWeight: '800' },
  segment: { flexDirection: 'row', gap: 8 },
  segmentButton: { flex: 1, alignItems: 'center', padding: 13, borderRadius: 9, backgroundColor: '#E2E8F0' },
  selected: { backgroundColor: '#CBD5E1' },
  photoButton: { padding: 14, borderRadius: 9, backgroundColor: '#E2E8F0', alignItems: 'center' },
  photoPreview: { gap: 8 },
  thumbnail: { width: '100%', height: 140, borderRadius: 10 },
  photoActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 18 },
  photoActionText: { color: '#1E3A8A', fontWeight: '800' },
  removeText: { color: '#991B1B', fontWeight: '800' },
  exportRow: { gap: 8 },
  exportButton: { padding: 13, borderRadius: 9, backgroundColor: '#1E3A8A' },
  exportText: { color: '#FFF', textAlign: 'center', fontWeight: '800' },
  subtitle: { marginTop: 10, fontSize: 19, fontWeight: '800', color: '#0F172A' },
  empty: { color: '#64748B' },
  entry: { padding: 12, borderRadius: 9, backgroundColor: '#FFF' },
  entryTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entryCopy: { flex: 1 },
  entryTitle: { fontWeight: '700', color: '#0F172A' },
  muted: { marginTop: 4, color: '#64748B', fontSize: 12 },
  viewBill: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#DBEAFE' },
  viewBillText: { color: '#1E3A8A', fontSize: 12, fontWeight: '800' },
  viewer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.94)' },
  viewerClose: { position: 'absolute', top: 50, right: 20, zIndex: 1, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.2)' },
  viewerCloseText: { color: '#FFF', fontWeight: '800' },
  fullImage: { width: '100%', height: '82%' },
  viewerMessage: { color: '#FFF', textAlign: 'center' },
});
