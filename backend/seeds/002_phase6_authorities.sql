UPDATE authorities
SET official_website = portal_url,
    verification_source = 'Official Karnataka / Bengaluru municipal portal directory',
    verified_date = '2026-11-28',
    supported_submission_mode = 'assisted'
WHERE id IN (
  '11111111-1111-4111-8111-111111111101',
  '11111111-1111-4111-8111-111111111102',
  '11111111-1111-4111-8111-111111111103',
  '11111111-1111-4111-8111-111111111104'
);

INSERT INTO authorities (
  id, name, department, category_id, city, state, portal_url,
  official_website, verification_source, verified_date,
  verification_status, supported_submission_mode, notes
)
VALUES
  (
    '11111111-1111-4111-8111-111111111106',
    'BBMP Electrical Department',
    'Streetlights',
    'streetlights',
    'Bengaluru',
    'Karnataka',
    'https://bbmp.gov.in',
    'https://bbmp.gov.in',
    'BBMP official portal',
    '2026-11-28',
    'verified_portal',
    'assisted',
    'Bengaluru municipal streetlight maintenance; assisted submission only.'
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'BWSSB Underground Drainage',
    'Sewerage & Drainage',
    'drainage',
    'Bengaluru',
    'Karnataka',
    'https://bwssb.karnataka.gov.in',
    'https://bwssb.karnataka.gov.in',
    'BWSSB official portal',
    '2026-11-28',
    'verified_portal',
    'assisted',
    'Bengaluru sewerage and drainage grievances; assisted submission only.'
  ),
  (
    '11111111-1111-4111-8111-111111111108',
    'Mysuru City Corporation (Roads)',
    'Public Works & Roads',
    'roads',
    'Mysuru',
    'Karnataka',
    'https://mysurucity.mrc.gov.in',
    'https://mysurucity.mrc.gov.in',
    'Mysuru City Corporation official portal',
    '2026-11-28',
    'verified_portal',
    'assisted',
    'Mysuru municipal roads and pothole grievances; assisted submission only.'
  ),
  (
    '11111111-1111-4111-8111-111111111109',
    'Mysuru City Corporation (Sanitation)',
    'Solid Waste Management',
    'garbage',
    'Mysuru',
    'Karnataka',
    'https://mysurucity.mrc.gov.in',
    'https://mysurucity.mrc.gov.in',
    'Mysuru City Corporation official portal',
    '2026-11-28',
    'verified_portal',
    'assisted',
    'Mysuru solid waste and sanitation grievances; assisted submission only.'
  ),
  (
    '11111111-1111-4111-8111-111111111110',
    'Mysuru City Corporation (Water)',
    'Water Supply',
    'water',
    'Mysuru',
    'Karnataka',
    'https://mysurucity.mrc.gov.in',
    'https://mysurucity.mrc.gov.in',
    'Mysuru City Corporation official portal',
    '2026-11-28',
    'verified_portal',
    'assisted',
    'Mysuru water supply grievances; assisted submission only.'
  ),
  (
    '11111111-1111-4111-8111-111111111111',
    'CESC Mysuru',
    'Electricity Distribution',
    'electricity',
    'Mysuru',
    'Karnataka',
    'https://cescmysore.karnataka.gov.in',
    'https://cescmysore.karnataka.gov.in',
    'CESC Mysuru official portal',
    '2026-11-28',
    'verified_portal',
    'assisted',
    'Chamundeshwari Electricity Supply Corporation (Mysuru); assisted submission only.'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO routing_rules (id, category_id, city, state, authority_id, submission_mode, priority)
VALUES
  ('22222222-2222-4222-8222-222222222205', 'streetlights', 'Bengaluru', 'Karnataka', '11111111-1111-4111-8111-111111111106', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222206', 'drainage', 'Bengaluru', 'Karnataka', '11111111-1111-4111-8111-111111111107', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222207', 'roads', 'Mysuru', 'Karnataka', '11111111-1111-4111-8111-111111111108', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222208', 'garbage', 'Mysuru', 'Karnataka', '11111111-1111-4111-8111-111111111109', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222209', 'water', 'Mysuru', 'Karnataka', '11111111-1111-4111-8111-111111111110', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222210', 'electricity', 'Mysuru', 'Karnataka', '11111111-1111-4111-8111-111111111111', 'assisted', 10)
ON CONFLICT (id) DO NOTHING;
