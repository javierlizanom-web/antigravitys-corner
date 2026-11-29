import AppKit
import AVFoundation
import Foundation

// MARK: - Escenas sonoras procedurales (0 archivos de audio, 100% matemáticas)

enum Soundscape: String, CaseIterable {
    case rain = "Lluvia Nocturna"
    case waves = "Olas del Mar"
    case wind = "Viento de Bosque"
    case hearth = "Chimenea Cálida"
    case drone = "Dron Estelar"

    var emoji: String {
        switch self {
        case .rain: return "🌧"
        case .waves: return "🌊"
        case .wind: return "🌬"
        case .hearth: return "🔥"
        case .drone: return "✨"
        }
    }
}

enum VolumePreset: String, CaseIterable {
    case soft = "Suave (25%)"
    case medium = "Medio (50%)"
    case full = "Envolvente (80%)"

    var gain: Float {
        switch self {
        case .soft: return 0.25
        case .medium: return 0.50
        case .full: return 0.80
        }
    }
}

// MARK: - Motor de síntesis en tiempo real (AVAudioEngine)

final class AmbientAudioEngine: @unchecked Sendable {
    private let engine = AVAudioEngine()
    private var sourceNode: AVAudioSourceNode?
    private let lock = NSLock()

    private var activeScene: Soundscape = .rain
    private var targetGain: Float = 0.0
    private var currentGain: Float = 0.0
    private var isRunning = false

    // Estado interno del sintetizador (hilo de audio)
    private var rngState: UInt64 = 0x9E3779B97F4A7C15
    private var b0: Float = 0, b1: Float = 0, b2: Float = 0
    private var lp1: Float = 0, lp2: Float = 0
    private var brown: Float = 0
    private var phase: Double = 0
    private var phase2: Double = 0
    private var phase3: Double = 0
    private var lfoPhase: Double = 0
    private var crackleEnv: Float = 0

    init() {
        setupEngine()
    }

    private func nextWhite() -> Float {
        // xorshift64* rápido y determinista para el hilo de audio
        rngState ^= rngState >> 12
        rngState ^= rngState << 25
        rngState ^= rngState >> 27
        let val = rngState &* 2685821657736338717
        return Float(Int64(bitPattern: val)) / Float(Int64.max)
    }

