import AppKit
import Foundation

// MARK: - Arte pixelado de Mochi (18x14, modo plantilla Dark/Light automático)

enum MochiArt {
    // 4 fotogramas de trote suave
    static let walkFrames: [[String]] = [
        [
            ".................. ",
            "............#..#..",
            "...........######.",
            "...........##.###.",
            ".##........######.",
            "..#...###########.",
            "..###############.",
            "...#############..",
            "...############...",
            "....##.....##.....",
            "....#.......##....",
            "...##........#....",
            "..................",
            ".................."
        ],
        [
            "..................",
            "............#..#..",
            "...........######.",
            "...........##.###.",
            "..##.......######.",
            "...#..###########.",
            "..###############.",
            "...#############..",
            "...############...",
            ".....##...##......",
            ".....##...##......",
            "......#...#.......",
            "..................",
            ".................."
        ],
        [
            "..................",
            "............#..#..",
            "...........######.",
            "...........##.###.",
            "...#.......######.",
            "..##..###########.",
            "..###############.",
            "...#############..",
            "...############...",
            "....##.....##.....",
            "...##.......#.....",
            "...#........##....",
            "..................",
            ".................."
        ],
        [
            "..................",
            "............#..#..",
            "...........######.",
            "...........##.###.",
            "..#........######.",
            "..#...###########.",
            "..###############.",
            "...#############..",
            "...############...",
            ".....##...##......",
            "....##.....##.....",
            "....#.......#.....",
            "..................",
            ".................."
        ]
    ]

    // 2 fotogramas de siesta (respirando + zZ)
    static let sleepFrames: [[String]] = [
        [
            ".............###..",
            "...............#..",
            "..............#...",
            ".............###..",
            "..................",
            "....#..#..........",
            "...######.........",
            "..########.###....",
            "..############....",
            "..#############...",
            "..############....",
            "...##########.....",
            "..................",
            ".................."
        ],
        [
            "..................",
            "...........###....",
            ".............#....",
            "............#.....",
            "...........###....",
            "....#..#..........",
            "...######.........",
            "..########.###....",
            "..#############...",
            "..##############..",
            "..#############...",
            "...###########....",
            "..................",
            ".................."
        ]
    ]

    // 2 fotogramas feliz / acariciado (corazón flotando)
    static let happyFrames: [[String]] = [
        [
            ".....#.#..........",
            "....#####.........",
            ".....###..........",
            "......#...........",
            "...........#..#...",
            "..........######..",
            ".##.......######..",
            "..#..###########..",
            "..##############..",
            "...############...",
            "....##.....##.....",
            "....##.....##.....",
            "..................",
            ".................."
        ],
        [
            "..................",
            ".....#.#..........",
            "....#####.........",
            ".....###..........",
            "......#....#..#...",
            "..........######..",
            "..##......######..",
            "...#.###########..",
            "..##############..",
            "...############...",
            "....##.....##.....",
            "....##.....##.....",
            "..................",
            ".................."
        ]
    ]

    static func renderImage(from grid: [String], scale: CGFloat = 1.25) -> NSImage {
        let rows = grid.count
        let cols = grid.map { $0.count }.max() ?? 18
        let size = NSSize(width: CGFloat(cols) * scale, height: CGFloat(rows) * scale)
        let image = NSImage(size: size, flipped: true) { _ in
            NSColor.black.setFill()
            for (r, line) in grid.enumerated() {
                for (c, ch) in line.enumerated() where ch == "#" {
                    let rect = NSRect(
                        x: CGFloat(c) * scale,
                        y: CGFloat(r) * scale,
                        width: scale,
                        height: scale
                    )
                    rect.fill()
                }
            }
            return true
        }
        image.isTemplate = true
        return image
    }
}

// MARK: - Modos y Delegado de la App

enum MochiMood: String, CaseIterable {
    case cpuWalk = "Pasear según la CPU"
    case calmWalk = "Paseo tranquilo"
    case nap = "Modo Siesta (zZ)"
}

final class MochiAppDelegate: NSObject, NSApplicationDelegate {
    private var statusItem: NSStatusItem!
    private var mood: MochiMood = .cpuWalk
    private var walkImages: [NSImage] = []
    private var sleepImages: [NSImage] = []
    private var happyImages: [NSImage] = []

    private var frameIndex = 0
    private var happyTicksRemaining = 0
    private var totalPets = 0
    private var animTimer: Timer?
    private var currentInterval: TimeInterval = 0.22

