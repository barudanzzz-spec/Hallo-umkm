import { ScrollView, StyleSheet, Text, View } from "react-native";

const stats = [
  ["Penjualan hari ini", "Rp0", "cash-outline"],
  ["Transaksi", "0", "receipt-outline"],
  ["Produk", "0", "cube-outline"],
  ["Stok menipis", "0", "alert-circle-outline"],
];

export default function Dashboard() {
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.greeting}>Halo, selamat datang 👋</Text>
      <Text style={styles.title}>Dashboard Usaha</Text>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Total penjualan hari ini</Text>
        <Text style={styles.amount}>Rp0</Text>
        <Text style={styles.heroHint}>Data akan tampil setelah usaha dan transaksi dibuat.</Text>
      </View>
      <View style={styles.grid}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.card}>
            <Text style={styles.cardLabel}>{label}</Text>
            <Text style={styles.cardValue}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.section}>Aktivitas terbaru</Text>
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Belum ada aktivitas</Text>
        <Text style={styles.emptyText}>Transaksi dan aktivitas usaha akan muncul di sini.</Text>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F3F7F5" },
  content: { padding: 20, paddingBottom: 35 },
  greeting: { color: "#63736C", fontSize: 14, marginTop: 8 },
  title: { color: "#172B25", fontSize: 25, fontWeight: "900", marginTop: 5, marginBottom: 20 },
  hero: { backgroundColor: "#087F5B", borderRadius: 18, padding: 20, marginBottom: 16 },
  heroLabel: { color: "#D8F4E8", fontSize: 13 },
  amount: { color: "#FFFFFF", fontSize: 30, fontWeight: "900", marginTop: 8 },
  heroHint: { color: "#D8F4E8", fontSize: 11, marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: { width: "48%", flexGrow: 1, backgroundColor: "#FFFFFF", borderRadius: 15, padding: 16, borderWidth: 1, borderColor: "#E5ECE8" },
  cardLabel: { color: "#718078", fontSize: 12 },
  cardValue: { color: "#172B25", fontSize: 22, fontWeight: "800", marginTop: 8 },
  section: { color: "#172B25", fontWeight: "800", fontSize: 17, marginTop: 26, marginBottom: 12 },
  empty: { backgroundColor: "#FFFFFF", borderRadius: 15, padding: 22, alignItems: "center" },
  emptyTitle: { fontWeight: "800", color: "#172B25" },
  emptyText: { color: "#718078", fontSize: 12, marginTop: 6, textAlign: "center" }
});
