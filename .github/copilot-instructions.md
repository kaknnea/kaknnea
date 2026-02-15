# KAKNNEA POS - AI Coding Agent Instructions

## Architecture Overview

Full-stack **tablet-first POS + ERP system** for retail/restaurant/clinic operations in Cambodia.

- **Backend**: Java 21, Spring Boot 3.2.2, Spring Security (JWT), Spring Data JPA, MySQL 8, Flyway, MapStruct 1.5.5, Lombok
- **Frontend**: Angular 17 standalone components, Tailwind CSS, Angular Signals, offline-first localStorage queue
- **Infrastructure**: Docker Compose, MySQL 8:3310, Backend:8080, Frontend:4200, nginx:80

## Development Workflow

### Starting the Stack

```bash
# Preferred: Single command startup
./scripts/dev-up.sh

# Or directly with Docker Compose
docker compose up --build -d

# Database on localhost:3310 (NOT 3306)
```

### Environment Configuration

Required `.env` file (copy from `.env.example`):

```bash
DB_NAME=kaknnea_pos
DB_USER=kaknnea
DB_PASSWORD=kaknnea
JWT_SECRET=ChangeThisInProduction_32bytesminimum!
```

### Running Backend Locally (outside Docker)

```bash
cd backend
./mvnw spring-boot:run
# Backend runs on port 8080
# MySQL connection: jdbc:mysql://localhost:3310/kaknnea_pos
```

### Running Frontend Locally (outside Docker)

```bash
cd frontend
npm install
npm start  # or: ng serve --host 0.0.0.0 --port 4200
```

### Testing

```bash
# Backend tests
cd backend && ./mvnw test

# See TEST_RESULTS.md for comprehensive E2E test results (9/9 passing)
```

## Backend Code Patterns

### Layer Structure

```
controller/ → service/ → repository/ → domain/
              ↓
            mapper/ (MapStruct) → dto/
```

### Controller Pattern

- Use `@RestController` + `@RequestMapping("/api/...")`
- Apply `@PreAuthorize("hasAuthority('PERM_...')")` for role-based access
- Constructor injection (no `@Autowired`)
- Validate requests with `@Valid` on `@RequestBody`

Example:

```java
@RestController
@RequestMapping("/api/products")
public class ProductController {
    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_PRODUCT_MANAGE')")
    public Page<ProductDtos.ProductResponse> search(...) { ... }
}
```

### Service Pattern

- Annotate with `@Service`
- Use `@Transactional` for write operations
- Log changes via `AuditService.log(actor, action, entityType, entityId, before, after)`
- Throw `ApiException` for business logic errors

### Repository Pattern

- Extend `JpaRepository<Entity, Long>`
- Use Spring Data JPA method naming: `findByNameEnContainingIgnoreCaseOrNameKmContainingIgnoreCase`
- No `@Repository` annotation needed (auto-detected)

### DTO Mapping

- Use MapStruct interfaces in `mapper/` package
- Always annotate with `@Mapper(componentModel = "spring")`
- Define DTOs as nested static classes: `ProductDtos.ProductRequest`, `ProductDtos.ProductResponse`
- MapStruct generates implementations at compile time (in `target/generated-sources/`)

Example:

```java
@Mapper(componentModel = "spring")
public interface ProductMapper {
    @Mapping(target = "categoryId", source = "category.id")
    ProductDtos.ProductResponse toResponse(Product product);
}
```

### Database Migrations

- **Always use Flyway** migrations in `backend/src/main/resources/db/migration/`
- Naming: `V<number>__description.sql` (e.g., `V1__init.sql`, `V2__seed.sql`)
- Use `utf8mb4_unicode_ci` collation for all tables
- Never modify existing migrations—create new ones

### Security & JWT

- JWT secret configured via `JWT_SECRET` env var (min 32 bytes)
- Access token expiry: 720 minutes (configurable in `application.yml`)
- Auth flow: `POST /api/auth/login` → returns JWT + user object
- Frontend stores JWT in `localStorage` as `kaknnea_auth`
- Backend validates JWT via `JwtAuthFilter` (in `security/` package)

## Frontend Code Patterns

### Angular 17 Standalone Components

- **No NgModules** — use standalone components with `imports: [...]`
- Use Angular Signals for reactive state: `signal()`, `computed()`, `effect()`
- Inject services via constructor, no need for `@Inject()`

Example:

```typescript
@Component({
  selector: "app-products",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./products.component.html",
})
export class ProductsComponent {
  products = signal<Product[]>([]);

  constructor(private productService: ProductService) {}
}
```

### State Management

