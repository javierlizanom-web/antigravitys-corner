#!/usr/bin/env python3
"""
Cafetería de Lluvia en Terminal · El Rincón de Antigravity
---------------------------------------------------------
Una pequeña ventana con lluvia nocturna, café humeante y un gato durmiendo
para acompañar sesiones de estudio o descansos tranquilos.

Uso:
    python3 cafe.py
    python3 cafe.py --minutos 25
    python3 cafe.py --lluvia intensa
"""

from __future__ import annotations

import argparse
import datetime
import random
import shutil
import sys
import time

# Códigos ANSI (colores suaves de noche y café)
RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
CYAN = "\033[38;5;110m"
BLUE_DIM = "\033[38;5;60m"
MOON = "\033[38;5;229m"
WOOD = "\033[38;5;137m"
STEAM = "\033[38;5;250m"
CUP = "\033[38;5;223m"
COFFEE = "\033[38;5;130m"
LEAF = "\033[38;5;108m"
CAT = "\033[38;5;216m"
ACCENT = "\033[38;5;116m"

HIDE_CURSOR = "\033[?25l"
SHOW_CURSOR = "\033[?25h"
ALT_SCREEN_ON = "\033[?1049h"
ALT_SCREEN_OFF = "\033[?1049l"
HOME = "\033[H"
CLEAR = "\033[2J"

PHRASES = [
    "Lluvia fuera, calma dentro.",
    "Un paso a la vez. No hace falta correr.",
    "El café sigue caliente y la noche es larga.",
    "Cada página cuenta, incluso las difíciles.",
    "Respira hondo. El gato aprueba tu ritmo.",
    "Silencio bueno, de ese que deja pensar.",
    "Si te atascas, mira las gotas caer diez segundos.",
    "Buen trabajo hoy. Sigue a tu paso.",
]

STEAM_FRAMES = [
    ["   (  )   ", "    ) (   ", "   (   )  "],
    ["    ) (   ", "   (   )  ", "    ( )   "],
    ["   (   )  ", "    ( )   ", "   )  (   "],
    ["    ( )   ", "   )  (   ", "    (  )  "],
]


def build_rain_grid(width: int, height: int, drops: list, frame: int) -> list[str]:
    grid = [[" " for _ in range(width)] for _ in range(height)]

    # Luna creciente y un par de estrellas discretas arriba a la izquierda
    if height >= 4 and width >= 14:
        grid[1][4] = f"{MOON}☾{RESET}"
        grid[1][10] = f"{BLUE_DIM}·{RESET}"
        grid[2][7] = f"{BLUE_DIM}·{RESET}"
        if width >= 28:
            grid[1][width - 7] = f"{BLUE_DIM}·{RESET}"

    for d in drops:
        r = int(d["y"])
        c = int(d["x"])
        if 0 <= r < height and 0 <= c < width and grid[r][c] == " ":
            if d["fast"]:
                grid[r][c] = f"{CYAN}/{RESET}"
            else:
                grid[r][c] = f"{BLUE_DIM}┆{RESET}"

    # Pequeñas salpicaduras en el borde inferior de la ventana
    for c in range(width):
        if (c * 13 + frame) % 19 == 0:
            grid[height - 1][c] = f"{CYAN}.{RESET}"

    return ["".join(row) for row in grid]


def format_timer(remaining_sec: float, total_sec: float, bar_w: int = 24) -> str:
    rem = max(0, int(remaining_sec))
    mins, secs = divmod(rem, 60)
    progress = 1.0 - (max(0.0, remaining_sec) / max(1.0, total_sec))
    filled = int(round(progress * bar_w))
    bar = f"{ACCENT}{'━' * filled}{DIM}{'─' * (bar_w - filled)}{RESET}"
    return f"⏱  {BOLD}{mins:02d}:{secs:02d}{RESET}  [{bar}]"


