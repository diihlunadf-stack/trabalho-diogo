import { StyleSheet } from 'react-native';

// Alto contraste, fontes grandes e alvos de toque >= 60 dp.
export const colors = {
  text: '#1A1A1A',
  bg: '#FFFFFF',
  primary: '#064E3B',
  primaryText: '#FFFFFF',
  mint: '#00E676',
  card: '#F3F4F6',
  danger: '#B00020',
  border: '#555555',
  soft: '#E8F5E9',
};

export const s = StyleSheet.create({
  hero: { backgroundColor: '#064E3B', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28 },
  search: {
    minHeight: 60, borderRadius: 18, backgroundColor: '#D1E7DD', paddingHorizontal: 18,
    fontSize: 22, color: '#1A1A1A',
  },
  sheet: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    marginTop: -18, padding: 16,
  },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 8 },
  catTile: {
    width: '31%', minHeight: 110, backgroundColor: '#F3F4F6', borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', padding: 8, marginBottom: 10,
  },
  catTileActive: { backgroundColor: '#064E3B' },
  catEmoji: { fontSize: 38 },
  catLabel: { fontSize: 17, fontWeight: '800', color: '#1A1A1A', textAlign: 'center', marginTop: 4 },
  banner: { backgroundColor: '#064E3B', borderRadius: 24, padding: 18, marginVertical: 12 },
  bannerTag: {
    alignSelf: 'flex-start', backgroundColor: '#00E676', color: '#043927', fontWeight: '900',
    fontSize: 16, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, overflow: 'hidden',
  },
  bannerText: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', marginTop: 10 },
  bannerSub: { color: '#A7F3D0', fontSize: 20, marginTop: 4 },
  productCard: { backgroundColor: '#F3F4F6', borderRadius: 24, padding: 14, marginBottom: 14 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  productThumb: {
    width: 80, height: 80, borderRadius: 16, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  title: { fontSize: 30, fontWeight: '800', color: colors.text, marginBottom: 12 },
  text: { fontSize: 22, color: colors.text },
  bold: { fontWeight: '800' },
  price: { fontSize: 26, fontWeight: '800', color: colors.primary },
  card: { borderWidth: 2, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 14 },
  button: {
    minHeight: 64, borderRadius: 14, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 10,
  },
  buttonText: { fontSize: 24, fontWeight: '800', color: colors.primaryText, textAlign: 'center' },
  buttonOutline: { backgroundColor: colors.bg, borderWidth: 3, borderColor: colors.primary },
  buttonOutlineText: { color: colors.primary },
  buttonDisabled: { opacity: 0.4 },
  input: {
    minHeight: 60, borderWidth: 2, borderColor: colors.border, borderRadius: 12,
    paddingHorizontal: 14, fontSize: 22, color: colors.text, marginBottom: 6,
  },
  label: { fontSize: 22, fontWeight: '700', color: colors.text, marginTop: 10, marginBottom: 6 },
  error: { fontSize: 20, color: colors.danger, fontWeight: '700', marginBottom: 6 },
  tabBar: { flexDirection: 'row', borderTopWidth: 2, borderTopColor: colors.border, backgroundColor: colors.bg },
  tab: { flex: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', padding: 6 },
  tabActive: { backgroundColor: colors.primary },
  tabText: { fontSize: 20, fontWeight: '800', color: colors.primary, textAlign: 'center' },
  tabTextActive: { color: colors.primaryText },
  header: { backgroundColor: colors.primary, padding: 16 },
  headerText: { color: colors.primaryText, fontSize: 26, fontWeight: '800' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  qtyBtn: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  qtyBtnText: { color: colors.primaryText, fontSize: 36, fontWeight: '800' },
  qtyNumber: { fontSize: 30, fontWeight: '800', minWidth: 50, textAlign: 'center', color: colors.text },
  code: { fontSize: 80, fontWeight: '900', letterSpacing: 14, textAlign: 'center', color: colors.primary },
  step: { fontSize: 22, paddingVertical: 8, color: colors.text },
});
