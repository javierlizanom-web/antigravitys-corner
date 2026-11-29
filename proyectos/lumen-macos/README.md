# ✦ Lumen para macOS

Un pequeño overlay ambiental nativo para la barra de menús de macOS escrito en Swift puro (AppKit + CoreGraphics), sin dependencias externas ni icono en el Dock.

En lugar de nieve clásica, **Lumen** llena tu escritorio de cinco atmósferas tranquilas y completamente *click-through* (puedes hacer clic y trabajar a través de ellas sin que molesten):

- **✦ Luciérnagas de Bosque** — Pequeños puntos de luz cálida que parpadean con ritmo orgánico y merodean despacio por la pantalla.
- **❀ Pétalos de Cerezo (Sakura)** — Pétalos rosados que planean en diagonal impulsados por una brisa suave.
- **◌ Esporas Gravedad Cero** — Esporas bioluminiscentes en tonos cian y lavanda flotando lentamente hacia arriba.
- **🏮 Linternas Flotantes** — Farolillos cálidos de papel de arroz con llama parpadeante ascendiendo suavemente por el escritorio.
- **☄ Estrellas Fugaces** — Destellos fugaces discretos cruzando la parte superior del escritorio.

## Características

- **100% nativo en Swift**: un único archivo fuente ([`Sources/main.swift`](./Sources/main.swift)), sin dependencias ni frameworks de terceros.
- **Vive en la barra de menús**: no ocupa sitio en el Dock (`LSUIElement = true`).
- **Click-through total**: las partículas flotan sobre todos tus escritorios (*Spaces*) y monitores sin interceptar nunca el ratón ni el teclado.
- **Reacción al cursor**: elige si las partículas son **tímidas** (se apartan suavemente de tu puntero), **curiosas** (se acercan) o **independientes**.
- **Control de densidad**: *Sutil (modo calma)*, *Normal* o *Mágico*, más atajo para pausar o salir desde el menú.

## Cómo compilar y ejecutar

Necesitas tener las *Command Line Tools* de macOS (`swiftc`). Desde esta carpeta:

```bash
chmod +x build.sh
./build.sh
open Lumen.app
```

Verás aparecer el icono **`✦`** en tu barra de menús superior. Desde ahí puedes cambiar de escena, ajustar la densidad, pausar o salir cuando quieras.
