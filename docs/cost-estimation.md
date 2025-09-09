### Cost and profit model (GBP, Qaalib pricing)

Assumptions (modifiable):
- Hosting video on Cloudflare R2 Standard storage (converting USD to GBP at ~1:1 for planning)
  - Storage: £0.015/GB‑month
  - Class A writes: £4.50 / million
  - Class B reads: £0.36 / million
  - Egress: £0 (Cloudflare R2)
- Convex (Starter‑level rough order of magnitude)
  - Included: 1 GiB file bandwidth, 1 GiB DB bandwidth, 1 GiB file storage, 0.5 GiB DB storage, 1M function calls; overages per Convex pricing page
- Polar fees: 4% + £0.40 per successful transaction (plus ~+1.5% intl card in some cases)
- Plans: £15/mo, £89/year (ARPU calculation: 70% monthly £15 + 30% annual £7.42 = £12.73/mo average)
- Video usage per user per month (example baseline): 5 hours streamed at an average encoded bitrate of 3 Mbps ≈ ~6.75 GB transferred/user. With R2 egress at £0, only storage/request costs matter. Storage footprint assumes 3 variants + segments totaling ~3x input minutes at efficient bitrates.

Note: Adjust numbers to your content library size and watch time. The table below focuses on dominant costs: R2 storage and Polar fees. Convex costs will depend on your function volume; most CRUD/apps fit within included tiers during early stages.

### Storage footprint estimate
- Library size: assume 20 hours of content initially, encoded to HLS (720p/1080p/2160p). Approx encoded storage factor ~2–4× input depending on bitrate ladder; we’ll use 3×.
- If source masters are 20h at visually lossless mezzanine (~3 GB/h) = 60 GB masters (optional to keep). Encoded ladder at ~6 GB/h → ~120 GB.
- Total at rest ≈ 180 GB (masters + ladder). Round to 200 GB.

At £0.015/GB‑mo → ~£3.00/mo. Requests are usually << £1/mo at small scale.

### Infra cost (R2 + requests) — separate from revenue
Egress on R2 is £0. Infra cost is dominated by storage; requests are small.

