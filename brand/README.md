# GRP brand assets

Logo files for The Goaltending Research Project (Goldy, 2026-12-06). The main mark is the **Star Bloom** (T1, Goldy 2026-12-21): 170 solid gold dots on a golden-angle spiral with a slight twist, growing toward the edge and thinning to small specks at the rim, with no ring and no glow. It replaced the Seed Disc (D1, a gold ring around 69 seeds). The wordmark is **GRP** in Unbounded Bold (700) with -2% letter spacing, with no full stop (the gold seed full stop from S2 was dropped everywhere, Goldy 2026-12-07). All letters are converted to outlines, so no font is needed. The lockup's second line is Geist SemiBold (600) in capitals (was Jost until 2026-12-28). Gold is #C9A45C on dark, #8A6F37 on light pages.

On the site, every page draws the same logo top left from `../brand.css` (served font `../fonts/unbounded-700-latin.woff2`). The spiral is always about 1.35 times the lettering size: 34px and 25px, 28px and 21px on phones; the homepage uses 46px and 34px, 34px and 25px on phones. Every page but the homepage adds "The Goaltending Research Project" beside it on screens wider than 1080px.

| File | Use |
| --- | --- |
| grp-wordmark.svg | Wordmark on light backgrounds (#172120) |
| grp-wordmark-dark.svg | Wordmark on dark backgrounds (#E9F0EE) |
| grp-wordmark-mono.svg | One color, follows `currentColor` |
| grp-lockup.svg, grp-lockup-dark.svg | Star Bloom beside GRP and "THE GOALTENDING RESEARCH PROJECT" |
| grp-ring.svg, grp-ring-dark.svg, grp-ring-icon.svg | Alternate logo (Goldy, 2026-12-28): GRP in the gold ring, on light, on dark, and as a tile on night. Use it where the name has to show |
| grp-icon.svg | App and social icon: the gold Star Bloom on night #0D1211 |
| grp-favicon.svg | Same tile, also used as the site's browser-tab icon `../favicon.svg` |

## Colors
| | Dark (default) | Light |
| --- | --- | --- |
| Ground | #0D1211 Night | #F7F9F8 |
| Panels | #141C1B | #EEF3F1 |
| Text | #E9F0EE | #172120 |
| Second text | #9FB0AD | #5A6866 |
| Jade accent | #A4C7C1 | #4B706A Smoke Jade |
| Gold | #C9A45C | #8A6F37 |

Deep jade #3B5D58 tints photos. The nine field colors (`--t-*` in `../site-nav.css`) are only for the nine Fields of Study. `../site-nav.css` is the source for every color on the site.

## Fonts
| Font | Use |
| --- | --- |
| Unbounded Bold (700) | The GRP wordmark only |
| Geist SemiBold (600) | Titles and headings |
| Manrope (400 to 700) | Reading text |
| JetBrains Mono (400, 500) | Menu, small labels and numbers, in spaced capitals |

All four are free under the SIL Open Font License. Retired: Fjalla One, Jost, Source Serif 4, IBM Plex Sans.

## Words (Goldy, 2026-12-28)
- Tagline: **Goaltending research made practical.**
- Second line, for headlines and posts: **From the Lab to the Crease**
- Description: An open-source project dedicated to supporting ice hockey goaltending research.

The Instagram photo is `grp-ring-icon.svg`.
