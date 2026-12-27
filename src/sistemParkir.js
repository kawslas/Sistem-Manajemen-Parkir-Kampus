const readline = require("readline");

// Konfigurasi satu zona terpusat dan skema tarif dasar
const KONFIGURASI = {
  NAMA_ZONA: "Area Parkir Utama Kampus",
  KAPASITAS_MAKSIMAL: 5, // Dibuat kecil agar mudah demo kondisi slot penuh
  TARIF_NORMAL: {
    motor: { jamPertama: 2000, jamBerikutnya: 1000 },
    mobil: { jamPertama: 5000, jamBerikutnya: 3000 },
  },
  DISKON_MAHASISWA: 0.5, // Potongan 50% dari tarif normal
};

// Tipe data unik (Class) untuk membungkus atribut tiap kendaraan
class Kendaraan {
  constructor(platNomor, jenisKendaraan, statusPengguna) {
    this.platNomor = platNomor;
    this.jenisKendaraan = jenisKendaraan; // "motor" atau "mobil"
    this.statusPengguna = statusPengguna; // "mahasiswa", "dosen", atau "tamu"
    this.waktuMasuk = new Date();
    this.waktuKeluar = null;
    this.durasiJam = 0;
    this.totalBiaya = 0;
  }
}

// Penyimpanan in-memory menggunakan Array (tanpa database eksternal)
// Kedua objek ini akan dimutasi langsung lewat parameter fungsi (Pass-by-Reference)
const areaParkir = {
  namaZona: KONFIGURASI.NAMA_ZONA,
  kapasitasMaksimal: KONFIGURASI.KAPASITAS_MAKSIMAL,
  daftarAktif: [],
};

const kasKampus = {
  totalPendapatan: 0,
  totalTransaksi: 0,
  riwayatTransaksi: [],
};

// Helper format tampilan Rupiah dan penyeragaman format plat
function formatRupiah(nominal) {
  return "Rp " + nominal.toLocaleString("id-ID");
}

function normalisasiPlat(plat) {
  return plat.trim().toUpperCase().replace(/\s+/g, " ");
}

// Check-In: validasi input, kuota slot, dan plat duplikat, lalu mutasi areaParkir
function checkInKendaraan(refAreaParkir, platInput, jenisInput, statusInput) {
  const plat = normalisasiPlat(platInput);
  const jenis = jenisInput.trim().toLowerCase();
  const status = statusInput.trim().toLowerCase();

  if (!plat) {
    console.log("\n[DITOLAK] Plat nomor tidak boleh kosong.");
    return false;
  }

  // Batasan sistem: hanya menerima motor dan mobil penumpang
  if (jenis !== "motor" && jenis !== "mobil") {
    console.log("\n[DITOLAK] Jenis kendaraan hanya dibatasi untuk 'motor' atau 'mobil'.");
    return false;
  }

  if (status !== "mahasiswa" && status !== "dosen" && status !== "tamu") {
    console.log("\n[DITOLAK] Kategori pengguna tidak valid.");
    return false;
  }

  // Tolak masuk jika kuota penuh
  if (refAreaParkir.daftarAktif.length >= refAreaParkir.kapasitasMaksimal) {
    console.log(
      `\n[PALANG TERTUTUP] Kapasitas parkir penuh! (${refAreaParkir.daftarAktif.length}/${refAreaParkir.kapasitasMaksimal})`
    );
    return false;
  }

  // Cek duplikasi plat nomor di array aktif
  for (let i = 0; i < refAreaParkir.daftarAktif.length; i++) {
    if (refAreaParkir.daftarAktif[i].platNomor === plat) {
      console.log(`\n[DITOLAK] Kendaraan ${plat} sudah tercatat sedang terparkir.`);
      return false;
    }
  }

  const kendaraanBaru = new Kendaraan(plat, jenis, status);
  refAreaParkir.daftarAktif.push(kendaraanBaru);

  const sisaSlot = refAreaParkir.kapasitasMaksimal - refAreaParkir.daftarAktif.length;
  console.log("\n[PALANG TERBUKA] Check-In Berhasil!");
  console.log(`- Plat Nomor  : ${kendaraanBaru.platNomor}`);
  console.log(`- Jenis       : ${kendaraanBaru.jenisKendaraan.toUpperCase()}`);
  console.log(`- Status      : ${kendaraanBaru.statusPengguna.toUpperCase()}`);
  console.log(`- Waktu Masuk : ${kendaraanBaru.waktuMasuk.toLocaleTimeString("id-ID")}`);
  console.log(`- Sisa Slot   : ${sisaSlot} dari ${refAreaParkir.kapasitasMaksimal}`);
  return true;
}

