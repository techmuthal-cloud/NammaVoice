INSERT INTO complaint_categories (id, label_en, label_kn, label_hi, default_authority_type)
VALUES
  ('roads', 'Roads and potholes', 'ರಸ್ತೆ ಮತ್ತು ಗುಂಡಿಗಳು', 'सड़क और गड्ढे', 'Municipal road authority'),
  ('garbage', 'Garbage and sanitation', 'ಕಸ ಮತ್ತು ನೈರ್ಮಲ್ಯ', 'कचरा और स्वच्छता', 'Municipal sanitation department'),
  ('water', 'Water supply', 'ನೀರು ಸರಬರಾಜು', 'पानी की आपूर्ति', 'Local water supply board'),
  ('drainage', 'Drainage', 'ಚರಂಡಿ', 'नाली और सीवर', 'Municipal drainage department'),
  ('electricity', 'Electricity', 'ವಿದ್ಯುತ್', 'बिजली', 'Electricity distribution utility'),
  ('streetlights', 'Streetlights', 'ಬೀದಿ ದೀಪಗಳು', 'स्ट्रीट लाइट', 'Municipal electrical department'),
  ('transport', 'Public transport', 'ಸಾರ್ವಜನಿಕ ಸಾರಿಗೆ', 'सार्वजनिक परिवहन', 'Public transport authority'),
  ('facilities', 'Public facilities', 'ಸಾರ್ವಜನಿಕ ಸೌಲಭ್ಯಗಳು', 'सार्वजनिक सुविधाएं', 'Municipal facilities department'),
  ('environment', 'Environment', 'ಪರಿಸರ', 'पर्यावरण', 'Pollution or forest authority'),
  ('other', 'Other civic issue', 'ಇತರ ನಾಗರಿಕ ಸಮಸ್ಯೆ', 'अन्य नागरिक समस्या', 'General civic grievance cell')
ON CONFLICT (id) DO NOTHING;

INSERT INTO authorities (id, name, department, category_id, city, state, portal_url, verification_status, notes)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'BBMP Sahaaya (Roads)', 'Road Infrastructure', 'roads', 'Bengaluru', 'Karnataka', 'https://bbmp.gov.in', 'verified_portal', 'Official municipal portal for Bengaluru road grievances; assisted submission only.'),
  ('11111111-1111-4111-8111-111111111102', 'BBMP Solid Waste Management', 'Sanitation', 'garbage', 'Bengaluru', 'Karnataka', 'https://bbmp.gov.in', 'verified_portal', 'Official municipal portal for Bengaluru solid waste.'),
  ('11111111-1111-4111-8111-111111111103', 'BWSSB Grievance Cell', 'Water Supply & Sewerage', 'water', 'Bengaluru', 'Karnataka', 'https://bwssb.karnataka.gov.in', 'verified_portal', 'Official water supply and sewerage board for Bengaluru.'),
  ('11111111-1111-4111-8111-111111111104', 'BESCOM Consumer Grievances', 'Electricity Supply', 'electricity', 'Bengaluru', 'Karnataka', 'https://bescom.karnataka.gov.in', 'verified_portal', 'Official electricity distribution utility for Bengaluru.'),
  ('11111111-1111-4111-8111-111111111105', 'State Public Grievance Portal (Candidate)', 'General Civic Cell', 'other', NULL, NULL, NULL, 'candidate_unverified', 'Generic fallback; jurisdiction not verified.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO routing_rules (id, category_id, city, state, authority_id, submission_mode, priority)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'roads', 'Bengaluru', 'Karnataka', '11111111-1111-4111-8111-111111111101', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222202', 'garbage', 'Bengaluru', 'Karnataka', '11111111-1111-4111-8111-111111111102', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222203', 'water', 'Bengaluru', 'Karnataka', '11111111-1111-4111-8111-111111111103', 'assisted', 10),
  ('22222222-2222-4222-8222-222222222204', 'electricity', 'Bengaluru', 'Karnataka', '11111111-1111-4111-8111-111111111104', 'assisted', 10)
ON CONFLICT (id) DO NOTHING;
