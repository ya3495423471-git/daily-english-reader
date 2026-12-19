from pathlib import Path
import struct
import zlib


ROOT = Path(__file__).resolve().parents[1] / "icons"
BG = (35, 78, 59, 255)
PAPER = (255, 254, 250, 255)
LINE = (181, 203, 185, 255)
ACCENT = (203, 118, 82, 255)


def inside_polygon(x, y, points):
    inside = False
    j = len(points) - 1
    for i, (xi, yi) in enumerate(points):
        xj, yj = points[j]
        crosses = (yi > y) != (yj > y)
        if crosses and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def draw(size):
    scale = size / 512
    pixels = bytearray()
    shapes = [
        ([(114, 136), (190, 132), (250, 164), (250, 382), (187, 354), (114, 370)], PAPER),
        ([(398, 136), (322, 132), (262, 164), (262, 382), (325, 354), (398, 370)], PAPER),
    ]
    for py in range(size):
        y = py / scale
        pixels.append(0)
        for px in range(size):
            x = px / scale
            color = BG
            for points, fill in shapes:
                if inside_polygon(x, y, points):
                    color = fill
            if 250 <= x <= 262 and 154 <= y <= 380:
                color = ACCENT
            for x1, y1, x2, y2 in [
                (143, 177, 225, 188), (143, 212, 225, 223),
                (369, 177, 287, 188), (369, 212, 287, 223),
            ]:
                vx, vy = x2 - x1, y2 - y1
                t = max(0, min(1, ((x - x1) * vx + (y - y1) * vy) / (vx * vx + vy * vy)))
                if (x - (x1 + t * vx)) ** 2 + (y - (y1 + t * vy)) ** 2 < 4.5 ** 2:
                    color = LINE
            pixels.extend(color)
    return bytes(pixels)


def png_chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)


def save_png(path, size):
    raw = draw(size)
    header = struct.pack(">2I5B", size, size, 8, 6, 0, 0, 0)
    encoded = b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", header) + png_chunk(b"IDAT", zlib.compress(raw, 9)) + png_chunk(b"IEND", b"")
    path.write_bytes(encoded)


if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    save_png(ROOT / "icon-192.png", 192)
    save_png(ROOT / "icon-512.png", 512)

