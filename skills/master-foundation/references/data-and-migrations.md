# Data, Destructive Operations, Migrations & Privacy

## 1. Destructive Operations (Explicit Written Approval + Impact First)

| Category | Examples Requiring Explicit Approval |
|:---|:---|
| Database | `DROP`, `TRUNCATE`, unbounded `DELETE`, dropping columns/tables, `prisma migrate reset`, `supabase db reset`, `db push --force` |
| Filesystem | `rm -rf` / `Remove-Item -Recurse` / `rd /s` / `del /s` outside temp/build dirs, `find ... -delete` |
| Git | `git reset --hard`, `git clean -fd`/`-fdx`, `git push --force`/`-f`, `git branch -D`, remote branch delete, history rewrite |
| Containers & Cloud | `docker volume rm`/`prune`, `docker system prune`, `terraform destroy`, bucket/cloud resource deletion |

**Permitted without extra confirmation:** Removing temporary files you created in the current session, or regenerable build caches (`node_modules`, `dist`, `.next`) inside workspace roots.

### Environment Boundaries

- **Local disposable (test data):** Reset only after developer confirmation.
- **Shared (staging / preview):** Forbidden without explicit operational approval.
- **Production:** Agents must never hold production credentials; stop and alert the developer if connected to a non-local target.

## 2. Soft Delete by Default

User-initiated deletes in application code default to `deleted_at = now()` or `status = 'archived'`, excluded by default queries/views. Soft delete retains data and does **not** satisfy statutory erasure requests.

## 3. Personal Data Erasure (PDPL / GDPR Guidance)

> Technical guidance only, not legal advice; confirm statutory retention with counsel.

- **Anonymization:** Irreversibly clear direct identifiers (name, email, phone, address, external IDs) while keeping row integrity for FKs/metrics; record `anonymized_at`.
- **Re-identification Risk:** Audit and generalize/clear quasi-identifiers (exact timestamps, geolocation, transaction trails) and include backups, logs, analytics, and third-party processors in retention/erasure policies.
- **Encryption ≠ Anonymization:** Key-reversible encryption is pseudonymization only.
- **Hard Delete:** Executed via reviewed scheduled retention jobs approved by the developer, never unilaterally by an agent. Support user data export and explicit consent tracking.

## 4. Database Migrations

1. Display and review generated SQL before running any migration.
2. Confirm a backup or restore point exists; test locally or on a DB branch first.
3. Prefer **expand → migrate → contract** over destructive in-place column drops/type changes.
4. Any new table storing private data MUST ship with `deleted_at`, RLS/scoping, and an isolation test in the same migration.
5. Document a concrete rollback plan.

## 5. Audit Logs

Append-only (`INSERT` only, no `UPDATE`/`DELETE` grants), free of secrets and raw PII.
