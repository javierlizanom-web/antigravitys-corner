import AppKit
import Foundation

// MARK: - Modelos de configuración

enum AmbientMode: String, CaseIterable {
    case fireflies = "Luciérnagas de Bosque"
    case sakura = "Pétalos de Cerezo"
    case spores = "Esporas Gravedad Cero"
    case lanterns = "Linternas Flotantes"
    case meteors = "Estrellas Fugaces"

    var symbol: String {
        switch self {
        case .fireflies: return "✦"
        case .sakura: return "❀"
        case .spores: return "◌"
        case .lanterns: return "🏮"
        case .meteors: return "☄"
        }
    }
}

enum DensityLevel: String, CaseIterable {
    case subtle = "Sutil (modo calma)"
    case normal = "Normal"
    case lush = "Mágico"

    var factor: Double {
        switch self {
        case .subtle: return 0.55
        case .normal: return 1.0
        case .lush: return 1.75
        }
    }
}

enum CursorBehavior: String, CaseIterable {
    case curious = "Curiosas (se acercan)"
    case shy = "Tímidas (se apartan)"
    case ignore = "Independientes"
}

final class AppSettings {
    var mode: AmbientMode = .fireflies
    var density: DensityLevel = .normal
    var cursorBehavior: CursorBehavior = .shy
    var isPaused: Bool = false
}

// MARK: - Partículas

struct Particle {
    var x: CGFloat
    var y: CGFloat
    var vx: CGFloat
    var vy: CGFloat
    var size: CGFloat
    var phase: CGFloat
    var phaseSpeed: CGFloat
    var angle: CGFloat
    var spin: CGFloat
    var hueVariant: Int
    var alpha: CGFloat
    var life: CGFloat
    var maxLife: CGFloat
}

// MARK: - Vista transparente de partículas

final class AmbientOverlayView: NSView {
    private let settings: AppSettings
    private var particles: [Particle] = []
    private var lastMode: AmbientMode?
    private var lastDensity: DensityLevel?
    private var time: CGFloat = 0

