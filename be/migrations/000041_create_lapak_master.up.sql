CREATE TABLE IF NOT EXISTS lapak (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama VARCHAR(255) NOT NULL,
  no_telp VARCHAR(30) NOT NULL DEFAULT '',
  iuran NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO permissions (id, name, code, module, description) VALUES
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000001', 'View Lapak', 'lapak.view', 'lapak', 'Can view lapak master data'),
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000002', 'Create Lapak', 'lapak.create', 'lapak', 'Can create lapak master data'),
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000003', 'Update Lapak', 'lapak.update', 'lapak', 'Can update lapak master data'),
('4f5b1d32-4b0d-4bf5-9c2c-8a1e00000004', 'Delete Lapak', 'lapak.delete', 'lapak', 'Can delete lapak master data')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name IN ('admin', 'superadmin') AND p.code IN ('lapak.view', 'lapak.create', 'lapak.update', 'lapak.delete')
ON CONFLICT DO NOTHING;

INSERT INTO menus (id, name, path, icon, parent_id, sort_order, is_active, permission_id)
SELECT '35100000-0000-0000-0000-000000000002', 'Data Lapak', '/master-data/lapak', 'store', '35000000-0000-0000-0000-000000000001', 2, true, p.id
FROM permissions p WHERE p.code = 'lapak.view'
ON CONFLICT (id) DO NOTHING;
