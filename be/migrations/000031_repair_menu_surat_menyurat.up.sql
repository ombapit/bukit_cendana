INSERT INTO permissions (name, code, module, description)
VALUES
  ('View Surat Menyurat', 'surat.view', 'surat', 'Can view correspondence requests'),
  ('Approve Surat', 'surat.approve', 'surat', 'Can approve or reject correspondence requests')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name IN ('admin', 'superadmin')
  AND p.code IN ('surat.view', 'surat.approve')
ON CONFLICT DO NOTHING;

INSERT INTO menus (id, name, path, icon, parent_id, sort_order, is_active, permission_id)
SELECT
  '36400000-0000-0000-0000-000000000001',
  'Surat Menyurat',
  '/transactions/surat',
  'file-text',
  '36000000-0000-0000-0000-000000000001',
  3,
  true,
  p.id
FROM permissions p
WHERE p.code = 'surat.view'
ON CONFLICT DO NOTHING;
