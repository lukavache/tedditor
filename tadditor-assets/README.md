# Tadditor brand kit — Warm Brown

The Tadditor identity is a small bear holding a pencil: espresso linework, teddy-brown fur and
cream paper. Everything here is source artwork for the docs, playground and app icons.

## Palette

| Token      | Hex       | Role                  |
| ---------- | --------- | --------------------- |
| Espresso   | `#4A2C1E` | Primary ink and CTA   |
| Cocoa      | `#6D3F2A` | Secondary ink         |
| Teddy      | `#A97852` | Accent and highlights |
| Cream      | `#EEDCC9` | Surfaces and chips    |
| Background | `#FAF6F1` | Page and paper        |

The playground exposes the same values as CSS custom properties in
`apps/playground/src/demo.css` (`--espresso`, `--cocoa`, `--teddy`, `--cream`, `--paper`).

## Files

| File                                | Purpose                                                 |
| ----------------------------------- | ------------------------------------------------------- |
| `logo.png`                          | Horizontal logo for light backgrounds (`796×214`)       |
| `logo-dark.png`                     | Supplied colored-bear variant for dark backgrounds      |
| `logo-inverse.png`                  | Cream line-art lockup used on dark surfaces (`796×214`) |
| `symbol.png`                        | Bear mark without the wordmark (`306×214`)              |
| `icon-16` … `icon-1024`             | App icons for light UI, PNG at each size                |
| `icon-dark-16` … `-1024`            | App icons for dark UI, PNG at each size                 |
| `favicon.ico`                       | 48 px multi-resolution favicon                          |
| `apple-touch-icon.png`              | 180 px iOS home-screen icon                             |
| `Tadditor Warm Brown Brand Kit.png` | Full presentation board with every lockup               |

The playground uses `logo-inverse.png` in dark mode because it matches the _Color on Cocoa_ card
in the brand board: the bear body is transparent, leaving cream linework and a cream wordmark
that stays crisp on a dark background.

The playground serves a copy of these files from `apps/playground/public/brand/` and adds an
`og-image.png` composed from this palette. When you change the logo here, copy the updated files
into the playground with:

```powershell
Copy-Item tadditor-assets/*.png tadditor-assets/favicon.ico apps/playground/public/brand/ -Force
```

Keep the bear kind. Keep the paper warm.
