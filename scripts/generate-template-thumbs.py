#!/usr/bin/env python3
"""Draw the picture on each card of the Templates page.

Each picture is the top of the real file's first page (Word) or of its first
sheet (Excel), so a visitor sees what they will get. Nothing is redrawn. The
crops end between lines so no text is cut through.

Run it again after changing a file in public/templates/. It needs LibreOffice
(soffice), pdftoppm, Pillow and openpyxl. The pictures are committed, not
built, because CI has none of these.

    python3 scripts/generate-template-thumbs.py [out-dir]
"""
import pathlib
import subprocess
import sys
import tempfile

import openpyxl
from openpyxl.worksheet.properties import PageSetupProperties
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'public' / 'templates'
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public' / 'images' / 'templates'
WIDTHS = (480, 960)
DPI = 240

# name -> (file, print area for a sheet, left, top, width) in points on the
# rendered page. Every picture is 4:3, so the height follows from the width.
DOCS = {
    'business-plan-workbook': ('Business-Plan-Workbook.docx', None, 53, 6, 506),
    'qhse-policy': ('YOUR-POL-01-IMS QHSE Policy.docx', None, 53, 36, 506),
    # Starts under the logo: the file still carries a client's mark there.
    'document-control-procedure': ('YOUR-PRO-01-IMS Document Control Procedure.docx', None, 49, 246, 518),
    'document-master-register': ('YOUR-RGS-01-IMS Document Master Register.xlsx', 'A1:M60', 34.7, 29.5, 580.6),
    # Starts past the staff list, on the topics each person is trained in.
    'competency-register': ('YOUR-RGS-05-IMS Competency Register.xlsx', 'A1:R40', 388.5, 27.5, 625),
    # The scoring matrix, with the first lines of the register under it.
    'risk-assessment-register': ('YOUR-RGS-08-IMS Risk Assessment Register.xlsx', 'A1:AD40', 349.3, 26.2, 298),
}


def to_pdf(path: pathlib.Path, tmp: pathlib.Path) -> pathlib.Path:
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', str(tmp), str(path)],
                   check=True, capture_output=True, timeout=120)
    return tmp / (path.stem + '.pdf')


def one_page_sheet(path: pathlib.Path, area: str, tmp: pathlib.Path) -> pathlib.Path:
    """A throwaway copy whose first sheet prints one page wide."""
    book = openpyxl.load_workbook(path)
    for extra in book.worksheets[1:]:
        book.remove(extra)
    sheet = book.worksheets[0]
    sheet.print_area = area
    sheet.page_setup.orientation = 'landscape'
    sheet.page_setup.paperSize = 8  # A3
    sheet.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    sheet.print_options.gridLines = True  # as the sheet looks on screen
    sheet.page_setup.fitToWidth, sheet.page_setup.fitToHeight = 1, 0
    for side in ('left', 'right', 'top', 'bottom'):
        setattr(sheet.page_margins, side, 0.3)
    copy = tmp / f'copy-{path.stem}.xlsx'
    book.save(copy)
    return copy


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        tmp = pathlib.Path(d)
        for name, (file, area, x, y, w) in DOCS.items():
            path = SRC / file
            pdf = to_pdf(one_page_sheet(path, area, tmp) if area else path, tmp)
            subprocess.run(['pdftoppm', '-r', str(DPI), '-png', '-f', '1', '-l', '1', '-singlefile', str(pdf), str(tmp / name)], check=True)
            page = Image.open(tmp / f'{name}.png').convert('RGB')
            k = DPI / 72
            shot = page.crop(tuple(round(v * k) for v in (x, y, x + w, y + w * 0.75)))
            for size in WIDTHS:
                small = shot.resize((size, size * 3 // 4), Image.LANCZOS)
                small.save(OUT / f'{name}-{size}.webp', quality=82, method=6)
                small.save(OUT / f'{name}-{size}.avif', quality=62, speed=4)


if __name__ == '__main__':
    main()
