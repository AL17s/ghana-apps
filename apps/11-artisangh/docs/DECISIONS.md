# ArtisanGH — Decisions

1. **Booking id = quote id, review id = booking id.** Stable ids make duplicate bookings and duplicate reviews impossible without a server.
2. **Accepted quote is the source of truth for price.** Booking rules read the quote, so the browser cannot invent a price.
3. **Ratings are derived** from visible reviews, never stored, so they cannot be edited by a client.
4. **Unverified professionals stay listed** but ranked below verified ones and labelled "Not yet verified". Suspended ones are never listed.
5. **AI off.** The Spark plan has no backend to hold a Gemini key. The classifier is deterministic and refuses safety-critical problems by design.
6. **Verification stores no ID numbers**, only the document type and a note, to limit personal data under Act 843.
7. **Safety-critical wording** is matched by pattern (gas, sparks, exposed wire, shock, cracked or sagging structure, collapse). A test caught "the roof is sagging" being missed, so both word orders are covered. The list is a floor, not a guarantee.
