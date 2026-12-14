import api from "./api";
import type {
  APIResponse,
  Finance,
  FinanceSummary,
  Pengumuman,
  PengumumanKategori,
  LoginRequest,
  LoginResponse,
  CreateUserRequest,
  UpdateUserRequest,
  UserResponse,
  ChangePasswordRequest,
  Role,
  CreateRoleRequest,
  UpdateRoleRequest,
  Permission,
  CreatePermissionRequest,
  UpdatePermissionRequest,
  Menu,
  CreateMenuRequest,
  UpdateMenuRequest,
  WargaWithLastPayment,
  WargaResponse,
  WargaLookup,
  WargaUpdate,
  CreateWargaRequest,
  UpdateWargaRequest,
  Lapak,
  CreateLapakRequest,
  UpdateLapakRequest,
  LapakTransaksi,
  IPLPaymentInitiation,
  AnggotaKeluarga,
  IPL,
  IPLReceiptGroup,
  PengambilanQurban,
  PenerimaQurban,
  ActivityLog,
  Surat,
} from "@/types";

// ============ Auth ============
export const authService = {
  login: (data: LoginRequest) =>
    api.post<APIResponse<LoginResponse>>("/auth/login", data),

  refresh: (refresh_token: string) =>
    api.post<APIResponse<LoginResponse>>("/auth/refresh", { refresh_token }),

  logout: () => api.post<APIResponse>("/auth/logout"),

  me: () => api.get<APIResponse<{ user_id: string; username: string; role_name: string }>>("/auth/me"),

  changePassword: (data: ChangePasswordRequest) =>
    api.put<APIResponse>("/auth/change-password", data),
};

// ============ Users ============
export const userService = {
  getAll: (page = 1, limit = 10) =>
    api.get<APIResponse<UserResponse[]>>(`/users?page=${page}&limit=${limit}`),

  getById: (id: string) =>
    api.get<APIResponse<UserResponse>>(`/users/${id}`),

  create: (data: CreateUserRequest) =>
    api.post<APIResponse<UserResponse>>("/users", data),

  update: (id: string, data: UpdateUserRequest) =>
    api.put<APIResponse<UserResponse>>(`/users/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/users/${id}`),

  resetPassword: (id: string, newPassword: string) =>
    api.put<APIResponse>(`/users/${id}/password`, { new_password: newPassword }),
};

// ============ Roles ============
export const roleService = {
  getAll: () =>
    api.get<APIResponse<Role[]>>("/roles"),

  getById: (id: string) =>
    api.get<APIResponse<Role>>(`/roles/${id}`),

  create: (data: CreateRoleRequest) =>
    api.post<APIResponse<Role>>("/roles", data),

  update: (id: string, data: UpdateRoleRequest) =>
    api.put<APIResponse<Role>>(`/roles/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/roles/${id}`),
};

// ============ Permissions ============
export const permissionService = {
  getAll: (module?: string) =>
    api.get<APIResponse<Permission[]>>(`/permissions${module ? `?module=${module}` : ""}`),

  getById: (id: string) =>
    api.get<APIResponse<Permission>>(`/permissions/${id}`),

  create: (data: CreatePermissionRequest) =>
    api.post<APIResponse<Permission>>("/permissions", data),

  update: (id: string, data: UpdatePermissionRequest) =>
    api.put<APIResponse<Permission>>(`/permissions/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/permissions/${id}`),
};

// ============ Menus ============
export const menuService = {
  getAll: () =>
    api.get<APIResponse<Menu[]>>("/menus"),

  getTree: () =>
    api.get<APIResponse<Menu[]>>("/menus/tree"),

  getMyMenus: () =>
    api.get<APIResponse<Menu[]>>("/menus/my"),

  getById: (id: string) =>
    api.get<APIResponse<Menu>>(`/menus/${id}`),

  create: (data: CreateMenuRequest) =>
    api.post<APIResponse<Menu>>("/menus", data),

  update: (id: string, data: UpdateMenuRequest) =>
    api.put<APIResponse<Menu>>(`/menus/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/menus/${id}`),
};

// ============ Warga ============
export const wargaService = {
  search: (query: string) =>
    api.get<APIResponse<WargaLookup[]>>(`/warga/search?q=${encodeURIComponent(query)}`),
  getAll: (page = 1, limit = 1000, tunggakan?: number) => {
    let url = `/warga?page=${page}&limit=${limit}`;
    if (tunggakan) url += `&tunggakan=${tunggakan}`;
    return api.get<APIResponse<WargaWithLastPayment[]>>(url);
  },

  getById: (id: string) =>
    api.get<APIResponse<WargaResponse>>(`/warga/${id}`),

  create: (data: CreateWargaRequest) =>
    api.post<APIResponse<WargaResponse>>("/warga", data),

  update: (id: string, data: UpdateWargaRequest) =>
    api.put<APIResponse<WargaResponse>>(`/warga/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/warga/${id}`),
};

