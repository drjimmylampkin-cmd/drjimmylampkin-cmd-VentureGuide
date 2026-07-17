# SEO Strategy

## In scope
- Public marketing pages (`/`, `/resources`, `/compliance`, `/documents`, `/tools/name-generator`, `/checklist`, `/partners`, `/pricing`)
- Public legal and trust pages (`/privacy`, `/terms`, `/acceptable-use`)
- Public auth entry pages (`/login`, `/register`, `/forgot-password`, `/reset-password`)

## Out of scope
- Authenticated dashboard (`/dashboard`)
- Admin pages (`/admin`)
- Pro-gated product flow pages (`/guide`, `/formation`, `/funding`)
- Mobile app routes

## Target audience
- Entrepreneurs and small-business founders in the United States who need help forming and running a business.

## Primary keywords
- business formation
- start a business
- LLC formation
- business compliance
- business funding
- business documents

## Notes from scans
- The public web app is currently a Vite SPA served through a shared `index.html` shell on Express.
- Route-specific metadata is not emitted in the initial HTML response today, so future scans should keep prioritizing crawler-visible rendering and metadata.

## Dismissed categories
- (None yet)
