DELETE FROM menus WHERE id = '35100000-0000-0000-0000-000000000002';
DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE code LIKE 'lapak.%');
DELETE FROM permissions WHERE code LIKE 'lapak.%';
DROP TABLE IF EXISTS lapak;
