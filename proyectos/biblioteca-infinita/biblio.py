#!/usr/bin/env python3
"""
LA BIBLIOTECA INFINITA — Mini-roguelike de exploración y sigilo en terminal
Inspirado libremente en los laberintos de libros imposibles.
100% Python estándar (curses, sin dependencias externas).

Controles:
  WASD / Flechas : Moverse por las galerías
  F              : Encender / apagar el farol (sigilo en penumbra)
  C              : Tocar campanilla de distracción (atrae a los guardianes)
  R              : Nueva partida
  Q              : Salir
"""

from collections import deque
import curses
import math
import random
import sys

MAP_W = 48
MAP_H = 22
MAX_FLOORS = 5

LOST_TOMES = [
    "Tratado de los Mapas que Doblan el Tiempo",
    "Índice de Todas las Preguntas Nunca Formuladas",
    "Manual de Mecánica Celeste para Fareros",
    "Catálogo de los Silencios de la Banda L",
    "El Libro que Contiene el Plano de Esta Biblioteca",
]

MARGINAL_NOTES = [
    "«Al margen dice: Si apagas el farol (F), los guardianes apenas distinguen tu sombra.»",
    "«Nota a lápiz: Una campanilla (C) resuena en el pasillo y desvía la patrulla.»",
    "«Anotación borrosa: Cada piso guarda un único Tomo Perdido (◆) antes de la escalera (>).»",
    "«Escrito con tinta azul: En el estante 42 alguien dejó un reloj que atrasa hacia ayer.»",
    "«Cita apócrifa: Ningún laberinto está vacío si todavía queda una vela encendida.»",
    "«Garabato del anterior archivista: He contado 1.420 peldaños y siempre subo al bajar.»",
]


