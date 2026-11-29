DROP TABLE IF EXISTS lapak_transaksi;
DELETE FROM menus WHERE id = '36200000-0000-0000-0000-000000000002';
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code LIKE 'lapak-transaksi.%');
DELETE FROM permissions WHERE code LIKE 'lapak-transaksi.%';
