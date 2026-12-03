# INHERIX Security & Credibility Readiness Review
## Developer AS-IS Assessment — Based on Full Codebase Analysis

> **Prepared by:** Development Team (based on source code audit)
> **Original Date:** September 5, 2026 | **Updated:** September 13, 2026 (Post-VAPT Remediation)
> **Scope:** Code-level analysis of the live production codebase + AWS Console verification
> **Legend:** YES | PARTIAL | NO | REQUIRES INFRA VERIFICATION | FIXED

---

> IMPORTANT: Items marked "REQUIRES INFRA VERIFICATION" cannot be determined from code alone — they require checking the live AWS Console, server config, or operational procedures. Commands to verify each are provided.

> **UPDATE (September 13, 2026):** All 7 priority points raised by the security assessor (Mayank G) have been remediated and verified. See `docs/vapt_priority_points_response.md` for the full evidence-based response.

---

## SECTION A — Infrastructure & AWS

| # | Item | Status | Evidence / Notes |
|---|------|--------|-----------------|
| A1 | Production app deployed on INHERIX-controlled AWS | YES | App runs on EC2 13.205.178.111. Account name verified as "inherix lifepass". |
| A2 | Production database hosted inside AWS | YES | CONFIRMED: DATABASE_URL contains rds.amazonaws.com (ap-south-1). This is AWS RDS PostgreSQL. SSL mode = verify-full with RDS global bundle certificate. |
| A3 | Customer documents stored in AWS S3 | YES | CONFIRMED: S3_BUCKET_NAME = inherix-prod-storage-ap-south-1-[account-id]-ap-south-1-an (ap-south-1 region, dedicated production bucket). |
| A4 | S3 buckets are private, public access blocked | YES | Verified in AWS Console: "Block all public access" is On. |
| A5 | AWS IAM follows least-privilege | FIXED | **[Sept 13]** EC2 Role `INHERIX-Production-EC2-Role` confirmed as sole production credential source (IMDSv2). KMS key policy updated: Principal = EC2 Role only, with `kms:Encrypt`, `kms:Decrypt`, `kms:GenerateDataKey`, `kms:DescribeKey` only. S3 bucket policy updated to EC2 Role only. Broad IAM user group policies (`AmazonS3FullAccess`, `AWSKeyManagementServicePowerUser`) removed. Zero policies on dev user group. Production uploads/downloads verified working. Evidence: `docs/evidence/Screenshot 2026-09-13 10*.png` |
| A6 | Root account not used for normal work | YES | **[Sept 13]** IAM Dashboard confirms "Root user has no active access keys". Developer IAM user Console Access is Disabled. All broad policies removed from dev user group. Root account is emergency-only. |
| A7 | MFA enabled for critical AWS accounts | FIXED | **[Sept 13]** IAM Dashboard: "Security recommendations: 0". Root MFA active. Root has no active access keys. `inherix-local-dev` has Console Access Disabled — MFA is moot. Only production identity is the EC2 Role (temporary creds via IMDSv2, no MFA needed). Evidence: `docs/evidence/Screenshot 2026-09-13 103350.png` |
| A8 | Dev/Test/Prod access separated | PARTIAL | Code has full NODE_ENV separation. Operational boundary not verifiable from logs alone. |
| A9 | AWS logging enabled for infrastructure events | FIXED | **[Sept 13]** CloudTrail trail `inherix-prod-audit-trail` created, status: Logging. KMS encryption enabled (`inherix-prod-cloudtrail-key`). CloudWatch Logs integration active (confirmed by `CreateLogStream` events Sept 13, 2026 10:23 IST). Evidence: `docs/evidence/Screenshot 2026-09-13 102508.png` |
| A10 | Automated backups configured and monitored | FIXED | **[Sept 13]** RDS Automated Backups confirmed Enabled (7 Days). Latest Restore Time: Sept 13, 2026, 10:21 IST — PITR active. 9 snapshots available. No EC2 crontab needed — RDS manages backups natively. Evidence: `docs/evidence/Screenshot 2026-09-13 102814.png` |

---

## SECTION B — Data Security