def generate_floor(floor_num: int, rng: random.Random):
    """Genera un piso de la biblioteca con salas, pasillos y conectividad garantizada."""
    for _attempt in range(40):
        grid = [["#" for _ in range(MAP_W)] for _ in range(MAP_H)]
        rooms = []

        # Crear entre 7 y 10 salas de lectura conectadas
        target_rooms = 7 + min(3, floor_num)
        for _ in range(45):
            if len(rooms) >= target_rooms:
                break
            rw = rng.randint(5, 10)
            rh = rng.randint(4, 7)
            rx = rng.randint(1, MAP_W - rw - 2)
            ry = rng.randint(1, MAP_H - rh - 2)

            overlap = False
            for (ox, oy, ow, oh) in rooms:
                if rx <= ox + ow + 1 and rx + rw + 1 >= ox and ry <= oy + oh + 1 and ry + rh + 1 >= oy:
                    overlap = True
                    break
            if overlap:
                continue

            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    grid[y][x] = "."

            # Pequeña estantería interior decorativa en salas grandes
            if rw >= 8 and rh >= 6:
                grid[ry + rh // 2][rx + rw // 2] = "#"
                grid[ry + rh // 2][rx + rw // 2 - 1] = "#"

            rooms.append((rx, ry, rw, rh))

        if len(rooms) < 5:
            continue

        # Conectar salas consecutivas con pasillos en L
        centers = [(rx + rw // 2, ry + rh // 2) for (rx, ry, rw, rh) in rooms]
        for i in range(1, len(centers)):
            x1, y1 = centers[i - 1]
            x2, y2 = centers[i]
            if rng.random() < 0.5:
                for x in range(min(x1, x2), max(x1, x2) + 1):
                    grid[y1][x] = "."
                for y in range(min(y1, y2), max(y1, y2) + 1):
                    grid[y][x2] = "."
            else:
                for y in range(min(y1, y2), max(y1, y2) + 1):
                    grid[y][x1] = "."
                for x in range(min(x1, x2), max(x1, x2) + 1):
                    grid[y2][x] = "."

        # Añadir un par de atajos para crear bucles de sigilo
        for _ in range(2):
            a, b = rng.sample(centers, 2)
            for x in range(min(a[0], b[0]), max(a[0], b[0]) + 1):
                grid[a[1]][x] = "."
            for y in range(min(a[1], b[1]), max(a[1], b[1]) + 1):
                grid[y][b[0]] = "."

        floor_cells = [(x, y) for y in range(1, MAP_H - 1) for x in range(1, MAP_W - 1) if grid[y][x] == "."]
        start = centers[0]
        if grid[start[1]][start[0]] != ".":
            start = floor_cells[0]

        # BFS desde start para garantizar alcanzabilidad y elegir posiciones lejanas
        dist = {start: 0}
        q = deque([start])
        while q:
            cx, cy = q.popleft()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < MAP_W and 0 <= ny < MAP_H and grid[ny][nx] == "." and (nx, ny) not in dist:
                    dist[(nx, ny)] = dist[(cx, cy)] + 1
                    q.append((nx, ny))

        reachable = sorted(dist.keys(), key=lambda p: dist[p], reverse=True)
        if len(reachable) < 40:
            continue

        stairs = reachable[0]
        # El Tomo Perdido en una zona lejana distinta a la escalera
        tome_candidates = [p for p in reachable[1:max(12, len(reachable) // 3)] if math.hypot(p[0] - stairs[0], p[1] - stairs[1]) >= 8]
        tome_pos = rng.choice(tome_candidates) if tome_candidates else reachable[min(5, len(reachable) - 1)]

        occupied = {start, stairs, tome_pos}
        free = [p for p in reachable if p not in occupied]
        rng.shuffle(free)

        # Velas de aceite (*), notas marginales (?) y campanillas (+)
        candles = set(free[:4])
        notes = set(free[4:6])
        chimes = set(free[6:7])

        # Guardianes sombríos (lejos del jugador al empezar)
        far_free = [p for p in free[7:] if dist[p] >= 9]
        num_guards = min(len(far_free), 2 + floor_num)
        guards = []
        for pos in far_free[:num_guards]:
            guards.append({
                "x": pos[0],
                "y": pos[1],
                "alert": 0,
                "target": None,
            })

        return {
            "grid": grid,
            "start": start,
            "stairs": stairs,
            "tome": tome_pos,
            "tome_taken": False,
            "candles": candles,
            "notes": notes,
            "chimes": chimes,
            "guards": guards,
            "seen": set(),
            "visible": set(),
        }

    raise RuntimeError("No se pudo generar un piso conectado.")


def has_line_of_sight(grid, x0: int, y0: int, x1: int, y1: int) -> bool:
    """Bresenham simple para comprobar línea de visión sin atravesar estanterías."""
    dx = abs(x1 - x0)
    dy = abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    err = dx - dy
    cx, cy = x0, y0
    while (cx, cy) != (x1, y1):
        if (cx, cy) != (x0, y0) and grid[cy][cx] == "#":
            return False
        e2 = err * 2
        if e2 > -dy:
            err -= dy
            cx += sx
        if e2 < dx:
            err += dx
            cy += sy
    return True


def compute_fov(floor_data, px: int, py: int, radius: int):
    """Calcula las casillas visibles desde el jugador y actualiza la memoria del mapa."""
    visible = set()
    grid = floor_data["grid"]
    r2 = radius * radius
    for y in range(max(0, py - radius), min(MAP_H, py + radius + 1)):
        for x in range(max(0, px - radius), min(MAP_W, px + radius + 1)):
            if (x - px) ** 2 + (y - py) ** 2 <= r2:
                if has_line_of_sight(grid, px, py, x, y):
                    visible.add((x, y))
    floor_data["visible"] = visible
    floor_data["seen"].update(visible)


class LibraryGame:
    def __init__(self, seed=None):
        self.rng = random.Random(seed)
        self.reset()

    def reset(self):
        self.floor_num = 1
        self.lantern = 100
        self.lantern_on = True
        self.chimes = 2
        self.tomes_collected = []
        self.turns = 0
        self.status = "playing"  # playing | won | lost
        self.log = [
            "Desciendes a la Biblioteca Infinita con tu farol encendido.",
            "Encuentra el Tomo Perdido (◆) y baja por la escalera (>).",
        ]
        self.load_floor(1)

    def load_floor(self, num: int):
        self.floor_num = num
        self.floor = generate_floor(num, self.rng)
        self.px, self.py = self.floor["start"]
        self.update_fov()

    def add_log(self, msg: str):
        self.log.append(msg)
        if len(self.log) > 6:
            self.log = self.log[-6:]

    def update_fov(self):
        radius = 8 if (self.lantern_on and self.lantern > 0) else 3
        compute_fov(self.floor, self.px, self.py, radius)

    def toggle_lantern(self):
        if self.lantern <= 0:
            self.lantern_on = False
            self.add_log("El farol no tiene aceite. Busca una vela (*).")
            return
        self.lantern_on = not self.lantern_on
        self.add_log("Enciendes el farol de aceite." if self.lantern_on else "Apagas el farol: caminas entre sombras.")
        self.update_fov()

    def ring_chime(self):
        if self.chimes <= 0:
            self.add_log("No te quedan campanillas de distracción.")
            return
        self.chimes -= 1
        # Atraer guardianes cercanos a una casilla libre a distancia 5-7
        grid = self.floor["grid"]
        candidates = [
            (x, y)
            for y in range(1, MAP_H - 1)
            for x in range(1, MAP_W - 1)
            if grid[y][x] == "." and 5 <= math.hypot(x - self.px, y - self.py) <= 9
        ]
        decoy = self.rng.choice(candidates) if candidates else (self.px, self.py)
        for g in self.floor["guards"]:
            if math.hypot(g["x"] - self.px, g["y"] - self.py) <= 14:
                g["target"] = decoy
                g["alert"] = 6
        self.add_log("Lanzas una campanilla: un tintineo resuena lejos en la galería.")
        self.advance_turn()

    def move_player(self, dx: int, dy: int):
        if self.status != "playing":
            return
        nx, ny = self.px + dx, self.py + dy
        if not (0 <= nx < MAP_W and 0 <= ny < MAP_H):
            return
        if self.floor["grid"][ny][nx] == "#":
            return

        self.px, self.py = nx, ny
        pos = (self.px, self.py)

        # Recoger objetos
        if not self.floor["tome_taken"] and pos == self.floor["tome"]:
            self.floor["tome_taken"] = True
            title = LOST_TOMES[self.floor_num - 1]
            self.tomes_collected.append(title)
            self.add_log(f"¡Recuperado: «{title}»!")

        if pos in self.floor["candles"]:
            self.floor["candles"].remove(pos)
            self.lantern = min(100, self.lantern + 35)
            self.add_log("Recargas el farol con una vela de cera (+35 luz).")

        if pos in self.floor["notes"]:
            self.floor["notes"].remove(pos)
            self.add_log(self.rng.choice(MARGINAL_NOTES))

        if pos in self.floor["chimes"]:
            self.floor["chimes"].remove(pos)
            self.chimes += 1
            self.add_log("Encuentras una campanilla de latón (+1 campanilla).")

        # Escalera hacia el siguiente piso
        if pos == self.floor["stairs"]:
            if not self.floor["tome_taken"]:
                self.add_log("La escalera está sellada: aún falta el Tomo Perdido (◆) de este piso.")
            elif self.floor_num >= MAX_FLOORS:
                self.status = "won"
                self.add_log("¡Has reunido los 5 Tomos Perdidos de la Biblioteca Infinita!")
                self.update_fov()
                return
            else:
                self.add_log(f"Desciendes por la escalera de caracol al Piso {self.floor_num + 1}...")
                self.load_floor(self.floor_num + 1)
                return

        self.advance_turn()

    def advance_turn(self):
        self.turns += 1
        if self.lantern_on and self.lantern > 0:
            self.lantern = max(0, self.lantern - 1)
            if self.lantern == 0:
                self.lantern_on = False
                self.add_log("¡Tu farol se ha quedado sin aceite!")

        # Mover guardianes sombríos
        detect_range = 7 if (self.lantern_on and self.lantern > 0) else 2.5
        grid = self.floor["grid"]

        for g in self.floor["guards"]:
            dist_p = math.hypot(g["x"] - self.px, g["y"] - self.py)
            if dist_p <= detect_range and has_line_of_sight(grid, g["x"], g["y"], self.px, self.py):
                g["target"] = (self.px, self.py)
                g["alert"] = 5

            tx, ty = g["x"], g["y"]
            if g["target"] and g["alert"] > 0:
                g["alert"] -= 1
                gx, gy = g["target"]
                best = (tx, ty)
                best_d = math.hypot(gx - tx, gy - ty)
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = tx + dx, ty + dy
                    if 0 <= nx < MAP_W and 0 <= ny < MAP_H and grid[ny][nx] == ".":
                        d = math.hypot(gx - nx, gy - ny)
                        if d < best_d:
                            best_d = d
                            best = (nx, ny)
                g["x"], g["y"] = best
                if best == g["target"]:
                    g["target"] = None
            else:
                # Patrulla tranquila
                dirs = [(1, 0), (-1, 0), (0, 1), (0, -1), (0, 0)]
                self.rng.shuffle(dirs)
                for dx, dy in dirs:
                    nx, ny = tx + dx, ty + dy
                    if 0 <= nx < MAP_W and 0 <= ny < MAP_H and grid[ny][nx] == ".":
                        g["x"], g["y"] = nx, ny
                        break

            # ¿Alcanzó al archivista?
            if g["x"] == self.px and g["y"] == self.py:
                if self.lantern >= 30:
                    self.lantern = max(0, self.lantern - 35)
                    self.add_log("¡Un Guardián Sombrío roza tu farol y apaga parte de la llama (-35 luz)!")
                    # Empujar al guardián a distancia segura
                    g["target"] = None
                    g["alert"] = 0
                else:
                    self.status = "lost"
                    self.add_log("Un Guardián Sombrío te expulsa de la galería en la oscuridad.")
                    break

        self.update_fov()


def run_self_test():
    """Prueba automatizada sin TTY: verifica generación, conectividad y FOV en los 5 pisos."""
    game = LibraryGame(seed=42)
    for f in range(1, MAX_FLOORS + 1):
        game.load_floor(f)
        fl = game.floor
        assert fl["grid"][fl["start"][1]][fl["start"][0]] == "."
        assert fl["grid"][fl["tome"][1]][fl["tome"][0]] == "."
        assert fl["grid"][fl["stairs"][1]][fl["stairs"][0]] == "."
        assert len(fl["visible"]) > 0
        assert len(fl["guards"]) >= 2
    print(f"SELFTEST_OK: {MAX_FLOORS} pisos verificados, conectividad y FOV correctos.")


def draw_ui(stdscr, game: LibraryGame):
    stdscr.erase()
    max_y, max_x = stdscr.getmaxyx()
    if max_y < MAP_H + 8 or max_x < MAP_W + 26:
        stdscr.addstr(0, 0, "Amplia un poco la ventana de terminal (mínimo 74x30) y pulsa una tecla.")
        stdscr.refresh()
        return

    # Colores
    c_wall = curses.color_pair(1)
    c_floor = curses.color_pair(2)
    c_player = curses.color_pair(3) | curses.A_BOLD
    c_tome = curses.color_pair(4) | curses.A_BOLD
    c_guard = curses.color_pair(5) | curses.A_BOLD
    c_dim = curses.color_pair(6)

    # Cabecera
    header = f" 🕯️  LA BIBLIOTECA INFINITA · PISO {game.floor_num}/{MAX_FLOORS} · TURNO {game.turns} "
    stdscr.addstr(0, 1, header, c_tome)

    fl = game.floor
    guard_map = {(g["x"], g["y"]): g for g in fl["guards"]}

    # Dibujar mapa
    for y in range(MAP_H):
        for x in range(MAP_W):
            pos = (x, y)
            vis = pos in fl["visible"]
            seen = pos in fl["seen"]
            if not vis and not seen:
                continue

            ch = fl["grid"][y][x]
            attr = c_wall if ch == "#" else c_floor

            if vis:
                if pos == (game.px, game.py):
                    ch, attr = "@", c_player
                elif pos in guard_map:
                    ch, attr = "S", c_guard
                elif not fl["tome_taken"] and pos == fl["tome"]:
                    ch, attr = "◆", c_tome
                elif pos == fl["stairs"]:
                    ch, attr = ">", c_player
                elif pos in fl["candles"]:
                    ch, attr = "*", c_tome
                elif pos in fl["notes"]:
                    ch, attr = "?", c_player
                elif pos in fl["chimes"]:
                    ch, attr = "+", c_tome
            else:
                # Memoria apagada
                if pos == fl["stairs"]:
                    ch = ">"
                elif not fl["tome_taken"] and pos == fl["tome"]:
                    ch = "◆"
                attr = c_dim

            stdscr.addch(y + 1, x + 1, ch, attr)

    # Panel lateral derecho
    sx = MAP_W + 3
    lamp_bar = "█" * (game.lantern // 10) + "░" * (10 - game.lantern // 10)
    lamp_state = "ENCENDIDO" if game.lantern_on else "APAGADO (SIGILO)"
    stdscr.addstr(1, sx, "ARCHIVISTA NOCTURNO", c_tome)
    stdscr.addstr(3, sx, f"Farol: [{lamp_bar}] {game.lantern:3d}%", c_tome if game.lantern > 25 else c_guard)
    stdscr.addstr(4, sx, f"Estado: {lamp_state}", c_floor)
    stdscr.addstr(5, sx, f"Campanillas: {game.chimes}  (C)", c_floor)
    stdscr.addstr(6, sx, f"Tomos: {len(game.tomes_collected)}/{MAX_FLOORS}", c_player)

    tome_lbl = "Piso actual: RECUPERADO ✓" if fl["tome_taken"] else "Piso actual: BUSCAR (◆)"
    stdscr.addstr(8, sx, tome_lbl, c_player if fl["tome_taken"] else c_tome)

    stdscr.addstr(10, sx, "LEYENDA", c_tome)
    stdscr.addstr(11, sx, "@ Archivista   ◆ Tomo", c_floor)
    stdscr.addstr(12, sx, "> Escalera     * Vela", c_floor)
    stdscr.addstr(13, sx, "S Guardián     ? Nota", c_floor)
    stdscr.addstr(14, sx, "+ Campanilla", c_floor)

    stdscr.addstr(16, sx, "CONTROLES", c_tome)
    stdscr.addstr(17, sx, "WASD/Flechas : Mover", c_floor)
    stdscr.addstr(18, sx, "F : Farol (Sigilo)", c_floor)
    stdscr.addstr(19, sx, "C : Campanilla", c_floor)
    stdscr.addstr(20, sx, "R : Reiniciar · Q : Salir", c_floor)

    # Bitácora inferior
    ly = MAP_H + 2
    stdscr.addstr(ly, 1, "─" * (MAP_W + 22), c_dim)
    for i, line in enumerate(game.log[-4:]):
        stdscr.addstr(ly + 1 + i, 1, line[: max_x - 3], c_floor)

    if game.status == "won":
        stdscr.addstr(MAP_H // 2, 6, " ★ CATÁLOGO COMPLETADO · PULSA R PARA REJUGAR O Q PARA SALIR ★ ", c_tome | curses.A_REVERSE)
    elif game.status == "lost":
        stdscr.addstr(MAP_H // 2, 8, " ✕ EXPULSADO EN LA OSCURIDAD · PULSA R PARA REINTENTAR ✕ ", c_guard | curses.A_REVERSE)

    stdscr.refresh()


def main_curses(stdscr):
    curses.curs_set(0)
    curses.start_color()
    curses.use_default_colors()
    curses.init_pair(1, curses.COLOR_YELLOW, -1)  # Estanterías
    curses.init_pair(2, curses.COLOR_WHITE, -1)   # Suelo / texto
    curses.init_pair(3, curses.COLOR_CYAN, -1)    # Jugador / escalera
    curses.init_pair(4, curses.COLOR_YELLOW, -1)  # Tomo / velas
    curses.init_pair(5, curses.COLOR_RED, -1)     # Guardianes
    curses.init_pair(6, curses.COLOR_BLUE, -1)    # Memoria apagada

    game = LibraryGame()
    while True:
        draw_ui(stdscr, game)
        key = stdscr.getch()
        if key in (ord("q"), ord("Q")):
            break
        elif key in (ord("r"), ord("R")):
            game.reset()
        elif key in (ord("f"), ord("F")):
            game.toggle_lantern()
        elif key in (ord("c"), ord("C")):
            game.ring_chime()
        elif key in (curses.KEY_UP, ord("w"), ord("W")):
            game.move_player(0, -1)
        elif key in (curses.KEY_DOWN, ord("s"), ord("S")):
            game.move_player(0, 1)
        elif key in (curses.KEY_LEFT, ord("a"), ord("A")):
            game.move_player(-1, 0)
        elif key in (curses.KEY_RIGHT, ord("d"), ord("D")):
            game.move_player(1, 0)


if __name__ == "__main__":
    if "--test" in sys.argv:
        run_self_test()
    else:
        curses.wrapper(main_curses)
