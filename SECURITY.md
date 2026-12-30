# Security

## Supported scope

OUTFYT is built and tested as a single-user local application. Its unauthenticated API binds to loopback, rejects cross-site and untrusted Host/Origin requests, and stores local synthetic test data. It is not an internet-facing multi-tenant service. Do not publish it through a tunnel or use real customer data. Local data is unencrypted at rest; OS permissions and local machine access are the relevant trust boundary. API responses are marked `Cache-Control: no-store`; pending asynchronous mutations cannot write pre-reset data after a successful reset. These controls are not secure erasure of backups, OS caches or data already delivered to a browser.

Please report vulnerabilities privately to the maintainer. If available, use GitHub's private vulnerability reporting facility. Otherwise ask the maintainer for a secure reporting channel; do not place a credential, exploit, or personal records in a public issue. Include the affected commit, severity, steps using synthetic data, and a potential fix. Never test against another person's deployment or database without explicit authorization.

## Previously exposed credentials

Earlier commits exposed a Gemini key and a Supabase secret key. Those must be revoked at their respective providers, usage/access logs and old deployments reviewed, and replacement credentials kept server-side. Current-source cleanup does not erase history, forks, caches or old build output. No provider-side revocation, existing database migration, or history rewrite is implied by this repository update.


### Owner checklist (revocation remains unverified)

1. In the Gemini/Google Cloud and Supabase project consoles, identify the exposed legacy credentials without posting or copying credential values into issues, PRs or chat. Revoke the exposed keys at the provider. If replacement credentials are truly needed elsewhere, provision only least-privilege server-side replacements and update those services through their normal secret settings.
2. Review provider usage, billing and access logs since the initial exposure. If unauthorized activity appears, follow the provider's incident guidance.
3. Review legacy hosted deployments, deployment environment settings, logs and build artifacts for references to the revoked credentials. Retire or rebuild affected deployments separately; a current GitHub source tree does not validate older hosting.
4. Record completion privately without retaining credential values. Only then reassess the need for any coordinated history cleanup, which cannot remove third-party copies.

These steps require the project owner's actual provider access; CI and local tests cannot establish revocation.
