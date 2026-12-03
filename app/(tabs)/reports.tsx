import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { supabase } from "@/database/supabase/client";

type Period = "7" | "30" | "all";

type Sale = {
  id: string;
  subtotal: number;
  discount: number;
  total: number;
  created_at: string;
};

type SaleItem = {
  sale_id: string;
  product_name: string;
  quantity: number;
  subtotal: number;
  cost_price: number;
};

const rupiah = (value: number) =>
  "Rp" + Math.round(value || 0).toLocaleString("id-ID");

export default function Reports() {
  const [period, setPeriod] = useState<Period>("7");
  const [loading, setLoading] = useState(true);
  const [sales, setSales] = useState<Sale[]>([]);
  const [items, setItems] = useState<SaleItem[]>([]);

  const loadReport = useCallback(async () => {
    setLoading(true);

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;
      if (!auth.user) throw new Error("Silakan login terlebih dahulu.");

      const { data: business, error: businessError } = await supabase
        .from("businesses")
        .select("id")
        .eq("owner_id", auth.user.id)
        .maybeSingle();

      if (businessError) throw businessError;
      if (!business) throw new Error("Data usaha tidak ditemukan.");

      let query = supabase
        .from("sales")
        .select("id,subtotal,discount,total,created_at")
        .eq("business_id", business.id)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (period !== "all") {
        const date = new Date();
        date.setDate(date.getDate() - Number(period));
        query = query.gte("created_at", date.toISOString());
      }

      const { data: saleData, error: saleError } = await query;
      if (saleError) throw saleError;

      const saleRows = (saleData || []) as Sale[];
      setSales(saleRows);

      if (saleRows.length === 0) {
        setItems([]);
        return;
      }

      const saleIds = saleRows.map((sale) => sale.id);

      const { data: itemData, error: itemError } = await supabase
        .from("sale_items")
        .select("sale_id,product_name,quantity,subtotal,cost_price")
        .in("sale_id", saleIds);

      if (itemError) throw itemError;
      setItems((itemData || []) as SaleItem[]);
    } catch (error: any) {
      Alert.alert("Gagal memuat laporan", error.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const omzet = sales.reduce((sum, sale) => sum + Number(sale.total), 0);
  const totalDiskon = sales.reduce(
    (sum, sale) => sum + Number(sale.discount),
    0
  );

  const modalBarang = items.reduce(
    (sum, item) => sum + Number(item.cost_price) * Number(item.quantity),
    0
  );

  const labaKotor = Math.max(
    0,
    items.reduce((sum, item) => sum + Number(item.subtotal), 0)
      - modalBarang
      - totalDiskon
  );

  const productMap = new Map<
    string,
    { name: string; quantity: number; revenue: number }
  >();

  items.forEach((item) => {
    const current = productMap.get(item.product_name) || {
      name: item.product_name,
      quantity: 0,
      revenue: 0,
    };

    current.quantity += Number(item.quantity);
    current.revenue += Number(item.subtotal);
    productMap.set(item.product_name, current);
  });

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Laporan Usaha</Text>
      <Text style={styles.subtitle}>
        Ringkasan penjualan dan performa usaha
      </Text>

      <View style={styles.periods}>
        {[
          ["7", "7 Hari"],
          ["30", "30 Hari"],
          ["all", "Semua"],
        ].map(([value, label]) => (
          <Pressable
            key={value}
            onPress={() => setPeriod(value as Period)}
            style={[
              styles.periodButton,
              period === value && styles.periodActive,
            ]}
          >
            <Text
              style={[
                styles.periodText,
                period === value && styles.periodTextActive,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#087F5B" />
          <Text style={styles.muted}>Menghitung laporan...</Text>
        </View>
      ) : (
        <>
          <View style={styles.mainCard}>
            <Text style={styles.cardLabel}>Total Omzet</Text>
            <Text style={styles.omzet}>{rupiah(omzet)}</Text>
            <Text style={styles.cardHint}>
              {sales.length} transaksi berhasil
            </Text>
          </View>

          <View style={styles.grid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Estimasi Laba Kotor</Text>
              <Text style={styles.statValue}>{rupiah(labaKotor)}</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Diskon</Text>
              <Text style={styles.statValue}>{rupiah(totalDiskon)}</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Jumlah Transaksi</Text>
              <Text style={styles.statValue}>{sales.length}</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Rata-rata Transaksi</Text>
              <Text style={styles.statValue}>
                {rupiah(sales.length ? omzet / sales.length : 0)}
              </Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Produk Terlaris</Text>

            {topProducts.length === 0 ? (
              <Text style={styles.muted}>Belum ada data penjualan.</Text>
            ) : (
              topProducts.map((product, index) => (
                <View key={product.name} style={styles.productRow}>
                  <View style={styles.rank}>
                    <Text style={styles.rankText}>{index + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.muted}>
                      Terjual {product.quantity}
                    </Text>
                  </View>
                  <Text style={styles.productRevenue}>
                    {rupiah(product.revenue)}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Penjualan Terbaru</Text>

            {sales.slice(0, 5).map((sale) => (
              <View key={sale.id} style={styles.saleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName}>
                    {new Date(sale.created_at).toLocaleDateString("id-ID")}
                  </Text>
                  <Text style={styles.muted}>
                    Diskon {rupiah(Number(sale.discount))}
                  </Text>
                </View>
                <Text style={styles.productRevenue}>
                  {rupiah(Number(sale.total))}
                </Text>
              </View>
            ))}
          </View>

          <Pressable style={styles.refresh} onPress={loadReport}>
            <Text style={styles.refreshText}>Muat Ulang Laporan</Text>
          </Pressable>

          <Text style={styles.note}>
            Catatan: estimasi laba kotor dihitung dari penjualan barang
            dikurangi modal barang dan diskon. Belum termasuk biaya operasional.
            Data dibatasi maksimal 1.000 transaksi.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F3F7F5" },
  content: { padding: 18, paddingBottom: 40 },
  title: { fontSize: 25, fontWeight: "900", color: "#172B25" },
  subtitle: { color: "#718078", marginTop: 5, marginBottom: 18 },
  periods: { flexDirection: "row", gap: 8, marginBottom: 18 },
  periodButton: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
  },
  periodActive: { backgroundColor: "#087F5B" },
  periodText: { color: "#52645B", fontWeight: "800" },
  periodTextActive: { color: "#FFFFFF" },
  loading: { padding: 45, alignItems: "center", gap: 12 },
  muted: { color: "#718078", fontSize: 12, marginTop: 4 },
  mainCard: {
    backgroundColor: "#087F5B",
    padding: 20,
    borderRadius: 16,
  },
  cardLabel: { color: "#D8F3E7", fontWeight: "700" },
  omzet: { color: "#FFFFFF", fontSize: 27, fontWeight: "900", marginTop: 8 },
  cardHint: { color: "#D8F3E7", marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  statCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 13,
  },
  statLabel: { color: "#718078", fontSize: 12, fontWeight: "700" },
  statValue: { color: "#172B25", fontSize: 16, fontWeight: "900", marginTop: 8 },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginTop: 16,
  },
  sectionTitle: {
    color: "#172B25",
    fontWeight: "900",
    fontSize: 16,
    marginBottom: 12,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: "#EDF1EE",
  },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "#E7F4ED",
    alignItems: "center",
    justifyContent: "center",
  },
  rankText: { color: "#087F5B", fontWeight: "900" },
  productName: { color: "#172B25", fontWeight: "800" },
  productRevenue: { color: "#087F5B", fontWeight: "900" },
  saleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderTopWidth: 1,
    borderColor: "#EDF1EE",
  },
  refresh: {
    backgroundColor: "#087F5B",
    padding: 15,
    borderRadius: 11,
    alignItems: "center",
    marginTop: 18,
  },
  refreshText: { color: "#FFFFFF", fontWeight: "900" },
  note: { color: "#718078", fontSize: 11, marginTop: 14, lineHeight: 17 },
});