    init(frame frameRect: NSRect, settings: AppSettings) {
        self.settings = settings
        super.init(frame: frameRect)
        wantsLayer = true
        layer?.backgroundColor = NSColor.clear.cgColor
        rebuildParticles()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override var isOpaque: Bool { false }

    private func targetCount() -> Int {
        let base: Double
        switch settings.mode {
        case .fireflies: base = 28
        case .sakura: base = 30
        case .spores: base = 36
        case .lanterns: base = 14
        case .meteors: base = 6
        }
        return max(3, Int((base * settings.density.factor).rounded()))
    }

    func rebuildParticles() {
        lastMode = settings.mode
        lastDensity = settings.density
        particles.removeAll(keepingCapacity: true)
        let count = targetCount()
        for _ in 0..<count {
            particles.append(makeParticle(randomPosition: true))
        }
        needsDisplay = true
    }

    private func makeParticle(randomPosition: Bool) -> Particle {
        let w = max(bounds.width, 800)
        let h = max(bounds.height, 600)

        switch settings.mode {
        case .fireflies:
            return Particle(
                x: CGFloat.random(in: 0...w),
                y: CGFloat.random(in: 0...h),
                vx: CGFloat.random(in: -0.35...0.35),
                vy: CGFloat.random(in: -0.35...0.35),
                size: CGFloat.random(in: 3.0...6.2),
                phase: CGFloat.random(in: 0...(2 * .pi)),
                phaseSpeed: CGFloat.random(in: 0.015...0.038),
                angle: CGFloat.random(in: 0...(2 * .pi)),
                spin: CGFloat.random(in: -0.02...0.02),
                hueVariant: Int.random(in: 0...2),
                alpha: 1,
                life: 0,
                maxLife: 1
            )

        case .sakura:
            let startX = randomPosition ? CGFloat.random(in: 0...w) : CGFloat.random(in: -80...(w + 40))
            let startY = randomPosition ? CGFloat.random(in: 0...h) : h + CGFloat.random(in: 10...90)
            return Particle(
                x: startX,
                y: startY,
                vx: CGFloat.random(in: 0.45...1.15),
                vy: CGFloat.random(in: -1.15 ... -0.45),
                size: CGFloat.random(in: 5.5...10.5),
                phase: CGFloat.random(in: 0...(2 * .pi)),
                phaseSpeed: CGFloat.random(in: 0.02...0.05),
                angle: CGFloat.random(in: 0...(2 * .pi)),
                spin: CGFloat.random(in: -0.045...0.045),
                hueVariant: Int.random(in: 0...2),
                alpha: CGFloat.random(in: 0.65...0.92),
                life: 0,
                maxLife: 1
            )

        case .spores:
            let startX = CGFloat.random(in: 0...w)
            let startY = randomPosition ? CGFloat.random(in: 0...h) : CGFloat.random(in: -40 ... -5)
            return Particle(
                x: startX,
                y: startY,
                vx: CGFloat.random(in: -0.25...0.25),
                vy: CGFloat.random(in: 0.25...0.75),
                size: CGFloat.random(in: 2.5...5.8),
                phase: CGFloat.random(in: 0...(2 * .pi)),
                phaseSpeed: CGFloat.random(in: 0.015...0.035),
                angle: 0,
                spin: 0,
                hueVariant: Int.random(in: 0...2),
                alpha: CGFloat.random(in: 0.55...0.95),
                life: 0,
                maxLife: 1
            )

        case .lanterns:
            let startX = CGFloat.random(in: 40...max(60, w - 40))
            let startY = randomPosition ? CGFloat.random(in: 0...h) : CGFloat.random(in: -70 ... -20)
            return Particle(
                x: startX,
                y: startY,
                vx: CGFloat.random(in: -0.18...0.18),
                vy: CGFloat.random(in: 0.35...0.78),
                size: CGFloat.random(in: 11.0...17.5),
                phase: CGFloat.random(in: 0...(2 * .pi)),
                phaseSpeed: CGFloat.random(in: 0.02...0.045),
                angle: CGFloat.random(in: -0.08...0.08),
                spin: 0,
                hueVariant: Int.random(in: 0...2),
                alpha: CGFloat.random(in: 0.78...0.95),
                life: 0,
                maxLife: 1
            )

        case .meteors:
            let delay = randomPosition ? CGFloat.random(in: 0...240) : CGFloat.random(in: 80...280)
            return Particle(
                x: CGFloat.random(in: (w * 0.15)...(w * 1.05)),
                y: CGFloat.random(in: (h * 0.55)...(h * 1.02)),
                vx: CGFloat.random(in: -11.5 ... -6.5),
                vy: CGFloat.random(in: -6.5 ... -3.2),
                size: CGFloat.random(in: 1.6...2.8),
                phase: 0,
                phaseSpeed: 0,
                angle: 0,
                spin: 0,
                hueVariant: Int.random(in: 0...1),
                alpha: 1,
                life: -delay,
                maxLife: CGFloat.random(in: 32...58)
            )
        }
    }

    func step(globalMouseLocation: NSPoint) {
        if lastMode != settings.mode || lastDensity != settings.density {
            rebuildParticles()
        }
        guard !settings.isPaused else { return }

        time += 0.016
        let w = bounds.width
        let h = bounds.height
        guard w > 0, h > 0 else { return }

        // Convertir la posición global del ratón a coordenadas locales de esta pantalla
        let localMouse: NSPoint?
        if let win = self.window {
            let winPoint = win.convertPoint(fromScreen: globalMouseLocation)
            localMouse = convert(winPoint, from: nil)
        } else {
            localMouse = nil
        }

        for i in particles.indices {
            var p = particles[i]
            p.phase += p.phaseSpeed

            switch settings.mode {
            case .fireflies:
                p.angle += p.spin + sin(time * 0.7 + p.phase) * 0.012
                p.vx += cos(p.angle) * 0.025
                p.vy += sin(p.angle) * 0.025
                applyCursorForce(to: &p, mouse: localMouse, radius: 145, strength: 0.24)
                p.vx *= 0.965
                p.vy *= 0.965
                p.x += p.vx
                p.y += p.vy
                wrap(&p, w: w, h: h, margin: 24)

            case .sakura:
                let breeze = sin(time * 0.8 + p.phase) * 0.045
                p.vx += breeze
                p.vx = max(-0.4, min(1.8, p.vx))
                applyCursorForce(to: &p, mouse: localMouse, radius: 130, strength: 0.35)
                p.x += p.vx
                p.y += p.vy
                p.angle += p.spin
                if p.y < -30 || p.x > w + 40 {
                    p = makeParticle(randomPosition: false)
                }

            case .spores:
                p.vx += sin(time * 0.9 + p.phase) * 0.015
                p.vx *= 0.98
                applyCursorForce(to: &p, mouse: localMouse, radius: 150, strength: 0.22)
                p.x += p.vx
                p.y += p.vy
                if p.y > h + 30 {
                    p = makeParticle(randomPosition: false)
                }
                if p.x < -25 { p.x = w + 25 }
                if p.x > w + 25 { p.x = -25 }

            case .lanterns:
                p.vx += sin(time * 0.55 + p.phase) * 0.012
                p.vx *= 0.985
                applyCursorForce(to: &p, mouse: localMouse, radius: 165, strength: 0.16)
                p.x += p.vx
                p.y += p.vy
                p.angle = sin(time * 0.8 + p.phase) * 0.09
                if p.y > h + 50 {
                    p = makeParticle(randomPosition: false)
                }
                if p.x < -40 { p.x = w + 40 }
                if p.x > w + 40 { p.x = -40 }

            case .meteors:
                p.life += 1
                if p.life > 0 {
                    p.x += p.vx
                    p.y += p.vy
                    if p.life >= p.maxLife || p.x < -120 || p.y < -120 {
                        p = makeParticle(randomPosition: false)
                    }
                }
            }

            particles[i] = p
        }

        needsDisplay = true
    }

    private func applyCursorForce(to p: inout Particle, mouse: NSPoint?, radius: CGFloat, strength: CGFloat) {
        guard settings.cursorBehavior != .ignore, let m = mouse else { return }
        let dx = p.x - m.x
        let dy = p.y - m.y
        let dist = hypot(dx, dy)
        guard dist > 1 && dist < radius else { return }
        let push = (1 - dist / radius) * strength
        let dir: CGFloat = (settings.cursorBehavior == .shy) ? 1.0 : -0.45
        p.vx += (dx / dist) * push * dir
        p.vy += (dy / dist) * push * dir
    }

    private func wrap(_ p: inout Particle, w: CGFloat, h: CGFloat, margin: CGFloat) {
        if p.x < -margin { p.x = w + margin }
        if p.x > w + margin { p.x = -margin }
        if p.y < -margin { p.y = h + margin }
        if p.y > h + margin { p.y = -margin }
    }

    override func draw(_ dirtyRect: NSRect) {
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }
        ctx.clear(dirtyRect)

        switch settings.mode {
        case .fireflies:
            drawFireflies(in: ctx)
        case .sakura:
            drawSakura(in: ctx)
        case .spores:
            drawSpores(in: ctx)
        case .lanterns:
            drawLanterns(in: ctx)
        case .meteors:
            drawMeteors(in: ctx)
        }
    }

