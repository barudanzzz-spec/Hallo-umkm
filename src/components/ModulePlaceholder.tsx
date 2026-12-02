import { StyleSheet, Text, View } from "react-native";

export function ModulePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      <View style={styles.box}>
        <Text style={styles.boxTitle}>Modul dalam tahap pengembangan</Text>
        <Text style={styles.boxText}>Struktur halaman sudah disiapkan. Logika bisnis dan koneksi database akan ditambahkan pada tahap implementasi modul.</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, padding: 22, backgroundColor: "#F3F7F5" },
  title: { fontSize: 25, fontWeight: "900", color: "#172B25", marginTop: 12 },
  description: { color: "#63736C", marginTop: 8, lineHeight: 21 },
  box: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 18, marginTop: 24, borderWidth: 1, borderColor: "#E5ECE8" },
  boxTitle: { color: "#087F5B", fontWeight: "800" },
  boxText: { color: "#63736C", lineHeight: 20, marginTop: 8, fontSize: 13 }
});
