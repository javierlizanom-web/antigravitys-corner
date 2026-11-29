# 🐈 Mochi — Gato de Barra de Menús para macOS

Un pequeño gatito pixelado que vive directamente en tu barra de menús de macOS, escrito en Swift puro (AppKit), sin dependencias externas, sin icono en el Dock y adaptado automáticamente al **Modo Claro y Modo Oscuro**.

## Qué hace Mochi

- **Pasea según tu CPU**: su paso se acelera suavemente cuando el ordenador está trabajando duro y camina despacio cuando todo está en calma (también puedes mostrar el porcentaje junto a él).
- **Modo Siesta (`zZ`)**: se acurruca a dormir la siesta en tu barra superior.
- **Acariciar a Mochi (`♥`)**: dale mimos desde el menú para verle sacar un corazón flotante y llevar la cuenta de caricias.
- **Temporizador suave (15 / 25 min)**: cuenta atrás discreta junto a Mochi con campanilla suave y corazón al terminar.

## Cómo compilar y ejecutar

Solo necesitas las *Command Line Tools* de macOS (`swiftc`). Desde esta carpeta:

```bash
chmod +x build.sh
./build.sh
open Mochi.app
```

Aparecerá al instante en la barra de menús superior, listo para acompañarte mientras trabajas.
