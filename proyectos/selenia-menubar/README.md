# 🌙 Selenia — Observatorio Lunar en la Barra de Menús (macOS)

Micro-app nativa para la barra superior de macOS escrita en **Swift puro (`AppKit` + `Foundation`)**, sin icono en el Dock y sin dependencias externas.

## Qué hace

- **Icono vectorial de la fase lunar real** en la barra de menús (Modo Claro / Oscuro automático con `isTemplate = true`), con opción de mostrar el porcentaje de iluminación.
- **Disco lunar interactivo** dibujado a mano dentro del menú con fase astronómica exacta, iluminación, edad del ciclo sinódico y cuenta atrás para la próxima Luna Llena y Luna Nueva.
- **Almanaque de los próximos 7 días** en español.
- **Pausa Lunar (Respiración 4-7-8)**: guía silenciosa de 3 ciclos directamente en la barra de menús (`Inhala 4 · Mantén 7 · Exhala 8`) con campanilla suave al terminar.

## Compilar y abrir

```bash
chmod +x build.sh
./build.sh && open Selenia.app
```
