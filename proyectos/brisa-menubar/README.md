# 🌊 Brisa — Sonido Ambiental Nativo en la Barra de Menús (macOS)

Un generador ultraligero de paisajes sonoros en tiempo real para la barra de menús de macOS, escrito en Swift puro (`AppKit` + `AVFoundation`) con **cero archivos MP3, cero bucles repetitivos y cero dependencias externas**.

Todo el sonido se sintetiza matemáticamente en directo mediante `AVAudioSourceNode`, ocupando apenas unos kilobytes de código:

- **🌧 Lluvia Nocturna** — Ruido rosa filtrado con ligeras ráfagas orgánicas.
- **🌊 Olas del Mar** — Ruido marrón filtrado con oleaje lento y espuma suave.
- **🌬 Viento de Bosque** — Brisa continua modulada con filtro pasa-bajos dinámico.
- **🔥 Chimenea Cálida** — Brasas profundas acompañadas de chispazos aleatorios suaves.
- **✨ Dron Estelar** — Acorde cálido suspendido (La2 + Mi3 + Si3) con respiración lenta.

## Características

- **Sin pestañas de navegador ni archivos pesados**: vive discretamente en la barra de menús (`≈` / `♫`) sin icono en el Dock.
- **Transiciones suaves**: rampas de volumen sin chasquidos al pausar o cambiar de escena.
- **Temporizador de apagado**: 15, 30 o 60 minutos con pausa automática.

## Cómo compilar y ejecutar

```bash
chmod +x build.sh
./build.sh
open Brisa.app
```