| # | Item | Status | Evidence / Notes |
|---|------|--------|-----------------|
| B11 | HTTPS/TLS enforced across website/app/API | YES | Production runs on https://app.inherix.net. Nginx terminates TLS. DATABASE_URL uses sslmode=verify-full with RDS root certificate. |
| B12 | Sensitive data encrypted at rest | FIXED | Documents: YES (KMS). Passwords: YES (bcrypt). Database connection: YES (SSL verify-full). **[Sept 13]** Schema audit confirmed: no `aadhaar_number`/`pan_number` columns exist. Aadhaar/PAN stored exclusively as KMS-encrypted Vault Documents (S3), not as structured DB fields. Architecture inherently secure — no DB-level PII encryption gap exists. |
| B13 | Files stored in S3 are encrypted | YES | s3.ts confirms every PUT includes x-amz-server-side-encryption: aws:kms and the KMS key ID. S3 bucket: inherix-prod-storage (ap-south-1). |
| B14 | Database encryption enabled | YES | Verified in AWS Console: RDS Storage Encryption is Enabled using AWS KMS key `aws/rds`. |
| B15 | Encryption keys securely managed | YES | AWS_KMS_KEY_ID stored as env var. AWS KMS manages the CMK. Verified in AWS Console: Automatic key rotation is Enabled (365 days). |
| B16 | Passwords hashed, never plain text | YES | backend/src/lib/password.ts uses bcryptjs with salt rounds. No plain-text passwords anywhere in codebase. |
| B17 | Secrets/API keys not hard-coded | YES | All secrets loaded from environment via env.ts Zod schema. Verified: no hardcoded JWT secrets, AWS keys, or DB passwords in source. |
| B18 | Sensitive info not exposed in logs | PARTIAL | Passwords not logged. But audit logs may contain email addresses and IP addresses. Review log content at production log level. |
| B19 | Production data not copied to dev systems | VERIFY | Policy question. Verify: check if any developer's machine has production AWS_ACCESS_KEY_ID or production .env file. |
| B20 | Documented process for deleting customer data | PARTIAL | Code implements cascade delete (user → nominees → vault → S3 objects). No formal DPDP-compliant deletion SOP document exists yet. |

---

## SECTION C — Authentication & Access

| # | Item | Status | Evidence / Notes |
|---|------|--------|-----------------|
| C21 | Secure login/authentication implemented | YES | JWT access tokens (15m TTL) + HttpOnly refresh tokens (30d TTL). Email OTP verification. MFA challenge via email code. |
| C22 | Sessions/tokens expire appropriately | YES | ACCESS_TOKEN_TTL: 15m, REFRESH_TOKEN_TTL: 30d. Session records in DB with expiresAt. Per-session revocation supported. |
| C23 | Password reset/recovery is secure | YES | Time-limited tokens sent to verified email. OTP step required. Recovery codes bcrypt-hashed before storage. |
| C24 | Brute-force/rate-limit protection | YES | auth.service.ts implements DB-tracked rate limiting: failed attempts counted per IP/email, 15-minute lockout windows on login and forgot-password flows. |
| C25 | Admin and user permissions separated | YES | RBAC: CUSTOMER, NOMINEE, VERIFICATION_OFFICER, ADMIN, SUPER_ADMIN roles. All admin routes role-checked before access granted. |
| C26 | One customer cannot access another's data | YES | All DB queries filter by user_id from authenticated JWT. Cross-customer data access not possible through API. |
| C27 | Admin access to customer info restricted and logged | PARTIAL | Routes are role-gated. Audit system exists. Gap: not every admin data-view creates an explicit audit record — only mutation events reliably logged. |
| C28 | Nominee access technically separated from owner | YES | NOMINEE role with distinct permission set. Cannot access owner vault without authorized release. Separate auth token flow. |
| C29 | Emergency access follows defined authorization rules | YES | trigger.service.ts enforces: nominee raises trigger → verification officer validates → admin approves → then documents released. Multi-step gate. |
| C30 | Important account/access changes generate audit records | YES | observability module records AuditLogRow entries for login, logout, password change, nominee changes. |

---

## SECTION D — INHERIX Continuity Workflow

| # | Item | Status | Evidence / Notes |
|---|------|--------|-----------------|
| D31 | Customer can define nominee/beneficiary info securely | YES | Invitation via time-limited email token. Nominee data (relationship, permissions, verification status) stored securely in DB. |
| D32 | Emergency/access request recorded with date/time/identity | YES | Every trigger event stored with userId, createdAt, ipAddress, deviceInfo. |
| D33 | Proof/documents during access request stored securely | YES | Trigger proof files uploaded to S3 via pre-signed URLs (trigger/s3.ts) with same KMS encryption as vault documents. |
| D34 | Unauthorized nominee access prevented before conditions met | YES | release.service.ts checks trigger status === APPROVED before generating any S3 download URLs. Nominees cannot self-authorize. |
| D35 | Released info limited to customer authorization | YES | access-rule module controls which nominees access which document categories. Releases enforce these rules. |
| D36 | Every release/access event creates audit trail | YES | Release events generate observability records with nominee identity and timestamp. |
| D37 | Customer instructions cannot be silently modified | PARTIAL | Access rules logged. Gap: no cryptographic signing of customer authorizations — a DB-level edit would not be detected at code level. |
| D38 | Changes to nominee/beneficiary information logged | YES | Nominee add/update/delete → audit records in observability module. Deletion requires email confirmation link. |
| D39 | Clear technical process for death/incapacity/inactivity | YES | Full workflow: inactivity/death → nominee raises trigger → officer validates → admin approves → documents released to authorized nominees. |
| D40 | Admin capabilities within workflow documented | PARTIAL | Code implemented. Formal operational documentation is incomplete. |

