# Security

## Supported scope

OUTFYT is built and tested as a single-user local application. Its unauthenticated API binds to loopback, rejects cross-site and untrusted Host/Origin requests, and stores local synthetic test data. It is not an internet-facing multi-tenant service. Do not publish it through a tunnel or use real customer data. Local data is unencrypted at rest; OS permissions and local machine access are the relevant trust boundary.

Please report vulnerabilities privately to the maintainer. If available, use GitHub's private vulnerability reporting facility. Otherwise ask the maintainer for a secure reporting channel; do not place a credential, exploit, or personal records in a public issue. Include the affected commit, severity, steps using synthetic data, and a potential fix. Never test against another person's deployment or database without explicit authorization.

## Previously exposed credentials

Earlier commits exposed a Gemini key and a Supabase secret key. Those must be revoked at their respective providers, usage/access logs and old deployments reviewed, and replacement credentials kept server-side. Current-source cleanup does not erase history, forks, caches or old build output. No provider-side revocation, existing database migration, or history rewrite is implied by this repository update.
