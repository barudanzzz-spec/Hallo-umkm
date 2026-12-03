import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "@/database/supabase/client";
import { useAppStore } from "@/stores/app.store";
import type { Product } from "@/types/database";

type CartItem = {
  product: Product;
  quantity: number;
};

const rupiah = (value: number) =>
  "Rp" + Math.max(0, Number(value || 0)).toLocaleString("id-ID");

function makeTransactionId() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });
}

export default function Cashier() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [discountText, setDiscountText] = useState("0");
  const [paidText, setPaidText] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const pendingTransaction = useRef<{
    fingerprint: string;
    id: string;
  } | null>(null);

  const setActiveBusinessId = useAppStore(
    (state) => state.setActiveBusinessId
  );

  const loadProducts = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from("products")
      .select(
        "id,business_id,name,sku,cost_price,selling_price,stock_quantity,min_stock,unit,is_active"
      )
      .eq("business_id", id)
      .eq("is_active", true)
      .order("name");

    if (error) throw error;
    setProducts((data || []) as Product[]);
  }, []);

  const initialize = useCallback(async () => {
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
      if (!business) throw new Error("Data usaha belum ditemukan.");

      setBusinessId(business.id);
      setActiveBusinessId(business.id);
      await loadProducts(business.id);
    } catch (error: any) {
      Alert.alert("Gagal membuka kasir", error.message);
    } finally {
      setLoading(false);
    }
  }, [loadProducts, setActiveBusinessId]);

  useEffect(() => {
    initialize();
  }, [initialize]);

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return products;

    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(keyword) ||
        (product.sku || "").toLowerCase().includes(keyword)
    );
  }, [products, search]);

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum + Math.round(item.product.selling_price * item.quantity),
        0
      ),
    [cart]
  );

  const discount = Math.max(0, Math.floor(Number(discountText) || 0));
  const total = Math.max(0, subtotal - discount);
  const paid =
    paidText.trim() === ""
      ? total
      : Math.max(0, Math.floor(Number(paidText) || 0));
  const change = Math.max(0, paid - total);

  function addToCart(product: Product) {
    if (Number(product.stock_quantity) <= 0) {
      Alert.alert("Stok kosong", `${product.name} tidak tersedia.`);
      return;
    }

    setCart((current) => {
      const found = current.find(
        (item) => item.product.id === product.id
      );

      if (found) {
        if (
          found.quantity + 1 >
          Number(product.stock_quantity)
        ) {
          Alert.alert(
            "Stok tidak cukup",
            `Stok tersedia ${product.stock_quantity}.`
          );
          return current;
        }

        return current.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...current, { product, quantity: 1 }];
    });
  }

  function changeQuantity(productId: string, amount: number) {
    setCart((current) =>
      current
        .map((item) => {
          if (item.product.id !== productId) return item;

          const next = item.quantity + amount;

          if (next > Number(item.product.stock_quantity)) {
            Alert.alert(
              "Stok tidak cukup",
              "Jumlah melebihi stok tersedia."
            );
            return item;
          }

          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function removeItem(productId: string) {
    setCart((current) =>
      current.filter((item) => item.product.id !== productId)
    );
  }

  async function checkout() {
    if (!businessId) {
      Alert.alert("Usaha belum tersedia", "Muat ulang halaman kasir.");
      return;
    }

    if (cart.length === 0) {
      Alert.alert("Keranjang kosong", "Tambahkan produk terlebih dahulu.");
      return;
    }

    if (!Number.isFinite(discount) || discount > subtotal) {
      Alert.alert(
        "Diskon tidak valid",
        "Diskon tidak boleh melebihi subtotal."
      );
      return;
    }

    if (!Number.isFinite(paid) || paid < total) {
      Alert.alert(
        "Pembayaran kurang",
        "Nominal pembayaran belum mencukupi."
      );
      return;
    }

    setSaving(true);

    try {
      const items = cart.map((item) => ({
        product_id: item.product.id,
        quantity: item.quantity,
      }));

      const fingerprint = JSON.stringify({
        businessId,
        items,
        paymentMethod,
        paid,
        discount,
      });

      if (
        !pendingTransaction.current ||
        pendingTransaction.current.fingerprint !== fingerprint
      ) {
        pendingTransaction.current = {
          fingerprint,
          id: makeTransactionId(),
        };
      }

      const { data, error } = await supabase.rpc("checkout_sale", {
        p_business_id: businessId,
        p_client_tx_id: pendingTransaction.current.id,
        p_items: items,
        p_payment_method: paymentMethod,
        p_paid_amount: paid,
        p_discount: discount,
        p_branch_id: null,
        p_customer_id: null,
      });

      if (error) throw error;

      const result = data as {
        success?: boolean;
        duplicate?: boolean;
        invoice_number?: string;
        total?: number;
        change?: number;
      };

      if (!result?.success) {
        throw new Error("Transaksi belum berhasil disimpan.");
      }

      pendingTransaction.current = null;
      setCart([]);
      setDiscountText("0");
      setPaidText("");

      await loadProducts(businessId);

      Alert.alert(
        "Transaksi berhasil",
        `Invoice: ${result.invoice_number || "-"}\nTotal: ${rupiah(
          Number(result.total || total)
        )}\nKembalian: ${rupiah(Number(result.change || 0))}`
      );
    } catch (error: any) {
      Alert.alert(
        "Checkout gagal",
        error.message || "Terjadi kesalahan."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#087F5B" />
        <Text style={styles.muted}>Menyiapkan kasir...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>HALLO UMKM POS</Text>
          <Text style={styles.title}>Kasir</Text>
          <Text style={styles.subtitle}>
            Kelola transaksi dengan mudah
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Ionicons name="cart-outline" size={25} color="#087F5B" />
        </View>
      </View>

      <LinearGradient
        colors={["#087F5B", "#045C45"]}
        style={styles.miniCard}
      >
        <View style={styles.miniTop}>
          <View>
            <Text style={styles.miniLabel}>TOTAL KERANJANG</Text>
            <Text style={styles.miniTotal}>{rupiah(total)}</Text>
          </View>
          <View style={styles.miniIcon}>
            <Ionicons name="bag-handle-outline" size={24} color="#FFFFFF" />
          </View>
        </View>

        <View style={styles.miniBottom}>
          <Ionicons name="cube-outline" size={15} color="#D8F4E8" />
          <Text style={styles.miniCaption}>
            {cart.reduce((sum, item) => sum + item.quantity, 0)} item
            {" • "}
            {cart.length} jenis produk
          </Text>
        </View>
      </LinearGradient>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.section}>Pilih produk</Text>
          <Text style={styles.sectionHint}>
            Cari produk yang ingin dijual
          </Text>
        </View>
        <Text style={styles.countBadge}>{products.length} produk</Text>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={20} color="#89958E" />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Cari nama produk atau SKU..."
          placeholderTextColor="#9AA69F"
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={19} color="#89958E" />
          </Pressable>
        )}
      </View>

      {filteredProducts.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="cube-outline" size={32} color="#9AA69F" />
          <Text style={styles.emptyTitle}>Produk tidak ditemukan</Text>
          <Text style={styles.muted}>
            Tambahkan produk melalui menu Produk.
          </Text>
        </View>
      ) : (
        filteredProducts.map((product) => {
          const lowStock =
            Number(product.stock_quantity) <=
            Number(product.min_stock);

          const outOfStock = Number(product.stock_quantity) <= 0;

          return (
            <View key={product.id} style={styles.productCard}>
              <View style={styles.productIcon}>
                <Ionicons
                  name="cube-outline"
                  size={23}
                  color={outOfStock ? "#A0AAA4" : "#087F5B"}
                />
              </View>

              <View style={styles.productInfo}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productSku}>
                  {product.sku || "Tanpa SKU"}
                </Text>
                <Text style={styles.price}>
                  {rupiah(product.selling_price)}
                </Text>
                <Text
                  style={[
                    styles.stockText,
                    lowStock && styles.lowStockText,
                  ]}
                >
                  Stok: {product.stock_quantity} {product.unit}
                  {lowStock ? " • Menipis" : ""}
                </Text>
              </View>

              <Pressable
                style={[
                  styles.addButton,
                  outOfStock && styles.disabled,
                ]}
                disabled={outOfStock}
                onPress={() => addToCart(product)}
              >
                <Ionicons name="add" size={19} color="#FFFFFF" />
                <Text style={styles.addButtonText}>Tambah</Text>
              </Pressable>
            </View>
          );
        })
      )}

      <View style={styles.cartHeading}>
        <View>
          <Text style={styles.section}>Keranjang belanja</Text>
          <Text style={styles.sectionHint}>
            Periksa produk sebelum checkout
          </Text>
        </View>
        <View style={styles.cartCount}>
          <Ionicons name="bag-outline" size={15} color="#087F5B" />
          <Text style={styles.cartCountText}>{cart.length}</Text>
        </View>
      </View>

      {cart.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bag-outline" size={27} color="#89958E" />
          </View>
          <Text style={styles.emptyTitle}>Keranjang masih kosong</Text>
          <Text style={styles.muted}>
            Pilih produk untuk memulai transaksi.
          </Text>
        </View>
      ) : (
        cart.map((item) => (
          <View key={item.product.id} style={styles.cartCard}>
            <View style={styles.cartProductIcon}>
              <Ionicons name="cube-outline" size={20} color="#087F5B" />
            </View>

            <View style={styles.cartInfo}>
              <Text style={styles.productName}>
                {item.product.name}
              </Text>
              <Text style={styles.cartUnit}>
                {rupiah(item.product.selling_price)} / {item.product.unit}
              </Text>
              <Text style={styles.cartPrice}>
                {rupiah(item.product.selling_price * item.quantity)}
              </Text>
            </View>

            <View style={styles.quantityControls}>
              <Pressable
                style={styles.quantityButton}
                onPress={() => changeQuantity(item.product.id, -1)}
              >
                <Ionicons name="remove" size={16} color="#087F5B" />
              </Pressable>

              <Text style={styles.quantityValue}>{item.quantity}</Text>

              <Pressable
                style={styles.quantityButton}
                onPress={() => changeQuantity(item.product.id, 1)}
              >
                <Ionicons name="add" size={16} color="#087F5B" />
              </Pressable>

              <Pressable
                onPress={() => removeItem(item.product.id)}
                style={styles.removeButton}
              >
                <Ionicons name="trash-outline" size={17} color="#D64545" />
              </Pressable>
            </View>
          </View>
        ))
      )}

      <View style={styles.paymentCard}>
        <View style={styles.paymentHeader}>
          <View>
            <Text style={styles.section}>Pembayaran</Text>
            <Text style={styles.sectionHint}>
              Ringkasan transaksi
            </Text>
          </View>
          <Ionicons name="wallet-outline" size={24} color="#087F5B" />
        </View>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Subtotal</Text>
          <Text style={styles.summaryValue}>{rupiah(subtotal)}</Text>
        </View>

        <Text style={styles.inputLabel}>Diskon (Rupiah)</Text>
        <View style={styles.inputBox}>
          <Ionicons name="pricetag-outline" size={18} color="#89958E" />
          <TextInput
            style={styles.moneyInput}
            value={discountText}
            onChangeText={setDiscountText}
            keyboardType="numeric"
            placeholder="Masukkan diskon"
            placeholderTextColor="#A0AAA4"
          />
        </View>

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>TOTAL PEMBAYARAN</Text>
          <Text style={styles.totalValue}>{rupiah(total)}</Text>
        </View>

        <Text style={styles.inputLabel}>Metode pembayaran</Text>

        <View style={styles.methods}>
          {[
            { value: "cash", label: "Tunai", icon: "cash-outline" },
            { value: "transfer", label: "Transfer", icon: "card-outline" },
            { value: "qris", label: "QRIS", icon: "qr-code-outline" },
          ].map((method) => {
            const active = paymentMethod === method.value;

            return (
              <Pressable
                key={method.value}
                style={[
                  styles.methodButton,
                  active && styles.methodActive,
                ]}
                onPress={() => setPaymentMethod(method.value)}
              >
                <Ionicons
                  name={method.icon as keyof typeof Ionicons.glyphMap}
                  size={21}
                  color={active ? "#FFFFFF" : "#718078"}
                />
                <Text
                  style={[
                    styles.methodText,
                    active && styles.methodTextActive,
                  ]}
                >
                  {method.label}
                </Text>
                {active && (
                  <Ionicons
                    name="checkmark-circle"
                    size={14}
                    color="#FFFFFF"
                  />
                )}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.inputLabel}>Uang diterima (Rupiah)</Text>
        <View style={styles.inputBox}>
          <Ionicons name="wallet-outline" size={18} color="#89958E" />
          <TextInput
            style={styles.moneyInput}
            value={paidText}
            onChangeText={setPaidText}
            keyboardType="numeric"
            placeholder={`Minimal ${rupiah(total)}`}
            placeholderTextColor="#A0AAA4"
          />
        </View>

        <View style={styles.changeBox}>
          <View>
            <Text style={styles.changeLabel}>Kembalian</Text>
            <Text style={styles.changeHint}>Dari uang diterima</Text>
          </View>
          <Text style={styles.changeValue}>{rupiah(change)}</Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.checkoutButton,
            (saving || cart.length === 0) && styles.disabled,
            pressed && !saving && cart.length > 0
              ? styles.checkoutPressed
              : null,
          ]}
          onPress={checkout}
          disabled={saving || cart.length === 0}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={21} color="#FFFFFF" />
              <Text style={styles.checkoutText}>
                Selesaikan Transaksi
              </Text>
              <Ionicons name="arrow-forward" size={19} color="#FFFFFF" />
            </>
          )}
        </Pressable>
      </View>

      <Text style={styles.footer}>
        HALLO UMKM • Sistem Kasir Digital
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F4F7F5",
  },
  content: {
    padding: 18,
    paddingBottom: 125,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F4F7F5",
  },
  muted: {
    color: "#89958E",
    fontSize: 11,
    marginTop: 5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  eyebrow: {
    color: "#087F5B",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  title: {
    color: "#172B25",
    fontSize: 28,
    fontWeight: "900",
    marginTop: 4,
  },
  subtitle: {
    color: "#89958E",
    fontSize: 12,
    marginTop: 4,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#E5F5EC",
    justifyContent: "center",
    alignItems: "center",
  },
  miniCard: {
    padding: 19,
    borderRadius: 21,
    marginBottom: 27,
  },
  miniTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  miniLabel: {
    color: "#D8F4E8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  miniTotal: {
    color: "#FFFFFF",
    fontSize: 27,
    fontWeight: "900",
    marginTop: 9,
  },
  miniIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.17)",
    justifyContent: "center",
    alignItems: "center",
  },
  miniBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingTop: 13,
    marginTop: 17,
  },
  miniCaption: {
    color: "#D8F4E8",
    fontSize: 11,
    fontWeight: "700",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
  },
  section: {
    color: "#172B25",
    fontSize: 17,
    fontWeight: "900",
  },
  sectionHint: {
    color: "#89958E",
    fontSize: 11,
    marginTop: 4,
  },
  countBadge: {
    color: "#087F5B",
    backgroundColor: "#E5F5EC",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    fontSize: 10,
    fontWeight: "800",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E8EEEA",
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 5,
  },
  searchInput: {
    flex: 1,
    color: "#172B25",
    fontSize: 12,
  },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 13,
    marginTop: 10,
    gap: 11,
    borderWidth: 1,
    borderColor: "#EAF0EC",
  },
  productIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: "#E5F5EC",
    alignItems: "center",
    justifyContent: "center",
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    color: "#172B25",
    fontSize: 13,
    fontWeight: "900",
  },
  productSku: {
    color: "#A0AAA4",
    fontSize: 10,
    marginTop: 3,
  },
  price: {
    color: "#087F5B",
    fontSize: 13,
    fontWeight: "900",
    marginTop: 5,
  },
  stockText: {
    color: "#89958E",
    fontSize: 10,
    marginTop: 4,
  },
  lowStockText: {
    color: "#D98B18",
    fontWeight: "800",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#087F5B",
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 11,
    gap: 2,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900",
  },
  disabled: {
    opacity: 0.4,
  },
  cartHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 29,
    marginBottom: 13,
  },
  cartCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#E5F5EC",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  cartCountText: {
    color: "#087F5B",
    fontWeight: "900",
    fontSize: 11,
  },
  empty: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    padding: 24,
    alignItems: "center",
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#EAF0EC",
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: "#E5F5EC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  emptyTitle: {
    color: "#172B25",
    fontSize: 13,
    fontWeight: "900",
    marginTop: 9,
  },
  cartCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 13,
    marginTop: 9,
    gap: 10,
    borderWidth: 1,
    borderColor: "#EAF0EC",
  },
  cartProductIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: "#E5F5EC",
    alignItems: "center",
    justifyContent: "center",
  },
  cartInfo: {
    flex: 1,
  },
  cartUnit: {
    color: "#89958E",
    fontSize: 10,
    marginTop: 4,
  },
  cartPrice: {
    color: "#087F5B",
    fontSize: 12,
    fontWeight: "900",
    marginTop: 5,
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  quantityButton: {
    width: 28,
    height: 29,
    borderRadius: 9,
    backgroundColor: "#E5F5EC",
    alignItems: "center",
    justifyContent: "center",
  },
  quantityValue: {
    color: "#172B25",
    fontSize: 12,
    fontWeight: "900",
    minWidth: 14,
    textAlign: "center",
  },
  removeButton: {
    padding: 5,
    marginLeft: 2,
  },
  paymentCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 21,
    padding: 17,
    marginTop: 25,
    borderWidth: 1,
    borderColor: "#EAF0EC",
  },
  paymentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
  },
  summaryLabel: {
    color: "#89958E",
    fontSize: 12,
  },
  summaryValue: {
    color: "#172B25",
    fontWeight: "900",
    fontSize: 13,
  },
  inputLabel: {
    color: "#172B25",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 19,
    marginBottom: 9,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F6F9F7",
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E5ECE8",
    paddingHorizontal: 13,
    minHeight: 48,
  },
  moneyInput: {
    flex: 1,
    color: "#172B25",
    fontSize: 12,
    paddingVertical: 10,
  },
  totalRow: {
    backgroundColor: "#E5F5EC",
    padding: 15,
    borderRadius: 14,
    marginTop: 19,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  totalLabel: {
    color: "#087F5B",
    fontSize: 10,
    fontWeight: "900",
  },
  totalValue: {
    color: "#087F5B",
    fontSize: 17,
    fontWeight: "900",
  },
  methods: {
    flexDirection: "row",
    gap: 8,
  },
  methodButton: {
    flex: 1,
    minHeight: 73,
    borderRadius: 13,
    backgroundColor: "#F4F7F5",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    padding: 7,
    borderWidth: 1,
    borderColor: "#EAF0EC",
  },
  methodActive: {
    backgroundColor: "#087F5B",
    borderColor: "#087F5B",
  },
  methodText: {
    color: "#718078",
    fontSize: 10,
    fontWeight: "800",
  },
  methodTextActive: {
    color: "#FFFFFF",
  },
  changeBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderColor: "#EAF0EC",
  },
  changeLabel: {
    color: "#172B25",
    fontSize: 12,
    fontWeight: "900",
  },
  changeHint: {
    color: "#89958E",
    fontSize: 10,
    marginTop: 4,
  },
  changeValue: {
    color: "#087F5B",
    fontSize: 17,
    fontWeight: "900",
  },
  checkoutButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#087F5B",
    borderRadius: 14,
    minHeight: 54,
    marginTop: 12,
    padding: 14,
  },
  checkoutPressed: {
    backgroundColor: "#056747",
    transform: [{ scale: 0.98 }],
  },
  checkoutText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  footer: {
    textAlign: "center",
    color: "#A0AAA4",
    fontSize: 10,
    marginTop: 23,
  },
});
