# Git Session — 2026-09-30

**Repo:** `D:\nak\kaknneapos` → `https://github.com/khetsothea/kaknneapos`
**User:** L0oMaster (works across two computers / two accounts)
**Topic:** How to work on an old commit, and how to share that work between two computers.

---

## 1. Questions asked this session

| # | Question | Short answer |
|---|---|---|
| 1 | How do I get code from a specific commit? | `git show <hash>`, `git checkout <hash>`, or `git switch -c <branch> <hash>` |
| 2 | What is a commit hash? | A 40-char SHA-1 ID unique to one commit; first 7–10 chars are enough |
| 3 | Is `git checkout <hash>` correct syntax? | No — `< >` are placeholders. Use `git checkout ef52b2f` (no brackets) |
| 4 | Is it finished? What are the `M` lines? | Yes. `M` = local edits carried over, mostly Flutter-generated files |
| 5 | Can I work on an old commit? | Yes, but create a branch first — else you're in *detached HEAD* |
| 6 | Can I commit with a new message on an old commit? | Yes. The message is free. The old commit is never modified |
| 7 | Push rejected `non-fast-forward` — fix? | Local branch was behind remote. `git pull` first, then push. Never `--force` |

---

## 2. Commit history involved

```
966dece (HEAD -> fix-from-ef52b2f) meanleap fix print for window   ← NEW commit (user's work)
ef52b2f (origin/vatanak-deploy)    fix printer window             ← base commit
6905e35 (vatanak-deploy, local)    Add GitHub Actions workflow    ← stale local tip
e64cccb                            fix tax and cart
e4ca1c7                            hover and filter
```

- `ef52b2f` author: `L0oMaster <sothy1223@gmain.com>`, `Wed Sep 30 09:59:45 2026 +0700`

---

## 3. Commands run (in order)

```bash
git fetch origin vatanak-deploy

# Inspect the commit
git show --stat ef52b2f
git log --oneline -1

# Switch to the old commit
git checkout ef52b2fc5f3ba343f55f477d0f9cb2ba7b1e6de8   # -> detached HEAD

# Create a working branch
git switch -c fix-from-ef52b2f

# Branch was on the WRONG commit (6905e35) -> move it
git reset --hard ef52b2fc5f3ba343f55f477d0f9cb2ba7b1e6de8

# ... edited printer code, then:
git status
git diff --stat
git log --oneline -5

git commit -m "meanleap fix print for window"             # -> 966dece
git push -u origin fix-from-ef52b2f                       # SUCCESS
```

**Failed command (expected):**
```bash
git push -u origin vatanak-deploy
# ! [rejected] vatanak-deploy -> vatanak-deploy (non-fast-forward)
```
Reason: local `vatanak-deploy` was at `6905e35`, remote was at `ef52b2f`.

---

## 4. The `ef52b2f` "fix printer window" commit — what it changed

All under `MenaLeabTest/frontend-flutter-pos/`:

| File | Change |
|---|---|
| `lib/features/pos/services/printing/windows_receipt_fit.dart` | **+206 (new file)** |
| `lib/features/pos/services/print_service.dart` | +168 |
| `lib/features/pos/services/printing/escpos_receipt_builder.dart` | ± |
| `lib/features/pos/services/printing/receipt_labels.dart` | ± |
| `lib/features/pos/services/printing/receipt_view_model.dart` | ± |
| `lib/features/pos/widgets/receipt_paper_view.dart` | ± |
| `lib/features/pos/widgets/receipt_preview_screen.dart` | ± |
| `lib/features/pos/widgets/product_card.dart` | +118 |
| `lib/features/pos/widgets/dining_session_ticket_card.dart` | ± |
| `lib/features/pos/widgets/held_tickets_dialog.dart` | ± |
| `lib/features/pos/screens/payment_screen.dart` | +194 |
| `lib/features/pos/screens/receipts_screen.dart` | ± |
| `lib/features/pos/screens/open_ticket_page.dart` | ± |
| `lib/features/pos/screens/category_management_screen.dart` | ± |
| `lib/features/pos/screens/item_management_screen.dart` | ± |
| `lib/features/pos/providers/cart_provider.dart` | ± |
| `lib/features/pos/providers/category_provider.dart` | ± |
| `lib/features/pos/providers/held_ticket_provider.dart` | ± |
| `lib/features/pos/models/cart_models.dart` | ± |
| `lib/l10n/app_en.arb` | +2 |
| `MenaLeabTest/*/dto/HeldTicketDtos.java` | +13 |
| `MenaLeabTest/*/service/HeldTicketService.java` | +9 |
| `MenaLeabTest/application.properties` | +5 |
| `.../src/main/resources/application.yml` | ± |
| `.github/workflows/build_windows.yml` | **deleted (-18)** |

