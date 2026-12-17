// Draws the Chrome Web Store small promo tile (440x280) for Arrow Search.
// Usage: swift tools/render-promo.swift icon.svg out.png, then drop the alpha channel:
//   ffmpeg -i out.png -pix_fmt rgb24 docs/screenshots/promo-small-440x280.png
import AppKit

let args = CommandLine.arguments
let W = 440, H = 280
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H, bitsPerSample: 8,
                           samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                           colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
rep.size = NSSize(width: W, height: H)
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

func color(_ hex: Int, _ a: CGFloat = 1) -> NSColor {
  NSColor(srgbRed: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255,
          blue: CGFloat(hex & 255) / 255, alpha: a)
}
// AppKit's origin is bottom-left; work top-down.
func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> NSRect {
  NSRect(x: x, y: CGFloat(H) - y - h, width: w, height: h)
}

// Background
color(0xf6f8fc).setFill()
NSRect(x: 0, y: 0, width: W, height: H).fill()

// Icon
let icon = NSImage(contentsOfFile: args[1])!
icon.draw(in: rect(36, 52, 120, 120))

// Title and tagline
func text(_ s: String, _ font: NSFont, _ c: NSColor, _ x: CGFloat, _ y: CGFloat) {
  let a = NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: c])
  a.draw(at: NSPoint(x: x, y: CGFloat(H) - y - a.size().height))
}
text("Arrow Search", NSFont.systemFont(ofSize: 34, weight: .bold), color(0x1f1f1f), 176, 66)
text("Browse search results", NSFont.systemFont(ofSize: 16, weight: .medium), color(0x474747), 178, 112)
text("with the arrow keys", NSFont.systemFont(ofSize: 16, weight: .medium), color(0x474747), 178, 134)

// Key caps along the bottom, like the hint bar
let keys = ["↑", "↓", "←", "→"]
let cap: CGFloat = 44, gap: CGFloat = 12
var x = (CGFloat(W) - CGFloat(keys.count) * cap - CGFloat(keys.count - 1) * gap) / 2
for k in keys {
  let r = rect(x, 200, cap, cap)
  let p = NSBezierPath(roundedRect: r, xRadius: 10, yRadius: 10)
  color(0xffffff).setFill(); p.fill()
  color(0xdadce0).setStroke(); p.lineWidth = 1.5; p.stroke()
  let a = NSAttributedString(string: k, attributes: [
    .font: NSFont.systemFont(ofSize: 20, weight: .semibold), .foregroundColor: color(0x0b57d0)])
  let s = a.size()
  a.draw(at: NSPoint(x: r.midX - s.width / 2, y: r.midY - s.height / 2))
  x += cap + gap
}

NSGraphicsContext.restoreGraphicsState()
// Written with an alpha channel, which the store doesn't accept: see the usage above
let png = rep.representation(using: .png, properties: [:])!
try! png.write(to: URL(fileURLWithPath: args[2]))
