#!/usr/bin/env python3
"""The social share cards in public/og/, and favicon.ico.

A link to preqal.org pasted into WhatsApp, LinkedIn, iMessage or Slack shows
og:image. Two crops of that one picture matter: the large card (about 1.9:1)
and the small square thumbnail, which is the middle of the image. So the face
or subject, the words and the logo all sit inside the middle 630px square.

Every page has its own card: a photograph that fades into the navy band, a few
large words taken from the page itself, and the logo once. The words are big
because a card is about a quarter of this size in a chat. They promise nothing
the page does not say, and never say Preqal certifies anyone.

The photographs are the ones the site already carries, with their licence in
the credit.json beside each. The cards are rendered here, on demand, and
committed, not drawn in the build: CI used whatever font Ubuntu had. They are
JPG because a photograph as PNG runs past the 300KB WhatsApp limit.

A changed picture needs a changed file name, or apps go on showing the old one.

    python3 scripts/generate-og-cards.py            # writes public/og/*.jpg and public/favicon.ico
    python3 scripts/generate-og-cards.py home blog  # only these cards

Needs Pillow (python3 -m pip install pillow). The Rubik faces come from the
@fontsource/rubik package the site already bundles.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
OUT = PUBLIC / "og"
FONTS = ROOT / "node_modules" / "@fontsource" / "rubik" / "files"

W, H = 1200, 630
NAVY = (0x0F, 0x17, 0x2A)       # dark band
WHITE = (0xFF, 0xFF, 0xFF)
AMBER_400 = (0xFB, 0xBF, 0x24)  # amber on dark
AMBER_600 = (0xD9, 0x77, 0x06)
MAX_LINE = 566                  # leaves a margin inside the 630px middle square

SERVICE, GUIDE, BLOG = "service-photos", "guide-photos", "blog-photos"

# photo: file under public/. at: the top-left corner of the crop. width: how much
# of the photo's own width the card shows; the crop keeps the card's shape.
# lines: white, with the last one amber. fade: where the photo starts to turn
# navy and where it is fully navy.
CARDS = {
    # The crop starts below the flag so the old logo on the desk sign stays out.
    "home": dict(photo="images/hero-bg.png", at=(0, 400), width=1173, size=65, fade=(165, 300),
                 lines=["We set up", "ISO 9001 for", "small businesses"]),
    "services": dict(photo=f"{BLOG}/what-an-iso-9001-auditor-opens-first/on-the-floor.acb6bf1c-1600.webp",
                     at=(170, 255), width=1300, size=78, lines=["Six services.", "One standard."]),
    "business-plan": dict(photo=f"{SERVICE}/business-plan/planning.9c7729f4-1600.webp",
                          at=(110, 120), width=1490, size=67, lines=["A plan your bank", "can say yes to."]),
    "risk-scan": dict(photo=f"{SERVICE}/risk-scan/review.5f66c849-1600.webp",
                      at=(100, 268), width=1500, fade=(190, 345), size=76, lines=["Find your gaps", "in five days"]),
    "systems-builder": dict(photo=f"{SERVICE}/systems-builder/buildout.6214a351-1600.webp",
                            at=(100, 178), width=1500, size=73, lines=["ISO 9001, built", "with your team"]),
    "certified-care": dict(photo=f"{SERVICE}/certified-care/upkeep.3dd67939-1600.webp",
                           at=(200, 230), width=1200, size=74, lines=["Stay certified,", "year after year"]),
    "export-ready": dict(photo=f"{SERVICE}/export-ready/flock.c6e8d984-1600.webp",
                         at=(0, 118), width=1600, size=78, lines=["Get your food", "export ready"]),
    "qhse-control": dict(photo=f"{SERVICE}/qhse-control/record.f0b72c92-1600.webp",
                         at=(120, 66), width=1480, size=72, lines=["QHSE software", "that fits you"]),
    "guides": dict(photo=f"{BLOG}/what-changed-behind-your-iso-certificate/checking.379481c6-1600.webp",
                   at=(200, 130), width=1300, size=78, lines=["Plain answers", "for business"]),
    "guide-haccp": dict(photo=f"{GUIDE}/haccp-certification-guyana/sorting.1a7a2f16-1600.webp",
                        at=(0, 60), width=1600, size=68, lines=["How to get", "HACCP certified"]),
    "guide-iso-cost": dict(photo=f"{GUIDE}/iso-9001-cost-guyana/shopfront.800aaf08-1600.webp",
                           at=(130, 275), width=1360, size=76, lines=["What ISO 9001", "really costs"]),
    "guide-export-food": dict(photo=f"{GUIDE}/export-food-from-guyana/containers.b1bab6b6-1600.webp",
                              at=(0, 130), width=1600, size=74, lines=["How to export", "Guyanese food"]),
    "guide-gdb-loan": dict(photo=f"{BLOG}/what-a-tender-committee-checks/paperwork.0060f4f0-1600.webp",
                           at=(0, 200), width=1600, size=70, bright=1.5, fade=(165, 330),
                           lines=["Development", "Bank loan:", "how to apply"]),
    "templates": dict(sheets=["document-control-procedure", "risk-assessment-register", "competency-register"],
                      size=88, lines=["Six free", "templates"]),
    "blog": dict(photo=f"{BLOG}/gys-901-or-iso-9001/check-sheet.b43bf330-1600.webp",
                 at=(350, 90), width=1250, size=66, lines=["Quality systems,", "written plainly"]),
    "contact": dict(portrait="images/dr-gravesande-1120.webp", box=(0, 20, 800, 820),
                    size=73, lines=["Talk to", "Dr. Gravesande"]),
    "assessment": dict(photo=f"{BLOG}/gys-901-or-iso-9001/the-call.1c61c688-1600.webp",
                       at=(60, 145), width=1400, size=84, lines=["Get a quote", "made for you"]),
    "preqal-not-prequel": dict(size=94, lines=["Preqal,", "not prequel"]),
}


def rubik(weight: int, size: int) -> ImageFont.FreeTypeFont:
    """Rubik at a weight, loaded from the web font files (FreeType reads WOFF)."""
    for ext in ("woff2", "woff"):
        try:
            return ImageFont.truetype(str(FONTS / f"rubik-latin-{weight}-normal.{ext}"), size)
        except OSError:
            continue
    raise SystemExit(f"Rubik {weight} not found under {FONTS}; run npm install first")


def navy_ground() -> Image.Image:
    """The site's dark navy band, with a faint amber glow behind the logo."""
    img = Image.new("RGBA", (W, H), (*NAVY, 255))
    glow = Image.new("RGBA", (W, H), (*AMBER_600, 0))
    ImageDraw.Draw(glow).ellipse((200, 470, 1000, 900), fill=(*AMBER_600, 22))
    return Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(90)))


