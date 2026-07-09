# Needed From You — Owner Actions
*Things only Daniel can do. Nothing here blocks Milestone 2 (fully local);
items are ordered by when they gate a milestone. Tick and note details inline.*

## Gates Milestone 3 (deploy & monetise)

- [ ] **Pick & buy the domain** (~AU$15/yr). Suggest `cartolith.com.au` /
      `cartolith.au` (check availability), or park it under your
      `dangis.com.au` plan. Buying via Route53 makes DNS zero-config.
- [ ] **Create a Neon account** (free, https://neon.com) — or say the word if
      you'd rather Supabase (see DECISIONS.md D-005). Then create a project in
      the closest region and paste the **pooled** `DATABASE_URL` into:
      GitHub repo secret `DATABASE_URL` (for ETL cron) and the CDK
      secret/env placeholder when we deploy.
- [ ] **Confirm AWS account** `447259991240` / `ap-southeast-2` is the deploy
      target, and that you're OK with a ~AU$5/mo idle budget. I'll add a
      billing alarm at deploy time — tell me the alert email.
- [ ] **Stripe account** (when you want the $399 Fuel & EV report live, D-016): needs your ABN
      and bank details at https://dashboard.stripe.com. I only ever need the
      restricted API keys + a Payment Link — never your login.

## Gates Milestone 4 features

- [ ] **QLD realtime fuel prices token**: sign up at
      https://www.fuelpricesqld.com.au (free, accept ToS) → you'll receive API
      token instructions by email → drop the token into `.env` /
      GitHub secret `QLD_FUEL_TOKEN`. Unlocks the realtime-prices layer.
- [ ] **NSW FuelCheck API key**: register at https://api.nsw.gov.au (free) →
      `NSW_FUEL_KEY`. Unlocks NSW prices when we go national.
- [ ] **Domain API key** *(now gates the live listings feed, D-017 — the
      pipeline is built and waiting)*: sign up free at
      https://developer.domain.com.au, create a project with the
      **Agents & Listings** package, and drop the key into `.env` /
      GitHub secret `DOMAIN_API_KEY`. `load_listings.py` then pulls live QLD
      commercial listings (buy + lease) automatically; until then the
      12-site sample CSV demos the flow. Manual CSV drops from agents you
      know also work today — format documented in `load_listings.py`.
      Later: agent referral/commission links hang off `listing.url`.
- [ ] **Open Charge Map API key** *(best-data upgrade for the EV vertical)*:
      register free at https://openchargemap.org → My Apps → create key →
      `.env` / GitHub secret `OCM_API_KEY`. OSM only knows 236 QLD chargers;
      OCM is the canonical open register (operator, sockets, kW, status) and
      would harden EV competitor counts and every statistical surface.
      Licence is CC BY-SA 4.0 — I'll handle attribution and the OSM dedupe
      when the loader lands (data/MANIFEST.md has the plan).

## Standing / anytime

- [ ] **GitHub repo secrets** access confirmed (Settings → Secrets → Actions)
      — you'll paste secrets; I never see them.
- [ ] **Anything you know about fuel retail** — turn-in rate rules of thumb,
      what site factors matter to buyers you've met, example sites you'd rate
      good/bad. This calibrates the visits model (DECISIONS.md D-007) better
      than any dataset.
