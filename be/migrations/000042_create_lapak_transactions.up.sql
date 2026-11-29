CREATE TABLE IF NOT EXISTS lapak_transaksi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lapak_id UUID NOT NULL REFERENCES lapak(id) ON DELETE CASCADE,
  tanggal_lapak VARCHAR(6) NOT NULL,
  nominal NUMERIC(15,2) NOT NULL DEFAULT 0,
  metode_pembayaran VARCHAR(20) NOT NULL DEFAULT 'lainnya',
  gambar VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_lapak_transaksi_periode UNIQUE (lapak_id, tanggal_lapak)
);
CREATE INDEX IF NOT EXISTS idx_lapak_transaksi_tanggal ON lapak_transaksi(tanggal_lapak);

INSERT INTO permissions (id, name, code, module, description) VALUES
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000011', 'View Lapak Transactions', 'lapak-transaksi.view', 'lapak-transaksi', 'Can view lapak transactions'),
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000012', 'Create Lapak Transactions', 'lapak-transaksi.create', 'lapak-transaksi', 'Can create lapak transactions'),
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000013', 'Update Lapak Transactions', 'lapak-transaksi.update', 'lapak-transaksi', 'Can update lapak transactions'),
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000014', 'Delete Lapak Transactions', 'lapak-transaksi.delete', 'lapak-transaksi', 'Can delete lapak transactions')
ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('admin', 'superadmin') AND p.code IN ('lapak-transaksi.view', 'lapak-transaksi.create', 'lapak-transaksi.update', 'lapak-transaksi.delete')
ON CONFLICT DO NOTHING;
INSERT INTO menus (id, name, path, icon, parent_id, sort_order, is_active, permission_id)
SELECT '36200000-0000-0000-0000-000000000002', 'Transaksi Lapak', '/transactions/lapak/list', 'store', '36000000-0000-0000-0000-000000000001', 3, true, p.id
FROM permissions p WHERE p.code = 'lapak-transaksi.view'
ON CONFLICT (id) DO NOTHING;
