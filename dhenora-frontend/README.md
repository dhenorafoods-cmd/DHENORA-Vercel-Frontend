# DHENORA frontend (Vercel)

Static storefront, admin dashboard, order tracking and legal pages. Browser API requests use `/api`, routed by `vercel.json` to `api.dhenora.in`.

## Vercel settings
- Root Directory: `dhenora-frontend`
- Framework: Other
- Build Command: empty
- Output Directory: `.`
- Install Command: empty

All frontend code is public. Do not put credentials, Supabase service-role keys, Cashfree secrets or Shadowfax secrets here.

Feature functions are separated into classic scripts under `js/storefront` and `js/admin`. They remain classic scripts to preserve existing global function names used by the original inline HTML handlers.
