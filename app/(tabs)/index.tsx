import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "@/database/supabase/client";

type Business = {
  id: string;
  name: string;
  business_type: string;
};

type Sale = {
  id: string;
  invoice_number: string;
  total: number;
  status: string;
  created_at: string;
};

const rupiah = (value: number) =>
  "Rp" + Math.round(value || 0).toLocaleString("id-ID");

function StatCard({
  title,
  value,
  icon,
  color,
  background,
}: {
  title: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  background: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: background }]}>
        <Ionicons name={icon} size={21} color={color} />
      </View>
      <Text style={styles.statLabel}>{title}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statValue}>
        {value}
      </Text>
    </View>
  );
}

export default function Dashboard() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [email, setEmail] = useState("");
  const [todayRevenue, setTodayRevenue] = useState(0);
  const [todayTransactions, setTodayTransactions] = useState(0);
  const [productCount, setProductCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!auth.user) {
        router.replace("/(auth)/login");
        return;
      }

      setEmail(auth.user.email || "");

      const { data: businessData, error: businessError } =
        await supabase
          .from("businesses")
          .select("id,name,business_type")
          .eq("owner_id", auth.user.id)
          .maybeSingle();

      if (businessError) throw businessError;

      if (!businessData) {
        setBusiness(null);
        Alert.alert(
          "Usaha belum tersedia",
          "Data usaha belum ditemukan pada akun ini."
        );
        return;
      }

      setBusiness(businessData as Business);

      const now = new Date();
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);

      const tomorrow = new Date(start);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const [salesResult, productsResult, recentResult] =
        await Promise.all([
          supabase
            .from("sales")
            .select("id,total")
            .eq("business_id", businessData.id)
            .eq("status", "completed")
            .gte("created_at", start.toISOString())
            .lt("created_at", tomorrow.toISOString())
            .limit(1000),

          supabase
            .from("products")
            .select("id,stock_quantity,min_stock")
            .eq("business_id", businessData.id)
            .eq("is_active", true)
            .limit(2000),

          supabase
            .from("sales")
            .select("id,invoice_number,total,status,created_at")
            .eq("business_id", businessData.id)
            .order("created_at", { ascending: false })
            .limit(5),
        ]);

      if (salesResult.error) throw salesResult.error;
      if (productsResult.error) throw productsResult.error;
      if (recentResult.error) throw recentResult.error;

      const todaySales = salesResult.data || [];
      const products = productsResult.data || [];

      setTodayTransactions(todaySales.length);
      setTodayRevenue(
        todaySales.reduce(
          (sum, sale) => sum + Number(sale.total || 0),
          0
        )
      );

      setProductCount(products.length);
      setLowStockCount(
        products.filter(
          (product) =>
            Number(product.stock_quantity) <= Number(product.min_stock)
        ).length
      );

      setRecentSales((recentResult.data || []) as Sale[]);
    } catch (error: any) {
      Alert.alert(
        "Gagal memuat dashboard",
        error.message || "Terjadi kesalahan."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function refreshDashboard() {
    setRefreshing(true);
    await loadDashboard();
  }

  async function signOut() {
    Alert.alert(
      "Keluar akun",
      "Yakin ingin keluar dari akun?",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Keluar",
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase.auth.signOut();

            if (error) {
              Alert.alert("Logout gagal", error.message);
              return;
            }

            router.replace("/(auth)/login");
          },
        },
      ]
    );
  }

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#087F5B" />
        <Text style={styles.loadingText}>
          Menyiapkan dashboard...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshDashboard}
          tintColor="#087F5B"
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logo}>
            <Ionicons name="storefront" size={23} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.brand}>HALLO UMKM</Text>
            <Text style={styles.brandSubtitle}>Business Management</Text>
          </View>
        </View>

        <Pressable
          onPress={refreshDashboard}
          disabled={refreshing}
          style={styles.refreshButton}
        >
          {refreshing ? (
            <ActivityIndicator color="#087F5B" />
          ) : (
            <Ionicons name="refresh-outline" size={22} color="#172B25" />
          )}
        </Pressable>
      </View>

      <View style={styles.welcome}>
        <View>
          <Text style={styles.greeting}>Selamat datang kembali 👋</Text>
          <Text style={styles.heading}>Dashboard</Text>
        </View>
        <View style={styles.onlineBadge}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlineText}>Aktif</Text>
        </View>
      </View>

      <LinearGradient
        colors={["#087F5B", "#056747", "#034C3D"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.revenueCard}
      >
        <View style={styles.revenueTop}>
          <View>
            <Text style={styles.revenueLabel}>TOTAL OMZET HARI INI</Text>
            <Text style={styles.revenueCaption}>Penjualan hari ini</Text>
          </View>
          <View style={styles.revenueIcon}>
            <Ionicons name="wallet-outline" size={24} color="#FFFFFF" />
          </View>
        </View>

        <Text style={styles.revenueValue}>{rupiah(todayRevenue)}</Text>

        <View style={styles.revenueBottom}>
          <View style={styles.revenueInfo}>
            <Ionicons name="receipt-outline" size={15} color="#D9F5E9" />
            <Text style={styles.revenueInfoText}>
              {todayTransactions} transaksi
            </Text>
          </View>
          <Text style={styles.revenueToday}>HARI INI</Text>
        </View>
      </LinearGradient>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Ringkasan usaha</Text>
        <Text style={styles.sectionSubtitle}>Statistik hari ini</Text>
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          title="Transaksi"
          value={String(todayTransactions)}
          icon="receipt-outline"
          color="#2475D0"
          background="#E8F1FD"
        />
        <StatCard
          title="Produk aktif"
          value={String(productCount)}
          icon="cube-outline"
          color="#8B5CC7"
          background="#F1EAFB"
        />
        <StatCard
          title="Stok menipis"
          value={String(lowStockCount)}
          icon="alert-circle-outline"
          color="#D98B18"
          background="#FFF3DC"
        />
        <StatCard
          title="Omzet"
          value={rupiah(todayRevenue)}
          icon="trending-up-outline"
          color="#087F5B"
          background="#E2F5EC"
        />
      </View>

      <View style={styles.businessCard}>
        <View style={styles.businessIcon}>
          <Ionicons name="business-outline" size={22} color="#087F5B" />
        </View>

        <View style={styles.businessInfo}>
          <Text style={styles.businessCaption}>USAHA ANDA</Text>
          <Text style={styles.businessName}>
            {business?.name || "Belum ada usaha"}
          </Text>
          <Text style={styles.businessType}>
            {business?.business_type || "Jenis usaha belum diatur"}
          </Text>
        </View>

        <Ionicons name="checkmark-circle" size={21} color="#087F5B" />
      </View>

      <View style={styles.quickHeader}>
        <Text style={styles.sectionTitle}>Akses cepat</Text>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.cashierButton,
          pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        ]}
        onPress={() => router.push("/(tabs)/cashier")}
      >
        <View style={styles.cashierIcon}>
          <Ionicons name="cart" size={25} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cashierTitle}>Mulai transaksi</Text>
          <Text style={styles.cashierSubtitle}>
            Buka kasir dan layani pelanggan
          </Text>
        </View>
        <Ionicons name="arrow-forward-circle" size={27} color="#FFFFFF" />
      </Pressable>

      <View style={styles.recentHeader}>
        <View>
          <Text style={styles.sectionTitle}>Transaksi terbaru</Text>
          <Text style={styles.sectionSubtitle}>
            Aktivitas penjualan terakhir
          </Text>
        </View>
        <Pressable onPress={() => router.push("/(tabs)/more")}>
          <Text style={styles.seeAll}>Lihat semua</Text>
        </Pressable>
      </View>

      <View style={styles.recentCard}>
        {recentSales.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="receipt-outline"
                size={28}
                color="#8B9991"
              />
            </View>
            <Text style={styles.emptyTitle}>Belum ada transaksi</Text>
            <Text style={styles.emptyText}>
              Transaksi yang berhasil disimpan akan muncul di sini.
            </Text>
          </View>
        ) : (
          recentSales.map((sale, index) => (
            <View
              key={sale.id}
              style={[
                styles.saleRow,
                index !== 0 && styles.saleBorder,
              ]}
            >
              <View style={styles.saleIcon}>
                <Ionicons
                  name="receipt-outline"
                  size={19}
                  color="#087F5B"
                />
              </View>

              <View style={styles.saleDetails}>
                <Text style={styles.invoice}>
                  {sale.invoice_number}
                </Text>
                <Text style={styles.saleDate}>
                  {new Date(sale.created_at).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </Text>
                <Text style={styles.saleStatus}>
                  {sale.status.toUpperCase()}
                </Text>
              </View>

              <Text style={styles.saleTotal}>
                {rupiah(Number(sale.total))}
              </Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.accountCard}>
        <View style={styles.accountIcon}>
          <Ionicons name="person-circle-outline" size={25} color="#087F5B" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.accountTitle}>Akun pemilik</Text>
          <Text style={styles.accountEmail}>{email || "-"}</Text>
        </View>
        <Pressable onPress={signOut} style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={20} color="#D64545" />
        </Pressable>
      </View>

      <Text style={styles.footer}>
        HALLO UMKM • Kelola usaha lebih mudah
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F6F8F6",
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 120,
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F6F8F6",
  },
  loadingText: {
    marginTop: 12,
    color: "#7B8982",
    fontSize: 13,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: "#087F5B",
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    color: "#172B25",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  brandSubtitle: {
    color: "#7B8982",
    fontSize: 10,
    marginTop: 3,
  },
  refreshButton: {
    width: 42,
    height: 42,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E4EAE6",
  },
  welcome: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 27,
    marginBottom: 18,
  },
  greeting: {
    color: "#7B8982",
    fontSize: 12,
  },
  heading: {
    color: "#172B25",
    fontSize: 27,
    fontWeight: "900",
    marginTop: 4,
    letterSpacing: -0.5,
  },
  onlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E8F4EF",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: "#087F5B",
  },
  onlineText: {
    fontSize: 10,
    color: "#087F5B",
    fontWeight: "800",
  },
  revenueCard: {
    borderRadius: 16,
    padding: 20,
    overflow: "hidden",
    backgroundColor: "#087F5B",
  },
  revenueTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  revenueLabel: {
    color: "#D8F4E8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  revenueCaption: {
    color: "#BCE5D3",
    fontSize: 11,
    marginTop: 5,
  },
  revenueIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  revenueValue: {
    color: "#FFFFFF",
    fontSize: 29,
    fontWeight: "900",
    marginTop: 23,
    letterSpacing: -0.5,
  },
  revenueBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 19,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.2)",
  },
  revenueInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  revenueInfoText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  revenueToday: {
    color: "#D8F4E8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  sectionHeader: {
    marginTop: 27,
    marginBottom: 13,
  },
  sectionTitle: {
    color: "#172B25",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    color: "#84918A",
    fontSize: 11,
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  statCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E4EAE6",
  },
  statIcon: {
    width: 35,
    height: 35,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  statLabel: {
    color: "#7B8982",
    fontSize: 11,
    fontWeight: "600",
  },
  statValue: {
    color: "#172B25",
    fontSize: 19,
    fontWeight: "800",
    marginTop: 6,
  },
  businessCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 15,
    marginTop: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#E4EAE6",
  },
  businessIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: "#E8F4EF",
    alignItems: "center",
    justifyContent: "center",
  },
  businessInfo: {
    flex: 1,
  },
  businessCaption: {
    color: "#84918A",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  businessName: {
    color: "#172B25",
    fontSize: 14,
    fontWeight: "800",
    marginTop: 4,
  },
  businessType: {
    color: "#84918A",
    fontSize: 11,
    marginTop: 3,
  },
  quickHeader: {
    marginTop: 26,
    marginBottom: 12,
  },
  cashierButton: {
    backgroundColor: "#172B25",
    borderRadius: 14,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cashierIcon: {
    width: 43,
    height: 43,
    backgroundColor: "#087F5B",
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  cashierTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  cashierSubtitle: {
    color: "#B5C8BE",
    fontSize: 10,
    marginTop: 5,
  },
  recentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 27,
    marginBottom: 12,
  },
  seeAll: {
    color: "#087F5B",
    fontSize: 11,
    fontWeight: "800",
  },
  recentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#E4EAE6",
  },
  empty: {
    alignItems: "center",
    paddingVertical: 26,
  },
  emptyIcon: {
    width: 49,
    height: 49,
    borderRadius: 13,
    backgroundColor: "#F1F5F2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  emptyTitle: {
    color: "#172B25",
    fontWeight: "800",
    fontSize: 13,
  },
  emptyText: {
    color: "#84918A",
    fontSize: 11,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 17,
  },
  saleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 11,
  },
  saleBorder: {
    borderTopWidth: 1,
    borderColor: "#EDF1EE",
  },
  saleIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#E8F4EF",
    alignItems: "center",
    justifyContent: "center",
  },
  saleDetails: {
    flex: 1,
  },
  invoice: {
    color: "#172B25",
    fontSize: 12,
    fontWeight: "800",
  },
  saleDate: {
    color: "#84918A",
    fontSize: 10,
    marginTop: 4,
  },
  saleStatus: {
    color: "#087F5B",
    fontSize: 9,
    fontWeight: "800",
    marginTop: 4,
  },
  saleTotal: {
    color: "#087F5B",
    fontSize: 12,
    fontWeight: "800",
  },
  accountCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: 19,
    borderWidth: 1,
    borderColor: "#E4EAE6",
  },
  accountIcon: {
    width: 39,
    height: 39,
    borderRadius: 11,
    backgroundColor: "#E8F4EF",
    alignItems: "center",
    justifyContent: "center",
  },
  accountTitle: {
    color: "#172B25",
    fontSize: 12,
    fontWeight: "800",
  },
  accountEmail: {
    color: "#84918A",
    fontSize: 10,
    marginTop: 4,
  },
  logoutButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#FCEEEE",
    alignItems: "center",
    justifyContent: "center",
  },
  footer: {
    textAlign: "center",
    color: "#9AA69F",
    fontSize: 10,
    marginTop: 22,
  },
});
