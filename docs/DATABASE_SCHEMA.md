# Planned database schema

Use UUID primary keys and UTC timestamptz for event times. Apply migrations in the database milestone.

| Table               | Columns beyond id                                                                                                                             | Relationships and integrity                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| users               | locale text, role text, created_at timestamptz                                                                                                | Validate locale and constrain citizen/admin roles                                                      |
| categories          | slug text, labels jsonb                                                                                                                       | Unique slug                                                                                            |
| authorities         | name text, jurisdiction geometry(MultiPolygon,4326), submission_mode text                                                                     | Check supported modes and index jurisdiction with GiST                                                 |
| complaints          | user_id uuid, category_id uuid, authority_id uuid nullable, public_ref text, description text, status text, created_at timestamptz            | FKs to users/categories/authorities, unique reference, index owner/date and category/status/date       |
| complaint_locations | complaint_id uuid, point geography(Point,4326) nullable, address text, landmark text, accuracy_m numeric nullable                             | Unique complaint FK, GiST on point, require point or nonblank address/landmark                         |
| evidence            | complaint_id uuid, storage_key text, mime_type text, bytes integer, created_at timestamptz                                                    | Complaint FK, unique storage key and positive size                                                     |
| conversations       | complaint_id uuid nullable, user_id uuid, turns jsonb, expires_at timestamptz                                                                 | User/complaint FKs and expiry index                                                                    |
| status_history      | complaint_id uuid, actor_id uuid nullable, status text, created_at timestamptz                                                                | Complaint/user FKs, index complaint/time                                                               |
| submission_records  | complaint_id uuid, authority_id uuid, mode text, state text, evidence_ref text nullable, external_ref text nullable, attempted_at timestamptz | Complaint/authority FKs, index complaint/time and require verification evidence for acknowledged state |

Persist complaint, initial history and internal reference in one transaction. Validate status transitions, avoid cascading deletion of audit records, and define retention and anonymization before collecting real reports.