export const wargaUpdateService = {
  create: (data: object) => api.post<APIResponse<WargaUpdate>>("/warga-updates", data),
  getAll: (page = 1, limit = 20, status = "", search = "") => {
    let url = `/warga-updates?page=${page}&limit=${limit}`;
    if (status) url += `&status=${encodeURIComponent(status)}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return api.get<APIResponse<WargaUpdate[]>>(url);
  },
  approve: (id: string, catatan = "") => api.post<APIResponse<WargaUpdate>>(`/warga-updates/${id}/approve`, { catatan }),
  reject: (id: string, catatan = "") => api.post<APIResponse<WargaUpdate>>(`/warga-updates/${id}/reject`, { catatan }),
};

// ============ Lapak ============
export const lapakService = {
  getAll: (page = 1, limit = 20, search = "") => {
    let url = `/lapak?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return api.get<APIResponse<Lapak[]>>(url);
  },
  getById: (id: string) => api.get<APIResponse<Lapak>>(`/lapak/${id}`),
  create: (data: CreateLapakRequest) => api.post<APIResponse<Lapak>>("/lapak", data),
  update: (id: string, data: UpdateLapakRequest) => api.put<APIResponse<Lapak>>(`/lapak/${id}`, data),
  delete: (id: string) => api.delete<APIResponse>(`/lapak/${id}`),
};

