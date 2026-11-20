INSERT INTO permissions (name, code, module, description)
VALUES ('View Surat Menyurat', 'surat.view', 'surat', 'Can view correspondence requests')
ON CONFLICT (code) DO NOTHING;

INSERT INTO menus (id, name, path, icon, parent_id, sort_order, is_active, permission_id)
SELECT
  gen_random_uuid(),
  'Surat Menyurat',
  '/transactions/surat',
  'file-text',
  '36000000-0000-0000-0000-000000000001'::uuid,
  4,
  true,
  p.id
FROM permissions p
WHERE p.code = 'surat.view'
  AND NOT EXISTS (SELECT 1 FROM menus WHERE path = '/transactions/surat');
