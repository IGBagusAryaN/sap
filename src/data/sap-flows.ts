export type FlowCycleId = "p2p" | "o2c" | "production";

export type SystemImpactCategory =
  | "none"
  | "commitment"
  | "stock_and_gl"
  | "gl_only"
  | "stock_optional_gl";

export interface SapFlowNode {
  id: string;
  step: number;
  name: string;
  shortName: string;
  headerTable: string;
  detailTable: string;
  objType: number;
  divisionPic: string;
  impactCategory: SystemImpactCategory;
  impactLabel: string;
  affectsStock: boolean;
  affectsGl: boolean;
  impactDescription: string;
  businessSummary: string;
  adminNotes: string;
  connectorLabel?: string;
}

export interface SapFlowCycle {
  id: FlowCycleId;
  title: string;
  subtitle: string;
  description: string;
  nodes: SapFlowNode[];
}

export const SAP_FLOW_CYCLES: SapFlowCycle[] = [
  {
    id: "p2p",
    title: "Pembelian (Procure-to-Pay)",
    subtitle: "Siklus Pengadaan Barang & Jasa",
    description:
      "Alur standar pengadaan dari permintaan pembelian internal, pesanan ke vendor, penerimaan barang di gudang, tagihan vendor, hingga pembayaran keluar.",
    nodes: [
      {
        id: "p2p-pr",
        step: 1,
        name: "Purchase Request (PR)",
        shortName: "PR",
        headerTable: "OPRQ",
        detailTable: "PRQ1",
        objType: 1470000113,
        divisionPic: "User Pemohon / Departemen Terkait",
        impactCategory: "none",
        impactLabel: "Non-Posting (Tanpa Stok & G/L)",
        affectsStock: false,
        affectsGl: false,
        impactDescription:
          "Tidak mengubah stok fisik maupun menghasilkan jurnal akuntansi. Hanya mencatat kebutuhan internal sebelum diproses Purchasing.",
        businessSummary:
          "Dokumen pengajuan kebutuhan barang/jasa dari departemen pemakai untuk disetujui dan dicarikan vendor oleh tim Purchasing.",
        adminNotes:
          "Umumnya memiliki Approval Procedure berdasarkan nilai atau departemen. Kolom kunci: ReqDate, Requester, Project.",
        connectorLabel: "Copy to PO",
      },
      {
        id: "p2p-po",
        step: 2,
        name: "Purchase Order (PO)",
        shortName: "PO",
        headerTable: "OPOR",
        detailTable: "POR1",
        objType: 22,
        divisionPic: "Purchasing / Pengadaan",
        impactCategory: "commitment",
        impactLabel: "Komitmen Stok (On Order)",
        affectsStock: false,
        affectsGl: false,
        impactDescription:
          "Menambah kuantitas 'Ordered' pada data gudang item (OITW), namun belum mengubah stok fisik (On Hand) dan belum membuat jurnal G/L.",
        businessSummary:
          "Pesanan pembelian resmi yang dikirimkan ke vendor/supplier berisi harga kesepakatan, kuantitas, gudang tujuan, dan tanggal kirim.",
        adminNotes:
          "Menyimpan referensi PR pada POR1.BaseType = 1470000113 & BaseEntry. OpenQty berkurang otomatis saat ditarik ke GRPO atau A/P Invoice.",
        connectorLabel: "Terima Barang",
      },
      {
        id: "p2p-grpo",
        step: 3,
        name: "Goods Receipt PO (GRPO)",
        shortName: "GRPO",
        headerTable: "OPDN",
        detailTable: "PDN1",
        objType: 20,
        divisionPic: "Gudang / Warehouse Receiving",
        impactCategory: "stock_and_gl",
        impactLabel: "Stok Fisik + Jurnal G/L",
        affectsStock: true,
        affectsGl: true,
        impactDescription:
          "Menambah stok fisik (On Hand) di gudang dan otomatis memosting jurnal: Debit Akun Persediaan / Kredit Allocation Cost (GRNI).",
        businessSummary:
          "Bukti penerimaan fisik barang dari vendor di gudang berdasarkan PO yang berlaku.",
        adminNotes:
          "Dokumen penerimaan stok tidak dapat dibatalkan dengan Edit; koreksi dilakukan lewat Goods Return atau Cancel document.",
        connectorLabel: "Tagihan Vendor",
      },
      {
        id: "p2p-ap",
        step: 4,
        name: "A/P Invoice",
        shortName: "A/P Invoice",
        headerTable: "OPCH",
        detailTable: "PCH1",
        objType: 18,
        divisionPic: "Finance / A/P Accounting",
        impactCategory: "gl_only",
        impactLabel: "Jurnal G/L (Utang Usaha)",
        affectsStock: false,
        affectsGl: true,
        impactDescription:
          "Membalik Allocation Cost menjadi Utang Usaha (A/P Vendor) serta mengakui pajak masukan (PPN). Catatan: jika dibuat langsung dari PO tanpa GRPO, A/P Invoice juga menambah stok fisik.",
        businessSummary:
          "Pencatatan faktur tagihan resmi dari vendor agar dapat dijadwalkan pembayarannya.",
        adminNotes:
          "Cek PCH1.BaseType: 20 jika berasal dari GRPO, atau 22 jika langsung dari PO. Status menutup saat sudah dibayar penuh via Outgoing Payment.",
        connectorLabel: "Pelunasan",
      },
      {
        id: "p2p-pay",
        step: 5,
        name: "Outgoing Payment",
        shortName: "Outgoing Payment",
        headerTable: "OVPM",
        detailTable: "VPM2",
        objType: 46,
        divisionPic: "Finance / Treasury",
        impactCategory: "gl_only",
        impactLabel: "Jurnal G/L (Kas / Bank)",
        affectsStock: false,
        affectsGl: true,
        impactDescription:
          "Tidak memengaruhi stok. Memosting jurnal pelunasan: Debit Utang Vendor / Kredit Akun Kas atau Bank, serta merekonsiliasi A/P Invoice terkait.",
        businessSummary:
          "Dokumen pembayaran keluar kepada vendor melalui transfer bank, giro, atau kas.",
        adminNotes:
          "Relasi ke A/P Invoice disimpan di VPM2 (InvType = 18, DocEntry = OPCH.DocEntry).",
      },
    ],
  },
  {
    id: "o2c",
    title: "Penjualan (Order-to-Cash)",
    subtitle: "Siklus Penjualan & Penagihan Pelanggan",
    description:
      "Alur standar penjualan mulai dari penawaran harga ke pelanggan, pesanan penjualan, pengiriman barang, faktur piutang, hingga pelunasan masuk.",
    nodes: [
      {
        id: "o2c-qut",
        step: 1,
        name: "Sales Quotation",
        shortName: "Quotation",
        headerTable: "OQUT",
        detailTable: "QUT1",
        objType: 23,
        divisionPic: "Sales / Marketing",
        impactCategory: "none",
        impactLabel: "Non-Posting (Tanpa Stok & G/L)",
        affectsStock: false,
        affectsGl: false,
        impactDescription:
          "Tidak mengunci stok dan tidak membuat jurnal akuntansi. Bersifat dokumen penawaran komersial awal.",
        businessSummary:
          "Penawaran harga dan syarat pengiriman kepada calon atau pelanggan aktif sebelum pesanan dikonfirmasi.",
        adminNotes:
          "Dapat disalin menjadi Sales Order tanpa mengubah dokumen asli.",
        connectorLabel: "Konfirmasi Order",
      },
      {
        id: "o2c-so",
        step: 2,
        name: "Sales Order (SO)",
        shortName: "Sales Order",
        headerTable: "ORDR",
        detailTable: "RDR1",
        objType: 17,
        divisionPic: "Sales Admin / Order Processing",
        impactCategory: "commitment",
        impactLabel: "Komitmen Stok (Committed)",
        affectsStock: false,
        affectsGl: false,
        impactDescription:
          "Menambah kuantitas 'Committed' di gudang (mengurangi Available Stock), namun stok fisik (On Hand) belum berkurang dan belum ada jurnal G/L.",
        businessSummary:
          "Konfirmasi pesanan pembelian dari pelanggan yang menjadi dasar tim gudang menyiapkan barang.",
        adminNotes:
          "Sering dicek oleh validasi Credit Limit di SBO_SP_TransactionNotification sebelum pengiriman.",
        connectorLabel: "Kirim Barang",
      },
      {
        id: "o2c-dn",
        step: 3,
        name: "Delivery (Surat Jalan)",
        shortName: "Delivery",
        headerTable: "ODLN",
        detailTable: "DLN1",
        objType: 15,
        divisionPic: "Gudang / Logistik Pengiriman",
        impactCategory: "stock_and_gl",
        impactLabel: "Stok Fisik + Jurnal G/L",
        affectsStock: true,
        affectsGl: true,
        impactDescription:
          "Mengurangi stok fisik (On Hand) dan memosting jurnal biaya pokok penjualan (Debit HPP / COGS atau Goods Shipped Not Invoiced, Kredit Persediaan).",
        businessSummary:
          "Bukti serah terima pengiriman barang dari gudang ke pelanggan.",
        adminNotes:
          "DLN1.BaseType = 17 merujuk ke Sales Order. Pastikan nomor seri/batch tercukupi saat posting.",
        connectorLabel: "Terbitkan Faktur",
      },
      {
        id: "o2c-ar",
        step: 4,
        name: "A/R Invoice",
        shortName: "A/R Invoice",
        headerTable: "OINV",
        detailTable: "INV1",
        objType: 13,
        divisionPic: "Finance / A/R Billing",
        impactCategory: "gl_only",
        impactLabel: "Jurnal G/L (Piutang & Pendapatan)",
        affectsStock: false,
        affectsGl: true,
        impactDescription:
          "Mencatat Piutang Usaha (A/R Customer), Pendapatan Penjualan, dan PPN Keluaran. Catatan: jika dibuat langsung tanpa Delivery, juga mengurangi stok fisik & mencatat HPP.",
        businessSummary:
          "Faktur penagihan resmi kepada pelanggan atas barang atau jasa yang telah dikirim.",
        adminNotes:
          "INV1.BaseType = 15 (dari Delivery) atau 17 (langsung dari SO).",
        connectorLabel: "Penerimaan Bayar",
      },
      {
        id: "o2c-rct",
        step: 5,
        name: "Incoming Payment",
        shortName: "Incoming Payment",
        headerTable: "ORCT",
        detailTable: "RCT2",
        objType: 24,
        divisionPic: "Finance / Collection & Treasury",
        impactCategory: "gl_only",
        impactLabel: "Jurnal G/L (Kas / Bank)",
        affectsStock: false,
        affectsGl: true,
        impactDescription:
          "Tidak memengaruhi stok. Memosting jurnal penerimaan dana: Debit Kas/Bank / Kredit Piutang Pelanggan, serta menutup A/R Invoice terkait.",
        businessSummary:
          "Bukti pelunasan pembayaran yang diterima dari pelanggan.",
        adminNotes:
          "Relasi ke A/R Invoice tersimpan di RCT2 (InvType = 13, DocEntry = OINV.DocEntry).",
      },
    ],
  },
  {
    id: "production",
    title: "Produksi & Gudang (Inventory/Production)",
    subtitle: "Siklus Manufaktur & Mutasi Persediaan",
    description:
      "Alur pengelolaan formula produk (BOM), perintah kerja produksi, pengeluaran bahan baku ke lantai produksi, penerimaan barang jadi, hingga transfer antar gudang.",
    nodes: [
      {
        id: "prod-bom",
        step: 1,
        name: "Bill of Materials (BOM)",
        shortName: "BOM",
        headerTable: "OITT",
        detailTable: "ITT1",
        objType: 66,
        divisionPic: "Engineering / PPIC",
        impactCategory: "none",
        impactLabel: "Master Data (Tanpa Stok & G/L)",
        affectsStock: false,
        affectsGl: false,
        impactDescription:
          "Berfungsi sebagai master resep komponen dan kuantitas standar. Tidak memengaruhi stok maupun jurnal G/L.",
        businessSummary:
          "Struktur daftar bahan baku, sub-rakitan, dan resource yang dibutuhkan untuk memproduksi 1 unit barang jadi.",
        adminNotes:
          "OITT.Code merujuk ke ItemCode barang jadi pada OITM; komponennya tersimpan di ITT1.",
        connectorLabel: "Buat Perintah Kerja",
      },
      {
        id: "prod-wo",
        step: 2,
        name: "Production Order",
        shortName: "Production Order",
        headerTable: "OWOR",
        detailTable: "WOR1",
        objType: 202,
        divisionPic: "PPIC / Supervisor Produksi",
        impactCategory: "commitment",
        impactLabel: "Komitmen Komponen & Rencana Hasil",
        affectsStock: false,
        affectsGl: false,
        impactDescription:
          "Saat berstatus Released, komponen di WOR1 menjadi 'Committed' dan barang jadi di header menjadi 'Ordered'. Belum ada perubahan stok fisik maupun jurnal G/L.",
        businessSummary:
          "Perintah produksi resmi untuk memproduksi kuantitas tertentu barang jadi sesuai target tanggal selesai.",
        adminNotes:
          "Status utama: Planned (P), Released (R), Closed (L), Canceled (C). Hanya status Released yang bisa di-Issue/Receipt.",
        connectorLabel: "Keluarkan Bahan",
      },
      {
        id: "prod-issue",
        step: 3,
        name: "Issue for Production",
        shortName: "Issue for Prod",
        headerTable: "OIGE",
        detailTable: "IGE1",
        objType: 60,
        divisionPic: "Gudang Bahan Baku / Operator Produksi",
        impactCategory: "stock_and_gl",
        impactLabel: "Stok Fisik + Jurnal G/L (WIP)",
        affectsStock: true,
        affectsGl: true,
        impactDescription:
          "Mengurangi stok fisik bahan baku di gudang asal dan memosting jurnal: Debit Akun WIP (Work In Progress) / Kredit Persediaan Bahan Baku.",
        businessSummary:
          "Pencatatan pemakaian/pengambilan bahan baku dari gudang untuk diproses di lantai produksi.",
        adminNotes:
          "IGE1.BaseType = 202 & IGE1.BaseEntry = OWOR.DocEntry. Penting untuk metode Issue Manual.",
        connectorLabel: "Hasil Barang Jadi",
      },
      {
        id: "prod-receipt",
        step: 4,
        name: "Receipt from Production",
        shortName: "Receipt from Prod",
        headerTable: "OIGN",
        detailTable: "IGN1",
        objType: 59,
        divisionPic: "Gudang Barang Jadi / Produksi",
        impactCategory: "stock_and_gl",
        impactLabel: "Stok Fisik + Jurnal G/L (FG)",
        affectsStock: true,
        affectsGl: true,
        impactDescription:
          "Menambah stok fisik barang jadi ke gudang target dan memosting jurnal: Debit Persediaan Barang Jadi / Kredit Akun WIP.",
        businessSummary:
          "Pencatatan hasil produksi barang jadi yang masuk ke gudang penyimpanan siap jual/distribusi.",
        adminNotes:
          "IGN1.BaseType = 202 merujuk ke Production Order. Selisih biaya WIP dihitung saat Production Order ditutup (Closed).",
        connectorLabel: "Mutasi Gudang",
      },
      {
        id: "prod-transfer",
        step: 5,
        name: "Inventory Transfer",
        shortName: "Inv. Transfer",
        headerTable: "OWTR",
        detailTable: "WTR1",
        objType: 67,
        divisionPic: "Gudang / Logistik Internal",
        impactCategory: "stock_optional_gl",
        impactLabel: "Stok Antar Gudang (G/L Opsional)",
        affectsStock: true,
        affectsGl: true,
        impactDescription:
          "Mengurangi stok di gudang asal (Filler / FromWhsCod) dan menambah stok di gudang tujuan (ToWhsCode). Jurnal G/L hanya tercipta jika akun G/L kedua gudang berbeda.",
        businessSummary:
          "Perpindahan stok internal antar gudang (misalnya dari Gudang Produksi ke Gudang Distribusi Utama).",
        adminNotes:
          "Sering didahului Inventory Transfer Request (OWTQ / WTQ1, ObjType 1250000001) untuk persetujuan mutasi.",
      },
    ],
  },
];
