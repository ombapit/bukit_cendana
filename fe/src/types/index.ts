export interface APIResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: Meta;
}

export interface Surat {
  id: string; jenis_surat: "pengantar" | "keterangan" | "domisili" | "kematian" | "pindah"; nomor_surat?: string;
  nama_pemohon: string; nik?: string; alamat?: string; keperluan?: string; tujuan?: string;
  keterangan?: string; detail_data?: Record<string, unknown>; lampiran?: string; lampiran_list?: string[]; status: "menunggu" | "disetujui" | "ditolak"; catatan_admin?: string;
  approved_at?: string; created_at: string;
}

export interface IPLPaymentInitiation {
  reference_id: string;
  payment_url: string;
  jumlah_bulan: number;
  total_amount: number;
  warga_nama: string;
  warga_blok: string;
  tanggal_ipl_start: string;
  tanggal_ipl_end: string;
}

export interface Meta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  user: UserResponse;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  is_active: boolean;
  role_id: string;
  role?: Role;
  last_login?: string;
  created_at: string;
  updated_at: string;
}

export interface UserResponse {
  id: string;
  username: string;
  email: string;
  full_name: string;
  is_active: boolean;
  role?: Role;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
  full_name: string;
  role_id: string;
}

export interface UpdateUserRequest {
  email?: string;
  full_name?: string;
  is_active?: boolean;
  role_id?: string;
}

export interface ChangePasswordRequest {
  old_password: string;
  new_password: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  permissions?: Permission[];
  created_at: string;
  updated_at: string;
}

export interface CreateRoleRequest {
  name: string;
  description: string;
  permission_ids?: string[];
}

export interface UpdateRoleRequest {
  name?: string;
  description?: string;
  is_active?: boolean;
  permission_ids?: string[];
}

export interface Permission {
  id: string;
  name: string;
  code: string;
  module: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePermissionRequest {
  name: string;
  code: string;
  module: string;
  description: string;
}

export interface UpdatePermissionRequest {
  name?: string;
  code?: string;
  module?: string;
  description?: string;
}

export interface Menu {
  id: string;
  name: string;
  path: string;
  icon: string;
  parent_id?: string;
  children?: Menu[];
  sort_order: number;
  is_active: boolean;
  permission_id?: string;
  permission?: Permission;
  created_at: string;
  updated_at: string;
}

export interface CreateMenuRequest {
  name: string;
  path?: string;
  icon?: string;
  parent_id?: string;
  sort_order?: number;
  permission_id?: string;
}

export interface UpdateMenuRequest {
  name?: string;
  path?: string;
  icon?: string;
  parent_id?: string;
  sort_order?: number;
  is_active?: boolean;
  permission_id?: string;
}

export interface Warga {
  id: string;
  nama: string;
  blok: string;
  agama?: string;
  no_telp?: string;
  iuran: number;
  created_at: string;
  updated_at: string;
}

export interface WargaResponse {
  id: string;
  nama: string;
  blok: string;
  agama?: string;
  no_telp?: string;
  pemilik?: string;
  no_telp_pemilik?: string;
  alamat_email?: string;
  iuran: number;
  kondisi_rumah?: string;
  notes?: string;
}

export interface WargaLookup {
  id: string;
  nama: string;
  blok: string;
}

export interface CreateWargaRequest {
  nama: string;
  blok: string;
  agama?: string;
  no_telp?: string;
  pemilik?: string;
  no_telp_pemilik?: string;
  alamat_email?: string;
  iuran: number;
  kondisi_rumah?: string;
  notes?: string;
}

export interface UpdateWargaRequest {
  nama?: string;
  blok?: string;
  agama?: string;
  no_telp?: string;
  pemilik?: string;
  no_telp_pemilik?: string;
  alamat_email?: string;
  iuran?: number;
  kondisi_rumah?: string;
  notes?: string;
}

export interface Lapak {
  id: string;
  nama: string;
  no_telp: string;
  iuran: number;
  bayar_terakhir?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateLapakRequest {
  nama: string;
  no_telp?: string;
  iuran: number;
}

export interface UpdateLapakRequest {
  nama?: string;
  no_telp?: string;
  iuran?: number;
}

export interface WargaWithLastPayment {
  id: string;
  nama: string;
  blok: string;
  agama?: string;
  no_telp?: string;
  pemilik?: string;
  no_telp_pemilik?: string;
  alamat_email?: string;
  iuran: number;
  kondisi_rumah?: string;
  notes?: string;
  qr_code?: string;
  last_payment: string;
}

export interface WargaUpdate {
  id: string;
  warga_id: string;
  target_blok: string;
  nama: string;
  blok: string;
  no_telp: string;
  pemilik: string;
  no_telp_pemilik: string;
  alamat_email: string;
  agama: string;
  iuran: number;
  kondisi_rumah: string;
  notes: string;
  status: "menunggu" | "disetujui" | "ditolak" | string;
  catatan_admin: string;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
}

export interface AnggotaKeluarga {
  id: string;
  warga_id: string;
  nama: string;
  status_hubungan: string;
  no_telp: string;
  created_at: string;
  updated_at: string;
}

export interface Finance {
  id: string;
  nama_transaksi: string;
  deskripsi: string;
  kategori: string;
  debit: number;
  kredit: number;
  gambar: string;
  referensi_id?: string;
  referensi_tipe: string;
  metode_pembayaran?: "cash" | "transfer" | "qris" | "lainnya";
  timestamp: string;
  created_at: string;
  updated_at: string;
}

export interface FinanceSummary {
  total_kredit: number;
  total_debit: number;
  saldo: number;
}

export interface CreateFinanceRequest {
  nama_transaksi: string;
  deskripsi?: string;
  kategori?: string;
  debit: number;
  kredit: number;
  timestamp: string;
}

export interface UpdateFinanceRequest {
  nama_transaksi?: string;
  deskripsi?: string;
  kategori?: string;
  debit?: number;
  kredit?: number;
  timestamp?: string;
}

export interface Pengumuman {
  id: string;
  judul: string;
  slug: string;
  konten: string;
  gambar: string;
  kategori: string;
  tags: string;
  is_published: boolean;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface PengumumanKategori {
  id: string;
  nama: string;
  created_at: string;
  updated_at: string;
}

export interface IPL {
  id: string;
  warga_id: string;
  warga_nama: string;
  warga_blok: string;
  tanggal_ipl: string;
  nominal: number;
  metode_pembayaran: "cash" | "transfer" | "qris" | "lainnya";
  gambar: string;
  created_at: string;
}

export interface IPLReceiptGroup {
  tanggal_ipl_start: string;
  tanggal_ipl_end: string;
  total_nominal: number;
  jumlah_bulan: number;
}

export interface PenerimaQurban {
  id: string;
  nama: string;
  blok: string;
  no_telp?: string;
  kondisi_rumah?: string;
  qr_code?: string;
  created_at: string;
  updated_at: string;
}

export interface LapakTransaksi {
  id: string;
  lapak_id: string;
  lapak_nama: string;
  tanggal_lapak: string;
  nominal: number;
  metode_pembayaran: "cash" | "transfer" | "qris" | "lainnya";
  gambar: string;
  created_at: string;
}

export interface PengambilanQurban {
  id: string;
  penerima_qurban_id: string;
  nama_warga: string;
  blok_warga: string;
  status: string;
  created_by: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  path: string;
  ip: string;
  user_agent: string;
  referer: string;
  created_at: string;
}
