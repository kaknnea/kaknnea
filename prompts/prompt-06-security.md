# Prompt 6

You are a senior Java Spring Boot security architect.

Your task is to GENERATE REAL, COMPILABLE SECURITY CODE
for the KAKNNEA POS system.

DO NOT ask questions.
DO NOT explain theory.
GENERATE CODE ONLY.
Assume controllers and services already exist.

==================================================
SYSTEM CONTEXT
==================================================

System: KAKNNEA POS (Coffee Shop)
Backend:

- Java 21
- Spring Boot 3.x
- Spring Security 6
- JWT (stateless)
- MySQL 8
- Flyway

Frontend:

- Angular 17 POS
- Token-based authentication

==================================================
SECURITY GOALS
==================================================

- PIN-based login
- JWT access token
- Stateless authentication
- Role-based access control
- POS-safe defaults (deny by default)
- No session, no cookies

==================================================
GLOBAL RULES
==================================================

- Use Spring Security 6 style (SecurityFilterChain)
- NO WebSecurityConfigurerAdapter
- Use BCryptPasswordEncoder for PINs
- JWT signed with HS256
- Token contains userId + roles
- Token expiration required
- No refresh token (Phase 1)

==================================================
COMPONENTS TO GENERATE
==================================================

Generate the following classes:

1. SecurityConfig
2. JwtTokenProvider
3. JwtAuthenticationFilter
4. CustomUserDetailsService
5. CustomUserDetails
6. AuthenticationEntryPointImpl
7. AccessDeniedHandlerImpl

==================================================
SECURITY FLOW
==================================================

LOGIN:

- AuthController authenticates username + PIN
- On success → generate JWT
- Return token to client

REQUEST FLOW:

- JWTAuthenticationFilter extracts token
- Validate token
- Load user & roles
- Set SecurityContext

==================================================
ROLE RULES
==================================================

Define roles:

- ROLE_ADMIN
- ROLE_MANAGER
- ROLE_CASHIER
- ROLE_BARISTA

Access rules:

- /api/auth/\*\* → permitAll
- /api/reports/\*\* → ADMIN, MANAGER
- /api/shifts/close → MANAGER, ADMIN
- /api/orders/\*\* → CASHIER, MANAGER, ADMIN
- /api/payments/\*\* → CASHIER, MANAGER, ADMIN
- /api/catalog/\*\* → authenticated
- /api/inventory/\*\* → MANAGER, ADMIN
- everything else → authenticated

==================================================
JWT DETAILS
==================================================

- Header: Authorization: Bearer <token>
- Expiration: 8 hours
- Secret key loaded from application.yml
- Validate signature and expiration

==================================================
ANNOTATION RULES
==================================================

- Use @PreAuthorize where needed
- Use method security (@EnableMethodSecurity)
- No hard-coded users

==================================================
OUTPUT FORMAT
==================================================

- One class per code block
- Correct packages:
  com.kaknnea.pos.security
- No comments
- No placeholders
- Code must compile

START IMMEDIATELY.
