# HALLO UMKM

Starter project aplikasi Android untuk manajemen UMKM: kasir, produk, inventori, keuangan, pelanggan, supplier, laporan, dan sinkronisasi hybrid.

## Teknologi

- Expo + React Native + TypeScript
- Expo Router
- Supabase Auth + PostgreSQL
- SQLite lokal (fondasi antrean offline)
- Zustand

## Persiapan

1. Buat project di Supabase.
2. Buka SQL Editor dan jalankan `supabase/migrations/0001_initial_schema.sql`.
3. Salin `.env.example` menjadi `.env`.
4. Isi URL Supabase dan publishable/anon key. Jangan pernah memasukkan `service_role` atau secret key ke aplikasi.
5. Install dependency dan jalankan aplikasi.

```bash
npm install
npx expo install --fix
npx expo start
```

Untuk Android gunakan `a` di terminal Expo atau buka lewat Expo Go/dev build sesuai kebutuhan.

## Struktur

- `app/`: halaman dan navigasi
- `src/components/`: komponen UI
- `src/features/`: modul bisnis
- `src/database/local/`: SQLite dan antrean sinkronisasi
- `src/database/supabase/`: client Supabase
- `src/services/`: layanan aplikasi
- `supabase/migrations/`: skema database

## Catatan status

Ini adalah **starter scaffold**, bukan aplikasi produksi yang seluruh fiturnya sudah selesai. Halaman modul masih berupa kerangka. Sebelum dipakai untuk transaksi nyata, lengkapi dan uji:
- kebijakan RLS untuk seluruh tabel dan role;
- checkout atomik di server, pengurangan stok, retur, dan pembatalan;
- sinkronisasi idempotent dan resolusi konflik;
- backup, audit log, dan pengujian keamanan;
- integrasi pembayaran QRIS melalui penyedia resmi.

Jangan mengunggah file `.env` ke GitHub. Upload hanya `.env.example`.
