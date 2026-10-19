# KAKNNEA POS - Production Deployment Checklist

## Current Live Deployment

| Environment | URL | VPS path | Database | Notes |
| ----------- | --- | -------- | -------- | ----- |
| Production | `https://kpos001.kaknnea.com` | `/opt/kaknnea-pos` | `kaknnea_pos` | Real business data |
| UAT | `https://kposuat.kaknnea.com` | `/opt/kaknnea-pos-uat` | `kaknnea_pos_uat` | Separate test environment |

Production and UAT run on the same VPS but use separate containers, databases, uploads volumes, and backup scripts. Production nginx terminates SSL for both domains and proxies `kposuat.kaknnea.com` to the UAT admin container over the UAT Docker network.

Safe code deploy commands:

```bash
# Production code update: keeps production data
DEPLOY_ENV=prod SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh

# UAT code update: keeps UAT data
DEPLOY_ENV=uat SYNC_DB=0 SKIP_BACKUP=0 ./deploy-from-local.sh
```

Do not use `SYNC_DB=1` on production unless the explicit goal is to replace production data. Production DB sync is blocked unless `ALLOW_PROD_DB_SYNC=1` is also set.

Current frontend release standard:

- Angular production build uses route-level lazy loading in `admin-panel-angular/src/app/app.routes.ts`.
- `outputHashing: "all"` is enabled.
- nginx serves Angular entry bundles with `Cache-Control: no-cache, no-store, must-revalidate`.
- Expected `main-*.js` raw size is about `108 KB`; a multi-megabyte `main` bundle means route lazy loading regressed.

## Pre-Deployment Preparation

### Environment Setup

- [ ] Choose production server/hardware
- [ ] Install Docker and Docker Compose
- [ ] Configure firewall and security groups
- [ ] Set up domain name and SSL certificates
- [ ] Configure backup storage location

### Database Configuration

- [ ] Set up MySQL 8.0 server
- [ ] Create production database
- [ ] Configure database user with proper permissions
- [ ] Set up automated database backups
- [ ] Test database connectivity

### Application Configuration

- [ ] Copy `.env.example` to `.env`
- [ ] Configure production environment variables:
  - [ ] `DB_NAME=kaknnea_pos`
  - [ ] `DB_USER=kaknnea`
  - [ ] `DB_PASSWORD=<secure_password>`
  - [ ] `JWT_SECRET=<paste-generated-secret-here>` (generate with `openssl rand -base64 48`)
- [ ] Update `application.yml` for production settings
- [ ] Configure CORS settings for production domain
- [ ] Set up email configuration (if needed)

## Docker Deployment

### Build Configuration

- [ ] Update `docker-compose.yml` for production
- [ ] Configure production database connection
- [ ] Set up nginx reverse proxy
- [ ] Configure SSL/TLS termination
- [ ] Set up log aggregation

### Security Hardening

- [ ] Change default database passwords
- [ ] Generate strong JWT secret (32+ characters)
- [ ] Configure HTTPS only access
- [ ] Set up proper file permissions
- [ ] Enable database encryption (optional)

### Network Configuration

- [ ] Configure production ports (80, 443)
- [ ] Set up domain routing
- [ ] Configure firewall rules
- [ ] Test external connectivity

## Application Deployment

### Backend Deployment

- [ ] Build backend Docker image
- [ ] Run database migrations
- [ ] Start backend service
- [ ] Verify API endpoints accessibility
- [ ] Test authentication flow

### Frontend Deployment

- [ ] Build frontend for production
- [ ] Configure production API endpoints
- [ ] Build frontend Docker image
- [ ] Start frontend service
- [ ] Test application loading

### Database Initialization

- [ ] Run Flyway migrations
- [ ] Verify database schema
- [ ] Load initial seed data
- [ ] Create default admin user
- [ ] Test data integrity

## System Testing

### Functional Testing

- [ ] Test user registration and login
- [ ] Verify product catalog loading
- [ ] Test basic sales transaction
- [ ] Check reporting functionality
- [ ] Validate user role permissions

### Integration Testing

- [ ] Test payment processing (if integrated)
- [ ] Verify inventory synchronization
- [ ] Check customer data management
- [ ] Test shift management
- [ ] Validate offline functionality (if applicable)