    private func setupEngine() {
        let format = engine.outputNode.outputFormat(forBus: 0)
        let sampleRate = max(44100.0, format.sampleRate)

        let node = AVAudioSourceNode(format: format) { [weak self] _, _, frameCount, audioBufferList -> OSStatus in
            guard let self else { return noErr }
            let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)

            self.lock.lock()
            let scene = self.activeScene
            let goalGain = self.targetGain
            self.lock.unlock()

            let dt = 1.0 / sampleRate

            for frame in 0..<Int(frameCount) {
                // Rampa suave para evitar chasquidos al pausar o cambiar volumen
                self.currentGain += (goalGain - self.currentGain) * 0.0008
                self.lfoPhase += dt

                let sample: Float
                switch scene {
                case .rain:
                    // Ruido rosa filtrado (lluvia cálida constante)
                    let w = self.nextWhite()
                    self.b0 = 0.997 * self.b0 + w * 0.029
                    self.b1 = 0.985 * self.b1 + w * 0.032
                    self.b2 = 0.950 * self.b2 + w * 0.048
                    let pink = (self.b0 + self.b1 + self.b2 + w * 0.06) * 0.55
                    self.lp1 += (pink - self.lp1) * 0.16
                    let gust = Float(0.88 + 0.12 * sin(self.lfoPhase * 0.35))
                    sample = self.lp1 * gust * 0.95

                case .waves:
                    // Ruido marrón + oleaje lento de ~9 segundos
                    let w = self.nextWhite()
                    self.brown = max(-1, min(1, (self.brown + w * 0.035) * 0.996))
                    let swell = Float(0.28 + 0.72 * pow(0.5 + 0.5 * sin(self.lfoPhase * 0.68), 1.8))
                    let foam = (w * 0.06) * swell
                    self.lp1 += ((self.brown * 1.15 + foam) - self.lp1) * (0.04 + 0.10 * swell)
                    sample = self.lp1 * (0.45 + 0.55 * swell) * 0.9

                case .wind:
                    // Viento suave modulado con filtro pasa-bajos variable
                    let w = self.nextWhite()
                    let mod = Float(0.5 + 0.5 * sin(self.lfoPhase * 0.28) * cos(self.lfoPhase * 0.13))
                    let cutoff = 0.02 + 0.075 * mod
                    self.lp1 += (w * 0.45 - self.lp1) * cutoff
                    self.lp2 += (self.lp1 - self.lp2) * cutoff
                    sample = self.lp2 * (0.7 + 0.7 * mod) * 1.4

                case .hearth:
                    // Brasas profundas + chispazos suaves aleatorios
                    let w = self.nextWhite()
                    self.brown = max(-1, min(1, (self.brown + w * 0.03) * 0.997))
                    if abs(w) > 0.9982 {
                        self.crackleEnv = 0.55
                    }
                    self.crackleEnv *= 0.992
                    let crackle = w * self.crackleEnv * 0.65
                    sample = (self.brown * 0.75 + crackle) * 0.85

                case .drone:
                    // Acorde cálido A2 + E3 + B3 con respiración lenta
                    self.phase += 2.0 * .pi * 110.0 * dt
                    self.phase2 += 2.0 * .pi * 164.81 * dt
                    self.phase3 += 2.0 * .pi * 246.94 * dt
                    let breath = Float(0.75 + 0.25 * sin(self.lfoPhase * 0.22))
                    let s1 = Float(sin(self.phase)) * 0.38
                    let s2 = Float(sin(self.phase2)) * 0.24
                    let s3 = Float(sin(self.phase3)) * 0.14 * breath
                    sample = (s1 + s2 + s3) * 0.55
                }

                let out = max(-0.95, min(0.95, sample * self.currentGain))
                for buf in abl {
                    let ptr = buf.mData?.assumingMemoryBound(to: Float.self)
                    ptr?[frame] = out
                }
            }
            return noErr
        }

        sourceNode = node
        engine.attach(node)
        engine.connect(node, to: engine.mainMixerNode, format: format)
    }

    func start(scene: Soundscape, gain: Float) {
        lock.lock()
        activeScene = scene
        targetGain = gain
        lock.unlock()

        if !isRunning {
            do {
                try engine.start()
                isRunning = true
            } catch {
                NSLog("Brisa: no se pudo iniciar AVAudioEngine: \(error)")
            }
        }
    }

    func update(scene: Soundscape, gain: Float, playing: Bool) {
        lock.lock()
        activeScene = scene
        targetGain = playing ? gain : 0.0
        lock.unlock()

        if playing && !isRunning {
            start(scene: scene, gain: gain)
        }
    }

    func stop() {
        lock.lock()
        targetGain = 0.0
        lock.unlock()
        if isRunning {
            engine.stop()
            isRunning = false
        }
    }
}

// MARK: - App de Barra de Menús

final class BrisaAppDelegate: NSObject, NSApplicationDelegate {
    private let audio = AmbientAudioEngine()
    private var statusItem: NSStatusItem!
    private var scene: Soundscape = .rain
    private var volume: VolumePreset = .medium
    private var isPlaying = false

