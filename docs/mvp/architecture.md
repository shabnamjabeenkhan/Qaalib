### MVP Architecture (Mermaid)

Convex stores videos and resources; no Cloudflare.

```mermaid
flowchart TD
  subgraph Client[Browser]
    RR[React Router v7 App]
    Player[HTML5 Video Element]
  end

  subgraph Auth[Clerk]
    Clerk[Clerk]
  end

  subgraph Backend[Convex]
    Q[Queries]
    M[Mutations]
    A[Actions/HTTP Actions]
    FS[File Storage]
    DB[Convex DB]
  end

  subgraph Billing[Polar]
    Polar[Polar]
    Webhook[Polar to Convex Webhook]
  end

  subgraph Admin[Admin]
    AdminUI[Admin UI]
  end

  RR --> Clerk
  Clerk --> RR

  RR --> Q
  Q --> DB
  M --> DB
  A --> DB

  %% Uploads
  AdminUI --> M
  M --> FS
  M --> DB

  %% Playback
  RR --> Q
  Q --> DB
  Q --> FS
  FS --> Player

  %% Billing
  RR --> A
  A --> Polar
  Polar --> Webhook
  Webhook --> M
  M --> DB
```

Notes:
- Videos/PDFs uploaded via `storage.generateUploadUrl()` and served via `storage.getUrl()`.
- Entitlement checked in loaders; preview mode returns blur overlay instead of redirect.
```