    private func drawGlowCircle(in ctx: CGContext, x: CGFloat, y: CGFloat, radius: CGFloat, coreColor: NSColor, haloColor: NSColor) {
        let colors = [coreColor.cgColor, haloColor.cgColor, NSColor.clear.cgColor] as CFArray
        let locations: [CGFloat] = [0.0, 0.35, 1.0]
        guard let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: locations) else { return }
        let center = CGPoint(x: x, y: y)
        ctx.drawRadialGradient(grad, startCenter: center, startRadius: 0, endCenter: center, endRadius: radius, options: [])
    }

    private func drawFireflies(in ctx: CGContext) {
        for p in particles {
            let pulse = 0.32 + 0.68 * (0.5 + 0.5 * sin(p.phase))
            let core: NSColor
            let halo: NSColor
            switch p.hueVariant {
            case 0:
                core = NSColor(calibratedRed: 1.0, green: 0.95, blue: 0.68, alpha: 0.95 * pulse)
                halo = NSColor(calibratedRed: 1.0, green: 0.78, blue: 0.28, alpha: 0.36 * pulse)
            case 1:
                core = NSColor(calibratedRed: 0.88, green: 1.0, blue: 0.68, alpha: 0.90 * pulse)
                halo = NSColor(calibratedRed: 0.62, green: 0.92, blue: 0.38, alpha: 0.30 * pulse)
            default:
                core = NSColor(calibratedRed: 1.0, green: 0.88, blue: 0.52, alpha: 0.92 * pulse)
                halo = NSColor(calibratedRed: 0.98, green: 0.64, blue: 0.22, alpha: 0.34 * pulse)
            }
            drawGlowCircle(in: ctx, x: p.x, y: p.y, radius: p.size * 3.8, coreColor: core, haloColor: halo)
        }
    }

    private func drawSpores(in ctx: CGContext) {
        for p in particles {
            let pulse = 0.45 + 0.55 * (0.5 + 0.5 * sin(p.phase))
            let core: NSColor
            let halo: NSColor
            switch p.hueVariant {
            case 0:
                core = NSColor(calibratedRed: 0.68, green: 0.98, blue: 0.92, alpha: 0.90 * pulse)
                halo = NSColor(calibratedRed: 0.32, green: 0.86, blue: 0.82, alpha: 0.32 * pulse)
            case 1:
                core = NSColor(calibratedRed: 0.78, green: 0.86, blue: 1.0, alpha: 0.85 * pulse)
                halo = NSColor(calibratedRed: 0.46, green: 0.62, blue: 0.98, alpha: 0.28 * pulse)
            default:
                core = NSColor(calibratedRed: 0.92, green: 0.82, blue: 1.0, alpha: 0.85 * pulse)
                halo = NSColor(calibratedRed: 0.68, green: 0.48, blue: 0.94, alpha: 0.28 * pulse)
            }
            drawGlowCircle(in: ctx, x: p.x, y: p.y, radius: p.size * 3.6, coreColor: core, haloColor: halo)
        }
    }

    private func drawSakura(in ctx: CGContext) {
        for p in particles {
            ctx.saveGState()
            ctx.translateBy(x: p.x, y: p.y)
            ctx.rotate(by: p.angle)
            let flutter = 0.45 + 0.55 * abs(cos(p.phase))
            ctx.scaleBy(x: 1.0, y: flutter)

            let color: NSColor
            switch p.hueVariant {
            case 0: color = NSColor(calibratedRed: 0.99, green: 0.76, blue: 0.83, alpha: p.alpha)
            case 1: color = NSColor(calibratedRed: 0.97, green: 0.66, blue: 0.76, alpha: p.alpha)
            default: color = NSColor(calibratedRed: 1.0, green: 0.86, blue: 0.90, alpha: p.alpha)
            }

            let r = p.size
            let path = CGMutablePath()
            path.move(to: CGPoint(x: 0, y: -r))
            path.addQuadCurve(to: CGPoint(x: r * 0.72, y: 0), control: CGPoint(x: r * 0.85, y: -r * 0.55))
            path.addQuadCurve(to: CGPoint(x: 0, y: r * 0.9), control: CGPoint(x: r * 0.5, y: r * 0.75))
            path.addQuadCurve(to: CGPoint(x: -r * 0.72, y: 0), control: CGPoint(x: -r * 0.5, y: r * 0.75))
            path.addQuadCurve(to: CGPoint(x: 0, y: -r), control: CGPoint(x: -r * 0.85, y: -r * 0.55))
            path.closeSubpath()

            ctx.setFillColor(color.cgColor)
            ctx.addPath(path)
            ctx.fillPath()
            ctx.restoreGState()
        }
    }

    private func drawLanterns(in ctx: CGContext) {
        for p in particles {
            let flicker = 0.86 + 0.14 * sin(p.phase * 2.1)
            let w = p.size * 0.78
            let h = p.size * 1.18

            // Halo cálido exterior
            let haloCore = NSColor(calibratedRed: 1.0, green: 0.78, blue: 0.36, alpha: 0.32 * flicker * p.alpha)
            let haloMid = NSColor(calibratedRed: 0.98, green: 0.52, blue: 0.18, alpha: 0.12 * flicker * p.alpha)
            drawGlowCircle(in: ctx, x: p.x, y: p.y, radius: p.size * 2.8, coreColor: haloCore, haloColor: haloMid)

            ctx.saveGState()
            ctx.translateBy(x: p.x, y: p.y)
            ctx.rotate(by: p.angle)

            // Cuerpo de papel de arroz de la linterna
            let bodyColor: NSColor
            switch p.hueVariant {
            case 0: bodyColor = NSColor(calibratedRed: 1.0, green: 0.72, blue: 0.32, alpha: 0.88 * p.alpha)
            case 1: bodyColor = NSColor(calibratedRed: 0.99, green: 0.56, blue: 0.28, alpha: 0.86 * p.alpha)
            default: bodyColor = NSColor(calibratedRed: 1.0, green: 0.82, blue: 0.44, alpha: 0.88 * p.alpha)
            }

            let rect = CGRect(x: -w / 2, y: -h / 2, width: w, height: h)
            let path = CGPath(roundedRect: rect, cornerWidth: w * 0.36, cornerHeight: w * 0.36, transform: nil)
            ctx.setFillColor(bodyColor.cgColor)
            ctx.addPath(path)
            ctx.fillPath()

            // Brillo interior de la llama
            let flame = NSColor(calibratedRed: 1.0, green: 0.96, blue: 0.78, alpha: 0.85 * flicker * p.alpha)
            ctx.setFillColor(flame.cgColor)
            ctx.fillEllipse(in: CGRect(x: -w * 0.24, y: -h * 0.34, width: w * 0.48, height: h * 0.44))

            // Base de madera fina
            ctx.setFillColor(NSColor(calibratedRed: 0.36, green: 0.22, blue: 0.12, alpha: 0.85 * p.alpha).cgColor)
            ctx.fill(CGRect(x: -w * 0.36, y: -h * 0.52, width: w * 0.72, height: 2.0))
            ctx.restoreGState()
        }
    }

    private func drawMeteors(in ctx: CGContext) {
        for p in particles where p.life > 0 {
            let progress = p.life / p.maxLife
            let fade = sin(progress * .pi)
            let tailLength: CGFloat = 11.0
            let tailX = p.x - p.vx * tailLength
            let tailY = p.y - p.vy * tailLength

            let headColor = p.hueVariant == 0
                ? NSColor(calibratedRed: 1.0, green: 0.97, blue: 0.88, alpha: 0.92 * fade)
                : NSColor(calibratedRed: 0.78, green: 0.93, blue: 1.0, alpha: 0.90 * fade)

            ctx.saveGState()
            ctx.setLineCap(.round)
            ctx.setLineWidth(p.size)
            ctx.setStrokeColor(headColor.withAlphaComponent(0.55 * fade).cgColor)
            ctx.beginPath()
            ctx.move(to: CGPoint(x: tailX, y: tailY))
            ctx.addLine(to: CGPoint(x: p.x, y: p.y))
            ctx.strokePath()

            drawGlowCircle(
                in: ctx,
                x: p.x,
                y: p.y,
                radius: p.size * 4.5,
                coreColor: headColor,
                haloColor: headColor.withAlphaComponent(0.28 * fade)
            )
            ctx.restoreGState()
        }
    }
}

