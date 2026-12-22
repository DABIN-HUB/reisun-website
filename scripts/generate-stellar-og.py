"""Regenerate checked-in storefront PNGs; not run by Astro or CI.

Usage (Pillow required): python scripts/generate-stellar-og.py C:/Windows/Fonts/msyh.ttc C:/Windows/Fonts/msyhbd.ttc
Other CJK regular/bold TrueType fonts can be supplied for local design work.
"""

import argparse
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H, SCALE = 1200, 630, 2
PAPER, INK, MUTED, NAVY = '#F1F5FC', '#182340', '#445575', '#17213A'
FAMILIES = {
    'home': ('AI 订阅选购', '查参考价，按条件选套餐', '#AFC7FF'),
    'plus': ('ChatGPT Plus', '地区、期限与适用资格', '#A1E7D2'),
    'pro': ('ChatGPT Pro', '比较三档 Pro 套餐', '#E0BAFF'),
    'codex': ('Codex 点数', '对比点数与使用条件', '#9EE0FF'),
    'gemini': ('Gemini 会员', '了解 Pro 与 Ultra 套餐', '#FBC798'),
    'compare': ('套餐与参考价', '同条件比较，付款前再核对', '#F2DF9C'),
    'guides': ('购买与续费指南', '核对资格，保护账号', '#F8BDCB'),
}


class Canvas:
    def __init__(self):
        self.image = Image.new('RGB', (W * SCALE, H * SCALE), PAPER)
        self.draw = ImageDraw.Draw(self.image)

    def rectangle(self, box, fill, radius=0, outline=None, width=1):
        self.draw.rounded_rectangle(tuple(p * SCALE for p in box), radius * SCALE, fill, outline, width * SCALE)

    def line(self, points, color, width=2):
        self.draw.line([(round(x * SCALE), round(y * SCALE)) for x, y in points], color, width * SCALE, joint='curve')

    def polygon(self, points, color):
        self.draw.polygon([(round(x * SCALE), round(y * SCALE)) for x, y in points], color)

    def circle(self, x, y, r, color):
        self.draw.ellipse(tuple(round(p * SCALE) for p in (x-r, y-r, x+r, y+r)), color)

    def orbit(self, x, y, rx, ry, angle, color, width=2):
        a = math.radians(angle)
        points = []
        for i in range(181):
            u, v = rx * math.cos(i * math.pi / 90), ry * math.sin(i * math.pi / 90)
            points.append((x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a)))
        self.line(points, color, width)

    def star(self, x, y, size, color):
        self.polygon([(x, y-size), (x+size*.24, y-size*.24), (x+size, y), (x+size*.24, y+size*.24),
                      (x, y+size), (x-size*.24, y+size*.24), (x-size, y), (x-size*.24, y-size*.24)], color)

    def text(self, string, x, y, font_path, size, color, max_width):
        font = ImageFont.truetype(font_path, size * SCALE)
        while font.getlength(string) > max_width * SCALE:
            size -= 1
            font = ImageFont.truetype(font_path, size * SCALE)
        self.draw.text((x * SCALE, y * SCALE), string, fill=color, font=font, anchor='lt')