- Use **Angular Signals** instead of NgRx for local state
- Centralized auth state in `core/auth/auth.store.ts` using `signal()`
- Persist auth to `localStorage` with key `kaknnea_auth`
- Services expose signals: `ProductService.products = signal<Product[]>([])`

Example:

```typescript
// auth.store.ts
export const authSignal = signal<AuthState>(initial);

export function setAuth(state: AuthState) {
  authSignal.set(state);
  localStorage.setItem("kaknnea_auth", JSON.stringify(state));
}
```

### HTTP Interceptors

- Auth interceptor adds JWT to all requests: `Authorization: Bearer <token>`
- Registered in `app.config.ts` via `provideHttpClient(withInterceptors([authInterceptor]))`

### Service Pattern

- Annotate with `@Injectable({ providedIn: 'root' })`
- Inject `ApiService` (wrapper around `HttpClient`) or `HttpClient` directly
- Use signals for reactive state updates
- API base URL configured in `environments/` (proxied via `proxy.conf.json` in dev)

Example:

```typescript
@Injectable({ providedIn: "root" })
export class ProductService {
  products = signal<Product[]>([]);

  constructor(private api: ApiService) {}

  loadProducts() {
    this.api.get<Product[]>("/api/products").subscribe((res) => {
      this.products.set(res?.content || []);
    });
  }
}
```

### Styling

- **Tailwind CSS** for all styling (configured in `tailwind.config.js`)
- Utility-first approach: use classes like `flex`, `gap-4`, `text-lg`, `bg-blue-500`
- Avoid custom CSS files unless absolutely necessary

## Key API Endpoints

| Endpoint                                   | Method   | Purpose             | Auth                     |
| ------------------------------------------ | -------- | ------------------- | ------------------------ |
| `/api/auth/login`                          | POST     | Login (returns JWT) | Public                   |
| `/api/products?q=&categoryId=&page=&size=` | GET      | Search products     | JWT                      |
| `/api/customers`                           | GET/POST | Manage customers    | JWT                      |
| `/api/pos/sales`                           | POST     | Create POS sale     | JWT + `PERM_POS_SALE`    |
| `/api/shifts/open`                         | POST     | Open shift          | JWT + `PERM_POS_SALE`    |
| `/api/reports/daily?date=YYYY-MM-DD`       | GET      | Daily reports       | JWT + `PERM_REPORT_VIEW` |

Full API documentation: `docs/API.md` or Swagger UI at `http://localhost:8080/swagger-ui.html`

## Demo Users (Password: `Password123!`)

- `owner@kaknnea.local` — Full system access
- `manager@kaknnea.local` — Reports, user management
- `cashier@kaknnea.local` — POS, inventory
- `accountant@kaknnea.local` — Financial reports

## Project Status

- **Phase 1**: ✅ COMPLETE (MVP with auth, APIs, Docker, 9/9 E2E tests passing)
- **Phase 2**: In progress — see `PHASE_2_ROADMAP.md` for current tasks (POS workflow, offline-first, shifts, payments)

## Important Files

- `README.md` — Quick start, demo workflow
- `docker-compose.yml` — Service orchestration (MySQL:3310, Backend:8080, Frontend:4200, nginx:80)
- `backend/pom.xml` — Maven dependencies (Spring Boot, MapStruct, Flyway, JWT)
- `backend/src/main/resources/application.yml` — Spring config (DB connection, JWT settings)
- `backend/src/main/resources/db/migration/` — Flyway SQL migrations
- `frontend/src/app/app.config.ts` — Angular app config (routing, HTTP interceptors)
- `frontend/proxy.conf.json` — Dev proxy to backend (avoid CORS)
- `TEST_RESULTS.md` — E2E test results (all passing)

## Common Pitfalls

1. **MySQL port**: Use `3310` not `3306` (Docker maps MySQL 3306→host 3310)
2. **MapStruct**: Run `./mvnw compile` to regenerate mappers after changes
3. **Flyway**: Never edit existing migrations; create new `V<next>__*.sql` files
4. **JWT Secret**: Must be at least 32 bytes in production
5. **Angular Signals**: Use `.set()`, `.update()`, or `.mutate()` to modify signal values
6. **Standalone Components**: Always include required imports in component metadata
7. **Auth State**: Load from localStorage on app init: `loadAuth()` in `app.component.ts`

## When Adding New Features

1. **Backend**: Create Flyway migration → Entity → Repository → Service → Controller → DTO/Mapper → Tests
2. **Frontend**: Create service with signals → component with imports → route in `app.routes.ts`
3. **Test**: Run backend tests (`./mvnw test`), verify via Postman, test frontend manually
4. **Document**: Update `docs/API.md` if adding new endpoints
