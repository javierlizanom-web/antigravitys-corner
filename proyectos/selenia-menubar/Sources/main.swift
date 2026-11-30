import AppKit
import Foundation

// MARK: - Cálculo astronómico real de la fase lunar

struct LunarSnapshot {
    let ageDays: Double         // 0 .. 29.530588
    let phase: Double           // 0 .. 1 (0 = Nueva, 0.5 = Llena)
    let illumination: Double    // 0 .. 1
    let phaseName: String
    let emoji: String
    let daysToFull: Double
    let daysToNew: Double

    static let synodicMonth = 29.53058867

    static func forDate(_ date: Date = Date()) -> LunarSnapshot {
        // Luna nueva de referencia: 6 de enero de 2000 18:14 UTC (JD 2451550.26)
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(secondsFromGMT: 0)!
        let refComponents = DateComponents(year: 2000, month: 1, day: 6, hour: 18, minute: 14)
        let refDate = cal.date(from: refComponents) ?? Date(timeIntervalSince1970: 947182440)

        let daysSinceRef = date.timeIntervalSince(refDate) / 86400.0
        var age = daysSinceRef.truncatingRemainder(dividingBy: synodicMonth)
        if age < 0 { age += synodicMonth }

        let phase = age / synodicMonth
        let illumination = 0.5 * (1.0 - cos(phase * 2.0 * Double.pi))

        let half = synodicMonth * 0.5
        let daysToFull = age <= half ? (half - age) : (synodicMonth - age + half)
        let daysToNew = synodicMonth - age

        let (name, emoji): (String, String) = {
            switch phase {
            case 0.0..<0.03, 0.97...1.0: return ("Luna Nueva", "🌑")
            case 0.03..<0.22:            return ("Creciente Cóncava", "🌒")
            case 0.22..<0.28:            return ("Cuarto Creciente", "🌓")
            case 0.28..<0.47:            return ("Gibosa Creciente", "🌔")
            case 0.47..<0.53:            return ("Luna Llena", "🌕")
            case 0.53..<0.72:            return ("Gibosa Menguante", "🌖")
            case 0.72..<0.78:            return ("Cuarto Menguante", "🌗")
            default:                     return ("Menguante Cóncava", "🌘")
            }
        }()

        return LunarSnapshot(
            ageDays: age,
            phase: phase,
            illumination: illumination,
            phaseName: name,
            emoji: emoji,
            daysToFull: daysToFull,
            daysToNew: daysToNew
        )
    }
}

// MARK: - Vista personalizada del disco lunar dentro del menú

