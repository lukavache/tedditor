# Launch checklist

This is the working checklist for the first public beta. It is intentionally separate from the
roadmap so the launch can be prepared without changing the product plan.

## Positioning

- **One sentence:** Tedditor is an MIT-licensed, framework-agnostic rich text editor with clean
  HTML, built-in images and tables, and an IDE-grade source mode.
- **Audience:** teams building CMS, admin panels and internal tools who want a calm default UI and
  no paid feature gates.
- **Proof points:** the HTML contract, the playground, the migration guides and the honest
  [comparison](./comparison.md).
- **What to avoid:** claiming feature parity with mature vendors, promising collaboration that is
  not shipped, or calling the beta stable.

## Before launch

- [ ] Version decision recorded in [ADR 0010](./adr/0010-first-public-version.md).
- [ ] npm names reserved, `NPM_TOKEN` configured and provenance verified.
- [ ] First beta published and installed from a clean directory.
- [ ] Playground, custom element, pricing and comparison pages deployed.
- [ ] Docs deployed with search and a version label.
- [ ] Browser matrix reviewed; manual Firefox, Safari and mobile passes recorded in
      [browser-support.md](./browser-support.md).
- [ ] Accessibility smoke checklist recorded in [accessibility.md](./accessibility.md).
- [ ] Release notes reviewed for accuracy and migration links.
- [ ] Security disclosure path tested in [SECURITY.md](../SECURITY.md).
- [ ] Analytics or feedback link in place, with no content sent by default.

## Launch assets

### Article outline

1. Why another editor: the gap between headless toolkits and vendor platforms.
2. The HTML contract: what Tedditor stores and why it is portable.
3. A five-minute setup with the playground and one framework wrapper.
4. Images, tables and source mode: the parts that usually get deferred.
5. What is deliberately not included yet.
6. How to try the beta, report issues and follow the roadmap.

### Demo script (30–45 seconds)

1. Paste a messy Word or Google Docs selection into the playground.
2. Show the cleaned HTML output beside the editor.
3. Insert a table, resize a column and merge two cells.
4. Upload an image, set alt text and align it.
5. Toggle source mode, make one edit and return to the visual editor.
6. Switch to dark theme and open the custom-element page.

Record at 1440×900 with the browser chrome hidden. Keep the cursor visible and avoid fast zooms.

### Screenshots

- Editor with the full toolbar and a representative document.
- Paste cleanup before/after with the HTML output visible.
- Image selection toolbar with alt text.
- Table toolbar and a wide table on mobile.
- Source mode with diagnostics.

Use the existing brand assets in `apps/playground/public/brand/`. Do not add screenshots with
unlicensed content or real customer data.

## Channels

- GitHub release and pinned discussion.
- Project README and docs landing page.
- One framework community at a time (React, Vue, Angular) with a framework-specific example.
- Reddit, Hacker News and dev.to only after the beta has a stable install path and a feedback
  channel.
- Direct outreach to a small set of CMS and admin-panel maintainers.

Do not cross-post the same text everywhere. Adapt the example and the framing to each community,
and disclose that this is a beta.

## First-week response plan

- Triage install failures first, then data-loss and HTML round-trip bugs, then UI issues.
- Label reproducible bugs with the browser, framework and package version.
- Turn repeated questions into docs or migration snippets before adding features.
- Publish a short beta retrospective with fixes, known issues and the next milestone.

## Success signals

- A clean install works in the four examples.
- Users can paste real content and keep the HTML they expect.
- Issues include enough reproduction detail to fix without a call.
- The comparison page sends some visitors to another editor; that is a sign the positioning is
  honest, not a failure.
