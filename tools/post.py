"""Encode the real 90 Hz simulation samples at 30 frames/second. No interpolation."""

import sys
import subprocess as sp
from pathlib import Path

source = Path(sys.argv[1])
out = Path(sys.argv[2])
font = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"


def sequence(name, n):
    return [
        "-threads",
        "2",
        "-framerate",
        "30",
        "-start_number",
        "0",
        "-i",
        str(source / name / "%03d.jpg"),
    ]


def output(name, last):
    return [
        "-an",
        "-frames:v",
        str(last),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-threads",
        "2",
        "-crf",
        "16",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(out / name),
    ]


def run(args):
    sp.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-filter_complex_threads",
            "2",
            "-filter_threads",
            "2",
            *args,
        ],
        check=True,
    )


frames = 1000
if len(sys.argv) > 3:
    frames = int(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)


def text(label, x, y, size, color, when="1"):
    return f"drawtext=fontfile={font}:text='{label}':fontcolor={color}:fontsize={size}:x={x}:y={y}:enable='{when}'"


rows = [
    (0, "Đi, chạy, quay đầu và nhảy"),
    (117, "Ba cú đấm liên tiếp"),
    (258, "Mè đánh Bắp trên bè"),
    (346, "Bắp bế và ném Mây"),
    (469, "Lao vào nhau trực diện"),
    (578, "Bơ lướt tới đánh Bắp"),
    (701, "Mè kéo, bế và thả Bắp"),
    (815, "Bốn thú đổi nhịp và phanh"),
]
for version in ("v7", "v8"):
    for i in range(frames):
        assert (source / version / f"{i:03}.jpg").is_file(), (version, i)

labels = []
for i, (start, label) in enumerate(rows):
    end = rows[i + 1][0] if i + 1 < len(rows) else frames
    if start >= frames:
        break
    labels.append(
        text(f"{i+1:02}   {label}", 21, 15, 25, "white", f"between(n,{start},{end-1})")
    )
labels.extend(
    [
        text("BUMP BAY    /    1×", 586, 18, 20, "#65efde"),
        text("V7    TRƯỚC", 21, 65, 19, "#ffc581"),
        text("V8    SAU", 21, 555, 19, "#6bfbdf"),
    ]
)
graph = (
    "[0:v]format=yuv420p,pad=800:1040:16:100:color=0x0c253f[a];"
    "[a][1:v]overlay=16:592:shortest=1:format=yuv420," + ",".join(labels)
)
run(
    [
        *sequence("v7", frames),
        *sequence("v8", frames),
        "-filter_complex",
        graph,
        *output("So-sanh-V7-V8.mp4", frames),
    ]
)
run([*sequence("v8", frames), *output("Bump-Bay-V8.mp4", frames)])
run(
    [
        *sequence("v8", frames),
        "-vf",
        "setpts=2*PTS,fps=30,tpad=stop_mode=clone:stop=1",
        *output("Bump-Bay-V8-cham.mp4", frames * 2),
    ]
)
