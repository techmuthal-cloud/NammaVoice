# Backup, Restoration & Deployment Operations

## Persistent Docker Volumes

- `pg_data`: PostgreSQL 16 database (`/var/lib/postgresql/data`).
- `evidence_data`: Uploaded citizen evidence files (`/app/backend/data/evidence`).

## PostgreSQL Backup & Restore

```bash
# Backup PostgreSQL database
docker compose exec -T postgres pg_dump -U nammavoice nammavoice > nammavoice_backup_$(date +%F).sql

# Restore PostgreSQL database
cat nammavoice_backup_YYYY-MM-DD.sql | docker compose exec -T postgres psql -U nammavoice nammavoice
```

## Evidence Volume Backup

```bash
docker run --rm -v nammavoice_evidence_data:/data -v $(pwd):/backup alpine tar czf /backup/evidence_backup.tar.gz -C /data .
```

## Operational Readiness Checks

- `GET /api/v1/health`: Liveness probe (`status: "ok"`).
- `GET /api/v1/ready`: PostgreSQL connectivity check (`SELECT 1`, returns `503` if database is unreachable).
- Always use `docker compose stop` / `docker compose up -d` (never `docker compose down -v`) to keep existing data volumes intact.
