import LocalAuthentication
import Security
import SwiftUI
import UserNotifications

struct Project: Codable, Identifiable {
  var name: String
  var branch: String?, head: String?, repo: String?, dirty: Bool?, tech: [String]?,
    modified: Double?
  var id: String { name }
}
struct Window: Codable {
  var usedPercent: Double
  var windowDurationMins: Int?
  var resetsAt: Double?
}
struct Limits: Codable { var primary: Window?, secondary: Window? }
struct Account: Codable {
  var authenticated: Bool
  var enabled: Bool
  var plan: String?, models: [String]?, limits: Limits?
}
struct Inventory: Codable {
  var projects: [Project]
  var codex: Account?, claude: Account?, versions: [String]?
}
struct Machine: Codable, Identifiable {
  var name: String
  var info: Inventory
  var at: Double
  var online: Bool
  var id: String { name }
  var label: String { name == "mac" ? "Mac" : "Cloud" }
}
struct Job: Codable, Identifiable {
  var id: String, project: String, provider: String, op: String, mode: String, status: String,
    text: String
  var host: String?, model: String?, reason: String?, updated: Double?
  var active: Bool { ["queued", "checking", "running", "waiting"].contains(status) }
}
struct Event: Codable, Identifiable {
  var seq: Int, task: String, kind: String, body: String, key: String
  var id: Int { seq }
}
struct Device: Codable, Identifiable { var id: String, expires: Double }
struct Snapshot: Codable {
  var hosts: [Machine] = [], tasks: [Job] = [], events: [Event] = [], devices: [Device] = []
  var device: String?, more: Bool?, apns: Bool?
}
struct Credentials: Codable { var url: String, key: String }
struct LinkCode: Codable { var url: String, code: String }
enum Vault {
  static var query: [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "DevPilot.v1",
      kSecAttrAccount as String: "phone",
    ]
  }
  static func read() -> Credentials? {
    var item: CFTypeRef?
    var q = query
    q[kSecReturnData as String] = true
    guard SecItemCopyMatching(q as CFDictionary, &item) == errSecSuccess, let d = item as? Data
    else { return nil }
    return try? JSONDecoder().decode(Credentials.self, from: d)
  }
  static func save(_ c: Credentials?) throws {
    SecItemDelete(query as CFDictionary)
    guard let c else { return }
    var q = query
    q[kSecValueData as String] = try JSONEncoder().encode(c)
    q[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    guard SecItemAdd(q as CFDictionary, nil) == errSecSuccess else {
      throw URLError(.cannotCreateFile)
    }
  }
}
final class NoRedirect: NSObject, URLSessionTaskDelegate {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
    completionHandler: @escaping (URLRequest?) -> Void
  ) { completionHandler(nil) }
}
@Observable @MainActor final class Client {
  var credentials = Vault.read()
  var state = Snapshot()
  var online = false
  var unlocked = false
  var demo = false
  var error: String?
  var detail: String?
  var token: String?
  var drafts = [String: String]()
  var selectedTab = 0
  var socket: URLSessionWebSocketTask?
  private let session = URLSession(
    configuration: .ephemeral, delegate: NoRedirect(), delegateQueue: nil)
  private var loading = false
  private var reload = false
  private var cacheTask: Task<Void, Never>?
  var cache: URL { URL.cachesDirectory.appending(path: "dashboard.json") }
  var projects: [Project] {
    var seen = Set<String>()
    return state.hosts.sorted { $0.name > $1.name }.flatMap(\.info.projects).filter {
      seen.insert($0.id).inserted
    }.sorted { ($0.modified ?? 0) > ($1.modified ?? 0) }
  }
  var active: [Job] { state.tasks.filter(\.active) }
  var models: [String] { state.hosts.first(where: { $0.online })?.info.codex?.models ?? [] }
  func unlock() async {
    #if DEBUG
      #if targetEnvironment(simulator)
        if ProcessInfo.processInfo.arguments.contains("--reset-loopback-test"),
          credentials?.url.hasPrefix("http://127.0.0.1:") == true
        {
          disconnect()
          return
        }
      #endif
      if ProcessInfo.processInfo.arguments.contains("--demo") {
        demo = true
        unlocked = true
        state = Samples.data
        return
      }
    #endif
    guard credentials != nil else { return }
    if await confirm() {
      if let bytes = try? Data(contentsOf: cache),
        let data = try? JSONDecoder().decode(Saved.self, from: bytes)
      {
        state = data.state
        drafts = data.drafts
      }
      unlocked = true
    }
  }
  func confirm() async -> Bool {
    do {
      return try await LAContext().evaluatePolicy(
        .deviceOwnerAuthentication, localizedReason: "Autorizar acceso a DevPilot")
    } catch { return false }
  }
  struct Saved: Codable, Sendable { let state: Snapshot, drafts: [String: String] }
  func persist() {
    guard !demo, unlocked else { return }
    cacheTask?.cancel()
    let value = Saved(state: state, drafts: drafts)
    let url = cache
    cacheTask = Task.detached(priority: .utility) {
      try? await Task.sleep(for: .milliseconds(350))
      guard !Task.isCancelled, let d = try? JSONEncoder().encode(value), !Task.isCancelled else {
        return
      }
      try? d.write(to: url, options: [.atomic, .completeFileProtection])
    }
  }
  func request(_ path: String, body: [String: Any]? = nil, cred: Credentials? = nil) async throws
    -> Data
  {
    guard !demo, let c = cred ?? credentials, let url = URL(string: c.url + "/v1/" + path) else {
      throw URLError(.badURL)
    }
    var req = URLRequest(url: url, timeoutInterval: 25)
    if !c.key.isEmpty { req.setValue("Bearer " + c.key, forHTTPHeaderField: "Authorization") }
    if let body {
      req.httpMethod = "POST"
      req.setValue("application/json", forHTTPHeaderField: "Content-Type")
      req.httpBody = try JSONSerialization.data(withJSONObject: body)
    }
    let (data, response) = try await session.data(for: req)
    guard (response as? HTTPURLResponse)?.statusCode == 200 else {
      throw URLError(.userAuthenticationRequired)
    }
    return data
  }
  static func valid(_ raw: String) -> Bool {
    guard let u = URLComponents(string: raw), u.user == nil, u.password == nil, u.query == nil,
      u.fragment == nil, u.path.isEmpty, let host = u.host, !host.isEmpty
    else { return false }
    #if DEBUG
      if u.scheme == "http" && host == "127.0.0.1" { return true }
    #endif
    return u.scheme == "https"
  }
  func pair(_ url: String, _ code: String) async {
    do {
      guard Self.valid(url) else { throw URLError(.badURL) }
      let data = try await request(
        "pair", body: ["code": code], cred: Credentials(url: url, key: ""))
      struct Key: Decodable { let key: String }
      let c = Credentials(url: url, key: try JSONDecoder().decode(Key.self, from: data).key)
      try Vault.save(c)
      credentials = c
      unlocked = true
    } catch {
      self.error = "Comprueba la dirección HTTPS, la red privada y la vigencia del código."
    }
  }
  func disconnect() {
    socket?.cancel()
    cacheTask?.cancel()
    online = false
    unlocked = false
    credentials = nil
    try? Vault.save(nil)
    try? FileManager.default.removeItem(at: cache)
    drafts = [:]
    state = Snapshot()
    detail = nil
  }
  func sync() async throws {
    if loading {
      reload = true
      return
    }
    loading = true
    defer { loading = false }
    let key = credentials?.key
    repeat {
      reload = false
      let cursor = state.events.last?.seq ?? 0
      let data = try await request("state?after=\(cursor)")
      var snap = try await Task.detached { try JSONDecoder().decode(Snapshot.self, from: data) }
        .value
      guard credentials?.key == key, !Task.isCancelled else { return }
      snap.events = Array((state.events + snap.events).suffix(12000))
      state = snap
      online = true
      persist()
    } while state.more == true || reload
  }
  func watch() async {
    guard let c = credentials, !demo, unlocked else { return }
    var seconds = 1
    while !Task.isCancelled && credentials?.key == c.key {
      guard
        let url = URL(
          string: c.url.replacingOccurrences(of: "http", with: "ws", options: .anchored)
            + "/v1/watch")
      else { return }
      var req = URLRequest(url: url)
      req.setValue("Bearer " + c.key, forHTTPHeaderField: "Authorization")
      let ws = session.webSocketTask(with: req)
      socket = ws
      ws.resume()
      do {
        try await sync()
        if let token { _ = try await request("push", body: ["token": token]) }
        while !Task.isCancelled {
          _ = try await ws.receive()
          try await sync()
          seconds = 1
        }
      } catch {
        ws.cancel()
        if Task.isCancelled { return }
        online = false
        try? await Task.sleep(for: .seconds(seconds))
        seconds = min(seconds * 2, 60)
      }
    }
  }
  @discardableResult func send(_ path: String, _ body: [String: Any], sensitive: Bool = false) async
    -> Bool
  {
    if demo {
      error = "Vista de muestra. Las acciones están desactivadas."
      return false
    }
    if sensitive { guard await confirm() else { return false } }
    do {
      _ = try await request(path, body: body)
      try await sync()
      return true
    } catch {
      self.error =
        "Sin confirmación del servidor. Revisa Actividad y la vinculación antes de reintentar."
      return false
    }
  }
  func submit(_ body: [String: Any], sensitive: Bool = true) async -> Bool {
    if await send("jobs", body, sensitive: sensitive) {
      detail = body["id"] as? String
      return true
    }
    return false
  }
  func job(
    _ name: String, _ op: String, mode: String = "auto", provider: String = "codex",
    arg: String = "", text: String = "", native: String? = nil
  ) {
    var j: [String: Any] = [
      "id": UUID().uuidString, "project": name, "op": op, "mode": mode, "provider": provider,
      "arg": arg, "text": text,
    ]
    if let native { j["native"] = native }
    Task {
      await submit(
        j,
        sensitive: ![
          "sessions", "history", "files", "read", "log", "diff", "status", "issues", "runs",
          "checks", "schemes", "repos", "releases", "simulators",
        ].contains(op))
    }
  }
}
#if DEBUG
  enum Samples {
    static var data: Snapshot {
      let p = [
        Project(name: "Orbit", branch: "main", dirty: true, tech: ["Package.swift"]),
        Project(name: "Northwind", branch: "feature/maps", dirty: false),
        Project(name: "Fieldnotes", branch: "main", dirty: false),
      ]
      let a = Account(
        authenticated: true, enabled: true, plan: "Ejemplo",
        limits: Limits(
          primary: Window(usedPercent: 32, windowDurationMins: 300),
          secondary: Window(usedPercent: 58, windowDurationMins: 10080)))
      return Snapshot(
        hosts: [
          Machine(
            name: "mac", info: Inventory(projects: p, codex: a, claude: a),
            at: Date.now.timeIntervalSince1970 * 1000, online: true)
        ],
        tasks: [
          Job(
            id: "sample", project: "Orbit", provider: "codex", op: "prompt", mode: "mac",
            status: "waiting", text: "Revisa los tests de navegación", host: "mac")
        ],
        events: [
          Event(
            seq: 1, task: "sample", kind: "prompt", body: "Revisa los tests de navegación", key: ""),
          Event(
            seq: 2, task: "sample", kind: "text",
            body:
              "Voy a comprobar el flujo de navegación y el estado de la sesión al volver del segundo plano.",
            key: ""),
          Event(
            seq: 3, task: "sample", kind: "approval", body: "swift test --filter NavigationTests",
            key: "demo"),
        ])
    }
  }
#endif
extension Job {
  var displayStatus: String {
    [
      "waiting": "Requiere atención", "running": "En curso", "queued": "En cola",
      "checking": "Verificando", "cancelled": "Cancelada", "failed": "Error",
      "lost": "Revisar proceso", "completed": "Completada", "expired": "Caducada",
    ][status] ?? status
  }
}
