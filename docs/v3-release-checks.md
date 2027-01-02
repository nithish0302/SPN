# V3 release checklist

## Local test isolation

- Use a disposable dummy user and dummy customer only. Never point QA at Atlas. Keep credentials outside the checkout.
- Use a single local replica set named spnLocal on 127.0.0.1 port 27017. The URI accepted by the QA startup guard is `mongodb://127.0.0.1:27017/spntex_test?replicaSet=spnLocal&directConnection=true`. Set SPN_LOCAL_QA to 1 and SPN_BIND to 127.0.0.1. Set the API port to 5059, FRONTEND_URL to http://127.0.0.1:5173 and VITE_API_URL to http://127.0.0.1:5059/api. Supply an independent random local JWT_SECRET.
- Confirm the running API is the QA instance. Start the frontend with a loopback-only preview. The legacy in-memory test tools have a separate lifecycle. Never run clear or reset tasks against any persistent database.
- Run the offline checks from the checkout root with `node --test backend/tests/billing-offline.test.cjs backend/tests/invoice-integrity.test.cjs frontend/tests/billing-math.test.mjs`.
- Run `node backend/tests/v3-stock.cjs` with no concurrent changes. It checks the set name and aborts the fixture transaction.
- For the API journey use the active local test user, V3 QA Dummy Customer at QA Sample Street with PIN 638501, and V3 QA Towel. Supply SPN_QA_PASSWORD only to the local process. Run `node backend/tests/v3-local.cjs`. Successful tests leave one voided dummy invoice and reversed receipts, consuming one number.
- In frontend, set SPN_QA_INVOICE to a dummy bill ID with PIN 638501 and 26 paise. Run `npx --no-install playwright test -c playwright.local.config.js --workers=1`. Verify the enabled browsers are installed, skipped cases are explained and all failures are investigated. Do not send an actual share.
- Compare a short A4 invoice and a continuation page. Confirm every row, the two PINs, tax totals, original bank, final amount, amount in words and VOIDED status. Compare a combined file with the requested invoice list.

## Before a separate production release

1. Record the release revision, approved role access and operational owner. Review exact component rounding at the half-paisa boundary. A subtotal of 91.80 now gives 2.30 on each tax component. No data conversion runs as part of this change.
2. Obtain and test a backup independently. Never rehearse a restore over the source or local QA database.
3. Verify transaction support and required unique indexes in an isolated release environment. Verify current dependency advisories, HTTPS, allowed browser origins, production-only secrets, protected logs, session expiry and server startup. Confirm whether signed-in workers should have read access to invoices before changing permissions.
4. Confirm all clients supply version timestamps on edit and void and stable request IDs on retries. Older clients that omit these fields have reduced protection. If confirmation is lost, inspect the existing bill and receipts before resubmission.
5. Compare legacy company details with the original bill before confirming a reprint. Do not assume current details match. If the original is unavailable, cancel and escalate. No automatic historical backfill is included.
6. Test physical Android and iOS sharing, receipt reversal authorization, large exports on target devices and printer margins. Confirm independent billing still leaves stock unchanged.
7. Release only after explicit approval. Keep the previous deployment artifact. If a release fails, stop new writes, roll back the application, and reconcile outstanding operations. Never restore a database over new transactions as an application rollback step.
