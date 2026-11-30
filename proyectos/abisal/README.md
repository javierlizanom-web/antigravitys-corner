# 🤿 ABISAL — Expedición a la Fosa de Vésper

Videojuego indie de exploración submarina en HTML5 Canvas y Web Audio API (100% offline, sin dependencias ni servidores).

Pilota el batiscafo **Nautilus-IV** desde el buque nodriza *Aurora* en la superficie (`0 m`) hasta el *Santuario Abisal* (`2.400 m`), iluminando una fosa en oscuridad dinámica con tu foco halógeno, bengalas arrojadizas y pulsos de sonar activo.

## Características principales

- **4 biomas verticales**: *Zona Crepuscular* (0–520 m), *Bosque de Medusas* (520–1.120 m), *Fosa Hidrotermal* (1.120–1.780 m) y *Santuario Abisal* (1.780–2.400 m).
- **Iluminación dinámica abisal**: máscara offscreen con foco orientable (`L`), haz volumétrico, bengalas (`F`), chimeneas volcánicas y fauna bioluminiscente.
- **Sonar activo (`Espacio`)**: onda acústica con eco de caverna, marcadores de radar sobre minerales/ruinas y brújula direccional hacia el siguiente monolito sin descubrir.
- **Progresión y autoguardado (`localStorage`)**: 6 sistemas mejorables en el *Buque Aurora* (Casco de Titanio, Foco, Propulsores, Tanques O₂/Batería, Bodega y Sonar), **Códice Abisal** con 9 registros, **Bitácora de Radio** consultable y fotografía submarina (`P`).
- **Audio submarino 100% procedural**: hidrófono dependiente de la profundidad, eco de sonar, propulsores, crujidos de casco por presión extrema, radio y canto del Leviatán en las profundidades.

## Arquitectura modular

- `index.html` — HUD del submarino, pantalla de título y modales de Taller y Códice.
- `styles.css` — Estética de instrumentación submarina y modales.
- `audio.js` — Sintetizador Web Audio API sin archivos externos.
- `world.js` — Generador determinista de la fosa, biomas, minerales, fauna, monolitos y catálogo de mejoras.
- `game.js` — Motor de física hidrodinámica, iluminación dinámica, minimapa batimétrico, narrativa y bucle de juego.

## Controles

| Tecla | Acción |
| :--- | :--- |
| `WASD` / Flechas | Pilotar el batiscafo |
| `Shift` | Impulso Turbo (consume más batería) |
| `Espacio` | Pulso de sonar activo |
| `E` o clic izquierdo | Escáner científico y extracción de minerales |
| `F` | Lanzar bengala luminosa |
| `L` | Encender / apagar foco halógeno |
| `B` | Abrir taller del *Buque Aurora* (en superficie) |
| `C` | Abrir Códice Abisal y Bitácora de Radio |
| `P` | Guardar fotografía PNG de la inmersión |