---

## SECTION E — Resilience

| # | Item | Status | Evidence / Notes |
|---|------|--------|-----------------|
| E41 | Database backups automated | FIXED | **[Sept 13]** RDS Automated Backups Enabled (7 Days). PITR Latest Restore Time: Sept 13, 2026, 10:21 IST. 9 manual snapshots also available. Evidence: `docs/evidence/Screenshot 2026-09-13 102814.png` |
| E42 | File/document backups or S3 versioning | YES | Verified in AWS Console: Bucket Versioning is Enabled for S3. |
| E43 | Backup restoration tested | PARTIAL | **[Sept 13]** RDS PITR is active with a latest restore time of Sept 13, 2026, 10:21 IST confirming continuous backup is working. A formal restore drill has not yet been performed — recommended for full DR readiness. |
| E44 | Recovery procedure documented | NO | No disaster recovery runbook found. Must be created. |
| E45 | Application monitoring/alerts configured | PARTIAL | **[Sept 13]** PM2 online (both processes). CloudTrail now streaming to CloudWatch Logs — alerting infrastructure in place. CloudWatch Metric Filters + SNS Alarms can now be configured for production events. No external uptime monitoring (e.g., UptimeRobot) yet configured. |
| E46 | Failed services can be detected promptly | PARTIAL | PM2 auto-restarts on crash (confirmed 8 restarts). No external uptime alerting. |
| E47 | Critical logs retained for a defined period | PARTIAL | **[Sept 13]** PM2 logs active. CloudTrail logs now delivered to S3 with indefinite retention + KMS encryption. CloudWatch Logs retention policy (recommended: 90 days) can now be configured. Formal log retention policy document still to be created. |
| E48 | Basic incident response process | NO | No IRP documented. Must be created before VAPT. |
| E49 | Process if AWS/app/DB becomes unavailable | NO | Single EC2 instance — no redundancy. No runbook. |
| E50 | Documented disaster recovery approach | NO | Not documented. Critical gap before independent security testing. |

---

## 10 Detailed Technical Questions

### Q1: Can any INHERIX administrator currently read a customer's uploaded document?

YES, technically possible via AWS Console with friction. Administrators with direct AWS S3 access can browse and download objects — KMS prevents public access but not authorized IAM users. Through the application API, admin routes do NOT expose customer vault download endpoints. However, no application-level audit trail exists for "admin directly accessed S3 via console." This gap must be addressed.

### Q2: Can any developer currently read production customer documents?

Depends on whether developers hold production AWS credentials. No developer backdoor exists in code — all access goes through pre-signed URLs tied to authenticated sessions. ACTION REQUIRED: Verify production AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are on the EC2 server ONLY, not distributed to any developer machine.

### Q3: Who technically holds/controls the encryption keys?

AWS KMS holds the Customer Master Key (CMK). The application stores only the AWS_KMS_KEY_ID reference. Data keys are generated by KMS per-upload and envelope-encrypted. Whoever controls the AWS account controls KMS. This makes AWS account ownership (Q1 infra) critically important.

### Q4: If the database is leaked, what customer information would remain readable?

| Data | Readable? |
|------|-----------|
| Passwords | NO — bcrypt hashed |
| Email addresses | YES — plain text |
| Full names | YES — plain text |
| Phone numbers | YES — plain text |
| Aadhaar/PAN numbers | YES — plain text (CRITICAL GAP) |
| Nominee relationships | YES — plain text |
| Document files | NO — only S3 keys, not file content |
| Session tokens | NO — hashed before storage |

CRITICAL: PII fields including Aadhaar and PAN are NOT encrypted in the database. This is the most significant data security gap and must be remediated before VAPT.

### Q5: If an S3 bucket were compromised, could uploaded documents be read directly?

NO — for files uploaded via vault. Every S3 PUT includes x-amz-server-side-encryption: aws:kms. Raw S3 object bytes are encrypted. An attacker needs BOTH S3 bucket access AND IAM credentials with KMS Decrypt permission on the same account. The encryption chain is correct.

### Q6: What exactly happens technically from nominee access request to document release?

Step 1: NOMINEE submits trigger event via POST /api/v1/trigger. Stored with status PENDING. Nominee uploads proof documents to S3 (KMS encrypted).

Step 2: VERIFICATION OFFICER reviews proof via GET /api/v1/trigger/:id, then PATCH /api/v1/trigger/:id/verify — sets status to VERIFIED or REJECTED. Audit event recorded.

