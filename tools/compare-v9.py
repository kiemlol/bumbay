"""Build the two silent comparison videos from unretimed renderer frames.
Usage: python tools/compare-v9.py <capture directory> <delivery directory> [motion|camera]
"""

from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess
import sys

root, out = (Path(arg).resolve() for arg in sys.argv[1:3])
kind = sys.argv[3] if len(sys.argv) > 3 else "all"
font = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
navy = "0x0d2038"
salmon = "0xffbf9c"
gold = "0xffdc58"
mint = "0x67efcb"


def title(word, x, y, size, color="white", enable="1"):
    return f"drawtext=fontfile={font}:text='{word}':fontsize={size}:fontcolor={color}:x={x}:y={y}:enable='{enable}'"


def encode(output, rate, sources, graph, n, crf=16):
    args = ["ffmpeg", "-loglevel", "error", "-y", "-filter_complex_threads", "2"]
    for folder in sources:
        args += [
            "-threads",
            "1",
            "-framerate",
            str(rate),
            "-i",
            str(folder / "%03d.jpg"),
        ]
    subprocess.run(
        args
        + [
            "-filter_complex",
            graph,
            "-map",
            "[out]",
            "-frames:v",
            str(n),
            "-an",
            "-pix_fmt",
            "yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-threads",
            "2",
            "-crf",
            str(crf),
            "-movflags",
            "+faststart",
            str(out / output),
        ],
        check=True,
    )


def slow(inputname, rate, n, delay, y, x="w-tw-24"):
    return (
        f"[{inputname}]split=2[orig][rep];[rep]setpts={delay}*(PTS-STARTPTS),fps={rate},tpad=stop_mode=clone:stop={delay-1},trim=end_frame={delay*n}[slow];[orig][slow]concat=n=2:v=1:a=0,"
        + title("Tốc độ thật", x, y, 22, mint, f"lt(n,{n})")
        + ","
        + title("Chậm " + str(delay) + " lần", x, y, 22, gold, f"gte(n,{n})")
        + ",format=yuv420p[out]"
    )


def movement():
    blocks = [(0, 149), (1000, 51), (2000, 42), (3000, 51), (4000, 51), (5000, 42)]
    samples = [first + i for first, count in blocks for i in range(count)]
    n = len(samples)
    with TemporaryDirectory() as tmp:
        folders = []
        for version in ["old", "new"]:
            dest = Path(tmp) / version
            dest.mkdir()
            folders.append(dest)
            for j, k in enumerate(samples):
                image = root / version / f"{k:03d}.jpg"
                assert image.stat().st_size > 10000, image
                (dest / f"{j:03d}.jpg").symlink_to(image)
        labels = [
            (0, 36, "Đi bộ"),
            (37, 75, "Chạy thường"),
            (76, 103, "Chạy nhanh"),
            (104, 148, "Đổi hướng rồi dừng"),
            (149, 199, "Chạy chéo vào bồn cây"),
            (200, 241, "Bơ và Mây va vào nhau"),
            (242, 292, "Lao vào gian hàng"),
            (293, 343, "Va vào ghế"),
            (344, 385, "Mây và Mè va vào nhau"),
        ]
        top = ",".join(
            [
                title("BUMP BAY", 24, 21, 25, gold),
                title("V8", 24, 80, 23, salmon),
                title("V9", 24, 522, 23, mint),
                title("Cùng thao tác điều khiển", 83, 525, 19, "0xc4d3e6"),
            ]
            + [
                title(text, 82, 80, 23, "white", f"between(n,{a},{b})")
                for a, b, text in labels
            ]
        )
        filters = (
            f"[0:v]format=yuv444p,pad=720:966:24:120:color={navy}[first];[first][1:v]overlay=x=24:y=562:format=auto,"
            + top
            + "[combined];"
            + slow("combined", 30, n, 2, 23)
        )
        encode("Buoc-chay-va-va-cham.mp4", 30, folders, filters, n * 3)
        encode("Bump-Bay-V9.mp4", 30, [folders[1]], "[0:v]format=yuv420p[out]", n)


def camera():
    records = []
    for name in ["track8", "track9"]:
        samples = []
        for line in (root / (name + ".log")).read_text().splitlines():
            if not line.split(" ", 1)[0].isdigit():
                continue
            i, _, data = line.split(" ", 2)
            w, h, rootx, camx, px, py, phase = json.loads(data)
            assert [w, h] == [780, 1688] and int(i) == len(samples)
            samples.append([int(i), rootx, camx, px, py, phase])
        assert len(samples) == 96
        delta = max(abs(a[3] - b[3]) for a, b in zip(samples, samples[1:]))
        assert delta > 2.5 if name == "track8" else delta < 0.01
        records.append(
            dict(
                build=name[-1],
                hz=60,
                max_step_css_px=delta,
                fields=[
                    "frame",
                    "rootX",
                    "cameraX",
                    "projectedX",
                    "projectedY",
                    "phase",
                ],
                data=samples,
            )
        )
    Path("reports/webgl-camera.json").write_text(json.dumps(records))
    # Fixed, identical crops in both columns. No stabilisation.
    caption = ",".join(
        [
            title("BUMP BAY    /    Camera bám theo", 24, 22, 26, gold),
            title("V8", 24, 80, 25, salmon),
            title("V9", 520, 80, 25, mint),
            title(
                "Chạy ngang cùng tốc độ   •   60 khung hình/giây",
                24,
                649,
                21,
                "0xc4d3e6",
            ),
        ]
    )
    filters = (
        f"[0:v]crop=478:498:258:680,pad=1022:700:24:128:color={navy}[left];[1:v]crop=478:498:258:680[right];[left][right]overlay=x=520:y=128,"
        + caption
        + "[both];"
        + slow("both", 60, 96, 4, 25)
    )
    encode("Camera-60Hz.mp4", 60, [root / "track8", root / "track9"], filters, 480, 15)


if kind in ["motion", "all"]:
    movement()
if kind in ["camera", "all"]:
    camera()
