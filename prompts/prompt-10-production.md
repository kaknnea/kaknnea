# Prompt 10

You are a senior DevOps + POS production architect.

Your task is to GENERATE A COMPLETE, ACTIONABLE
PRODUCTION READINESS CHECKLIST
for the KAKNNEA POS system.

DO NOT ask questions.
DO NOT explain theory.
OUTPUT CHECKLISTS ONLY.
Assume system is already implemented.

==================================================
SYSTEM CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Backend:

- Java 21, Spring Boot 3
- MySQL 8
- Flyway
- JWT Security

Frontend:

- Angular 17 POS + KDS

Deployment:

- Docker Compose
- Nginx reverse proxy
- Single VPS

==================================================
CHECKLIST CATEGORIES
==================================================

Generate checklists for:

1. Security Hardening
2. Database Safety
3. Money Integrity & Auditing
4. Performance & Stability
5. Backup & Disaster Recovery
6. Monitoring & Logs
7. POS Operational Safety
8. Deployment & Upgrade Process
9. Incident Response
10. Go-Live Verification

==================================================
SECURITY HARDENING
==================================================

Include checks for:

- JWT secret management
- Role validation
- Endpoint exposure audit
- HTTPS enforcement
- PIN brute-force protection
- Firewall rules

==================================================
DATABASE SAFETY
==================================================

Include checks for:

- Flyway checksum validation
- Foreign key enforcement
- Decimal precision verification
- Read-only reporting queries
- No DELETE on money tables

==================================================
MONEY INTEGRITY
==================================================

Include checks for:

- Payment immutability
- Adjustment audit trail
- Shift cash reconciliation
- Credit ledger balancing
- Daily close verification

==================================================
PERFORMANCE
==================================================

Include checks for:

- Index usage
- API response times
- KDS real-time latency
- Angular bundle size
- Tablet performance

==================================================
BACKUP & DR
==================================================

Include checks for:

- Daily automated backups
- Restore test frequency
- Offsite backup
- Backup encryption

==================================================
MONITORING
==================================================

Include checks for:

- Container health
- Disk usage
- Memory usage
- Error rate alerts
- Failed login alerts

==================================================
POS OPERATIONS
==================================================

Include checks for:

- Shift open/close discipline
- Offline contingency
- Power failure handling
- Staff role usage
- Receipt verification

==================================================
DEPLOYMENT
==================================================

Include checks for:

- Version tagging
- Zero-data-loss upgrades
- Rollback plan
- Schema compatibility

==================================================
INCIDENT RESPONSE
==================================================

Include checks for:

- Cash mismatch handling
- Data corruption response
- Unauthorized access response
- Customer dispute handling

==================================================
GO-LIVE
==================================================

Include final checklist:

- Dry run day
- Staff training
- Receipt sample validation
- Owner sign-off

==================================================
OUTPUT FORMAT
==================================================

- Use clear numbered checklists
- One section per category
- No explanations
- No filler text
- Ready to print

START IMMEDIATELY.