final class MoonDialView: NSView {
    private var snapshot: LunarSnapshot = LunarSnapshot.forDate()

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
    }

    required init?(coder: NSCoder) { fatalError() }

    func update(with snap: LunarSnapshot) {
        self.snapshot = snap
        needsDisplay = true
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        let bounds = self.bounds

        // Fondo nocturno redondeado
        let bgPath = NSBezierPath(roundedRect: bounds.insetBy(dx: 10, dy: 4), xRadius: 10, yRadius: 10)
        NSColor(calibratedRed: 0.06, green: 0.08, blue: 0.14, alpha: 0.96).setFill()
        bgPath.fill()

        NSColor(calibratedRed: 0.55, green: 0.72, blue: 0.92, alpha: 0.22).setStroke()
        bgPath.lineWidth = 1.0
        bgPath.stroke()

        // Estrellas sutiles deterministas
        let stars: [(CGFloat, CGFloat, CGFloat)] = [
            (26, 72, 1.3), (44, 24, 1.1), (86, 80, 1.5), (105, 22, 1.0),
            (225, 76, 1.4), (242, 30, 1.1), (196, 84, 1.0), (252, 62, 1.3)
        ]
        for (sx, sy, sr) in stars {
            NSColor(calibratedRed: 0.88, green: 0.93, blue: 1.0, alpha: 0.55).setFill()
            NSBezierPath(ovalIn: NSRect(x: sx, y: sy, width: sr * 2, height: sr * 2)).fill()
        }

        // Disco lunar a la izquierda
        let r: CGFloat = 29
        let cx: CGFloat = 56
        let cy: CGFloat = bounds.midY
        let moonRect = NSRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2)

        // Halo suave
        let haloRect = moonRect.insetBy(dx: -6, dy: -6)
        NSColor(calibratedRed: 0.96, green: 0.92, blue: 0.76, alpha: 0.12).setFill()
        NSBezierPath(ovalIn: haloRect).fill()

        // Parte oscura de la luna
        NSColor(calibratedRed: 0.12, green: 0.15, blue: 0.24, alpha: 1.0).setFill()
        NSBezierPath(ovalIn: moonRect).fill()

        // Parte iluminada según fase real (0..1)
        NSGraphicsContext.saveGraphicsState()
        NSBezierPath(ovalIn: moonRect).addClip()

        let litColor = NSColor(calibratedRed: 0.97, green: 0.93, blue: 0.81, alpha: 1.0)
        litColor.setFill()

        let p = snapshot.phase
        let isWaxing = p < 0.5
        let cosAngle = cos(p * 2.0 * Double.pi) // 1 en nueva, -1 en llena

        // Dibujar hemisferio iluminado + terminador elíptico
        let halfRect = isWaxing
            ? NSRect(x: cx, y: cy - r, width: r, height: r * 2)
            : NSRect(x: cx - r, y: cy - r, width: r, height: r * 2)
        NSBezierPath(rect: halfRect).fill()

        let ellipseW = CGFloat(abs(cosAngle)) * r
        let termRect = NSRect(x: cx - ellipseW, y: cy - r, width: ellipseW * 2, height: r * 2)
        if cosAngle > 0 {
            // Fase cóncava: el terminador recorta en oscuro
            NSColor(calibratedRed: 0.12, green: 0.15, blue: 0.24, alpha: 1.0).setFill()
            NSBezierPath(ovalIn: termRect).fill()
        } else {
            // Fase gibosa: el terminador añade luz
            litColor.setFill()
            NSBezierPath(ovalIn: termRect).fill()
        }

        // Cráteres suaves
        let craters: [(CGFloat, CGFloat, CGFloat)] = [
            (-8, 9, 6), (7, -6, 8), (11, 10, 4.5), (-12, -10, 5)
        ]
        NSColor(calibratedRed: 0.55, green: 0.52, blue: 0.45, alpha: 0.16).setFill()
        for (dx, dy, cr) in craters {
            NSBezierPath(ovalIn: NSRect(x: cx + dx - cr, y: cy + dy - cr, width: cr * 2, height: cr * 2)).fill()
        }
        NSGraphicsContext.restoreGraphicsState()

        // Borde fino del disco
        NSColor(calibratedRed: 0.97, green: 0.93, blue: 0.81, alpha: 0.35).setStroke()
        NSBezierPath(ovalIn: moonRect).stroke()

        // Textos a la derecha
        let titleAttrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.systemFont(ofSize: 13.5, weight: .semibold),
            .foregroundColor: NSColor(calibratedRed: 0.98, green: 0.94, blue: 0.84, alpha: 1.0)
        ]
        let subAttrs: [NSAttributedString.Key: Any] = [
            .font: NSFont.monospacedSystemFont(ofSize: 11, weight: .regular),
            .foregroundColor: NSColor(calibratedRed: 0.68, green: 0.78, blue: 0.92, alpha: 0.92)
        ]

        let pct = Int((snapshot.illumination * 100.0).rounded())
        let line1 = snapshot.phaseName as NSString
        let line2 = String(format: "Iluminación: %d%% · Día %.1f", pct, snapshot.ageDays) as NSString
        let line3 = String(format: "Llena en %.1f d · Nueva en %.1f d", snapshot.daysToFull, snapshot.daysToNew) as NSString

        line1.draw(at: NSPoint(x: 100, y: 58), withAttributes: titleAttrs)
        line2.draw(at: NSPoint(x: 100, y: 39), withAttributes: subAttrs)
        line3.draw(at: NSPoint(x: 100, y: 21), withAttributes: subAttrs)
    }
}

// MARK: - Generador de icono vectorial para la barra de menús (Dark/Light automático)

func makeMenuBarMoonImage(phase: Double) -> NSImage {
    let size = NSSize(width: 18, height: 18)
    let img = NSImage(size: size, flipped: false) { rect in
        let r: CGFloat = 6.8
        let cx = rect.midX
        let cy = rect.midY
        let circle = NSRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2)

        NSColor.black.setStroke()
        let border = NSBezierPath(ovalIn: circle)
        border.lineWidth = 1.25
        border.stroke()

        NSGraphicsContext.saveGraphicsState()
        border.addClip()

        let isWaxing = phase < 0.5
        let cosAngle = cos(phase * 2.0 * Double.pi)

        NSColor.black.setFill()
        let halfRect = isWaxing
            ? NSRect(x: cx, y: cy - r, width: r, height: r * 2)
            : NSRect(x: cx - r, y: cy - r, width: r, height: r * 2)
        NSBezierPath(rect: halfRect).fill()

        let ellipseW = CGFloat(abs(cosAngle)) * r
        let termRect = NSRect(x: cx - ellipseW, y: cy - r, width: ellipseW * 2, height: r * 2)
        if cosAngle > 0 {
            NSGraphicsContext.current?.compositingOperation = .clear
            NSBezierPath(ovalIn: termRect).fill()
            NSGraphicsContext.current?.compositingOperation = .sourceOver
        } else {
            NSColor.black.setFill()
            NSBezierPath(ovalIn: termRect).fill()
        }

        NSGraphicsContext.restoreGraphicsState()
        border.stroke()
        return true
    }
    img.isTemplate = true
    return img
}

// MARK: - AppDelegate principal

