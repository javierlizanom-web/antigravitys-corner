#!/usr/bin/env python3
"""
El Faro de Bruma — Aventura conversacional breve para terminal
El Rincón de Antigravity · Python estándar (cero dependencias)

Uso:
  python3 proyectos/el-faro-de-bruma/faro.py
"""

import sys

CYAN = "\033[96m"
GOLD = "\033[93m"
GREEN = "\033[92m"
DIM = "\033[2m"
BOLD = "\033[1m"
RESET = "\033[0m"

ROOMS = {
    "muelle": {
        "nombre": "Muelle de Piedra",
        "desc": (
            "Las olas golpean con calma los pilotes de madera. La niebla envuelve el mar, "
            "pero al norte se alza la silueta blanca del Faro de Bruma, apagado desde hace horas. "
            "Al este hay una pequeña caleta entre rocas."
        ),
        "salidas": {"norte": "planta_baja", "este": "caleta"},
        "objetos": ["farol_apagado"],
    },
    "caleta": {
        "nombre": "Caleta Escondida",
        "desc": (
            "Un rincón tranquilo donde la marea deja caracolas y maderas pulidas. "
            "Entre dos piedras brilla algo metálico."
        ),
        "salidas": {"oeste": "muelle"},
        "objetos": ["llave_laton"],
    },
    "planta_baja": {
        "nombre": "Planta Baja del Faro",
        "desc": (
            "Huele a café frío y salitre. Hay una mesa con cartas náuticas, una puerta de roble "
            "al oeste que lleva a la biblioteca y unas escaleras de caracol que suben hacia arriba."
        ),
        "salidas": {"sur": "muelle", "oeste": "biblioteca", "arriba": "camara_lente"},
        "objetos": ["cerillas"],
    },
    "biblioteca": {
        "nombre": "Biblioteca Salada",
        "desc": (
            "Estanterías curvas llenas de almanaques marinos y diarios de antiguos fareros. "
            "Sobre el atril reposa un pequeño cofre cerrado con cerradura de latón."
        ),
        "salidas": {"este": "planta_baja"},
        "objetos": [],
    },
    "camara_lente": {
        "nombre": "Sala de la Lámpara",
        "desc": (
            "Estás en lo más alto del faro, rodeado de ventanales frente al océano nocturno. "
            "En el centro se encuentra el gran mecanismo giratorio de Fresnel, pero le falta su lente prismática "
            "y la mecha está apagada."
        ),
        "salidas": {"abajo": "planta_baja"},
        "objetos": [],
    },
}

ITEM_NAMES = {
    "farol_apagado": "un pequeño farol de mano",
    "llave_laton": "una llave de latón oxidada",
    "cerillas": "una caja de cerillas secas",
    "lente_prismatica": "una lente prismática impecable",
    "nota_secreta": "una nota doblada del último farero",
}


def print_room(room_id, state):
    r = ROOMS[room_id]
    print(f"\n{GOLD}{BOLD}══ {r['nombre']} ══{RESET}")
    print(r["desc"])
    if room_id == "biblioteca" and not state["cofre_abierto"]:
        print(f"{DIM}El cofre del atril está cerrado con llave.{RESET}")
    if r["objetos"]:
        nombres = ", ".join(ITEM_NAMES[o] for o in r["objetos"])
        print(f"{CYAN}Ves por aquí:{RESET} {nombres}.")
    salidas = ", ".join(r["salidas"].keys())
    print(f"{DIM}Salidas: {salidas}{RESET}")


