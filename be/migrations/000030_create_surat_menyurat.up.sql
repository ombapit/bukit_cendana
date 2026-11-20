CREATE TABLE IF NOT EXISTS surat_menyurat (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), jenis_surat VARCHAR(30) NOT NULL,
  nama_pemohon VARCHAR(255) NOT NULL, nik VARCHAR(30) DEFAULT '', alamat TEXT DEFAULT '',
  keperluan TEXT DEFAULT '', tujuan VARCHAR(255) DEFAULT '', keterangan TEXT DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu', catatan_admin TEXT DEFAULT '',
  approved_at TIMESTAMPTZ NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO permissions (name,code,module,description) VALUES
('View Surat Menyurat','surat.view','surat','Can view correspondence requests'),
('Approve Surat','surat.approve','surat','Can approve or reject correspondence requests') ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE r.name IN ('admin','superadmin') AND p.code IN ('surat.view','surat.approve') ON CONFLICT DO NOTHING;
INSERT INTO menus (id,name,path,icon,parent_id,sort_order,is_active,permission_id) VALUES
('36400000-0000-0000-0000-000000000001','Surat Menyurat','/transactions/surat','file-text','36000000-0000-0000-0000-000000000001',4,true,(SELECT id FROM permissions WHERE code = 'surat.view')) ON CONFLICT DO NOTHING;
