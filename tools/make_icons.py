"""피클군단 작업 허브 앱 아이콘 생성 (PWA). pillow 필요.
사용: python3 tools/make_icons.py
결과: icon-192.png, icon-512.png, icon-maskable-512.png, icon-180.png
"""
from PIL import Image, ImageDraw, ImageFilter
import math

S = 1024  # 작업 해상도


def gradient(size, top=(79, 155, 255), bottom=(27, 100, 218)):
    img = Image.new("RGB", (1, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / max(size - 1, 1)
        d.point((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return img.resize((size, size), Image.BICUBIC)


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def pickle(size_px, angle=-24):
    """초록 오이(피클) 한 개를 그린 RGBA 레이어."""
    L = Image.new("RGBA", (size_px, size_px), (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    w, h = int(size_px * 0.42), int(size_px * 0.86)
    x0, y0 = (size_px - w) // 2, (size_px - h) // 2
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=w // 2, fill=(34, 180, 110, 255))
    # 외곽 살짝 진하게
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=w // 2, outline=(16, 122, 74, 255), width=max(2, size_px // 90))
    # 오이 오돌토돌한 점
    dots = [(0.35, 0.24), (0.62, 0.34), (0.42, 0.46), (0.66, 0.56), (0.38, 0.66), (0.6, 0.74)]
    for cx, cy in dots:
        r = size_px * 0.022
        px, py = x0 + w * cx, y0 + h * cy
        d.ellipse([px - r, py - r, px + r, py + r], fill=(22, 150, 92, 220))
    # 하이라이트
    d.rounded_rectangle([x0 + w * 0.2, y0 + h * 0.16, x0 + w * 0.34, y0 + h * 0.52],
                        radius=w // 6, fill=(255, 255, 255, 70))
    # 꼭지
    st = int(size_px * 0.055)
    d.rounded_rectangle([size_px // 2 - st // 3, y0 - st // 2, size_px // 2 + st // 3, y0 + st // 2],
                        radius=st // 3, fill=(16, 122, 74, 255))
    return L.rotate(angle, resample=Image.BICUBIC, expand=False)


def build(radius_ratio, bg_full_bleed=False):
    bg = gradient(S)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    if bg_full_bleed:
        img.paste(bg, (0, 0))
    else:
        r = int(S * radius_ratio)
        img.paste(bg, (0, 0), rounded_mask(S, r))

    # 그림자
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ds = ImageDraw.Draw(sh)
    bx0, by0, bx1, by1 = int(S * .17), int(S * .235), int(S * .83), int(S * .695)
    ds.rounded_rectangle([bx0, by0, bx1, by1], radius=int(S * .115), fill=(6, 42, 96, 110))
    ds.polygon([(int(S * .30), by1 - int(S * .01)), (int(S * .42), by1 - int(S * .01)), (int(S * .28), int(S * .82))],
               fill=(6, 42, 96, 110))
    sh = sh.filter(ImageFilter.GaussianBlur(S * .022))
    img.alpha_composite(sh, (0, int(S * .012)))

    # 흰 말풍선
    bub = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    db = ImageDraw.Draw(bub)
    db.rounded_rectangle([bx0, by0, bx1, by1], radius=int(S * .115), fill=(255, 255, 255, 255))
    db.polygon([(int(S * .31), by1 - int(S * .02)), (int(S * .435), by1 - int(S * .02)), (int(S * .285), int(S * .815))],
               fill=(255, 255, 255, 255))
    img.alpha_composite(bub)

    # 말풍선 안 피클
    p = pickle(int(S * .40))
    # 피클을 말풍선 가운데(살짝 위)에
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    px = int(S * .5 - p.width / 2)
    py = int(S * .455 - p.height / 2)
    layer.paste(p, (px, py), p)
    img.alpha_composite(layer)
    return img


def save(img, size, path):
    img.resize((size, size), Image.LANCZOS).save(path, optimize=True)
    print("saved", path)


icon = build(0.225)
save(icon, 512, "icon-512.png")
save(icon, 192, "icon-192.png")
save(icon, 180, "icon-180.png")
save(icon, 32, "icon-32.png")
mask = build(0.0, bg_full_bleed=True)
save(mask, 512, "icon-maskable-512.png")
