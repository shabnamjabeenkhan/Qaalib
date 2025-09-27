### Qaalib Architecture (Mermaid)

High-level component map and key flows (auth, payments, content, video streaming). Videos are bilingual spoken English+Somali; no captions required.

#### Components
```mermaid
flowchart TD
  subgraph Client[Browser]
    RR[React Router v7 App]
    Player[Video Player]
  end

  subgraph Auth[Authentication]
    Clerk[Clerk]
  end

  subgraph Backend[Convex]
    Q[Queries]
    M[Mutations]
    A[Actions/HTTP Actions]
    DB[Convex DB: users, subscriptions, videos, video_assets, view_events]
  end

  subgraph Payments[Billing]
    Polar[Polar]
    Webhook[Polar to Convex Webhook]
  end

  subgraph VideoA["Cloudflare Stream (managed)"]
    Stream[Cloudflare Stream - upload, encode, ABR, signed tokens]
  end

  subgraph VideoB["Cloudflare R2 + HLS (DIY)"]
    HLS[hls.sh encoder 720p/1080p/2160p]
    R2[R2 Object Storage - zero egress]
    R2Res[R2 Resources Bucket - PDFs/images]
  end

  subgraph Admin[Admin Console]
    AdminUI[Admin UI]
  end

  RR -->|Auth UI| Clerk
  Clerk -->|Session/claims| RR
  RR -->|Loaders/Actions| Q
  Q --> DB
  M --> DB
  A --> DB

  %% Payments
  RR -->|Get plans| A
  A --> Polar
  RR -->|Checkout redirect| Polar
  Polar --> Webhook
  Webhook --> M
  M -->|upsert| DB
  Q -->|entitlements| RR

  %% Admin content
  AdminUI --> M
  M --> DB
  AdminUI -->|A: Upload| Stream
  AdminUI -->|hls.sh + rclone| HLS
  HLS --> R2
  M -->|"store metadata (video_assets)"| DB
  AdminUI -->|Upload PDFs/images| R2Res
  M -->|"store metadata (resources)"| DB

  %% Playback (choose either A or B)
  RR -->|Route loader: check entitlement| Q
  Q --> DB
  A -->|mint Stream token| Stream
  Stream --> Player
  R2 --> Player
  R2Res --> RR

  style VideoA fill:#f0fff4,stroke:#22c55e
  style VideoB fill:#eff6ff,stroke:#60a5fa
  style Backend fill:#fff7ed,stroke:#fb923c
  style Payments fill:#fdf2f8,stroke:#f472b6
```

#### Subscription Checkout (sequence)
```mermaid
sequenceDiagram
  participant U as User (RR App)
  participant C as Clerk
  participant CV as Convex (actions/mutations)
  participant PL as Polar

  U->>C: Sign in or create session
  U->>CV: Load plans (action)
  CV->>PL: Fetch products and prices
  CV-->>U: Return plans
  U->>PL: Start checkout (redirect)
  PL-->>U: Return success URL
  PL->>CV: Webhook (subscription created or updated)
  CV->>CV: Upsert subscription in DB
  U->>CV: Query subscription status
  CV-->>U: hasActiveSubscription = true
```

#### Video Playback – Stream (managed)
```mermaid
sequenceDiagram
  participant U as User (RR App)
  participant CV as Convex (loader/action)
  participant ST as Cloudflare Stream

  U->>CV: Loader requests video by slug
  CV->>CV: Check entitlement in DB
  alt entitled
    CV->>ST: Mint signed playback token
    ST-->>CV: Return token URL
    CV-->>U: Return Stream playback URL
    U->>U: Player loads Stream URL
  else not entitled
    CV-->>U: Return preview state
    U->>U: Apply blur overlay and show upgrade panel
  end
```

#### Video Playback – R2 + HLS (DIY)
```mermaid
sequenceDiagram
  participant U as User (RR App)
  participant CV as Convex (loader/action)
  participant R2 as Cloudflare R2

  U->>CV: Loader requests video by slug
  CV->>CV: Check entitlement in DB
  alt entitled
    CV->>CV: Compute or fetch signed URL
    CV-->>U: Return master.m3u8 URL
    U->>R2: Player fetches segments via HLS.js
  else not entitled
    CV-->>U: Return preview state
    U->>U: Apply blur overlay and show upgrade panel
  end
```

#### Notes
- Convex is the authoritative state: users, subscriptions, video metadata, entitlements, progress events.
- Payments are handled by Polar; Convex receives webhooks and updates subscription status. UI renders off Convex queries.
- Choose Stream for minimal ops (uploads/encoding/ABR/tokens). Choose R2 for lowest delivery cost with your own encoding via `hls.sh`.
- Videos are recorded bilingually (English+Somali) by the tutor; captions are not required.