    // Temporizador suave de descanso (Pomodoro opcional)
    private var countdownSeconds = 0
    private var countdownTimer: Timer?
    private var showLoadText = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)

        walkImages = MochiArt.walkFrames.map { MochiArt.renderImage(from: $0) }
        sleepImages = MochiArt.sleepFrames.map { MochiArt.renderImage(from: $0) }
        happyImages = MochiArt.happyFrames.map { MochiArt.renderImage(from: $0) }

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.button?.imagePosition = .imageLeading
        statusItem.button?.image = walkImages.first
        statusItem.button?.toolTip = "Mochi · Compañero de barra de menús"

        rebuildMenu()
        scheduleAnimation(interval: 0.22)
    }

    private func normalizedLoad() -> Double {
        var loads: [Double] = [0, 0, 0]
        guard getloadavg(&loads, 3) > 0 else { return 0.2 }
        let cores = max(1, ProcessInfo.processInfo.processorCount)
        return min(1.0, max(0.0, loads[0] / Double(cores)))
    }

    private func desiredInterval() -> TimeInterval {
        if happyTicksRemaining > 0 { return 0.28 }
        switch mood {
        case .nap:
            return 0.65
        case .calmWalk:
            return 0.26
        case .cpuWalk:
            let load = normalizedLoad()
            // Entre 0.30s (reposo) y 0.08s (CPU muy ocupada)
            return max(0.08, 0.30 - load * 0.22)
        }
    }

    private func scheduleAnimation(interval: TimeInterval) {
        animTimer?.invalidate()
        currentInterval = interval
        animTimer = Timer.scheduledTimer(withTimeInterval: interval, repeats: true) { [weak self] _ in
            self?.tick()
        }
        if let animTimer {
            RunLoop.main.add(animTimer, forMode: .common)
        }
    }

    private func tick() {
        frameIndex += 1

        if happyTicksRemaining > 0 {
            happyTicksRemaining -= 1
            statusItem.button?.image = happyImages[frameIndex % happyImages.count]
        } else {
            switch mood {
            case .nap:
                statusItem.button?.image = sleepImages[frameIndex % sleepImages.count]
            case .calmWalk, .cpuWalk:
                statusItem.button?.image = walkImages[frameIndex % walkImages.count]
            }
        }

        updateStatusTitle()

        // Ajustar velocidad si cambió mucho la carga de CPU o el modo
        let next = desiredInterval()
        if abs(next - currentInterval) > 0.03 {
            scheduleAnimation(interval: next)
        }
    }

    private func updateStatusTitle() {
        if countdownSeconds > 0 {
            let m = countdownSeconds / 60
            let s = countdownSeconds % 60
            statusItem.button?.title = String(format: " %02d:%02d", m, s)
        } else if showLoadText {
            let pct = Int((normalizedLoad() * 100).rounded())
            statusItem.button?.title = " \(pct)%"
        } else {
            statusItem.button?.title = ""
        }
    }

    private func rebuildMenu() {
        let menu = NSMenu()

        let titleItem = NSMenuItem(title: "Mochi · Gato de Barra de Menús", action: nil, keyEquivalent: "")
        titleItem.isEnabled = false
        menu.addItem(titleItem)

        let petItem = NSMenuItem(
            title: "♥ Acariciar a Mochi (\(totalPets))",
            action: #selector(petMochi),
            keyEquivalent: ""
        )
        petItem.target = self
        menu.addItem(petItem)

        menu.addItem(.separator())

        let moodHeader = NSMenuItem(title: "Ritmo", action: nil, keyEquivalent: "")
        moodHeader.isEnabled = false
        menu.addItem(moodHeader)

        for m in MochiMood.allCases {
            let item = NSMenuItem(title: m.rawValue, action: #selector(selectMood(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = m
            item.state = (m == mood) ? .on : .off
            menu.addItem(item)
        }

        let loadItem = NSMenuItem(title: "Mostrar carga de CPU (%)", action: #selector(toggleLoadText), keyEquivalent: "")
        loadItem.target = self
        loadItem.state = showLoadText ? .on : .off
        menu.addItem(loadItem)

        menu.addItem(.separator())

        // Temporizador de foco / descanso
        if countdownSeconds > 0 {
            let stopTimer = NSMenuItem(title: "Detener temporizador", action: #selector(stopCountdown), keyEquivalent: "")
            stopTimer.target = self
            menu.addItem(stopTimer)
        } else {
            let t15 = NSMenuItem(title: "⏱ Temporizador suave · 15 min", action: #selector(start15), keyEquivalent: "")
            t15.target = self
            menu.addItem(t15)

            let t25 = NSMenuItem(title: "⏱ Temporizador suave · 25 min", action: #selector(start25), keyEquivalent: "")
            t25.target = self
            menu.addItem(t25)
        }

        menu.addItem(.separator())

        let quitItem = NSMenuItem(title: "Salir de Mochi", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)

        statusItem.menu = menu
    }

    @objc private func petMochi() {
        totalPets += 1
        happyTicksRemaining = 12
        NSSound(named: NSSound.Name("Pop"))?.play()
        rebuildMenu()
        tick()
    }

    @objc private func selectMood(_ sender: NSMenuItem) {
        guard let selected = sender.representedObject as? MochiMood else { return }
        mood = selected
        rebuildMenu()
        scheduleAnimation(interval: desiredInterval())
    }

    @objc private func toggleLoadText() {
        showLoadText.toggle()
        updateStatusTitle()
        rebuildMenu()
    }

    @objc private func start15() { startCountdown(minutes: 15) }
    @objc private func start25() { startCountdown(minutes: 25) }

    private func startCountdown(minutes: Int) {
        countdownTimer?.invalidate()
        countdownSeconds = minutes * 60
        updateStatusTitle()
        rebuildMenu()

        countdownTimer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            guard let self else { return }
            self.countdownSeconds -= 1
            if self.countdownSeconds <= 0 {
                self.countdownTimer?.invalidate()
                self.countdownTimer = nil
                self.countdownSeconds = 0
                self.happyTicksRemaining = 18
                NSSound(named: NSSound.Name("Glass"))?.play()
                self.rebuildMenu()
            }
            self.updateStatusTitle()
        }
        if let countdownTimer {
            RunLoop.main.add(countdownTimer, forMode: .common)
        }
    }

    @objc private func stopCountdown() {
        countdownTimer?.invalidate()
        countdownTimer = nil
        countdownSeconds = 0
        updateStatusTitle()
        rebuildMenu()
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }
}

// MARK: - Arranque

let app = NSApplication.shared
let delegate = MochiAppDelegate()
app.delegate = delegate
app.run()
