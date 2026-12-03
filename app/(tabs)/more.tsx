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

type Sale = {
  id: string;
  invoice_number: string;
  subtotal: number;
  discount: number;
  total: number;
  status: string;
  created_at: string;
};

type SaleItem = {
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
};

type Payment = {
  method: string;
  amount: number;
  status: string;
};

const rupiah = (value: number) =>
  "Rp" + Math.round(value || 0).toLocaleString("id-ID");

const dateText = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function More() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadHistory = useCallback(async () => {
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

      const { data, error } = await supabase
        .from("sales")
        .select(
          "id,invoice_number,subtotal,discount,total,status,created_at"
        )
        .eq("business_id", business.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      setSales((data || []) as Sale[]);
    } catch (error: any) {
      Alert.alert("Gagal memuat riwayat", error.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function showDetail(sale: Sale) {
    if (selected === sale.id) {
      setSelected(null);
      return;
    }

    setSelected(sale.id);
    setDetailLoading(true);
    setSaleItems([]);
    setPayments([]);

    try {
      const [itemsResult, paymentsResult] = await Promise.all([
        supabase
          .from("sale_items")
          .select("product_name,quantity,unit_price,subtotal")
          .eq("sale_id", sale.id),
        supabase
          .from("payments")
          .select("method,amount,status")
          .eq("sale_id", sale.id),
      ]);

      if (itemsResult.error) throw itemsResult.error;
      if (paymentsResult.error) throw paymentsResult.error;

      setSaleItems((itemsResult.data || []) as SaleItem[]);
      setPayments((paymentsResult.data || []) as Payment[]);
    } catch (error: any) {
      Alert.alert("Gagal membuka detail", error.message || "Terjadi kesalahan.");
      setSelected(null);
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Riwayat Transaksi</Text>
      <Text style={styles.subtitle}>
        Maksimal 100 transaksi terbaru
      </Text>

      <Pressable style={styles.refresh} onPress={loadHistory}>
        <Text style={styles.refreshText}>Muat Ulang</Text>
      </Pressable>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#087F5B" />
          <Text style={styles.muted}>Memuat transaksi...</Text>
        </View>
      ) : sales.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Belum ada transaksi</Text>
          <Text style={styles.muted}>
            Transaksi yang berhasil disimpan akan muncul di sini.
          </Text>
        </View>
      ) : (
        sales.map((sale) => (
          <View key={sale.id} style={styles.saleCard}>
            <Pressable onPress={() => showDetail(sale)}>
              <View style={styles.saleHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.invoice}>{sale.invoice_number}</Text>
                  <Text style={styles.muted}>{dateText(sale.created_at)}</Text>
                </View>
                <Text style={styles.total}>{rupiah(Number(sale.total))}</Text>
              </View>

              <View style={styles.saleFooter}>
                <Text style={styles.status}>{sale.status.toUpperCase()}</Text>
                <Text style={styles.detailLink}>
                  {selected === sale.id ? "Tutup Detail" : "Lihat Detail"}
                </Text>
              </View>
            </Pressable>

            {selected === sale.id && (
              <View style={styles.detail}>
                <Text style={styles.detailTitle}>Rincian Barang</Text>

                {detailLoading ? (
                  <ActivityIndicator color="#087F5B" />
                ) : (
                  <>
                    {saleItems.map((item, index) => (
                      <View key={`${sale.id}-${index}`} style={styles.itemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName}>
                            {item.product_name}
                          </Text>
                          <Text style={styles.muted}>
                            {item.quantity} × {rupiah(Number(item.unit_price))}
                          </Text>
                        </View>
                        <Text style={styles.itemPrice}>
                          {rupiah(Number(item.subtotal))}
                        </Text>
                      </View>
                    ))}

                    <View style={styles.line} />
                    <View style={styles.totalRow}>
                      <Text style={styles.muted}>Subtotal</Text>
                      <Text style={styles.itemPrice}>
                        {rupiah(Number(sale.subtotal))}
                      </Text>
                    </View>
                    <View style={styles.totalRow}>
                      <Text style={styles.muted}>Diskon</Text>
                      <Text style={styles.itemPrice}>
                        {rupiah(Number(sale.discount))}
                      </Text>
                    </View>
                    <View style={styles.totalRow}>
                      <Text style={styles.detailTitle}>Total</Text>
                      <Text style={styles.total}>
                        {rupiah(Number(sale.total))}
                      </Text>
                    </View>

                    <Text style={styles.detailTitle}>Pembayaran</Text>
                    {payments.length === 0 ? (
                      <Text style={styles.muted}>Data pembayaran tidak ditemukan.</Text>
                    ) : (
                      payments.map((payment, index) => (
                        <View key={index} style={styles.totalRow}>
                          <Text style={styles.muted}>
                            {payment.method.toUpperCase()} · {payment.status}
                          </Text>
                          <Text style={styles.itemPrice}>
                            {rupiah(Number(payment.amount))}
                          </Text>
                        </View>
                      ))
                    )}
                  </>
                )}
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F3F7F5" },
  content: { padding: 18, paddingBottom: 40 },
  title: { color: "#172B25", fontSize: 25, fontWeight: "900" },
  subtitle: { color: "#718078", marginTop: 5 },
  refresh: {
    backgroundColor: "#087F5B",
    padding: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 16,
    marginBottom: 8,
  },
  refreshText: { color: "#FFFFFF", fontWeight: "900" },
  loading: { padding: 40, alignItems: "center", gap: 12 },
  muted: { color: "#718078", fontSize: 12, marginTop: 4 },
  empty: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 12,
  },
  emptyTitle: { color: "#172B25", fontWeight: "900" },
  saleCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 15,
    marginTop: 11,
  },
  saleHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  invoice: { color: "#172B25", fontWeight: "900", fontSize: 14 },
  total: { color: "#087F5B", fontWeight: "900", fontSize: 15 },
  saleFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 13,
    paddingTop: 11,
    borderTopWidth: 1,
    borderColor: "#E5ECE8",
  },
  status: { color: "#087F5B", fontSize: 11, fontWeight: "900" },
  detailLink: { color: "#087F5B", fontWeight: "800", fontSize: 12 },
  detail: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: "#E5ECE8",
  },
  detailTitle: {
    color: "#172B25",
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 10,
    marginTop: 8,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
  },
  itemName: { color: "#172B25", fontWeight: "700" },
  itemPrice: { color: "#172B25", fontWeight: "800" },
  line: { height: 1, backgroundColor: "#E5ECE8", marginVertical: 8 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 5,
  },
});
