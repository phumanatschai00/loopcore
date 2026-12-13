-- LOOPCORE v3 — Migration 010: Fine-grained KYC & Payment Slip Permissions
-- Replaces role-name checks with explicit permission codes:
--   kyc.view        -> super_admin, admin, sales
--   kyc.reveal      -> super_admin, admin
--   payments.verify -> super_admin, admin, sales
-- Idempotent migration

INSERT INTO permissions (code, name, module, description)
VALUES
  (
    'kyc.view',
    'View Trade-in KYC Documents',
    'trade_ins',
    'Request short-lived signed URLs to view customer KYC ID photos'
  ),
  (
    'kyc.reveal',
    'Reveal Full Trade-in KYC National ID',
    'trade_ins',
    'Decrypt and reveal full 13-digit Trade-in KYC national ID with reason & audit'
  ),
  (
    'payments.verify',
    'Verify Payment Slips',
    'orders',
    'View customer payment slips and approve or reject payment verification'
  )
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    module = EXCLUDED.module,
    description = EXCLUDED.description;

-- Grant kyc.view & payments.verify to super_admin, admin, sales
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN ('kyc.view', 'payments.verify')
WHERE r.code IN ('super_admin', 'admin', 'sales')
ON CONFLICT DO NOTHING;

-- Grant kyc.reveal to super_admin, admin ONLY
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code = 'kyc.reveal'
WHERE r.code IN ('super_admin', 'admin')
ON CONFLICT DO NOTHING;

-- Enforce least privilege: warehouse, technician, customer must NOT have kyc.view, kyc.reveal, or payments.verify
DELETE FROM role_permissions
WHERE role_id IN (SELECT id FROM roles WHERE code IN ('warehouse', 'technician', 'customer'))
  AND permission_id IN (
    SELECT id FROM permissions WHERE code IN ('kyc.view', 'kyc.reveal', 'payments.verify')
  );

-- Also ensure sales does NOT have kyc.reveal
DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE code = 'sales')
  AND permission_id = (SELECT id FROM permissions WHERE code = 'kyc.reveal');
