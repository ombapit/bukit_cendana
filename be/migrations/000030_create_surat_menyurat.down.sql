DELETE FROM menus WHERE path='/transactions/surat';
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code IN ('surat.view','surat.approve'));
DELETE FROM permissions WHERE code IN ('surat.view','surat.approve');
DROP TABLE IF EXISTS surat_menyurat;