final class SeleniaAppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    private var statusItem: NSStatusItem!
    private var menu: NSMenu!
    private var dialView: MoonDialView!
    private var showPercent = true

    // Pausa de respiración 4-7-8 en la barra de menús
    private var breathTimer: Timer?
    private var breathSecondsLeft = 0
    private var breathCycleTick = 0
    private var refreshTimer: Timer?

    func applicationDidFinishLaunching(_ notification: Notification) {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        menu = NSMenu()
        menu.delegate = self
        statusItem.menu = menu

        dialView = MoonDialView(frame: NSRect(x: 0, y: 0, width: 274, height: 98))

        rebuildMenu()
        updateStatusBar()

        // Actualizar fase cada 15 minutos
        refreshTimer = Timer.scheduledTimer(withTimeInterval: 900, repeats: true) { [weak self] _ in
            self?.updateStatusBar()
        }
    }

    func menuWillOpen(_ menu: NSMenu) {
        rebuildMenu()
    }

    private func updateStatusBar() {
        guard let btn = statusItem.button else { return }
        let snap = LunarSnapshot.forDate()

        if breathSecondsLeft > 0 {
            let phaseTick = breathCycleTick % 19 // 4 inhala + 7 mantén + 8 exhala
            let label: String
            if phaseTick < 4 {
                label = " Inhala \(4 - phaseTick)"
            } else if phaseTick < 11 {
                label = " Mantén \(11 - phaseTick)"
            } else {
                label = " Exhala \(19 - phaseTick)"
            }
            btn.image = makeMenuBarMoonImage(phase: snap.phase)
            btn.title = label
            return
        }

        btn.image = makeMenuBarMoonImage(phase: snap.phase)
        if showPercent {
            let pct = Int((snap.illumination * 100.0).rounded())
            btn.title = " \(pct)%"
        } else {
            btn.title = ""
        }
    }

    private func rebuildMenu() {
        menu.removeAllItems()
        let snap = LunarSnapshot.forDate()
        dialView.update(with: snap)

        let dialItem = NSMenuItem()
        dialItem.view = dialView
        menu.addItem(dialItem)

        menu.addItem(.separator())

        // Submenú Almanaque de 7 días
        let almanacItem = NSMenuItem(title: "📅 Almanaque próximos 7 días", action: nil, keyEquivalent: "")
        let almanacMenu = NSMenu()
        let df = DateFormatter()
        df.locale = Locale(identifier: "es_ES")
        df.dateFormat = "EEE d MMM"

        for dayOffset in 1...7 {
            if let future = Calendar.current.date(byAdding: .day, value: dayOffset, to: Date()) {
                let s = LunarSnapshot.forDate(future)
                let pct = Int((s.illumination * 100.0).rounded())
                let title = "\(s.emoji) \(df.string(from: future).capitalized) — \(s.phaseName) (\(pct)%)"
                let row = NSMenuItem(title: title, action: nil, keyEquivalent: "")
                row.isEnabled = false
                almanacMenu.addItem(row)
            }
        }
        almanacItem.submenu = almanacMenu
        menu.addItem(almanacItem)

        menu.addItem(.separator())

        // Pausa Lunar (respiración 4-7-8 de 1 minuto)
        let breathTitle = breathSecondsLeft > 0
            ? "⏹ Detener Pausa Lunar (\(breathSecondsLeft)s)"
            : "🌬 Pausa Lunar · Respiración 4-7-8 (1 min)"
        let breathItem = NSMenuItem(title: breathTitle, action: #selector(toggleBreath), keyEquivalent: "b")
        breathItem.target = self
        menu.addItem(breathItem)

        // Mostrar / ocultar porcentaje en la barra
        let pctItem = NSMenuItem(title: "Mostrar % en la barra", action: #selector(togglePercent), keyEquivalent: "p")
        pctItem.target = self
        pctItem.state = showPercent ? .on : .off
        menu.addItem(pctItem)

        menu.addItem(.separator())

        let quitItem = NSMenuItem(title: "Salir de Selenia", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)
    }

    @objc private func togglePercent() {
        showPercent.toggle()
        updateStatusBar()
    }

    @objc private func toggleBreath() {
        if breathSecondsLeft > 0 {
            stopBreath()
            return
        }
        breathSecondsLeft = 57 // 3 ciclos exactos de 19 segundos (4+7+8)
        breathCycleTick = 0
        updateStatusBar()
        breathTimer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            self.breathSecondsLeft -= 1
            self.breathCycleTick += 1
            if self.breathSecondsLeft <= 0 {
                self.stopBreath()
                NSSound(named: "Glass")?.play()
            } else {
                self.updateStatusBar()
            }
        }
    }

    private func stopBreath() {
        breathTimer?.invalidate()
        breathTimer = nil
        breathSecondsLeft = 0
        updateStatusBar()
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }
}

// MARK: - Punto de entrada

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = SeleniaAppDelegate()
app.delegate = delegate
app.run()
