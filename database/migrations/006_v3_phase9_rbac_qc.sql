-- LOOPCORE v3 Phase 9: 6-Tier RBAC Least-Privilege Matrix & Lab 32-Point QC Permission
-- Idempotent migration

INSERT INTO permissions (code, name, module, description)
VALUES (
  'qc.manage',
  'Manage Lab 32-Point QC & Grading',
  'qc',
  'Record Lab 32-point test results, temperatures, burn-in hours, and assign Certified grades'
)
ON CONFLICT (code) DO NOTHING;

-- Grant qc.manage to super_admin, admin, and technician
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code = 'qc.manage'
WHERE r.code IN ('super_admin', 'admin', 'technician')
ON CONFLICT DO NOTHING;

-- Enforce least-privilege boundaries per Section 12 Table:
-- technician: dashboard.view, qc.manage, repairs.manage (remove products.manage, trade_ins.manage)
DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE code = 'technician')
  AND permission_id IN (
    SELECT id FROM permissions WHERE code IN ('products.manage', 'trade_ins.manage')
  );

-- warehouse: dashboard.view, inventory.manage, orders.manage (remove products.manage)
DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE code = 'warehouse')
  AND permission_id IN (
    SELECT id FROM permissions WHERE code IN ('products.manage')
  );

-- admin: never receives settings.manage or users.manage
DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE code = 'admin')
  AND permission_id IN (
    SELECT id FROM permissions WHERE code IN ('settings.manage', 'users.manage')
  );
