import SwiftUI
import UserNotifications
import VisionKit

extension Notification.Name {
  static let pilotToken = Notification.Name("pilotToken")
  static let pilotJob = Notification.Name("pilotJob")
}
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    UNUserNotificationCenter.current().delegate = self
    return true
  }
  func application(
    _ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    NotificationCenter.default.post(
      name: .pilotToken, object: deviceToken.map { String(format: "%02x", $0) }.joined())
  }
  func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
  ) async {
    await MainActor.run {
      NotificationCenter.default.post(
        name: .pilotJob, object: response.notification.request.content.userInfo["id"])
    }
  }
}
@main struct DevPilotApp: App {
  @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
  @State private var app = Client()
  @Environment(\.scenePhase) var phase
  var body: some Scene {
    WindowGroup {
      Group {
        if app.unlocked {
          Dashboard()
        } else if app.credentials == nil {
          LinkView()
        } else {
          Button("Desbloquear DevPilot", systemImage: "lock.open") { Task { await app.unlock() } }
        }
      }
      .environment(app)
      .tint(Color.accent)
      .task { await app.unlock() }
      .task(id: app.unlocked && phase == .active) {
        if phase == .active && app.unlocked { await app.watch() }
      }
      .onChange(of: phase) { _, p in
        if p == .background && !app.demo {
          app.socket?.cancel()
          app.online = false
          app.unlocked = false
        }
      }
      .onReceive(NotificationCenter.default.publisher(for: .pilotToken)) { n in
        if let token = n.object as? String {
          app.token = token
          Task { await app.send("push", ["token": token]) }
        }
      }
      .onReceive(NotificationCenter.default.publisher(for: .pilotJob)) {
        app.detail = $0.object as? String
      }
      .alert(
        "DevPilot",
        isPresented: Binding(get: { app.error != nil }, set: { if !$0 { app.error = nil } })
      ) {
        Button("Aceptar") { app.error = nil }
      } message: {
        Text(app.error ?? "")
      }
      .overlay {
        if phase != .active {
          Color(uiColor: .systemBackground).ignoresSafeArea().overlay(
            Image(systemName: "paperplane.fill").font(.largeTitle).foregroundStyle(Color.accent))
        }
      }
    }
  }
}
extension Color {
  static let accent = Color(
    uiColor: UIColor { traits in
      traits.userInterfaceStyle == .dark
        ? UIColor(red: 0.31, green: 0.91, blue: 0.78, alpha: 1)
        : UIColor(red: 0.0, green: 0.41, blue: 0.39, alpha: 1)
    })
}
struct LinkView: View {
  @Environment(Client.self) var app
  @State private var url = ""
  @State private var code = ""
  @State private var busy = false
  @State private var scan = false
  @ScaledMetric var side = 84.0
  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 22) {
          Image(systemName: "paperplane.fill").font(.system(size: min(side, 94) * 0.46))
            .foregroundStyle(.mint).frame(width: min(side, 94), height: min(side, 94)).background(
              .linearGradient(
                colors: [.indigo, Color(red: 0.02, green: 0.14, blue: 0.21)],
                startPoint: .topTrailing, endPoint: .bottomLeading),
              in: RoundedRectangle(cornerRadius: 22)
            ).accessibilityHidden(true)
          VStack(alignment: .leading, spacing: 8) {
            Text("DevPilot").font(.largeTitle.bold())
            Text("Vincula tu iPhone o iPad para trabajar con tus proyectos desde una red privada.")
              .foregroundStyle(.secondary)
          }
          if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
            Button {
              scan = true
            } label: {
              Label("Escanear código QR", systemImage: "qrcode.viewfinder").frame(
                maxWidth: .infinity)
            }.buttonStyle(.borderedProminent).controlSize(.large)
          }
          VStack(alignment: .leading, spacing: 12) {
            Text("Conexión manual").font(.headline)
            TextField("https://servidor", text: $url).keyboardType(.URL).accessibilityLabel(
              "Servidor HTTPS")
            SecureField("Código de un solo uso", text: $code).textContentType(.oneTimeCode)
            Button {
              busy = true
              Task {
                await app.pair(url, code)
                busy = false
              }
            } label: {
              Text(busy ? "Vinculando…" : "Vincular dispositivo").frame(maxWidth: .infinity)
            }.buttonStyle(.borderedProminent).controlSize(.large).disabled(
              url.isEmpty || code.isEmpty || busy)
          }.textFieldStyle(.roundedBorder).textInputAutocapitalization(.never)
            .autocorrectionDisabled()
          Label(
            "Genera el código en el coordinador con scripts/pair.sh. Caduca en cinco minutos.",
            systemImage: "lock.shield"
          ).font(.footnote).foregroundStyle(.secondary)
        }.padding(24).frame(maxWidth: 560)
      }.scrollBounceBehavior(.basedOnSize).scrollDismissesKeyboard(.interactively)
        .sheet(isPresented: $scan) {
          NavigationStack {
            Scanner { value in
              scan = false
              if let c = try? JSONDecoder().decode(LinkCode.self, from: Data(value.utf8)) {
                url = c.url
                code = c.code
              } else {
                app.error = "QR no válido."
              }
            }.navigationTitle("Vincular").toolbar { Button("Cerrar") { scan = false } }
          }
        }
    }
  }
}
struct Scanner: UIViewControllerRepresentable {
  var found: (String) -> Void
  class Coordinator: NSObject, DataScannerViewControllerDelegate {
    let found: (String) -> Void
    init(_ found: @escaping (String) -> Void) { self.found = found }
    func dataScanner(
      _ scanner: DataScannerViewController, didAdd items: [RecognizedItem],
      allItems: [RecognizedItem]
    ) {
      for case .barcode(let b) in items {
        if let s = b.payloadStringValue {
          scanner.stopScanning()
          found(s)
          break
        }
      }
    }
  }
  func makeCoordinator() -> Coordinator { Coordinator(found) }
  func makeUIViewController(context: Context) -> DataScannerViewController {
    let scanner = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.qr])])
    scanner.delegate = context.coordinator
    Task { @MainActor in try? scanner.startScanning() }
    return scanner
  }
  func updateUIViewController(_ controller: DataScannerViewController, context: Context) {}
}