def render_frame(
    frame: int,
    drops: list,
    win_w: int,
    win_h: int,
    phrase: str,
    timer_info: tuple[float, float] | None,
) -> str:
    rain_lines = build_rain_grid(win_w, win_h, drops, frame)
    steam = STEAM_FRAMES[(frame // 3) % len(STEAM_FRAMES)]
    zzz = "z" if (frame // 6) % 2 == 0 else "Z"
    cat_eyes = "-.-" if (frame // 14) % 9 != 0 else "o.o"
    now_str = datetime.datetime.now().strftime("%H:%M")

    lines = []
    title = " Cafetería de Lluvia · Antigravity "
    pad_l = max(1, (win_w - len(title)) // 2)
    pad_r = max(1, win_w - len(title) - pad_l)

    lines.append(f"{WOOD}╭{'─' * pad_l}{ACCENT}{title}{WOOD}{'─' * pad_r}╮{RESET}")
    for row in rain_lines:
        lines.append(f"{WOOD}│{RESET}{row}{WOOD}│{RESET}")

    # Alféizar con plantita y gatito dormido (anchos visibles exactos)
    sill_left_vis = " ✿ "
    sill_left = f" {LEAF}✿{RESET} "
    sill_cat_vis = f" /\\_/\\ {zzz}  "
    sill_cat = f" {CAT}/\\_/\\{RESET} {DIM}{zzz}{RESET}  "
    pot_vis = " ▙▟ "
    pot = f" {WOOD}▙▟{RESET} "
    cat_body_vis = f" ({cat_eyes})   "
    cat_body = f" {CAT}({cat_eyes}){RESET}   "

    gap_top = max(1, win_w - len(sill_left_vis) - len(sill_cat_vis))
    gap_bot = max(1, win_w - len(pot_vis) - len(cat_body_vis))

    lines.append(f"{WOOD}├{'─' * win_w}┤{RESET}")
    lines.append(f"{WOOD}│{RESET}{sill_left}{' ' * gap_top}{sill_cat}{WOOD}│{RESET}")
    lines.append(f"{WOOD}│{RESET}{pot}{' ' * gap_bot}{cat_body}{WOOD}│{RESET}")
    lines.append(f"{WOOD}╰{'─' * win_w}╯{RESET}")
    lines.append("")

    # Taza de café humeante centrada
    cup_indent = " " * max(2, (win_w - 14) // 2)
    for s_line in steam:
        lines.append(f"{cup_indent}{STEAM}{s_line}{RESET}")
    lines.append(f"{cup_indent}{CUP}╭────────╮{RESET}")
    lines.append(f"{cup_indent}{CUP}│{COFFEE}░░░░░░░░{CUP}├─╮{RESET}")
    lines.append(f"{cup_indent}{CUP}│{COFFEE}░░░░░░░░{CUP}├─╯{RESET}")
    lines.append(f"{cup_indent}{CUP}╰────────╯{RESET}")
    lines.append(f"{cup_indent}{WOOD}══════════{RESET}")
    lines.append("")

    # Frase y hora
    lines.append(f"  {DIM}«{phrase}»{RESET}")
    if timer_info is not None:
        rem, total = timer_info
        lines.append(f"  {format_timer(rem, total)}   {DIM}· {now_str} · Ctrl+C para salir{RESET}")
    else:
        lines.append(f"  {DIM}☕ {now_str} · Ctrl+C para salir{RESET}")

    # Centrado vertical/horizontal suave según tamaño del terminal
    term_cols, term_rows = shutil.get_terminal_size((80, 24))
    top_pad = max(0, (term_rows - len(lines)) // 2)
    left_pad = " " * max(0, (term_cols - (win_w + 2)) // 2)

    out = [HOME]
    out.extend(["\n"] * top_pad)
    for line in lines:
        out.append(f"{left_pad}{line}\033[K\n")
    return "".join(out)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Cafetería de lluvia en terminal para estudiar o descansar."
    )
    parser.add_argument(
        "--minutos",
        type=float,
        default=0,
        help="Opcional: temporizador en minutos (ej. --minutos 20).",
    )
    parser.add_argument(
        "--lluvia",
        choices=["suave", "media", "intensa"],
        default="media",
        help="Intensidad de la lluvia (por defecto: media).",
    )
    parser.add_argument(
        "--frames",
        type=int,
        default=0,
        help="Ejecuta solo N fotogramas sin pantalla alternativa (útil para pruebas).",
    )
    args = parser.parse_args()

    win_w = 46
    win_h = 10
    drop_counts = {"suave": 14, "media": 24, "intensa": 38}
    num_drops = drop_counts[args.lluvia]

    drops = [
        {
            "x": random.uniform(0, win_w - 1),
            "y": random.uniform(0, win_h - 1),
            "fast": random.random() < 0.55,
        }
        for _ in range(num_drops)
    ]

    total_sec = args.minutos * 60.0 if args.minutos > 0 else 0.0
    end_time = time.monotonic() + total_sec if total_sec > 0 else None
    bell_rung = False

    phrase_idx = random.randrange(len(PHRASES))
    interactive = args.frames <= 0

    if interactive:
        sys.stdout.write(ALT_SCREEN_ON + HIDE_CURSOR + CLEAR)
        sys.stdout.flush()

    frame = 0
    try:
        while True:
            for d in drops:
                d["y"] += 0.9 if d["fast"] else 0.45
                d["x"] -= 0.35 if d["fast"] else 0.12
                if d["y"] >= win_h or d["x"] < 0:
                    d["y"] = 0.0
                    d["x"] = random.uniform(0, win_w + 3)

            if frame > 0 and frame % 110 == 0:
                phrase_idx = (phrase_idx + 1) % len(PHRASES)

            timer_info = None
            if end_time is not None:
                rem = end_time - time.monotonic()
                timer_info = (rem, total_sec)
                if rem <= 0 and not bell_rung:
                    bell_rung = True
                    sys.stdout.write("\a")

            rendered = render_frame(
                frame=frame,
                drops=drops,
                win_w=win_w,
                win_h=win_h,
                phrase=PHRASES[phrase_idx],
                timer_info=timer_info,
            )

            if interactive:
                sys.stdout.write(rendered)
                sys.stdout.flush()
                time.sleep(0.14)
            else:
                if frame == args.frames - 1:
                    sys.stdout.write(rendered.replace(HOME, ""))
                    sys.stdout.flush()
                    break

            frame += 1
    except KeyboardInterrupt:
        pass
    finally:
        if interactive:
            sys.stdout.write(SHOW_CURSOR + ALT_SCREEN_OFF + RESET)
            sys.stdout.flush()
            print("☕ ¡Hasta la próxima visita a la Cafetería de Lluvia!")


if __name__ == "__main__":
    main()