// Kalkulasi tarif progresif & diskon, lalu mutasi langsung objek kendaraan
function hitungTarifParkir(refKendaraan, durasiMenitSimulasi = null) {
  refKendaraan.waktuKeluar = new Date();

  // Pakai durasi simulasi jika diisi saat testing; jika kosong, hitung real-time
  let durasiMenit;
  if (durasiMenitSimulasi !== null && !isNaN(durasiMenitSimulasi) && durasiMenitSimulasi > 0) {
    durasiMenit = durasiMenitSimulasi;
  } else {
    const selisihMs = refKendaraan.waktuKeluar - refKendaraan.waktuMasuk;
    durasiMenit = Math.max(1, selisihMs / (1000 * 60));
  }

  // Pembulatan ke atas per jam penuh sesuai asumsi sistem
  const durasiJam = Math.ceil(durasiMenit / 60);
  refKendaraan.durasiJam = durasiJam;

  const skema = KONFIGURASI.TARIF_NORMAL[refKendaraan.jenisKendaraan];
  const tarifNormal = skema.jamPertama + (durasiJam - 1) * skema.jamBerikutnya;

  // Klasifikasi tarif akhir berdasarkan kategori pengguna
  let biayaAkhir = 0;
  switch (refKendaraan.statusPengguna) {
    case "mahasiswa":
      biayaAkhir = tarifNormal * KONFIGURASI.DISKON_MAHASISWA;
      break;
    case "dosen":
      biayaAkhir = 0; // Bebas biaya parkir kampus
      break;
    case "tamu":
    default:
      biayaAkhir = tarifNormal;
      break;
  }

  refKendaraan.totalBiaya = biayaAkhir;
  return biayaAkhir;
}

// Check-Out berdasarkan indeks pilihan, lalu keluarkan dari array aktif dan update kas
function checkOutKendaraan(refAreaParkir, refKas, indeks, durasiMenitSimulasi = null) {
  if (indeks < 0 || indeks >= refAreaParkir.daftarAktif.length) {
    console.log("\n[GAGAL] Nomor pilihan kendaraan tidak valid.");
    return false;
  }

  const kendaraanKeluar = refAreaParkir.daftarAktif[indeks];
  hitungTarifParkir(kendaraanKeluar, durasiMenitSimulasi);

  // Hapus dari slot aktif dan perbarui rekap kas (Pass-by-Reference)
  refAreaParkir.daftarAktif.splice(indeks, 1);
  refKas.totalPendapatan += kendaraanKeluar.totalBiaya;
  refKas.totalTransaksi += 1;
  refKas.riwayatTransaksi.push(kendaraanKeluar);

  console.log("\n[PALANG KELUAR TERBUKA] Struk Check-Out Parkir");
  console.log("--------------------------------------------");
  console.log(`Plat Nomor    : ${kendaraanKeluar.platNomor}`);
  console.log(
    `Jenis / Status: ${kendaraanKeluar.jenisKendaraan.toUpperCase()} / ${kendaraanKeluar.statusPengguna.toUpperCase()}`
  );
  console.log(`Durasi Parkir : ${kendaraanKeluar.durasiJam} jam (dibulatkan ke atas)`);
  console.log(`Total Biaya   : ${formatRupiah(kendaraanKeluar.totalBiaya)}`);
  console.log("--------------------------------------------");
  return true;
}

// Tampilkan laporan status slot, kendaraan aktif, riwayat transaksi, dan total kas
function tampilkanLaporanHarian(refAreaParkir, refKas) {
  console.log("\n============================================");
  console.log(`   LAPORAN HARIAN - ${refAreaParkir.namaZona.toUpperCase()}`);
  console.log("============================================");
  console.log(`Status Slot       : ${refAreaParkir.daftarAktif.length} terisi / ${refAreaParkir.kapasitasMaksimal} total`);
  console.log(`Total Transaksi   : ${refKas.totalTransaksi} kendaraan keluar`);
  console.log(`Total Kas Masuk   : ${formatRupiah(refKas.totalPendapatan)}`);

  console.log("\n--- Daftar Kendaraan Sedang Terparkir ---");
  if (refAreaParkir.daftarAktif.length === 0) {
    console.log("(Tidak ada kendaraan di dalam area parkir)");
  } else {
    for (let i = 0; i < refAreaParkir.daftarAktif.length; i++) {
      const k = refAreaParkir.daftarAktif[i];
      console.log(
        `${i + 1}. ${k.platNomor} | ${k.jenisKendaraan.toUpperCase()} | ${k.statusPengguna.toUpperCase()} | Masuk: ${k.waktuMasuk.toLocaleTimeString("id-ID")}`
      );
    }
  }

  console.log("\n--- Riwayat Transaksi Selesai ---");
  if (refKas.riwayatTransaksi.length === 0) {
    console.log("(Belum ada transaksi selesai)");
  } else {
    for (let i = 0; i < refKas.riwayatTransaksi.length; i++) {
      const t = refKas.riwayatTransaksi[i];
      console.log(
        `${i + 1}. ${t.platNomor} (${t.jenisKendaraan}/${t.statusPengguna}) - ${t.durasiJam} jam -> ${formatRupiah(t.totalBiaya)}`
      );
    }
  }
  console.log("============================================");
}

