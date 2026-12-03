#!/bin/sh
# Nightly PostgreSQL backup for the production compose stack. Install with cron, e.g.:
#   15 3 * * * /opt/pickuply/backup.sh >> /var/log/pickuply-backup.log 2>&1
# Keeps 14 daily dumps locally; copy BACKUP_DIR off-site (object storage) for disaster recovery.
set -eu
BACKUP_DIR="${BACKUP_DIR:-/opt/pickuply/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"
docker compose -f "$(dirname "$0")/compose.production.yml" exec -T db \
  pg_dump -U pickuply --format=custom --no-owner pickuply > "$BACKUP_DIR/pickuply-$STAMP.dump"
# Fail loudly on empty dumps.
test -s "$BACKUP_DIR/pickuply-$STAMP.dump"
find "$BACKUP_DIR" -name 'pickuply-*.dump' -mtime +"$KEEP_DAYS" -delete
echo "backup ok: pickuply-$STAMP.dump"
