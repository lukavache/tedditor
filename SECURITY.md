# Security Policy

## Supported versions

Tadditor is pre-1.0. Security fixes are applied to the latest published minor.

## Reporting a vulnerability

Please do not open a public issue for security problems.

Report vulnerabilities privately to the maintainers through GitHub's private
vulnerability reporting or the contact listed in the repository profile. Include:

- Affected package and version
- A minimal reproduction
- Impact and attack scenario
- Suggested fix, if known

We aim to acknowledge reports within 72 hours and publish an advisory with the fix.

## Scope

Security-sensitive areas include:

- HTML parsing and sanitization
- URL handling in links and images
- Embedded iframes and media
- Source mode apply/parse flow
- File upload adapters
- Generated CSS and CSP compatibility

Tadditor sanitizes content by default. Host applications are still responsible for
server-side validation and storage security.
