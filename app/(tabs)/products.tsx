import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { supabase } from "@/database/supabase/client";
import { useAppStore } from "@/stores/app.store";
import type { Product } from "@/types/database";

const rupiah = (value: number) =>
  "Rp" + Number(value || 0).toLocaleString("id-ID");

const emptyForm = {
  name: "",
  sku: "",
  barcode: "",
  cost_price: "",
  selling_price: "",
  stock_quantity: "",
  min_stock: "",
  unit: "pcs",
};

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);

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
      if (!business) {
        throw new Error("Data usaha belum ditemukan.");
      }

      setBusinessId(business.id);
      setActiveBusinessId(business.id);
      await loadProducts(business.id);
    } catch (error: any) {
      Alert.alert("Gagal memuat produk", error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadProducts, setActiveBusinessId]);

  useEffect(() => {
    initialize();
  }, [initialize]);

  async function refresh() {
    if (!businessId) return;
    setRefreshing(true);

    try {
      await loadProducts(businessId);
    } catch (error: any) {
      Alert.alert("Gagal memperbarui", error.message);
    } finally {
      setRefreshing(false);
    }
  }

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setModalVisible(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      name: product.name,
      sku: product.sku || "",
      barcode: "",
      cost_price: String(product.cost_price),
      selling_price: String(product.selling_price),
      stock_quantity: String(product.stock_quantity),
      min_stock: String(product.min_stock),
      unit: product.unit,
    });
    setModalVisible(true);
  }

  function changeForm(key: keyof typeof emptyForm, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function saveProduct() {
    if (!businessId) return;

    if (!form.name.trim()) {
      return Alert.alert("Data belum lengkap", "Nama produk wajib diisi.");
    }

    const cost = Number(form.cost_price);
    const selling = Number(form.selling_price);
    const stock = Number(form.stock_quantity);
    const minimum = Number(form.min_stock || 0);

    if (
      !Number.isFinite(cost) ||
      !Number.isFinite(selling) ||
      !Number.isFinite(stock) ||
      !Number.isFinite(minimum) ||
      cost < 0 ||
      selling < 0 ||
      stock < 0 ||
      minimum < 0
    ) {
      return Alert.alert("Angka tidak valid", "Periksa kembali harga dan stok.");
    }

    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim() || null,
        cost_price: Math.round(cost),
        selling_price: Math.round(selling),
        stock_quantity: stock,
        min_stock: minimum,
        unit: form.unit.trim() || "pcs",
        updated_at: new Date().toISOString(),
      };

      if (editing) {
        const { error } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editing.id)
          .eq("business_id", businessId);

        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase
          .from("products")
          .insert({
            ...payload,
            business_id: businessId,
            barcode: form.barcode.trim() || null,
            category_id: null,
            image_url: null,
            is_active: true,
          })
          .select("id,name,business_id,is_active")
          .single();

        if (error) throw error;
        if (!inserted) throw new Error("Produk belum berhasil dikonfirmasi tersimpan.");
        if (inserted.business_id !== businessId || !inserted.is_active) {
          throw new Error("Produk tersimpan tetapi tidak aktif atau bukan milik usaha ini.");
        }
      }

      await loadProducts(businessId);
      setModalVisible(false);
      Alert.alert("Berhasil", editing ? "Produk diperbarui." : "Produk ditambahkan.");
    } catch (error: any) {
      Alert.alert("Gagal menyimpan produk", error.message);
    } finally {
      setSaving(false);
    }
  }

  function deactivateProduct(product: Product) {
    Alert.alert(
      "Nonaktifkan produk?",
      `${product.name} tidak akan tampil di daftar produk aktif.`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Nonaktifkan",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("products")
                .update({
                  is_active: false,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", product.id)
                .eq("business_id", product.business_id);

              if (error) throw error;
              await loadProducts(product.business_id);
            } catch (error: any) {
              Alert.alert("Gagal", error.message);
            }
          },
        },
      ]
    );
  }

  function renderProduct({ item }: { item: Product }) {
    const lowStock = Number(item.stock_quantity) <= Number(item.min_stock);

    return (
      <View style={styles.productCard}>
        <View style={styles.productTop}>
          <View style={styles.productInfo}>
            <Text style={styles.productName}>{item.name}</Text>
            <Text style={styles.sku}>
              SKU: {item.sku || "-"}
            </Text>
          </View>
          <View style={styles.stockBadge}>
            <Text style={[styles.stockText, lowStock && styles.lowStock]}>
              Stok {item.stock_quantity} {item.unit}
            </Text>
          </View>
        </View>

        <View style={styles.priceRow}>
          <View>
            <Text style={styles.muted}>Harga modal</Text>
            <Text style={styles.price}>{rupiah(item.cost_price)}</Text>
          </View>
          <View>
            <Text style={styles.muted}>Harga jual</Text>
            <Text style={styles.sellPrice}>{rupiah(item.selling_price)}</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable style={styles.editButton} onPress={() => openEdit(item)}>
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
          <Pressable
            style={styles.deleteButton}
            onPress={() => deactivateProduct(item)}
          >
            <Text style={styles.deleteText}>Nonaktifkan</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#087F5B" />
        <Text style={styles.muted}>Memuat produk...</Text>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Produk</Text>
          <Text style={styles.subtitle}>
            {products.length} produk aktif
          </Text>
        </View>
        <Pressable style={styles.addButton} onPress={openAdd}>
          <Text style={styles.addButtonText}>+ Tambah</Text>
        </Pressable>
      </View>

      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        renderItem={renderProduct}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Belum ada produk</Text>
            <Text style={styles.muted}>
              Tekan Tambah untuk memasukkan produk pertama.
            </Text>
          </View>
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackground}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modal}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>
                {editing ? "Edit Produk" : "Tambah Produk"}
              </Text>

              <Text style={styles.label}>Nama produk *</Text>
              <TextInput
                style={styles.input}
                value={form.name}
                onChangeText={(v) => changeForm("name", v)}
                placeholder="Nama produk"
              />

              <Text style={styles.label}>SKU</Text>
              <TextInput
                style={styles.input}
                value={form.sku}
                onChangeText={(v) => changeForm("sku", v)}
                placeholder="Kode produk"
              />

              {!editing && (
                <>
                  <Text style={styles.label}>Barcode</Text>
                  <TextInput
                    style={styles.input}
                    value={form.barcode}
                    onChangeText={(v) => changeForm("barcode", v)}
                    placeholder="Nomor barcode"
                    keyboardType="numeric"
                  />
                </>
              )}

              <Text style={styles.label}>Harga modal (Rp)</Text>
              <TextInput
                style={styles.input}
                value={form.cost_price}
                onChangeText={(v) => changeForm("cost_price", v)}
                keyboardType="numeric"
                placeholder="0"
              />

              <Text style={styles.label}>Harga jual (Rp)</Text>
              <TextInput
                style={styles.input}
                value={form.selling_price}
                onChangeText={(v) => changeForm("selling_price", v)}
                keyboardType="numeric"
                placeholder="0"
              />

              <Text style={styles.label}>Stok awal</Text>
              <TextInput
                style={styles.input}
                value={form.stock_quantity}
                onChangeText={(v) => changeForm("stock_quantity", v)}
                keyboardType="decimal-pad"
                placeholder="0"
              />

              <Text style={styles.label}>Batas stok minimum</Text>
              <TextInput
                style={styles.input}
                value={form.min_stock}
                onChangeText={(v) => changeForm("min_stock", v)}
                keyboardType="decimal-pad"
                placeholder="0"
              />

              <Text style={styles.label}>Satuan</Text>
              <TextInput
                style={styles.input}
                value={form.unit}
                onChangeText={(v) => changeForm("unit", v)}
                placeholder="pcs, kg, liter, dll."
              />

              <Pressable
                style={[styles.saveButton, saving && { opacity: 0.6 }]}
                onPress={saveProduct}
                disabled={saving}
              >
                <Text style={styles.saveText}>
                  {saving ? "Menyimpan..." : "Simpan Produk"}
                </Text>
              </Pressable>

              <Pressable
                style={styles.cancelButton}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelText}>Batal</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F3F7F5" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 },
  header: {
    padding: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { color: "#172B25", fontSize: 26, fontWeight: "900" },
  subtitle: { color: "#718078", marginTop: 4 },
  addButton: {
    backgroundColor: "#087F5B",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  addButtonText: { color: "#FFFFFF", fontWeight: "800" },
  list: { padding: 16, paddingTop: 4, paddingBottom: 35, flexGrow: 1 },
  productCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5ECE8",
  },
  productTop: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  productInfo: { flex: 1 },
  productName: { fontSize: 16, fontWeight: "800", color: "#172B25" },
  sku: { color: "#718078", fontSize: 12, marginTop: 5 },
  stockBadge: { backgroundColor: "#E7F4ED", padding: 8, borderRadius: 8 },
  stockText: { color: "#087F5B", fontSize: 11, fontWeight: "800" },
  lowStock: { color: "#D64545" },
  priceRow: { flexDirection: "row", gap: 35, marginTop: 17 },
  muted: { color: "#718078", fontSize: 12 },
  price: { color: "#172B25", fontWeight: "700", marginTop: 5 },
  sellPrice: { color: "#087F5B", fontWeight: "800", marginTop: 5 },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  editButton: {
    flex: 1,
    padding: 11,
    backgroundColor: "#E7F4ED",
    borderRadius: 9,
    alignItems: "center",
  },
  editText: { color: "#087F5B", fontWeight: "800" },
  deleteButton: {
    flex: 1,
    padding: 11,
    backgroundColor: "#FCE8E8",
    borderRadius: 9,
    alignItems: "center",
  },
  deleteText: { color: "#C0392B", fontWeight: "800" },
  empty: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 25,
    alignItems: "center",
    marginTop: 20,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", marginBottom: 8, color: "#172B25" },
  modalBackground: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: "#F3F7F5",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 22,
    maxHeight: "92%",
  },
  modalTitle: { fontSize: 22, fontWeight: "900", color: "#172B25", marginBottom: 15 },
  label: { color: "#172B25", fontWeight: "700", marginTop: 12, marginBottom: 7 },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE7E1",
    borderRadius: 10,
    padding: 13,
    color: "#172B25",
  },
  saveButton: {
    backgroundColor: "#087F5B",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 22,
  },
  saveText: { color: "#FFFFFF", fontWeight: "800" },
  cancelButton: { padding: 14, alignItems: "center", marginBottom: 15 },
  cancelText: { color: "#718078", fontWeight: "700" },
});
