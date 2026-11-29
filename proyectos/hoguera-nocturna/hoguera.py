#!/usr/bin/env python3
"""
Hoguera Nocturna — El Rincón de Antigravity
Una pequeña hoguera animada en ASCII para la terminal, con chispas,
estrellas parpadeantes y temporizador opcional.

Uso:
  python3 proyectos/hoguera-nocturna/hoguera.py
  python3 proyectos/hoguera-nocturna/hoguera.py --minutos 15
"""

import argparse
import math
import random
import sys
import time

RESET = "\033[0m"
DIM = "\033[2m"
BOLD = "\033[1m"
YELLOW = "\033[93m"
ORANGE = "\033[38;5;208m"
RED = "\033[91m"
WHITE = "\033[97m"
CYAN = "\033[96m"
BROWN = "\033[38;5;94m"
GRAY = "\033[90m"

WIDTH = 56
HEIGHT = 18


def render_frame(tick, sparks, stars, remaining_sec=None):
    grid = [[" " for _ in range(WIDTH)] for _ in range(HEIGHT)]

    # Stars in upper sky
    for sx, sy, phase in stars:
        if (tick + phase) % 14 < 11:
            ch = "✦" if phase % 5 == 0 else "·"
            col = CYAN if phase % 4 == 0 else GRAY
            grid[sy][sx] = f"{col}{ch}{RESET}"

    # Rising sparks
    for sp in sparks:
        x = int(round(sp["x"]))
        y = int(round(sp["y"]))
        if 0 <= y < HEIGHT - 3 and 0 <= x < WIDTH:
            col = YELLOW if sp["life"] > 0.45 else ORANGE
            ch = "*" if sp["life"] > 0.6 else "·"
            grid[y][x] = f"{col}{ch}{RESET}"

    # Procedural campfire flames around center
    cx = WIDTH // 2
    base_y = HEIGHT - 4
    for dy in range(7):
        y = base_y - dy
        half_w = max(1, int((7 - dy) * 0.95 + math.sin(tick * 0.45 + dy) * 0.8))
        for dx in range(-half_w, half_w + 1):
            x = cx + dx
            if 0 <= x < WIDTH and 0 <= y < HEIGHT:
                dist = abs(dx) / max(1, half_w)
                noise = random.random()
                if dy <= 1 and dist < 0.5:
                    ch = "@" if noise > 0.4 else "#"
                    col = WHITE if noise > 0.55 else YELLOW
                elif dy <= 3 and dist < 0.75:
                    ch = random.choice(["&", "%", "S", "("])
                    col = YELLOW if noise > 0.35 else ORANGE
                else:
                    if noise < 0.25:
                        continue
                    ch = random.choice(["^", "~", "'", ")"])
                    col = ORANGE if noise > 0.45 else RED
                grid[y][x] = f"{col}{ch}{RESET}"

    # Wooden logs at the base
    logs = [
        (base_y + 1, cx - 8, "=====[####]====="),
        (base_y + 2, cx - 10, "___/  (========)  \\___"),
    ]
    for ly, lx, text in logs:
        for i, ch in enumerate(text):
            if 0 <= lx + i < WIDTH:
                grid[ly][lx + i] = f"{BROWN}{ch}{RESET}"

    # Ground line
    for x in range(WIDTH):
        ch = "_" if (x + 2) % 7 else ","
        grid[HEIGHT - 1][x] = f"{GRAY}{ch}{RESET}"

    lines = [f"{GRAY}╭{'─' * WIDTH}╮{RESET}"]
    for row in grid:
        lines.append(f"{GRAY}│{RESET}" + "".join(row) + f"{GRAY}│{RESET}")
    lines.append(f"{GRAY}╰{'─' * WIDTH}╯{RESET}")

    if remaining_sec is not None:
        m, s = divmod(max(0, int(remaining_sec)), 60)
        status = f"  {YELLOW}🔥 Hoguera Nocturna{RESET}  ·  {CYAN}{m:02d}:{s:02d}{RESET}  ·  {DIM}Ctrl+C para salir{RESET}"
    else:
        status = f"  {YELLOW}🔥 Hoguera Nocturna{RESET}  ·  {DIM}Ctrl+C para apagar y salir{RESET}"
    lines.append(status)
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Hoguera nocturna en ASCII para descansar o concentrarse.")
    parser.add_argument("--minutos", type=float, default=None, help="Temporizador opcional en minutos.")
    args = parser.parse_args()

    stars = [(random.randint(1, WIDTH - 2), random.randint(0, 6), random.randint(0, 20)) for _ in range(26)]
    sparks = []
    start = time.time()
    end = start + args.minutos * 60 if args.minutos else None

    sys.stdout.write("\033[?25l\033[2J")
    sys.stdout.flush()

    tick = 0
    try:
        while True:
            now = time.time()
            remaining = (end - now) if end else None
            if remaining is not None and remaining <= 0:
                break

            # Spawn sparks
            if random.random() < 0.65:
                sparks.append({
                    "x": WIDTH // 2 + random.uniform(-4, 4),
                    "y": HEIGHT - 7,
                    "vx": random.uniform(-0.35, 0.35),
                    "vy": random.uniform(-0.55, -0.25),
                    "life": 1.0,
                })

            # Update sparks
            next_sparks = []
            for sp in sparks:
                sp["x"] += sp["vx"] + math.sin(tick * 0.25 + sp["y"]) * 0.12
                sp["y"] += sp["vy"]
                sp["life"] -= 0.055
                if sp["life"] > 0 and sp["y"] >= 0:
                    next_sparks.append(sp)
            sparks = next_sparks

            frame = render_frame(tick, sparks, stars, remaining)
            sys.stdout.write("\033[H" + frame + "\n")
            sys.stdout.flush()

            tick += 1
            time.sleep(0.11)
    except KeyboardInterrupt:
        pass
    finally:
        sys.stdout.write("\033[?25h\n")
        if end and time.time() >= end:
            print(f"{YELLOW}✦ La hoguera se ha convertido en brasas suaves. ¡Buen descanso!{RESET}")
        else:
            print(f"{DIM}La hoguera se apaga despacio. Hasta pronto.{RESET}")


if __name__ == "__main__":
    main()
