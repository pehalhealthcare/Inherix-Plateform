-- 0019_seed_document_categories.sql
-- Seed default document categories if not already present

WITH default_categories (id, category_name, description) AS (
  VALUES
    ('c0000000-0000-0000-0000-000000000001'::uuid, 'Identity Documents', 'Passports, Aadhaar, National IDs, Driver Licenses, Voter Cards'),
    ('c0000000-0000-0000-0000-000000000002'::uuid, 'Health Documents', 'Medical Records, Prescriptions, Health Insurance, Hospital Reports'),
    ('c0000000-0000-0000-0000-000000000003'::uuid, 'Financial Documents', 'Bank Passbooks, Statements, Fixed Deposits, Demat, Tax Returns'),
    ('c0000000-0000-0000-0000-000000000004'::uuid, 'Property Documents', 'House Registry, Title Deeds, Sale Deeds, Rent Agreements, Land Records'),
    ('c0000000-0000-0000-0000-000000000005'::uuid, 'Legal Documents', 'Wills, Power of Attorney, Trust Deeds, Marriage Certificates, Affidavits'),
    ('c0000000-0000-0000-0000-000000000006'::uuid, 'Other Documents', 'Employment Contracts, Vehicle Registrations, Utility Bills, Miscellaneous')
)
INSERT INTO document_categories (id, category_name, description, is_active, created_at)
SELECT defaults.id, defaults.category_name, defaults.description, TRUE, CURRENT_TIMESTAMP
FROM default_categories AS defaults
WHERE NOT EXISTS (
  SELECT 1
  FROM document_categories AS existing
  WHERE lower(existing.category_name) = lower(defaults.category_name)
)
ON CONFLICT (id) DO NOTHING;