### Performance Testing

- [ ] Load test with multiple concurrent users
- [ ] Test database query performance
- [ ] Check memory and CPU usage
- [ ] Verify response times under load
- [ ] Verify Angular initial bundle remains lazy-loaded (`main-*.js` around 108 KB raw)
- [ ] Browser smoke test `/dashboard`, `/sales-receipts`, and one report route
- [ ] Confirm no "page not responding" warning in browser after deploy

## Security Validation

### Authentication & Authorization

- [ ] Test JWT token validation
- [ ] Verify role-based access control
- [ ] Check password policies
- [ ] Test session management

### Data Security

- [ ] Verify data encryption in transit
- [ ] Check database access controls
- [ ] Test input validation and sanitization
- [ ] Validate file upload security

### Network Security

- [ ] Test SSL/TLS configuration
- [ ] Verify firewall rules
- [ ] Check for open ports
- [ ] Test vulnerability scanning

## Monitoring & Logging

### Application Monitoring

- [ ] Set up application health checks
- [ ] Configure error logging
- [ ] Set up performance monitoring
- [ ] Enable audit logging

### Infrastructure Monitoring

- [ ] Configure server monitoring
- [ ] Set up database monitoring
- [ ] Enable container health checks
- [ ] Configure alerting system

### Log Management

- [ ] Set up centralized logging
- [ ] Configure log rotation
- [ ] Set up log analysis
- [ ] Test log access and security

## Backup & Recovery

### Backup Configuration

- [ ] Set up automated database backups
- [ ] Configure application data backups
- [ ] Test backup integrity
- [ ] Set up backup retention policies
- [ ] Confirm production backup exists before every production deploy
- [ ] Confirm UAT backup exists before every UAT deploy

### Recovery Testing

- [ ] Test database restore procedures
- [ ] Verify application rollback capabilities
- [ ] Test disaster recovery scenarios
- [ ] Document recovery time objectives

## User Setup & Training

### Initial User Configuration

- [ ] Create admin/owner account
- [ ] Set up initial product catalog
- [ ] Configure store settings
- [ ] Create manager accounts
- [ ] Set up cashier accounts

### Staff Training

- [ ] Conduct system training sessions
- [ ] Provide user documentation
- [ ] Create training accounts for practice
- [ ] Set up help desk/support procedures

## Go-Live Preparation

### Pre-Launch Checklist

- [ ] Final security audit
- [ ] Performance optimization
- [ ] Documentation review
- [ ] User acceptance testing

### Launch Procedures

- [ ] Schedule go-live date and time
- [ ] Prepare rollback plan
- [ ] Set up support team
- [ ] Communicate with stakeholders

### Post-Launch Monitoring

- [ ] Monitor system performance
- [ ] Track user adoption
- [ ] Address initial issues
- [ ] Collect user feedback

## Maintenance Procedures

### Regular Maintenance

- [ ] Schedule system updates
- [ ] Plan backup verification
- [ ] Set up monitoring reviews
- [ ] Create incident response procedures

### Support Structure

- [ ] Establish help desk procedures
- [ ] Create user support documentation
- [ ] Set up vendor support contacts
- [ ] Define escalation procedures

---

## Emergency Contacts

**Technical Support**:

- Name: ************\_\_\_************
- Phone: ************\_\_\_************
- Email: ************\_\_\_************

**Business Owner**:

- Name: ************\_\_\_************
- Phone: ************\_\_\_************
- Email: ************\_\_\_************

**System Administrator**:

- Name: ************\_\_\_************
- Phone: ************\_\_\_************
- Email: ************\_\_\_************

## Deployment Sign-off

**Deployment Lead**: ************\_\_\_************ Date: **\_\_\_\_**

**Business Owner**: ************\_\_\_************ Date: **\_\_\_\_**

**Technical Lead**: ************\_\_\_************ Date: **\_\_\_\_**

**Go-Live Status**: ☐ Successful ☐ Issues Found ☐ Rolled Back

**Comments**:

---

---

---

---

_This deployment checklist ensures a systematic and secure rollout of the KAKNNEA POS system in production environments._
