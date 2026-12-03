# Scripts

PowerShell helper scripts for local development on Windows. None of them uses Docker: Docker is
reserved for production deployment (`infrastructure/docker`).

| Script                | Purpose                                                                       |
| --------------------- | ----------------------------------------------------------------------------- |
| `setup-database.ps1`  | One-time local PostgreSQL role + database and `backend/api/.env`              |
| `backup-database.ps1` | `pg_dump` of the local database                                               |
| `start-dev.ps1`       | Phone testing: LAN IP → mobile/API `.env`, checks, start commands (`-Launch`) |