// MARK: - Controlador principal (Menu Bar + Ventanas Overlay)

final class LumenAppDelegate: NSObject, NSApplicationDelegate {
    private let settings = AppSettings()
    private var statusItem: NSStatusItem!
    private var overlayWindows: [NSWindow] = []
    private var overlayViews: [AmbientOverlayView] = []
    private var timer: Timer?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        setupMenuBar()
        setupOverlayWindows()
        startAnimationLoop()

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(screensChanged),
            name: NSApplication.didChangeScreenParametersNotification,
            object: nil
        )
    }

    private func setupMenuBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        updateStatusIcon()
        rebuildMenu()
    }

    private func updateStatusIcon() {
        statusItem.button?.title = settings.isPaused ? "✧" : settings.mode.symbol
        statusItem.button?.toolTip = "Lumen — \(settings.mode.rawValue)"
    }

    private func rebuildMenu() {
        let menu = NSMenu()

        let header = NSMenuItem(title: "Lumen · Ambiente de Escritorio", action: nil, keyEquivalent: "")
        header.isEnabled = false
        menu.addItem(header)
        menu.addItem(.separator())

        // Modos
        let modeHeader = NSMenuItem(title: "Escena", action: nil, keyEquivalent: "")
        modeHeader.isEnabled = false
        menu.addItem(modeHeader)

        for mode in AmbientMode.allCases {
            let item = NSMenuItem(title: "\(mode.symbol)  \(mode.rawValue)", action: #selector(selectMode(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = mode
            item.state = (mode == settings.mode) ? .on : .off
            menu.addItem(item)
        }

        menu.addItem(.separator())

        // Densidad
        let densityMenu = NSMenu()
        for level in DensityLevel.allCases {
            let item = NSMenuItem(title: level.rawValue, action: #selector(selectDensity(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = level
            item.state = (level == settings.density) ? .on : .off
            densityMenu.addItem(item)
        }
        let densityRoot = NSMenuItem(title: "Densidad", action: nil, keyEquivalent: "")
        densityRoot.submenu = densityMenu
        menu.addItem(densityRoot)

        // Interacción con el cursor
        let cursorMenu = NSMenu()
        for behavior in CursorBehavior.allCases {
            let item = NSMenuItem(title: behavior.rawValue, action: #selector(selectCursor(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = behavior
            item.state = (behavior == settings.cursorBehavior) ? .on : .off
            cursorMenu.addItem(item)
        }
        let cursorRoot = NSMenuItem(title: "Reacción al cursor", action: nil, keyEquivalent: "")
        cursorRoot.submenu = cursorMenu
        menu.addItem(cursorRoot)

        menu.addItem(.separator())

        let pauseTitle = settings.isPaused ? "Reanudar" : "Pausar"
        let pauseItem = NSMenuItem(title: pauseTitle, action: #selector(togglePause), keyEquivalent: "p")
        pauseItem.target = self
        menu.addItem(pauseItem)

        let quitItem = NSMenuItem(title: "Salir de Lumen", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)

        statusItem.menu = menu
    }

    private func setupOverlayWindows() {
        overlayWindows.forEach { $0.close() }
        overlayWindows.removeAll()
        overlayViews.removeAll()

        for screen in NSScreen.screens {
            let win = NSWindow(
                contentRect: screen.frame,
                styleMask: .borderless,
                backing: .buffered,
                defer: false,
                screen: screen
            )
            win.isOpaque = false
            win.backgroundColor = .clear
            win.hasShadow = false
            win.ignoresMouseEvents = true
            win.level = .floating
            win.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenAuxiliary]

            let view = AmbientOverlayView(frame: NSRect(origin: .zero, size: screen.frame.size), settings: settings)
            win.contentView = view
            win.orderFrontRegardless()

            overlayWindows.append(win)
            overlayViews.append(view)
        }
    }

    private func startAnimationLoop() {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 1.0 / 60.0, repeats: true) { [weak self] _ in
            guard let self else { return }
            let mouse = NSEvent.mouseLocation
            for view in self.overlayViews {
                view.step(globalMouseLocation: mouse)
            }
        }
        if let timer {
            RunLoop.main.add(timer, forMode: .common)
        }
    }

    @objc private func screensChanged() {
        setupOverlayWindows()
    }

    @objc private func selectMode(_ sender: NSMenuItem) {
        guard let mode = sender.representedObject as? AmbientMode else { return }
        settings.mode = mode
        settings.isPaused = false
        overlayViews.forEach { $0.rebuildParticles() }
        updateStatusIcon()
        rebuildMenu()
    }

    @objc private func selectDensity(_ sender: NSMenuItem) {
        guard let level = sender.representedObject as? DensityLevel else { return }
        settings.density = level
        overlayViews.forEach { $0.rebuildParticles() }
        rebuildMenu()
    }

    @objc private func selectCursor(_ sender: NSMenuItem) {
        guard let behavior = sender.representedObject as? CursorBehavior else { return }
        settings.cursorBehavior = behavior
        rebuildMenu()
    }

    @objc private func togglePause() {
        settings.isPaused.toggle()
        updateStatusIcon()
        rebuildMenu()
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }
}

// MARK: - Arranque

let app = NSApplication.shared
let delegate = LumenAppDelegate()
app.delegate = delegate
app.run()
