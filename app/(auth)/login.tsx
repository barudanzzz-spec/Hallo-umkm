import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { GoogleSignin, isSuccessResponse, statusCodes } from "@react-native-google-signin/google-signin";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/database/supabase/client";

GoogleSignin.configure({
  webClientId:
    "794713045882-1meo1dgje6fflnsbpu35nvifqrfr7ijl.apps.googleusercontent.com",
});


export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("Retail");

  async function continueWithUser(currentUser: User) {
    const { data: existing, error } = await supabase
      .from("businesses")
      .select("id")
      .eq("owner_id", currentUser.id)
      .maybeSingle();

    if (error) throw error;

    if (existing) {
      router.replace("/(tabs)");
      return;
    }

    setUser(currentUser);
    setNeedsSetup(true);
  }

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (active && data.session?.user) {
          await continueWithUser(data.session.user);
        }
      } catch (error: any) {
        if (active) {
          Alert.alert(
            "Pemeriksaan akun gagal",
            error.message || "Silakan coba lagi."
          );
        }
      } finally {
        if (active) setChecking(false);
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  async function signInWithGoogle() {
    setLoading(true);

    try {
      await GoogleSignin.hasPlayServices();

      const response = await GoogleSignin.signIn();

      if (!isSuccessResponse(response)) {
        return;
      }

      const idToken = response.data.idToken;

      if (!idToken) {
        throw new Error("Google tidak memberikan ID Token.");
      }

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: "google",
        token: idToken,
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Data akun Google tidak ditemukan.");
      }

      await continueWithUser(data.user);
    } catch (error: any) {
      let message = error?.message || "Terjadi kesalahan saat login.";

      if (error?.code === statusCodes.IN_PROGRESS) {
        message = "Proses login Google sedang berjalan.";
      } else if (
        error?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE
      ) {
        message = "Google Play Services belum tersedia atau perlu diperbarui.";
      }

      Alert.alert("Login Google gagal", message);
    } finally {
      setLoading(false);
    }
  }

  async function createBusiness() {
    if (!businessName.trim() || !businessType.trim()) {
      Alert.alert("Data belum lengkap", "Isi nama dan jenis usaha.");
      return;
    }

    if (!user) {
      Alert.alert("Sesi tidak tersedia", "Silakan login Google kembali.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.from("businesses").insert({
        owner_id: user.id,
        name: businessName.trim(),
        business_type: businessType.trim(),
      });

      if (error) throw error;

      router.replace("/(tabs)");
    } catch (error: any) {
      Alert.alert(
        "Gagal membuat usaha",
        error.message || "Silakan coba lagi."
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#087F5B" />
        <Text style={styles.muted}>Memeriksa sesi akun...</Text>
      </View>
    );
  }

  return (
      <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brand}>
        <Text style={styles.logo}>
          HALLO<Text style={styles.green}> UMKM</Text>
        </Text>
        <Text style={styles.subtitle}>
          Kelola usaha lebih mudah, dari satu aplikasi.
        </Text>
      </View>

      {needsSetup ? (
        <>
          <Text style={styles.heading}>Siapkan usaha kamu</Text>
          <Text style={styles.description}>
            Akun Google berhasil terhubung. Lengkapi data usaha untuk mulai
            menggunakan HALLO UMKM.
          </Text>

          <Text style={styles.label}>Nama usaha</Text>
          <TextInput
            value={businessName}
            onChangeText={setBusinessName}
            placeholder="Contoh: Toko Berkah"
            style={styles.input}
          />

          <Text style={styles.label}>Jenis usaha</Text>
          <TextInput
            value={businessType}
            onChangeText={setBusinessType}
            placeholder="Contoh: Retail, Kuliner, Jasa"
            style={styles.input}
          />

          <Pressable
            onPress={createBusiness}
            disabled={loading}
            style={[styles.button, loading && styles.disabled]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Simpan dan Mulai</Text>
            )}
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.heading}>Selamat datang!</Text>
          <Text style={styles.description}>
            Masuk dengan akun Google untuk mengelola usaha kamu.
          </Text>

          <Pressable
            onPress={signInWithGoogle}
            disabled={loading}
            style={[styles.googleButton, loading && styles.disabled]}
          >
            {loading ? (
              <ActivityIndicator color="#087F5B" />
            ) : (
              <>
                <Text style={styles.googleIcon}>G</Text>
                <Text style={styles.googleText}>Lanjutkan dengan Google</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.note}>
            Akun Google kamu digunakan untuk mengamankan akses ke data usaha.
          </Text>
        </>
      )}
      </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F3F7F5",
  },
  scroll: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F3F7F5",
    gap: 12,
  },
  brand: {
    marginBottom: 38,
  },
  logo: {
    fontSize: 30,
    fontWeight: "900",
    color: "#172B25",
    letterSpacing: -1,
  },
  green: {
    color: "#087F5B",
  },
  subtitle: {
    color: "#63736C",
    marginTop: 8,
    fontSize: 14,
  },
  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#172B25",
    marginBottom: 10,
  },
  description: {
    color: "#63736C",
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 22,
  },
  label: {
    fontWeight: "700",
    color: "#172B25",
    marginBottom: 8,
    marginTop: 14,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    padding: 15,
    fontSize: 15,
  },
  button: {
    backgroundColor: "#087F5B",
    borderRadius: 12,
    padding: 17,
    alignItems: "center",
    marginTop: 25,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
  googleButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    padding: 16,
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  googleIcon: {
    fontSize: 21,
    fontWeight: "900",
    color: "#4285F4",
  },
  googleText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#172B25",
  },
  note: {
    color: "#75847D",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 22,
    textAlign: "center",
  },
  muted: {
    color: "#63736C",
  },
  disabled: {
    opacity: 0.6,
  },
});