export const lapakTransaksiService = {
  getAll: (page = 1, limit = 20, search = "") => {
    let url = `/lapak-transaksi?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return api.get<APIResponse<LapakTransaksi[]>>(url);
  },
  create: (data: FormData) => api.post<APIResponse<LapakTransaksi[]>>("/lapak-transaksi", data, { headers: { "Content-Type": "multipart/form-data" } }),
  update: (id: string, data: FormData) => api.put<APIResponse<LapakTransaksi>>(`/lapak-transaksi/${id}`, data, { headers: { "Content-Type": "multipart/form-data" } }),
  delete: (id: string) => api.delete<APIResponse>(`/lapak-transaksi/${id}`),
};

// ============ Anggota Keluarga ============
export const anggotaKeluargaService = {
  getAll: () =>
    api.get<APIResponse<AnggotaKeluarga[]>>(`/anggota-keluarga`),

  getByWarga: (wargaId: string) =>
    api.get<APIResponse<AnggotaKeluarga[]>>(`/warga/${wargaId}/anggota`),

  create: (wargaId: string, data: { nama: string; status_hubungan?: string; no_telp?: string }) =>
    api.post<APIResponse<AnggotaKeluarga>>(`/warga/${wargaId}/anggota`, data),

  update: (id: string, data: { nama?: string; status_hubungan?: string; no_telp?: string }) =>
    api.put<APIResponse<AnggotaKeluarga>>(`/anggota-keluarga/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/anggota-keluarga/${id}`),
};

// ============ Finance ============
export const financeService = {
  getAll: (page = 1, limit = 20, search = "", dateFrom = "", dateTo = "", metodePembayaran = "", kategori = "") => {
    let url = `/finance?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (dateFrom) url += `&date_from=${dateFrom}`;
    if (dateTo) url += `&date_to=${dateTo}`;
    if (metodePembayaran) url += `&metode_pembayaran=${encodeURIComponent(metodePembayaran)}`;
    if (kategori) url += `&kategori=${encodeURIComponent(kategori)}`;
    return api.get<APIResponse<Finance[]>>(url);
  },

  getSummary: (dateFrom = "", dateTo = "", metodePembayaran = "", kategori = "") => {
    let url = "/finance/summary";
    if (dateFrom || dateTo) {
      const params = new URLSearchParams();
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      if (metodePembayaran) params.set("metode_pembayaran", metodePembayaran);
      if (kategori) params.set("kategori", kategori);
      url += `?${params.toString()}`;
    } else if (metodePembayaran || kategori) {
      const params = new URLSearchParams();
      if (metodePembayaran) params.set("metode_pembayaran", metodePembayaran);
      if (kategori) params.set("kategori", kategori);
      url += `?${params.toString()}`;
    }
    return api.get<APIResponse<FinanceSummary>>(url);
  },

  create: (data: FormData) =>
    api.post<APIResponse<Finance>>("/finance", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  update: (id: string, data: FormData) =>
    api.put<APIResponse<Finance>>(`/finance/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  delete: (id: string) =>
    api.delete<APIResponse>(`/finance/${id}`),
};

// ============ Pengumuman ============
export const pengumumanService = {
  getAll: (page = 1, limit = 12, search = "", kategori = "", publishedOnly = false) => {
    let url = `/pengumuman?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (kategori) url += `&kategori=${encodeURIComponent(kategori)}`;
    if (publishedOnly) url += `&published_only=true`;
    return api.get<APIResponse<Pengumuman[]>>(url);
  },

  getById: (id: string) =>
    api.get<APIResponse<Pengumuman>>(`/pengumuman/${id}`),

  getBySlug: (slug: string) =>
    api.get<APIResponse<Pengumuman>>(`/pengumuman/slug/${encodeURIComponent(slug)}`),

  create: (data: FormData) =>
    api.post<APIResponse<Pengumuman>>("/pengumuman", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  update: (id: string, data: FormData) =>
    api.put<APIResponse<Pengumuman>>(`/pengumuman/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  delete: (id: string) =>
    api.delete<APIResponse>(`/pengumuman/${id}`),
};

export const pengumumanKategoriService = {
  getAll: () => api.get<APIResponse<PengumumanKategori[]>>("/pengumuman-kategori"),
  create: (nama: string) => api.post<APIResponse<PengumumanKategori>>("/pengumuman-kategori", { nama }),
  update: (id: string, nama: string) => api.put<APIResponse<PengumumanKategori>>(`/pengumuman-kategori/${id}`, { nama }),
  delete: (id: string) => api.delete<APIResponse>(`/pengumuman-kategori/${id}`),
};

// ============ IPL ============
export const iplService = {
  getAll: (page = 1, limit = 20, search = "", blok = "", periode = "") => {
    let url = `/ipls?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (blok) url += `&blok=${encodeURIComponent(blok)}`;
    if (periode) url += `&periode=${encodeURIComponent(periode)}`;
    return api.get<APIResponse<IPL[]>>(url);
  },

  getReceiptGroup: (id: string) =>
    api.get<APIResponse<IPLReceiptGroup>>(`/ipls/${id}/receipt`),

  create: (data: FormData) =>
    api.post<APIResponse<IPL>>("/ipls", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  update: (id: string, data: FormData) =>
    api.put<APIResponse<IPL>>(`/ipls/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),

  delete: (id: string) =>
    api.delete<APIResponse>(`/ipls/${id}`),
};

export const iplPaymentService = {
  initiate: (data: { warga_id: string; tanggal_ipl: string; tanggal_ipl_end: string }) =>
    api.post<APIResponse<IPLPaymentInitiation>>("/ipl-payments", data),
  getStatus: (referenceId: string) =>
    api.get<APIResponse<IPLPaymentInitiation & { status: string }>>(`/ipl-payments/${referenceId}/status`),
};

// ============ Activity Logs ============
export const activityLogService = {
  getAll: (page = 1, limit = 20, search = "") => {
    let url = `/activity-logs?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return api.get<APIResponse<ActivityLog[]>>(url);
  },

  track: (path: string) =>
    api.post<APIResponse>("/activity-logs", {
      path,
      user_agent: navigator.userAgent,
      referer: document.referrer,
    }),
};

export const suratService = {
  create: (data: unknown) => api.post<APIResponse<Surat>>("/surat", data, data instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined),
  getAll: (page = 1, limit = 20, status = "", jenis = "", search = "", dateFrom = "", dateTo = "") => {
    const p = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) p.set("status", status); if (jenis) p.set("jenis_surat", jenis); if (search) p.set("search", search); if (dateFrom) p.set("date_from", dateFrom); if (dateTo) p.set("date_to", dateTo);
    return api.get<APIResponse<Surat[]>>(`/surat?${p.toString()}`);
  },
  updateStatus: (id: string, status: string, catatan_admin = "") => api.put<APIResponse<Surat>>(`/surat/${id}/status`, { status, catatan_admin }),
  update: (id: string, data: Partial<Surat> | FormData) => api.put<APIResponse<Surat>>(`/surat/${id}`, data, data instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined),
};

// ============ Penerima Qurban ============
export const penerimaQurbanService = {
  getAll: (page = 1, limit = 1000, search = "") => {
    let url = `/penerima-qurban?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return api.get<APIResponse<PenerimaQurban[]>>(url);
  },

  create: (data: { nama: string; blok: string; no_telp?: string; kondisi_rumah?: string }) =>
    api.post<APIResponse<PenerimaQurban>>("/penerima-qurban", data),

  update: (id: string, data: { nama?: string; blok?: string; no_telp?: string; kondisi_rumah?: string }) =>
    api.put<APIResponse<PenerimaQurban>>(`/penerima-qurban/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/penerima-qurban/${id}`),
};

// ============ Qurban ============
export const qurbanService = {
  getAll: (page = 1, limit = 100, search = "") => {
    let url = `/qurban?page=${page}&limit=${limit}`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    return api.get<APIResponse<PengambilanQurban[]>>(url);
  },

  create: (data: { penerima_qurban_id: string; status: string }) =>
    api.post<APIResponse<PengambilanQurban>>("/qurban", data),

  update: (id: string, data: { status: string }) =>
    api.put<APIResponse<PengambilanQurban>>(`/qurban/${id}`, data),

  delete: (id: string) =>
    api.delete<APIResponse>(`/qurban/${id}`),
};