def motif(canvas, family, accent):
    c = canvas
    x, y = 923, 315
    line, dark = '#475775', '#243350'
    if family == 'home':
        c.orbit(x, y, 159, 67, -31, accent, 3)
        c.orbit(x, y, 159, 67, 31, line, 3)
        c.orbit(x, y, 118, 118, 0, line)
        c.star(x, y, 78, accent)
        c.circle(1043, 231, 7, '#F1F5FC')
        c.circle(797, 363, 5, accent)
    elif family == 'plus':
        c.orbit(x, y, 158, 80, -27, line, 3)
        c.orbit(x, y, 145, 68, 28, accent, 3)
        c.rectangle((863, 255, 983, 375), dark, 23, accent, 3)
        c.rectangle((912, 281, 934, 349), accent, 4)
        c.rectangle((889, 304, 957, 326), accent, 4)
        c.circle(1040, 365, 6, accent)
    elif family == 'pro':
        c.line([(790, 434), (1056, 434)], line, 2)
        c.line([(817, 350), (898, 295), (980, 230), (1034, 191)], accent, 3)
        for bx, top, color in ((794, 367, '#635784'), (878, 313, '#9F81C0'), (962, 251, accent)):
            c.rectangle((bx, top, bx+71, 419), color, 8)
        c.star(1037, 189, 19, accent)
    elif family == 'codex':
        c.rectangle((779, 214, 1067, 416), dark, 20, line, 2)
        c.line([(780, 255), (1066, 255)], line)
        for bx in (808, 826, 844):
            c.circle(bx, 234, 4, accent)
        for points in ([(871, 283), (842, 313), (871, 343)], [(975, 283), (1004, 313), (975, 343)],
                       [(938, 281), (907, 345)]):
            c.line(points, accent, 7)
        for bx in range(864, 986, 29):
            c.circle(bx, 377, 5, accent)
    elif family == 'gemini':
        c.orbit(x, y, 154, 96, -34, line, 3)
        c.orbit(x, y, 139, 57, 29, accent, 2)
        c.star(878, 296, 71, accent)
        c.star(991, 353, 53, '#FCEDDC')
        c.circle(1043, 260, 5, accent)
    elif family == 'compare':
        c.rectangle((778, 209, 1068, 422), dark, 17, line, 2)
        for bx in (803, 932):
            c.rectangle((bx, 232, bx+111, 251), accent, 5)
            for ty, length in ((278, 75), (322, 95), (366, 62)):
                c.rectangle((bx, ty, bx+length, ty+9), '#8094B7', 4)
        for ty in (304, 348, 392):
            c.line([(803, ty), (1043, ty)], line)
        c.line([(923, 225), (923, 400)], line)
    else:  # guides
        c.polygon([(780, 223), (863, 209), (923, 233), (983, 209), (1066, 223), (1066, 401),
                   (983, 386), (923, 411), (863, 386), (780, 401)], dark)
        c.line([(780, 223), (863, 209), (923, 233), (983, 209), (1066, 223), (1066, 401),
                (983, 386), (923, 411), (863, 386), (780, 401), (780, 223)], accent, 4)
        c.line([(923, 233), (923, 411)], accent, 3)
        for ty in (272, 300, 328):
            c.line([(806, ty+6), (863, ty), (893, ty+9)], '#8094B7', 4)
            c.line([(954, ty+9), (983, ty), (1040, ty+6)], '#8094B7', 4)
        c.polygon([(992, 210), (1024, 215), (1024, 280), (1008, 268), (992, 275)], accent)


def render(family, regular, bold, directory):
    title, summary, accent = FAMILIES[family]
    c = Canvas()
    c.rectangle((0, 0, 1200, 12), accent)
    c.rectangle((0, 12, 1200, 15), INK)
    c.rectangle((693, 58, 1140, 572), NAVY, 30)
    c.rectangle((719, 84, 1114, 546), None, 22, '#3A4967')
    for bx, by in ((751, 115), (1083, 115), (751, 515), (1083, 515)):
        c.line([(bx-6, by), (bx+6, by)], '#64718D')
        c.line([(bx, by-6), (bx, by+6)], '#64718D')
    c.orbit(96, 122, 21, 9, -34, INK)
    c.star(96, 122, 13, INK)
    c.text('星核AI商城', 133, 106, bold, 35, INK, 410)
    c.line([(76, 173), (635, 173)], '#CBD5E7', 2)
    c.text(title, 76, 248, bold, 80, INK, 555)
    c.text(summary, 79, 367, regular, 35, MUTED, 534)
    c.line([(76, 490), (635, 490)], '#CBD5E7', 2)
    c.text('reisun.cn/ai', 79, 522, regular, 27, MUTED, 360)
    motif(c, family, accent)
    c.image.resize((W, H), Image.Resampling.LANCZOS).save(directory / f'{family}.png', optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('regular_font')
    parser.add_argument('bold_font')
    args = parser.parse_args()
    directory = Path(__file__).resolve().parents[1] / 'public/images/stellar-og'
    directory.mkdir(parents=True, exist_ok=True)
    for family in FAMILIES:
        render(family, args.regular_font, args.bold_font, directory)


if __name__ == '__main__':
    main()
