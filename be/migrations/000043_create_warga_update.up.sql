ALTER TABLE warga ADD COLUMN IF NOT EXISTS pemilik VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE warga ADD COLUMN IF NOT EXISTS alamat_email VARCHAR(255) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS warga_update (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warga_id UUID NOT NULL REFERENCES warga(id) ON DELETE CASCADE,
  target_blok VARCHAR(50) NOT NULL,
  nama VARCHAR(255) NOT NULL,
  blok VARCHAR(50) NOT NULL,
  no_telp VARCHAR(20) NOT NULL DEFAULT '',
  pemilik VARCHAR(255) NOT NULL DEFAULT '',
  alamat_email VARCHAR(255) NOT NULL DEFAULT '',
  agama VARCHAR(50) NOT NULL DEFAULT '',
  iuran NUMERIC(12,2) NOT NULL DEFAULT 0,
  kondisi_rumah VARCHAR(50) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu',
  catatan_admin TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_warga_update_status ON warga_update(status);
CREATE INDEX IF NOT EXISTS idx_warga_update_target_blok ON warga_update(target_blok);

INSERT INTO permissions (id, name, code, module, description) VALUES
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000021', 'View Warga Updates', 'warga-update.view', 'warga-update', 'Can view resident update requests'),
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000022', 'Approve Warga Updates', 'warga-update.approve', 'warga-update', 'Can approve or reject resident update requests')
ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('admin', 'superadmin') AND p.code IN ('warga-update.view', 'warga-update.approve')
ON CONFLICT DO NOTHING;
INSERT INTO menus (id, name, path, icon, parent_id, sort_order, is_active, permission_id)
SELECT '35100000-0000-0000-0000-000000000003', 'Pengajuan Update Warga', '/master-data/warga-update', 'user-check', '35000000-0000-0000-0000-000000000001', 3, true, p.id
FROM permissions p WHERE p.code = 'warga-update.view'
ON CONFLICT (id) DO NOTHING;
