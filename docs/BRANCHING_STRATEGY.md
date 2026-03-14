# Branching Strategy

This project uses a simple, reliable branching strategy that supports safe collaboration, clean history, and easy releases.

---

## Branch Types

### `main`
- The single source of truth for production-ready code.
- Must always be deployable.
- Protected: changes are made via pull requests (PRs) and reviewed.
- CI/CD runs on every push.

### `feature/*`
- Used for new features, improvements, refactors, or medium-sized tasks.
- Naming: `feature/<short-descriptive-name>` (e.g., `feature/product-search`, `feature/payment-refactor`).
- Create from `main` and keep short-lived (days or a few weeks).
- Merge back into `main` via PR once ready and passing CI.

### `bugfix/*` (optional)
- For small fixes that do not require a full release workflow.
- Naming: `bugfix/<short-description>` (e.g., `bugfix/login-redirect`).

### `hotfix/*`
- For urgent fixes that must land in `main` immediately (e.g., production outages).
- Naming: `hotfix/<issue-number>-<short-description>` (e.g., `hotfix/123-payments`).
- Merge back into `main` and, if you maintain a development branch, merge into that too.

### `release/*` (optional)
- Use for planned release candidates if your workflow requires staging (e.g., `release/1.2.0`).
- Helps stabilize a release without blocking new feature work on `main`.

---

## Workflow Guidelines

1. **Create a branch** from `main` for each new feature or fix.
2. **Work locally**, keeping commits small and focused.
3. Run the project’s **tests and linters locally** before pushing.
4. Open a **Pull Request** targeting `main`.
   - Provide a clear description of what changed and why.
   - Link related issue/ticket (if applicable).
5. Require at least **one approval review** before merging.
6. Merge using **Squash and Merge** (preferred) or **Rebase and Merge** to keep history clean.

---

## Commit Message Style (recommended)

Use clear, consistent commit messages. A simple convention:

```
<type>: <short summary>

<body> (optional, more detail)
```

Common types:
- `feat:` — new feature
- `fix:` — bug fix
- `chore:` — maintenance/task
- `docs:` — documentation
- `refactor:` — code refactor without behavior change

---

## Notes

- Avoid committing build artifacts, caches, or generated files.
- Keep branches short-lived to reduce merge conflicts.
- If a branch gets stale, rebase it onto `main` (or merge `main` into it) and resolve conflicts early.
