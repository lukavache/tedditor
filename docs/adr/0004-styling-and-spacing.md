# ADR-0004: CSS tokens, layers and container queries

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Tedditor must be themeable, avoid leaking styles into host apps, support RTL, and offer responsive
spacing per block. A fixed utility framework would couple hosts to our build; inline styles
alone would break under strict CSP.

## Decision

- Prefix runtime classes with `td-`.
- Use CSS custom properties as design tokens.
- Use `@layer` so host styles can override Tedditor predictably.
- Use logical properties for RTL.
- Use container queries for editor-width breakpoints.
- Generate a scoped stylesheet per editor for responsive spacing, with a nonce-based CSP mode.

## Consequences

- No CSS-in-JS or utility framework dependency.
- Hosts can theme with variables or override classes.
- The spacing model needs a serializer that emits stable scoped selectors.
- Container queries require a modern browser baseline.
