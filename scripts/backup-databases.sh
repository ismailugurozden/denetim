#!/usr/bin/env bash
set -euo pipefail

BACKUP_ROOT="${1:-./backups}"
RETENTION_DAYS="${2:-14}"

for container in isohaccp_customer_postgres isohaccp_staff_postgres; do
  if [ "$(docker inspect -f '{{.State.Running}}' "${container}" 2>/dev/null || true)" != "true" ]; then
    echo "ERROR: Container '${container}' is not running; aborting dual-DB backup." >&2
    exit 1
  fi
done

STAMP="$(date -u +%Y%m%d_%H%M%S)"
TARGET_DIR="${BACKUP_ROOT}/${STAMP}"
mkdir -p "${TARGET_DIR}"

CUST_FILE="${TARGET_DIR}/isohaccp_customer_${STAMP}.sql"
STAFF_FILE="${TARGET_DIR}/isohaccp_staff_${STAMP}.sql"

docker exec isohaccp_customer_postgres pg_dump -U postgres -d isohaccp_customer --no-owner --clean --if-exists > "${CUST_FILE}"
docker exec isohaccp_staff_postgres pg_dump -U postgres -d isohaccp_staff --no-owner --clean --if-exists > "${STAFF_FILE}"

if [ ! -s "${CUST_FILE}" ] || [ ! -s "${STAFF_FILE}" ]; then
  echo "ERROR: Generated SQL backup file is empty." >&2
  exit 1
fi

(
  cd "${TARGET_DIR}"
  sha256sum "isohaccp_customer_${STAMP}.sql" "isohaccp_staff_${STAMP}.sql" > SHA256SUMS.txt
  sha256sum -c SHA256SUMS.txt >/dev/null
)

if [ "${RETENTION_DAYS}" -gt 0 ] 2>/dev/null; then
  find "${BACKUP_ROOT}" -mindepth 1 -maxdepth 1 -type d -mtime "+${RETENTION_DAYS}" -exec rm -rf {} +
fi

echo "Dual-DB backup verified (SHA-256 + retention ${RETENTION_DAYS}d): ${TARGET_DIR}"
