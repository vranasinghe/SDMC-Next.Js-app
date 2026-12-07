# Entity relationship diagram (from `prisma/schema.prisma`, audited commit)

```mermaid
erDiagram
    AdminUser ||--o{ AdminSession : "has"
    AdminUser ||--o{ AdminAccount : "has"
    AdminUser |o--o{ MediaAsset : "uploaded (SetNull)"
    AdminUser |o--o{ ContentRevision : "created (SetNull)"
    AdminUser |o--o{ ActivityLog : "performed (SetNull)"
    ServiceCategory ||--o{ Service : "groups (Restrict)"
    MediaAsset |o--o{ ServiceCategory : "image (Restrict)"
    MediaAsset |o--o{ Service : "image (Restrict)"
    MediaAsset |o--o{ Industry : "image (Restrict)"
    MediaAsset |o--o{ Consultant : "portrait (Restrict)"
    MediaAsset |o--o{ Article : "featured image (Restrict)"
    Service ||--o{ ServiceRelation : "from (Cascade)"
    Service ||--o{ ServiceRelation : "to (Cascade)"
    Industry ||--o{ IndustryService : "serves (Cascade)"
    Service ||--o{ IndustryService : "served by (Restrict)"
    Service |o--o{ Faq : "answers (Restrict)"
    ArticleCategory ||--o{ Article : "groups (Restrict)"
    ContentRevision |o--o| Service : "published revision"
    ContentRevision |o--o| Industry : "published revision"
    ContentRevision |o--o| Consultant : "published revision"
    ContentRevision |o--o| Article : "published revision"
    ContentRevision |o--o| Faq : "published revision"

    AdminUser {
        string id PK
        string email UK
    }
    AdminSession {
        string id PK
        string token UK
        string userId FK
    }
    LoginAttempt {
        string id PK
        string key "indexed with createdAt"
        boolean success
    }
    MediaAsset {
        string id PK
        string storageKey UK
        string sha256 UK "unique since PR 4"
        string mimeType
    }
    ContentRevision {
        string id PK
        string entityType "unique with entityId, revisionNumber"
        string entityId
        int revisionNumber
        json snapshot
        string_array mediaIds "GIN index since PR 4"
    }
    Service {
        string id PK
        string slug UK
        string categoryId FK
        string status "DRAFT, PUBLISHED, ARCHIVED"
        int version "optimistic lock"
        string publishedRevisionId UK
    }
    ActivityLog {
        string id PK
        string action
        string entityType
        datetime createdAt "indexed"
    }
```

`Industry`, `Consultant`, `Article` and `Faq` follow the `Service` pattern (slug or key unique,
`status`, `version`, `publishedRevisionId` unique). `ImportRecord` makes the seed idempotent;
`AdminVerification` is Better Auth's table. Every table has a `cuid` primary key.