- Example: 15 TB delivered with ~145 GB stored → 145 × £0.015 ≈ **£2.18/mo** (matches the article's claim).
- With a 200 GB library: 200 × £0.015 = **£3.00/mo**. Class B reads 5M → 5 × £0.36 = **£1.80/mo**.

Rule of thumb: even at large viewing volumes, infra on R2 is typically only a few pounds per month unless you store many terabytes at rest.

### Cloudflare Stream (managed) cost — with 100–200 GB uploaded
Stream bills by minutes (duration), not bytes:
- Storage: £5 per 1,000 minutes stored (prepaid)
- Delivery: £1 per 1,000 minutes delivered (postpaid)

Approximate minutes from GB depends on bitrate. For planning, assume your encoded ladder averages ~3 Mbps overall watched bitrate (~0.375 MB/s). For Stream, you pay per minute duration, not GB. Convert library size to minutes using your total runtime:

- If your library is 100–200 GB and corresponds to ~20–40 hours total runtime (common for educational content), that's ~1,200–2,400 minutes.
  - Storage: (1,200–2,400) / 1,000 × £5 ≈ **£6–£12/mo**
  - Delivery: viewers' watch time. Example 5,000 hours/month aggregate watch time → 300,000 minutes → 300 × £1 = **£300/mo**

Cheat‑sheet:
- Library 30 hours stored → ~£9/mo stored
- Watch time 1,000 hours/mo → 60,000 minutes → ~£60/mo delivered

Pick Stream if you prefer managed uploads/encoding/tokenized playback and are comfortable with per‑minute delivery fees. Pick R2 if you want near‑zero delivery cost (egress £0) and you can manage encoding + player yourself.

### Scenarios using your estimate (100–200 GB library, streamed monthly)

Assume runtime: 20–40 hours (1,200–2,400 minutes). If different, replace minutes accordingly.

- R2 (DIY HLS)
  - Storage: ~£1.20–£2.40/mo (using £0.015/GB)
  - Requests: typically £1–£4/mo at moderate scale
  - Delivery: £0 (egress £0)
  - Total infra: ~£2–£6/mo

- Cloudflare Stream (managed)
  - Storage: 1,200–2,400 min → £6–£12/mo (using £5 per 1,000 minutes)
  - Delivery: depends on watch time. Examples:
    - 10,000 minutes watched/mo → ~£10
    - 100,000 minutes watched/mo → ~£100
    - 300,000 minutes watched/mo → ~£300

Conclusion: R2 minimizes recurring delivery cost; Stream minimizes operational overhead. For MVP, Stream’s simplicity may be worth tens to a few hundred £/mo depending on watch time. If costs climb with scale, migrate to R2 while retaining Convex metadata and gating.

### Additional cost: SMS notifications (Twilio)
- UK SMS outbound: ~£0.05 per segment (160 GSM chars). Somalia SMS outbound: ~£0.27 per segment. Prices vary by carrier; see Twilio country pages.
- Milestones scenario (5 notifications per completed module): if users complete ~1 module/month on average and have a phone configured, budget ~5 SMS per opted‑in user.
  - UK‑only: 500 users × 5 SMS ≈ 2,500 SMS → ~£125/mo.
  - Mixed UK/Somalia (400/100): (400×5×£0.05) + (100×5×£0.27) ≈ £100 + £135 = **£235/mo**.
- Keep templates concise to stay within a single segment; consider digest mode for heavy users to cap spend.

### Net profit example (if monetized)
Assume ARPU = £12.73/mo average. One transaction per user per billing cycle. Table shows net after Polar ~4% + £0.40/txn, excluding infra (add the small infra costs above).

| Tier | Users | Revenue (£/mo) | Polar fee (≈4%+£0.40) | Est. Net (£/mo) |
| --- | ---:| ---:| ---:| ---:|
| 1 | 10 | £127 | ~£0.40×10 + 4%×127 ≈ £9 | ~£118 |
| 2 | 50 | £637 | ~£20 + £25 ≈ £45 | ~£592 |
| 3 | 100 | £1,273 | ~£40 + £51 ≈ £91 | ~£1,182 |
| 4 | 1000 | £12,730 | ~£400 + £509 ≈ £909 | ~£11,821 |

Add infra costs from the section above (typically ~£3–£15/mo storage + a few pounds of requests even at scale). The 15 TB for £2.18 example is consistent because egress is free, and their stored footprint was ~145 GB.

Notes:
- R2 storage is largely independent of monthly viewers; bandwidth is £0. Request costs remain tiny compared to storage and are ignored here.
- If you keep only HLS derivatives (no masters) storage can be cut further. If you expand to 200+ hours, scale storage linearly (200h ≈ ~1.2 TB at assumptions → ~£18/mo).
- Convex overages are shown as near‑zero for early tiers; add a buffer if you stream signed URLs or log detailed `view_events` at high frequency.
- International cards may add +1.5% to Polar in some cases; adjust fee line accordingly for your audience mix.

### Profit sensitivity and caps
- ARPU sensitivity: every +£1 ARPU adds ~£0.96/user/mo after Polar fee baseline.
- Storage sensitivity: +100 GB adds £1.50/mo. Negligible compared to revenue.
- If you add a free tier with heavy usage, Class B requests can grow; 100M GETs is ~£36/mo.
- SMS cap: configure per‑user monthly cap (e.g., 20) and global org cap to bound worst‑case spend.

### Why R2/Stream over "host on Convex?"
- Convex storage is excellent for metadata and smaller files, but 4K ABR delivery belongs on an object store/CDN path. You avoid bandwidth fees and get deterministic storage pricing with R2.
- Stream removes pipeline/encoding concerns and adds signed playback. Use Convex for entitlements and token minting.

### Implementation summary
- Store video catalog and entitlements in Convex.
- Store/playlists in R2, serve HLS via HLS.js.
- Gate player route via loader and emit progress events to Convex for analytics.

### Sources
- Cloudflare R2 pricing: developers.cloudflare.com/r2/pricing
- Convex limits: docs.convex.dev/production/state/limits
- Polar pricing: polar.sh/resources/pricing


