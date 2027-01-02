# Historical bill profiles

This backend option attaches a company snapshot to invoice detail and export responses only. It performs no migration. A stored company snapshot always takes precedence. For a legacy bill the profile must match both the MongoDB ID and invoice number. Unlisted legacy bills keep the existing manual verification prompt.

## Configuration

Mount the approved UTF-8 profile as a read-only backend secret file, outside the repository and web root. Keep an encrypted off-site copy. Configure both backend environment variables in the same release.

- SPN_HISTORY_FILE is the absolute path to the mounted file on the backend host.
- SPN_HISTORY_SHA256 is the lowercase SHA-256 of the exact approved file bytes, including any trailing newline. Keep the checksum separate from the file. Verify the digest against the approved original before enabling it.

Never put this profile in a frontend environment variable, commit it, or serve it as a static asset. The profile contains banking details and invoice identifiers. Use the hash from the approved original file, not one recomputed from an untrusted replacement.

The JSON schema uses version 1, a company object containing the string fields listed in historical-profile.js, and an invoices array of objects containing id and number. The loader rejects duplicate IDs, duplicate numbers, invalid checksums and missing company fields. A malformed configuration blocks legacy detail and export requests with HTTP 409. Ordinary snapshot-backed invoices can still be read.

## Release check and rollback

After setting the two variables, restart the backend. Check a known historical bill, a bill with a stored snapshot and an export. Compare against original issued documents before sharing. No billing template change is required. For rollback, remove both environment variables together and restart. Legacy bills then use the previous confirmation flow. Never run seed, reset or cleanup scripts for this feature.
