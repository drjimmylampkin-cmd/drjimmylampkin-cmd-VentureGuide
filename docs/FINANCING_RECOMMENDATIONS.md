# VentureGuide financing recommendations

## Product boundary

The financing workspace provides educational, deterministic financing-path
guidance. It does not make lending decisions, submit applications, or claim
that a user will receive financing.

Educational recommendations and provider listings are separate:

- a recommendation is a non-sponsored financing path produced from versioned
  rules;
- a provider listing is a directory entry that may contain an affiliate link;
- provider listings never affect fit scores or recommendation order.

The UI and API must not use “approved,” “guaranteed,” or a fabricated provider
decision probability.

## Evaluation pipeline

The engine applies these steps in order:

1. hard eligibility gates;
2. affordability and cash-flow screening;
3. product-purpose matching;
4. cost and risk comparison;
5. funding-speed fit;
6. applicant preference fit;
7. deterministic ranking.

The weighted score is:

| Component | Weight |
| --- | ---: |
| Eligibility fit | 30% |
| Affordability | 25% |
| Total financing cost | 15% |
| Funding-purpose fit | 10% |
| Funding speed | 10% |
| Collateral, guarantee, and dilution preferences | 10% |

The result is a relative match among modeled paths. It is not a provider
decision probability.

Ties use the product hierarchy:

1. owner funding and bootstrapping;
2. grants and non-dilutive funding;
3. CDFI and microloans;
4. SBA-backed financing;
5. credit-union and bank financing;
6. business lines of credit;
7. equipment and invoice financing;
8. revenue-based financing;
9. crowdfunding and equity;
10. high-cost short-term financing.

The last path is hidden unless the user explicitly opts in, reports an urgent
timeline and revenue, and it is always placed last when shown.

## Cost integrity

The recommendation engine never inserts an unverified provider rate.

- SBA Microloan payment ranges use the SBA’s published general 8%–13% rate
  range and maximum seven-year term.
- Other debt paths show a principal-only floor or require a current written
  provider quote.
- The calculator accepts user- or provider-supplied APR, term, factor rate, and
  duration.
- A factor-rate result is labeled as a simple annualized percentage and
  explicitly states that it is not APR.

Every recommendation includes its source and the date VentureGuide last
reviewed that source. A source review is not a promise that a program, rate,
deadline, or provider term remains available.

## Data and privacy

The profile stores a credit band rather than requiring an exact score. Owner
demographics and certifications are optional. Voluntary ownership attributes:

- require explicit consent;
- can only broaden grant and CDFI discovery;
- cannot lower a score;
- are omitted from discovery filters when consent is absent or withdrawn.

The existing `funding_profiles.profile_data` JSONB field contains a versioned
`financingWorkspace`. This avoids a migration while preserving unrelated
profile data. Updates run in a row-level transaction and retain:

- the current profile;
- the ten most recent recommendation runs;
- up to fifty saved recommendations;
- up to fifty deadline alerts.

## Protected API

All routes below require authenticated Pro access at the global server
middleware layer:

| Method | Route | Purpose |
| --- | --- | --- |
| GET, PUT | `/api/user/funding-profile` | Read or save the complete profile |
| GET, POST | `/api/funding/recommendations` | Read latest or generate a run |
| POST | `/api/funding/re-evaluate` | Re-run after profile changes |
| GET | `/api/funding/eligibility` | Readiness and gate summary |
| POST | `/api/funding/calculator` | APR or factor-rate calculation |
| POST | `/api/funding/application-package` | Build an educational preparation package |
| GET, POST | `/api/user/financing-recommendations` | List or save generated paths |
| PATCH, DELETE | `/api/user/financing-recommendations/:id` | Track or remove a saved path |
| GET, POST | `/api/user/financing-alerts` | List or create deadline alerts |
| PATCH, DELETE | `/api/user/financing-alerts/:id` | Complete, dismiss, edit, or remove an alert |
| GET | `/api/funding/directory` | Separate provider/affiliate directory |

Saved recommendation creation accepts a path identifier, not a client-supplied
recommendation object. The server locates the recommendation in a persisted
engine run before saving it.

## Authoritative sources reviewed

Reviewed July 29, 2026:

- U.S. Small Business Administration loan, 7(a), 504, Microloan, local
  assistance, and business funding pages;
- Grants.gov eligibility and search pages;
- U.S. Treasury CDFI Fund certification information;
- U.S. Securities and Exchange Commission Regulation Crowdfunding guidance;
- Federal Trade Commission merchant-cash-advance enforcement information.

Current terms and opportunity notices must always be rechecked at the linked
source or in a written provider quote.