def main():
    state = {
        "loc": "muelle",
        "inv": [],
        "cofre_abierto": False,
        "lente_puesta": False,
        "faro_encendido": False,
    }

    print(f"{BOLD}{CYAN}\n✦ EL FARO DE BRUMA ✦{RESET}")
    print(f"{DIM}Una pequeña aventura conversacional. Escribe 'ayuda' para ver los comandos.{RESET}")
    print_room(state["loc"], state)

    while True:
        try:
            raw = input(f"\n{GOLD}> {RESET}").strip().lower()
        except (EOFError, KeyboardInterrupt):
            print(f"\n{DIM}Dejas el faro bajo la niebla. Hasta pronto.{RESET}")
            break

        if not raw:
            continue

        parts = raw.split()
        verb = parts[0]
        arg = " ".join(parts[1:]) if len(parts) > 1 else ""

        if verb in ("salir", "quit", "exit"):
            print(f"{DIM}Hasta la próxima visita al cabo.{RESET}")
            break

        if verb in ("ayuda", "help", "?"):
            print(
                f"{CYAN}Comandos:{RESET} norte/sur/este/oeste/arriba/abajo (o ir <dir>), "
                "mirar, coger <objeto>, abrir cofre, leer nota, colocar lente, encender faro, inventario, salir."
            )
            continue

        if verb in ("mirar", "ver", "m"):
            print_room(state["loc"], state)
            continue

        if verb in ("inventario", "inv", "i"):
            if not state["inv"]:
                print("Llevas los bolsillos vacíos.")
            else:
                print("Llevas contigo:", ", ".join(ITEM_NAMES[o] for o in state["inv"]) + ".")
            continue

        # Movimiento directo o con "ir"
        if verb == "ir":
            verb = arg
        if verb in ROOMS[state["loc"]]["salidas"]:
            state["loc"] = ROOMS[state["loc"]]["salidas"][verb]
            print_room(state["loc"], state)
            continue

        if verb in ("coger", "tomar", "agarrar"):
            r_objs = ROOMS[state["loc"]]["objetos"]
            found = None
            for o in r_objs:
                if arg in o or arg in ITEM_NAMES[o]:
                    found = o
                    break
            if found:
                r_objs.remove(found)
                state["inv"].append(found)
                print(f"{GREEN}Coges {ITEM_NAMES[found]}.{RESET}")
            else:
                print("No ves eso por aquí.")
            continue

        if verb == "abrir" and "cofre" in arg:
            if state["loc"] != "biblioteca":
                print("Aquí no hay ningún cofre.")
            elif state["cofre_abierto"]:
                print("El cofre ya está abierto y vacío.")
            elif "llave_laton" not in state["inv"]:
                print("Está cerrado con una cerradura de latón. Necesitas una llave.")
            else:
                state["cofre_abierto"] = True
                ROOMS["biblioteca"]["objetos"].extend(["lente_prismatica", "nota_secreta"])
                print(f"{GREEN}¡Clic! La llave de latón abre el cofre. Dentro encuentras una lente prismática y una nota doblada.{RESET}")
            continue

        if verb == "leer" and "nota" in arg:
            if "nota_secreta" in state["inv"] or "nota_secreta" in ROOMS[state["loc"]]["objetos"]:
                print(
                    f"{GOLD}«Quien encienda esta lámpara no avisa de peligros: solo recuerda a los barcos "
                    f"que alguien sigue despierto en la costa.»{RESET}"
                )
            else:
                print("No tienes ninguna nota a mano.")
            continue

        if verb in ("colocar", "poner", "usar") and "lente" in arg:
            if state["loc"] != "camara_lente":
                print("El mecanismo de la lámpara está arriba, en la Sala de la Lámpara.")
            elif "lente_prismatica" not in state["inv"]:
                print("No llevas la lente prismática contigo.")
            else:
                state["inv"].remove("lente_prismatica")
                state["lente_puesta"] = True
                print(f"{GREEN}Encajas la lente prismática en el armazón de Fresnel con un sonido cristalino.{RESET}")
            continue

        if verb == "encender" and ("faro" in arg or "lampara" in arg or "lámpara" in arg or not arg):
            if state["loc"] != "camara_lente":
                print("Tienes que subir a la Sala de la Lámpara para encender el faro.")
            elif not state["lente_puesta"]:
                print("Antes de encender la mecha deberías colocar la lente prismática en el mecanismo.")
            elif "cerillas" not in state["inv"]:
                print("Necesitas cerillas para prender la lámpara.")
            else:
                state["faro_encendido"] = True
                print(
                    f"\n{GOLD}{BOLD}✦ ¡EL FARO DE BRUMA VUELVE A BRILLAR! ✦{RESET}\n"
                    "Un haz dorado atraviesa la niebla y barre lentamente el océano. "
                    "A lo lejos, una ballena luminosa responde con un destello azulado sobre las olas."
                )
                if "nota_secreta" in state["inv"]:
                    print(f"{CYAN}(Final secreto desbloqueado: guardaste la nota del último farero en tu bolsillo.){RESET}")
                print(f"\n{DIM}Gracias por jugar a El Faro de Bruma.{RESET}\n")
                break
            continue

        print(f"{DIM}No entiendo '{raw}'. Escribe 'ayuda' si necesitas una pista.{RESET}")


if __name__ == "__main__":
    main()