def mask(size, draw) -> Image.Image:
    """An antialiased mask: drawn four times larger, then reduced."""
    big = Image.new("L", (size[0] * 4, size[1] * 4), 0)
    draw(ImageDraw.Draw(big), (0, 0, size[0] * 4 - 1, size[1] * 4 - 1))
    return big.resize(size, Image.LANCZOS)


def add_photo(img, photo, at, width, fade=(230, 430), bright=1.0) -> None:
    src = Image.open(PUBLIC / photo).convert("RGB")
    height = round(width * H / W)
    x, y = at
    assert x + width <= src.width and y + height <= src.height, f"{photo}: crop runs off the photo {src.size}"
    pic = src.crop((x, y, x + width, y + height)).resize((W, H), Image.LANCZOS)
    if bright != 1.0:
        pic = ImageEnhance.Brightness(pic).enhance(bright)
    column = Image.new("L", (1, H))
    for row in range(H):
        t = min(1, max(0, (row - fade[0]) / (fade[1] - fade[0])))
        column.putpixel((0, row), round(255 * (1 - t * t * (3 - 2 * t))))
    img.paste(pic, (0, 0), column.resize((W, H)))


def add_portrait(img, portrait, box) -> None:
    d = 276
    pic = Image.open(PUBLIC / portrait).convert("RGB").crop(box).resize((d, d), Image.LANCZOS)
    circle = lambda dr, b: dr.ellipse(b, fill=255)
    ring = d + 14
    x, y = (W - d) // 2, 34
    img.paste(Image.new("RGB", (ring, ring), AMBER_400), (x - 7, y - 7), mask((ring, ring), circle))
    img.paste(pic, (x, y), mask((d, d), circle))