    private var sleepMinutesRemaining = 0
    private var sleepTimer: Timer?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        updateIcon()
        rebuildMenu()
    }

    private func updateIcon() {
        statusItem.button?.title = isPlaying ? "♫" : "≈"
        statusItem.button?.toolTip = isPlaying
            ? "Brisa · Reproduciendo \(scene.rawValue)"
            : "Brisa · En pausa"
    }

    private func rebuildMenu() {
        let menu = NSMenu()

        let header = NSMenuItem(title: "Brisa · Sonido Ambiental Nativo", action: nil, keyEquivalent: "")
        header.isEnabled = false
        menu.addItem(header)

        let playItem = NSMenuItem(
            title: isPlaying ? "⏸ Pausar sonido" : "▶ Reproducir \(scene.rawValue)",
            action: #selector(togglePlay),
            keyEquivalent: " "
        )
        playItem.target = self
        menu.addItem(playItem)

        menu.addItem(.separator())

        let sceneHeader = NSMenuItem(title: "Paisaje sonoro", action: nil, keyEquivalent: "")
        sceneHeader.isEnabled = false
        menu.addItem(sceneHeader)

        for sc in Soundscape.allCases {
            let item = NSMenuItem(title: "\(sc.emoji)  \(sc.rawValue)", action: #selector(selectScene(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = sc
            item.state = (sc == scene) ? .on : .off
            menu.addItem(item)
        }

        menu.addItem(.separator())

        let volMenu = NSMenu()
        for v in VolumePreset.allCases {
            let item = NSMenuItem(title: v.rawValue, action: #selector(selectVolume(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = v
            item.state = (v == volume) ? .on : .off
            volMenu.addItem(item)
        }
        let volRoot = NSMenuItem(title: "Volumen", action: nil, keyEquivalent: "")
        volRoot.submenu = volMenu
        menu.addItem(volRoot)

        // Apagado automático suave
        if sleepMinutesRemaining > 0 {
            let cancelSleep = NSMenuItem(
                title: "⏱ Apagado en \(sleepMinutesRemaining) min (Cancelar)",
                action: #selector(cancelSleepTimer),
                keyEquivalent: ""
            )
            cancelSleep.target = self
            menu.addItem(cancelSleep)
        } else {
            let sleepMenu = NSMenu()
            for mins in [15, 30, 60] {
                let item = NSMenuItem(title: "\(mins) minutos", action: #selector(startSleepTimer(_:)), keyEquivalent: "")
                item.target = self
                item.tag = mins
                sleepMenu.addItem(item)
            }
            let sleepRoot = NSMenuItem(title: "Temporizador de apagado", action: nil, keyEquivalent: "")
            sleepRoot.submenu = sleepMenu
            menu.addItem(sleepRoot)
        }

        menu.addItem(.separator())

        let quitItem = NSMenuItem(title: "Salir de Brisa", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)

        statusItem.menu = menu
    }

    @objc private func togglePlay() {
        isPlaying.toggle()
        audio.update(scene: scene, gain: volume.gain, playing: isPlaying)
        updateIcon()
        rebuildMenu()
    }

    @objc private func selectScene(_ sender: NSMenuItem) {
        guard let sc = sender.representedObject as? Soundscape else { return }
        scene = sc
        isPlaying = true
        audio.update(scene: scene, gain: volume.gain, playing: true)
        updateIcon()
        rebuildMenu()
    }

    @objc private func selectVolume(_ sender: NSMenuItem) {
        guard let v = sender.representedObject as? VolumePreset else { return }
        volume = v
        audio.update(scene: scene, gain: volume.gain, playing: isPlaying)
        rebuildMenu()
    }

    @objc private func startSleepTimer(_ sender: NSMenuItem) {
        sleepTimer?.invalidate()
        sleepMinutesRemaining = sender.tag
        if !isPlaying {
            isPlaying = true
            audio.update(scene: scene, gain: volume.gain, playing: true)
            updateIcon()
        }
        rebuildMenu()

        sleepTimer = Timer.scheduledTimer(withTimeInterval: 60.0, repeats: true) { [weak self] _ in
            guard let self else { return }
            self.sleepMinutesRemaining -= 1
            if self.sleepMinutesRemaining <= 0 {
                self.sleepTimer?.invalidate()
                self.sleepTimer = nil
                self.isPlaying = false
                self.audio.update(scene: self.scene, gain: 0, playing: false)
                self.updateIcon()
            }
            self.rebuildMenu()
        }
        if let sleepTimer {
            RunLoop.main.add(sleepTimer, forMode: .common)
        }
    }

    @objc private func cancelSleepTimer() {
        sleepTimer?.invalidate()
        sleepTimer = nil
        sleepMinutesRemaining = 0
        rebuildMenu()
    }

    @objc private func quitApp() {
        audio.stop()
        NSApp.terminate(nil)
    }
}

// MARK: - Arranque

let app = NSApplication.shared
let delegate = BrisaAppDelegate()
app.delegate = delegate
app.run()
