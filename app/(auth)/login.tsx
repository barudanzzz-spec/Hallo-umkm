import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { supabase } from "@/database/supabase/client";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function signIn() {
    if (!email.trim() || !password) return Alert.alert("Lengkapi data", "Email dan password wajib diisi.");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) return Alert.alert("Login gagal", error.message);
    // Auth state listener/navigation can be expanded as onboarding is implemented.
    Alert.alert("Berhasil", "Login berhasil. Lanjutkan pengembangan alur onboarding/dashboard.");
  }

  return (
    <View style={styles.container}>
      <View style={styles.brand}>
        <Text style={styles.logo}>HALLO<Text style={{ color: "#087F5B" }}> UMKM</Text></Text>
        <Text style={styles.subtitle}>Kelola usaha lebih mudah, dari satu aplikasi.</Text>
      </View>
      <Text style={styles.heading}>Selamat datang</Text>
      <Text style={styles.label}>Email</Text>
      <TextInput value={email} onChangeText={setEmail} placeholder="nama@email.com" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
      <Text style={styles.label}>Password</Text>
      <TextInput value={password} onChangeText={setPassword} placeholder="Masukkan password" secureTextEntry style={styles.input} />
      <Pressable onPress={signIn} disabled={loading} style={styles.button}>
        <Text style={styles.buttonText}>{loading ? "Memproses..." : "Masuk"}</Text>
      </Pressable>
      <Text style={styles.note}>Akun Supabase perlu dibuat terlebih dahulu. Registrasi dan reset password disiapkan pada tahap berikutnya.</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#F3F7F5" },
  brand: { marginBottom: 48 },
  logo: { fontSize: 30, fontWeight: "900", color: "#172B25", letterSpacing: -1 },
  subtitle: { color: "#63736C", marginTop: 8, fontSize: 14 },
  heading: { fontSize: 24, fontWeight: "800", color: "#172B25", marginBottom: 22 },
  label: { fontWeight: "700", color: "#172B25", marginBottom: 8, marginTop: 12 },
  input: { backgroundColor: "#FFFFFF", borderRadius: 12, borderWidth: 1, borderColor: "#DCE7E1", padding: 15, fontSize: 15 },
  button: { backgroundColor: "#087F5B", borderRadius: 12, padding: 16, alignItems: "center", marginTop: 24 },
  buttonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 16 },
  note: { color: "#75847D", fontSize: 12, lineHeight: 18, marginTop: 20 }
});