---

## 5. User's own commit (`966dece`) — files touched

```
lib/core/services/printing/windows_receipt_fit.dart        +332
lib/features/pos/widgets/receipt_paper_view.dart           +309
lib/features/pos/services/print_service.dart               +135
lib/features/pos/screens/settings_modules_screen.dart       +69
lib/features/pos/widgets/receipt_preview_screen.dart        +35
lib/features/pos/services/printing/receipt_bitmap_renderer.dart +30
lib/features/pos/services/printing/printer_profile.dart     +11
lib/features/pos/screens/receipts_screen.dart                +4
test/windows_receipt_fit_test.dart                         +270
test/receipt_amount_truncation_test.dart                   (new)
test/windows_receipt_pdf_render_test.dart                  (new)
test/tools/                                                (new)
```

Totals: `16 files changed, 981 insertions(+), 270 deletions(-)`

---

## 6. Gotchas learned

1. **Two `frontend-flutter-pos` trees exist** — a top-level one AND `MenaLeabTest/frontend-flutter-pos/`.
   The commit changes the **`MenaLeabTest/` one**. Always edit that copy.
2. **Flutter regenerates ~50 files** on every build:
   - `*/linux/flutter/generated_plugin_registrant.{cc,h}`
   - `*/linux/flutter/generated_plugins.cmake`
   - `*/windows/flutter/generated_plugin_registrant.{cc,h}`
   - `*/windows/flutter/generated_plugins.cmake`
   - `*/macos/Flutter/GeneratedPluginRegistrant.swift`
   - `*/pubspec.lock`

   These always appear as `M`. **Do not commit them.** Use `git add <path>` on real files,
   not `git add .` — or `git restore` them afterwards.
3. **`git reset --hard` discards uncommitted work.** Only safe on a fresh branch.
4. **Detached HEAD vs branch** — identical code; difference is only whether commits have a branch
   pointing at them. Detached commits are easy to lose.
5. **Never `git push --force` a shared branch** (`vatanak-deploy`) — it can delete the other
   computer's commits.
6. **A commit hash changes** if you amend/rebase — so the same logical change on two computers
   will have *different* hashes unless pushed/pulled.

---

## 7. Two-computer / two-account workflow

### Computer A (current, done)
```bash
git push -u origin fix-from-ef52b2f
```

### Computer B — Option A: take the branch directly (simplest, no conflict)
```bash
cd D:\path\to\kaknneapos
git fetch origin
git switch fix-from-ef52b2f
```

### Computer B — Option B: after merging into `vatanak-deploy`
On Computer A:
```bash
git switch vatanak-deploy
git pull origin vatanak-deploy        # 6905e35 -> ef52b2f (fixes the "behind")
git merge fix-from-ef52b2f            # adds 966dece on top
git push origin vatanak-deploy
```
Then on Computer B:
```bash
git switch vatanak-deploy
git pull origin vatanak-deploy
```

> ⚠️ The fix was pushed **only as branch `fix-from-ef52b2f`**.
> It has **NOT** been merged into `vatanak-deploy` yet.

---

## 8. Status at end of session

| Item | State |
|---|---|
| Branch `fix-from-ef52b2f` @ `966dece` | ✅ Pushed to `origin` |
| Working tree | ✅ Clean |
| Local `vatanak-deploy` | ⚠️ Still behind (`6905e35` vs remote `ef52b2f`) |
| Merge into `vatanak-deploy` | ⬜ Not done yet |

---

## 9. Reference — commands cheat sheet

| Goal | Command |
|---|---|
| List recent commits with hashes | `git log --oneline -5` |
| View a commit + diff | `git show <hash>` |
| View changed filenames only | `git show --stat --name-only <hash>` |
| View one file at a commit | `git show <hash>:<path>` |
| Read a commit's file from history | `git show ef52b2f` |
| Temporarily inspect a commit | `git checkout <hash>` → then `git checkout <branch>` |
| Work from a commit (safe) | `git switch -c <new-branch> <hash>` |
| Restore one file from a commit | `git checkout <hash> -- <path>` |
| Move my branch to a commit | `git reset --hard <hash>` |
| Push a new branch | `git push -u origin <branch>` |
| Update a stale local branch | `git pull origin <branch>` |
| Relative refs | `HEAD`, `HEAD~1`, `HEAD~3` |
