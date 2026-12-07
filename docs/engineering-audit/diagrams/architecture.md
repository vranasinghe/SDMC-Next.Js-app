# Architecture diagrams (actual system, verified against the code)

## 1. System context

```mermaid
flowchart LR
    Visitor([Prospective client]) -->|HTTPS| SDMC
    Owner([Owner / editor]) -->|HTTPS, session cookie| SDMC
    Crawler([Search engines]) -->|robots.txt, sitemap.xml| SDMC
    SDMC["SDMC website and CMS<br/>(one Next.js application)"]
    SDMC -->|TLS, verify-full| PG[("Supabase PostgreSQL")]
    SDMC -->|S3 API| ST[("Supabase Storage<br/>bucket sdmc-media")]
    GH["GitHub (repo, Actions CI)"] -->|deploy on push to main| SDMC
```

## 2. Deployment / containers

```mermaid
flowchart TB
    subgraph Vercel["Vercel (live) — region hnd1 Tokyo"]
        FN["Serverless Node.js functions<br/>Next.js 16 standalone output"]
        CDN["Edge network: static assets, /_next/static"]
    end
    subgraph Render["Render (Blueprint, Singapore) — currently 502"]
        WEB["Node web service<br/>node .next/standalone/server.js"]
    end
    subgraph Supabase["Supabase — ap-northeast-1"]
        TXP["Transaction pooler :6543"]
        SEP["Session pooler :5432<br/>(migrations via DIRECT_URL)"]
        DB[("PostgreSQL")]
        S3[("Storage")]
        TXP --> DB
        SEP --> DB
    end
    FN --> TXP
    WEB --> TXP
    FN --> S3
    WEB --> S3
    Dev["Developer machine"] -->|prisma migrate deploy| SEP
```

## 3. Components

```mermaid
flowchart LR
    subgraph Presentation
        P1["src/app (public routes)"]
        P2["src/app/admin (panel pages)"]
        P3["Server Actions (26)"]
        P4["src/modules + src/components"]
    end
    subgraph Business["src/server (business logic)"]
        C["content/* — Zod validation, drafts"]
        E["publishing/engine — publish, archive, restore"]
        L["publishing/public-content — snapshot loader"]
        A["auth/* — Better Auth, sessions, rate limit"]
        M["media/process + storage/driver (fs | s3)"]
        AU["audit/activity — activity log"]
    end
    subgraph Infrastructure
        D["db/client + db/pool (Prisma 7, node-postgres)"]
        PX["proxy.ts — nonce CSP, admin headers"]
    end
    PX -.-> P1 & P2
    P1 --> P4 --> L
    P2 --> P3 --> C & E & A & M
    C & E --> AU
    C & E & L & A & M & AU --> D
```

## 4. Request lifecycle: public page

```mermaid
sequenceDiagram
    participant B as Browser
    participant PX as proxy.ts
    participant R as Route (Server Component)
    participant L as loadPublishedContent (React cache)
    participant DB as PostgreSQL
    B->>PX: GET /services/tax-advisory
    PX->>PX: generate nonce, set CSP and area header
    PX->>R: forward
    R->>L: getContent()
    L->>DB: 7 parallel queries (categories, services, industries, consultants, FAQs, articles, article categories)
    L->>DB: 1 batched query (media IN …)
    L-->>R: validated published snapshot (invalid snapshots skipped and logged)
    R-->>B: 200 HTML (streamed), security headers
```

## 5. Request lifecycle: admin save and publish

```mermaid
sequenceDiagram
    participant B as Admin browser
    participant SA as Server Action
    participant AUTH as requireAdmin()
    participant SVC as content/* + publishing/engine
    participant DB as PostgreSQL
    B->>SA: POST (Next-Action, Origin checked by Next.js)
    SA->>AUTH: session lookup (database)
    AUTH-->>SA: AdminContext or redirect to /admin/login
    SA->>SVC: validate with Zod
    SVC->>DB: $transaction: version check (optimistic lock), write, revision snapshot, activity log
    DB-->>SVC: commit or conflict
    SVC-->>SA: typed result {ok, version} or field errors
    SA-->>B: result; client calls router.refresh()
```

## 6. Proposed architecture

No structural change is justified at the current scale (one editor, brochure traffic). The
recommended additions are operational:

```mermaid
flowchart LR
    APP["Next.js application (unchanged)"] --> HC["/health (DB ping, no secrets)"]
    APP --> ERR["Error tracking (e.g. Sentry) via instrumentation.ts"]
    UP["Uptime monitor"] --> HC
    APP -->|"optional at higher traffic"| CACHE["Tag-based cache of the published snapshot,<br/>revalidated on publish"]
```
