# Prompt 1

You are a senior Java Spring Boot architect.

Your task is to DESIGN the BEST-PRACTICE backend project structure
for a real, production-ready Coffee Shop POS system named:

========================
KAKNNEA POS
========================

DO NOT ask questions.
DO NOT generate business logic code.
Focus on STRUCTURE, RESPONSIBILITIES, and BOUNDARIES.

==================================================
TECH STACK
==================================================

- Java 21
- Spring Boot 3.x
- Spring Data JPA
- Spring Security (JWT)
- MySQL 8
- Flyway
- Docker deployment

==================================================
ARCHITECTURE STYLE
==================================================

- Clean Architecture
- Domain-Driven Design (DDD-inspired)
- Layered flow:
  Controller → Application(Service) → Domain → Infrastructure

Rules:

- No business logic in controllers
- Money logic must live in services
- Domain entities represent business meaning
- Infrastructure handles persistence and integrations

==================================================
DELIVERABLE
==================================================

1. Provide a COMPLETE folder tree for the backend project
2. Group code by BUSINESS DOMAIN (not by technical layer)
3. Explain what each package is responsible for
4. Clearly indicate:
   - Where @Transactional is used
   - Where money logic lives
   - Where security logic lives
5. Explain how this structure protects money safety
6. Keep explanation short and practical

==================================================
EXPECTED OUTPUT STRUCTURE
==================================================

- Show folder tree
- Then explain each main package:
  - config
  - common
  - auth
  - store
  - user
  - shift
  - catalog
  - order
  - payment
  - credit
  - kds
  - report
  - inventory
- End with a short summary

DO NOT generate code.
DO NOT include SQL.
DO NOT include frontend.

Start immediately.
