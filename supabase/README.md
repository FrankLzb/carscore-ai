# Database

PostgreSQL / Supabase schema for CarScore AI.

## Tables

| Table               | Purpose                                                        |
| ------------------- | ------------------------------------------------------------- |
| `users`             | App profile (incl. `is_beginner` flag)                        |
| `vehicles`          | Canonical vehicle / decoded-VIN cache                         |
| `car_analyses`      | One row per analysis: vehicle snapshot + deterministic result |
| `price_adjustments` | Normalized per-analysis price breakdown line items            |
| `saved_searches`    | Parsed natural-language needs the user kept                   |
| `user_feedback`     | Ratings / comments on an analysis or the product              |
| `car_terms`         | Glossary content (mirrors `src/data/terms.ts`)                |

Each `car_analyses` row stores the vehicle details, listing price, estimated
fair price, score, decision, risk level, the price-adjustment breakdown (both as
a JSONB snapshot and normalized into `price_adjustments`), and `created_at`.

## Apply

Supabase CLI:

```bash
supabase db push
```

Or plain Postgres:

```bash
psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql
```

## Notes

- The result columns are written by the **deterministic** pricing/scoring engine
  (`src/lib/pricing.ts`, `src/lib/scoring.ts`) — AI never writes price/score/decision.
- On Supabase, link `users.id` to `auth.users(id)` and add Row Level Security
  policies before exposing the tables to the client.