def add_sheets(img, sheets) -> None:
    """Three of the real templates, fanned out like papers on a desk."""
    for name, angle, cx, cy in zip(sheets, (8, -8, 0), (405, 795, 600), (158, 158, 152)):
        page = Image.open(PUBLIC / "images/templates" / f"{name}-960.webp").convert("RGBA")
        # Turned large on a clear border, then reduced, so the edges stay smooth.
        sheet = Image.new("RGBA", (page.width + 40, page.height + 40), (255, 255, 255, 0))
        sheet.paste(page, (20, 20))
        sheet = sheet.rotate(angle, Image.BICUBIC, expand=True)
        page = sheet.resize((round(sheet.width * 0.375), round(sheet.height * 0.375)), Image.LANCZOS)
        shadow = Image.new("RGBA", (page.width + 60, page.height + 60), (0, 0, 0, 0))
        shadow.paste((0, 0, 0, 150), (30, 30), page.getchannel("A"))
        img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(12)), (cx - shadow.width // 2, max(0, cy - shadow.height // 2 + 6)))
        img.alpha_composite(page, (cx - page.width // 2, cy - page.height // 2))


def card(lines, size, photo=None, portrait=None, box=None, sheets=None, **crop) -> Image.Image:
    img = navy_ground()
    if photo:
        add_photo(img, photo, **crop)
    if portrait:
        add_portrait(img, portrait, box)
    if sheets:
        add_sheets(img, sheets)

    wordmark = Image.open(PUBLIC / "Preqal Logo Sep25-9.png").convert("RGBA")
    wordmark = wordmark.crop(wordmark.getbbox())
    word_w = 230
    wordmark = wordmark.resize((word_w, round(wordmark.height * word_w / wordmark.width)), Image.LANCZOS)
    pill = (word_w + 48, wordmark.height + 26)
    pill_y = H - 34 - pill[1]

    font, step = rubik(800, size), round(size * 1.06)
    draw = ImageDraw.Draw(img)
    top = pill_y - 26 - step * len(lines)
    if not (photo or portrait or sheets):   # words alone: centre them above the logo
        top = (pill_y - step * len(lines)) // 2 + 10
    for i, line in enumerate(lines):
        width = font.getlength(line)
        assert width <= MAX_LINE, f"{line!r} is {width:.0f}px wide; the limit is {MAX_LINE}px"
        draw.text((W // 2, top + i * step + step // 2), line, font=font, anchor="mm",
                  fill=AMBER_400 if i == len(lines) - 1 else WHITE)

    # The black outline of the logo disappears on navy, so it sits on white.
    img.paste(Image.new("RGB", pill, WHITE), ((W - pill[0]) // 2, pill_y),
              mask(pill, lambda dr, b: dr.rounded_rectangle(b, pill[1] * 2, fill=255)))
    img.alpha_composite(wordmark, ((W - word_w) // 2, pill_y + 13))
    return img.convert("RGB")


def favicon_ico() -> None:
    """Some link-preview and crawler code asks for /favicon.ico by name and
    never reads the <link> tags; the site had none, so the card had no badge."""
    Image.open(PUBLIC / "favicon.png").convert("RGBA").save(
        PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)]
    )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = sys.argv[1:] or list(CARDS)
    for name in wanted:
        path = OUT / f"{name}.jpg"
        card(**CARDS[name]).save(path, quality=88, subsampling=0, optimize=True)
        kb = path.stat().st_size // 1024
        assert kb < 300, f"{path.name} is {kb}KB; WhatsApp only shows a large card under 300KB"
        print(f"✓ og/{name}.jpg  {kb}KB")
    if not sys.argv[1:]:
        favicon_ico()
        print("✓ favicon.ico")


if __name__ == "__main__":
    main()
