import AppKit
let b = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:1024,pixelsHigh:1024,bitsPerSample:8,samplesPerPixel:3,hasAlpha:false,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep:b)
NSGradient(starting:NSColor(red:0.03,green:0.05,blue:0.16,alpha:1),ending:NSColor(red:0.08,green:0.28,blue:0.42,alpha:1))!.draw(in:NSRect(x:0,y:0,width:1024,height:1024),angle:60)
func draw(_ points:[CGPoint],_ color:NSColor){
 let p = NSBezierPath()
 p.lineJoinStyle = .round
 p.lineCapStyle = .round
 p.lineWidth = 82
 p.move(to:points[0])
 for x in points.dropFirst(){p.line(to:x)}
 color.setStroke();p.stroke()
}
draw([.init(x:215,y:624),.init(x:814,y:808),.init(x:630,y:210),.init(x:490,y:484),.init(x:215,y:624)],NSColor(red:0.29,green:0.97,blue:0.82,alpha:1))
draw([.init(x:220,y:210),.init(x:349,y:339)],.white)
try b.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"apps/ios/DevPilot/Assets.xcassets/AppIcon.appiconset/Icon.png"))
