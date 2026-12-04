# Store assets

Images for the Chrome Web Store listing. The text for each listing field is in [LISTING.md](LISTING.md).

| File | Size | Use |
| --- | --- | --- |
| `icon-128.png` | 128×128 | Store icon |
| `screenshot-1-review.png` … `screenshot-4-languages.png` | 1280×800 | Screenshots, in order |
| `promo-small-440x280.png` | 440×280 | Small promo tile |
| `promo-marquee-1400x560.png` | 1400×560 | Marquee promo tile |

Each image is an HTML page in `src/`. `src/img/pr-on.png` and `pr-off.png` are captures of [django/django#22026](https://github.com/django/django/pull/22026/changes) with Skim on and off; `src/popup/` loads the real popup with stubbed settings.

To rebuild every image (macOS, Google Chrome installed):

```bash
./render.sh
```
