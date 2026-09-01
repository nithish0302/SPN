// Loaded via jest "setupFiles" — runs before the test framework and before any
// src/ module is required, so env vars that src modules read at require-time
// (e.g. utils/auth.js reads JWT_SECRET at module load) are guaranteed to exist.
process.env.JWT_SECRET = "test-only-secret-not-for-production";
process.env.NODE_ENV = "test";