// Antarmuka konsol untuk simulasi sensor virtual gerbang
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function tanya(pertanyaan) {
  return new Promise((resolve) => rl.question(pertanyaan, resolve));
}

async function jalankanSistemParkir() {
  let sistemAktif = true;

  console.log("============================================");
  console.log("  SISTEM MANAJEMEN PARKIR KAMPUS OTOMATIS");
  console.log("============================================");

  while (sistemAktif) {
    console.log("\nMenu Utama:");
    console.log("1. Check-In Kendaraan (Masuk Gerbang)");
    console.log("2. Check-Out Kendaraan (Keluar & Hitung Tarif)");
    console.log("3. Lihat Laporan Harian & Kas Pendapatan");
    console.log("4. Keluar Program");

    const pilihan = (await tanya("Pilih menu (1-4): ")).trim();

    switch (pilihan) {
      case "1": {
        const plat = await tanya("Masukkan Plat Nomor (cth: DK 1234 AB): ");
        const jenis = await tanya("Jenis Kendaraan (motor/mobil): ");
        console.log("Kategori Pengguna: [1] Mahasiswa Aktif  [2] Dosen & Staf  [3] Tamu Umum");
        const pilihStatus = (await tanya("Pilih kategori (1-3): ")).trim();

        let status = "";
        if (pilihStatus === "1") status = "mahasiswa";
        else if (pilihStatus === "2") status = "dosen";
        else if (pilihStatus === "3") status = "tamu";

        checkInKendaraan(areaParkir, plat, jenis, status);
        break;
      }

    case "2": {
        if (areaParkir.daftarAktif.length === 0) {
          console.log("\n[INFO] Area parkir sedang kosong.");
          break;
        }

        // Tampilkan daftar kendaraan yang sedang terparkir dengan nomor urut
        console.log("\n--- Pilih Kendaraan yang Akan Keluar ---");
        for (let i = 0; i < areaParkir.daftarAktif.length; i++) {
          const k = areaParkir.daftarAktif[i];
          console.log(
            `${i + 1}. ${k.platNomor} (${k.jenisKendaraan.toUpperCase()} - ${k.statusPengguna.toUpperCase()})`
          );
        }
        console.log("0. Batal / Kembali ke Menu");

        const inputNomor = (await tanya("Pilih nomor kendaraan: ")).trim();
        const nomor = Number(inputNomor);

        if (nomor === 0) {
          console.log("\n[INFO] Check-Out dibatalkan.");
          break;
        }

        // Validasi agar input harus berupa angka bulat yang sesuai daftar
        if (!Number.isInteger(nomor) || nomor < 1 || nomor > areaParkir.daftarAktif.length) {
          console.log("\n[PERINGATAN] Nomor tidak valid. Silakan pilih sesuai daftar.");
          break;
        }

        const inputMenit = (
          await tanya("Simulasi durasi dalam menit (kosongkan/Enter untuk waktu real-time): ")
        ).trim();

        const durasiSimulasi = inputMenit === "" ? null : Number(inputMenit);

        // Kurangi 1 karena tampilan mulai dari 1, sedangkan indeks array mulai dari 0
        checkOutKendaraan(areaParkir, kasKampus, nomor - 1, durasiSimulasi);
        break;
      }
      case "3":
        tampilkanLaporanHarian(areaParkir, kasKampus);
        break;

      case "4":
        console.log("\nSistem dimatikan. Terima kasih!");
        sistemAktif = false;
        break;

      default:
        console.log("\n[PERINGATAN] Pilihan tidak valid. Masukkan angka 1 sampai 4.");
        break;
    }
  }

  rl.close();
}

jalankanSistemParkir();