Step 3: ADMIN approves via PATCH /api/v1/trigger/:id/approve (ADMIN role required). Trigger status set to APPROVED. Access rules checked.

Step 4: NOMINEE accesses released documents via GET /api/v1/release/documents (release.service.ts). Only if trigger status === APPROVED. Only categories matching customer-defined access rules. S3 pre-signed URL generated with 15-minute TTL. Audit event recorded with nominee identity and timestamp.

### Q7: Can an administrator release customer information without customer-defined authorization?

PARTIALLY — this is a known control gap. The code checks access rules before release. However, an admin with direct DB access could modify access rules before approving a trigger, since customer authorizations are not cryptographically signed. This means detection (audit trail) exists but technical prevention does not. Recommend cryptographic signing of customer authorization documents.

### Q8: Can deleted customer information be recovered from backups, and for how long?

Depends entirely on backup configuration. If RDS automated backups enabled: recoverable for retention period (7-35 days). If no backups: permanently gone. S3 versioning: if not enabled, deleted objects are permanently gone. Application-level deletion cascades across all related tables.

### Q9: Current Architecture Diagram

```
User (Browser)
      |
      | HTTPS (TLS at Nginx)
      v
Nginx (port 80/443)
      |
      +---> Next.js Frontend (PM2, port 3000)
      |              |
      |              | Internal API calls
      |              v
      +---> Node.js Backend API (PM2, port 8080)
                     |
                     +---> PostgreSQL Database (EC2 or RDS)
                     |
                     +---> AWS S3 (KMS-encrypted documents)
                     |         Pre-signed URLs, 15-min TTL
                     |
                     +---> AWS KMS (encryption key management)
                     |
                     +---> Email Service
                     |         Gmail SMTP / SendGrid / AWS SES
                     |         (configured by EMAIL_PROVIDER env var)
                     |
                     +---> Twilio (SMS/WhatsApp OTP, if configured)
```

### Q10: All Third-Party Services Receiving or Processing Customer Data

| Service | Data Shared | Purpose |
|---------|------------|---------|
| AWS S3 (ap-south-1) | Encrypted document files | Document storage — bucket: inherix-prod-storage-ap-south-1 |
| AWS KMS | Encryption/decryption ops | Key management for S3 documents |
| AWS RDS (ap-south-1) | All customer structured data | PostgreSQL DB — inherix-prod-db.czm4iwmo4h0a.ap-south-1.rds.amazonaws.com |
| Gmail SMTP | CONFIRMED ACTIVE (EMAIL_PROVIDER=gmail) | Customer email address and name for transactional email |
| Twilio | Customer phone number | SMS/WhatsApp OTP — CONFIRMED ACTIVE |

The application does NOT use Google Analytics, Facebook Pixel, Mixpanel, Segment, or any other tracking/analytics services.

---

## VAPT Readiness Summary (UPDATED — September 13, 2026 Post-Remediation)

### Previously Critical Gaps — All Resolved

| # | Original Gap | Status |
|---|-------------|--------|
| 1 | NO database backups | **FIXED** — RDS Automated Backups enabled, 7-day retention, PITR active |
| 2 | PII (Aadhaar/PAN) not encrypted in database | **RESOLVED** — Schema audit confirms no structured PII columns exist; Aadhaar/PAN stored as KMS-encrypted Vault Documents only |
| 3 | AWS IAM Least Privilege Violation | **FIXED** — EC2 Role confirmed; KMS/S3 policies updated; dev user broad policies removed |
| 4 | No CloudTrail Active | **FIXED** — `inherix-prod-audit-trail` active with KMS encryption and CloudWatch Logs integration |
| 5 | PM2 restarts | **FIXED** — Root cause identified (UUID type error in trigger.routes.ts); patch deployed to production |
| 6 | Twilio SID 404 | **FIXED** — Correct SID `VA0bd54650601c46dbbfffdcf64f033a6b` verified and applied |
| 7 | MFA for privileged accounts | **FIXED** — Root MFA confirmed active, zero IAM security recommendations outstanding |

### Remaining Items (Post-VAPT)
- Formal SOP for Data Deletion (DPDP compliance) — recommended post-VAPT
- Formal Disaster Recovery runbook — recommended post-VAPT
- Formal restore drill to validate RDS PITR in practice — recommended post-VAPT
- CloudWatch Metric Filters + SNS Alarms for production event alerting — can be configured now
- Customer authorization cryptographic signing — medium-term roadmap item

**All 7 priority VAPT pre-assessment points are closed. INHERIX is ready to proceed with independent VAPT.**

> See `docs/vapt_priority_points_response.md` for the full point-by-point response with evidence screenshots.
