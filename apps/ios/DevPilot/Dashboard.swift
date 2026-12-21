import SwiftUI
import UserNotifications

struct Dashboard: View {
  @Environment(Client.self) var app
  var body: some View {
    @Bindable var app = app
    TabView(selection: $app.selectedTab) {
      NavigationStack { Home() }.tabItem { Label("Inicio", systemImage: "paperplane") }.tag(0)
      NavigationStack { Projects() }.tabItem { Label("Proyectos", systemImage: "folder") }.tag(1)
      NavigationStack { Activity() }.tabItem {
        Label("Actividad", systemImage: "waveform.path.ecg")
      }.badge(app.active.filter { $0.status == "waiting" }.count).tag(2)
      NavigationStack { Usage() }.tabItem {
        Label("Uso", systemImage: "gauge.with.dots.needle.67percent")
      }.tag(3)
      NavigationStack { Settings() }.tabItem { Label("Ajustes", systemImage: "gearshape") }.tag(4)
    }
    .overlay(alignment: .bottom) {
      if !app.online && !app.demo {
        Text("Sin conexión · Últimos datos guardados").font(.caption.bold()).padding(6).background(
          .regularMaterial, in: Capsule()
        ).padding(.bottom, 78).allowsHitTesting(false)
      }
    }
    .sheet(isPresented: Binding(get: { app.detail != nil }, set: { if !$0 { app.detail = nil } })) {
      NavigationStack { if let id = app.detail { Conversation(id: id).id(id) } }.environment(app)
    }
  }
}
struct Home: View {
  @Environment(Client.self) var app
  @Environment(\.dynamicTypeSize) var size
  var body: some View {
    List {
      Section {
        VStack(alignment: .leading, spacing: 18) {
          HStack {
            if !size.isAccessibilitySize {
              Image(systemName: "point.3.connected.trianglepath.dotted")
            }
            Text(
              app.demo
                ? (size.isAccessibilitySize ? "Muestra" : "MUESTRA · Datos ficticios")
                : app.online ? "ENTORNOS" : "SIN CONEXIÓN · Caché"
            ).tracking(0.7)
            Spacer()
            if !size.isAccessibilitySize {
              Image(systemName: "paperplane.fill").foregroundStyle(.mint)
            }
          }.font(.caption.bold())
          ForEach(["mac", "cloud"], id: \.self) { name in
            let h = app.state.hosts.first { $0.name == name }
            let live = h?.online == true && (app.online || app.demo)
            let layout =
              size.isAccessibilitySize
              ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
            layout {
              Label(
                name == "mac" ? "Mac" : "Cloud",
                systemImage: name == "mac" ? "desktopcomputer" : "cloud"
              ).font(.headline)
              Spacer()
              Text(live ? "En línea" : h == nil ? "Sin configurar" : "Sin conexión").font(
                .subheadline
              ).foregroundStyle(live ? Color.mint : Color.white.opacity(0.82))
            }
          }
          Divider().overlay(.white.opacity(0.2))
          ViewThatFits(in: .horizontal) {
            HStack {
              provider("Codex", app.state.hosts.first?.info.codex)
              Spacer()
              provider("Claude", app.state.hosts.first?.info.claude)
            }
            VStack(alignment: .leading) {
              provider("Codex", app.state.hosts.first?.info.codex)
              provider("Claude", app.state.hosts.first?.info.claude)
            }
          }
        }.padding(20).foregroundStyle(.white).background(
          LinearGradient(
            colors: [
              Color(red: 0.06, green: 0.1, blue: 0.21), Color(red: 0.04, green: 0.28, blue: 0.32),
            ], startPoint: .topLeading, endPoint: .bottomTrailing)
        ).clipShape(RoundedRectangle(cornerRadius: 22))
      }.listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
      Section {
        NavigationLink {
          Compose()
        } label: {
          Label("Nueva tarea", systemImage: "square.and.pencil").font(.headline).foregroundStyle(
            Color.accent)
        }
        NavigationLink {
          Compose(creating: true)
        } label: {
          Label("Crear proyecto", systemImage: "folder.badge.plus")
        }
      }
      Section("En curso") {
        if app.active.isEmpty { Text("Sin tareas activas").foregroundStyle(.secondary) }
        ForEach(app.active.prefix(4)) { JobRow(job: $0) }
      }
      Section("Proyectos recientes") {
        ForEach(app.projects.prefix(6)) { ProjectRow(project: $0) }
        if app.projects.isEmpty {
          Text("Esperando inventario del agente").foregroundStyle(.secondary)
        }
      }
    }.navigationTitle("DevPilot").toolbar {
      Button("Actualizar", systemImage: "arrow.clockwise") {
        Task { await app.send("refresh", [:]) }
      }
    }
  }
  func provider(_ name: String, _ info: Account?) -> some View {
    let layout =
      size.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout(spacing: 6))
    return layout {
      Circle().fill(info?.enabled == true ? Color.mint : .gray).frame(width: 8, height: 8)
      Text(name)
      if let used = info?.limits?.primary?.usedPercent { Text("\(Int(100-used))% libre") }
    }.font(.caption.weight(.medium)).accessibilityElement(children: .combine)
  }
}
struct ProjectRow: View {
  let project: Project
  var body: some View {
    NavigationLink {
      Workspace(p: project)
    } label: {
      HStack(spacing: 12) {
        Image(systemName: "folder.fill").foregroundStyle(Color.accent).accessibilityHidden(true)
        VStack(alignment: .leading, spacing: 4) {
          Text(project.name).font(.headline)
          Text(
            [project.branch ?? "Carpeta local", project.dirty == true ? "Con cambios" : nil]
              .compactMap { $0 }.joined(separator: " · ")
          ).font(.caption.monospaced()).foregroundStyle(.secondary)
        }
      }.padding(.vertical, 4)
    }
  }
}
struct Projects: View {
  @Environment(Client.self) var app
  @State private var search = ""
  @State private var alpha = false
  @State private var dirty = false
  var body: some View {
    let found = app.projects.filter {
      (search.isEmpty || $0.name.localizedCaseInsensitiveContains(search))
        && (!dirty || $0.dirty == true)
    }
    List { ForEach(alpha ? found.sorted { $0.name < $1.name } : found) { ProjectRow(project: $0) } }
      .searchable(text: $search).navigationTitle("Proyectos").overlay {
        if found.isEmpty { ContentUnavailableView("Sin proyectos", systemImage: "folder") }
      }
      .toolbar {
        Menu("Orden y filtros", systemImage: "line.3.horizontal.decrease") {
          Toggle("Alfabético", isOn: $alpha)
          Toggle("Con cambios", isOn: $dirty)
        }
        NavigationLink {
          Compose(creating: true)
        } label: {
          Image(systemName: "plus").accessibilityLabel("Crear proyecto")
        }
      }
  }
}
struct JobRow: View {
  @Environment(Client.self) var app
  var job: Job
  @Environment(\.dynamicTypeSize) var size
  var body: some View {
    Button {
      app.detail = job.id
    } label: {
      VStack(alignment: .leading, spacing: 6) {
        let layout =
          size.isAccessibilitySize
          ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
        layout {
          Text(job.project).font(.headline)
          Spacer()
          Text(job.displayStatus).font(.caption.bold()).foregroundStyle(
            job.status == "waiting" ? Color.orange : Color.accent)
        }
        Text(job.text.isEmpty ? job.op : job.text).lineLimit(2).font(.subheadline)
        Text(
          [job.provider.capitalized, job.host ?? job.mode, job.model].compactMap { $0 }.joined(
            separator: " · ")
        ).font(.caption).foregroundStyle(.secondary)
      }.padding(.vertical, 4).contentShape(Rectangle())
    }.buttonStyle(.plain)
  }
}
struct Activity: View {
  @Environment(Client.self) var app
  @State var search = ""
  @State var active = false
  var body: some View {
    List {
      Toggle("Solo tareas activas", isOn: $active)
      ForEach(
        (active ? app.active : app.state.tasks).filter {
          search.isEmpty
            || [$0.project, $0.provider, $0.model, $0.host, $0.status, $0.text].compactMap { $0 }
              .joined(separator: " ").localizedCaseInsensitiveContains(search)
        }
      ) { JobRow(job: $0) }
    }.navigationTitle("Actividad").searchable(text: $search)
  }
}
struct Usage: View {
  @Environment(Client.self) var app
  var body: some View {
    List {
      ForEach(app.state.hosts) { h in
        Section(h.label) {
          account("Codex", h.info.codex)
          account("Claude Code", h.info.claude)
          Text("Datos del agente · \(Date(timeIntervalSince1970:h.at/1000).formatted())").font(
            .caption
          ).foregroundStyle(.secondary)
        }
      }
      Section("Uso por tarea") {
        ForEach(
          app.state.events.reversed().filter { $0.kind == "tokens" || $0.kind == "limits" }.prefix(
            80)
        ) { e in
          DisclosureGroup(app.state.tasks.first { $0.id == e.task }?.project ?? e.kind) {
            Text(e.body).font(.caption.monospaced()).textSelection(.enabled)
          }
        }
      }
      Text(
        "Los tokens no equivalen a cuota de suscripción. Los datos se muestran según los comunica cada proveedor."
      ).font(.footnote).foregroundStyle(.secondary)
    }.navigationTitle("Uso").toolbar {
      Button("Actualizar", systemImage: "arrow.clockwise") {
        Task { await app.send("refresh", [:]) }
      }
    }
  }
  func account(_ name: String, _ a: Account?) -> some View {
    VStack(alignment: .leading, spacing: 12) {
      Text(name).font(.headline)
      Text(a?.authenticated == true ? a?.plan ?? "Autenticado" : "Sin autenticar").font(
        .subheadline
      ).foregroundStyle(.secondary)
      if let l = a?.limits {
        ForEach(Array([l.primary, l.secondary].compactMap { $0 }.enumerated()), id: \.offset) {
          _, w in
          ProgressView(value: max(0, min(100, 100 - w.usedPercent)), total: 100) {
            Text("\(Int(100-w.usedPercent))% disponible · \(w.windowDurationMins ?? 0) min").font(
              .subheadline.weight(.medium))
          }
          if let t = w.resetsAt {
            Text("Reinicio \(Date(timeIntervalSince1970:t).formatted())").font(.caption)
          }
        }
      } else {
        Text("Cuota no disponible").font(.caption)
      }
    }.padding(.vertical, 8)
  }
}
struct Settings: View {
  @Environment(Client.self) var app
  var body: some View {
    List {
      Section("Conexión privada") {
        Text(app.credentials?.url ?? "Muestra")
        ForEach(app.state.hosts) { h in
          DisclosureGroup(h.label) {
            ForEach((h.info.versions ?? []).filter { !$0.isEmpty }, id: \.self) {
              Text($0).font(.caption.monospaced())
            }
            Text(h.info.codex?.enabled == true ? "Codex disponible" : "Ejecuta codex login")
            Text(
              h.info.claude?.enabled == true ? "Claude disponible" : "Revisa el login y DP_CLAUDE")
          }
        }
        LabeledContent("APNs", value: app.state.apns == true ? "Configurado" : "Pendiente")
        Button("Activar notificaciones") {
          Task {
            if (try? await UNUserNotificationCenter.current().requestAuthorization(options: [
              .alert, .sound,
            ])) == true {
              UIApplication.shared.registerForRemoteNotifications()
            }
          }
        }
      }
      Section("Dispositivos") {
        ForEach(app.state.devices) { d in
          Button(
            "Revocar \(d.id==app.state.device ? "este dispositivo":String(d.id.prefix(8)))",
            role: .destructive
          ) {
            Task {
              if await app.send("revoke", ["id": d.id], sensitive: true) || d.id == app.state.device
              {
                if d.id == app.state.device { app.disconnect() }
              }
            }
          }
        }
        Button("Borrar datos locales", role: .destructive) { app.disconnect() }
      }
      Section("DevPilot") {
        Link(
          "Código y documentación",
          destination: URL(string: "https://github.com/Ale-Newport/DevPilot")!)
        Link("Claude Code web", destination: URL(string: "https://claude.ai/code")!)
        Link("Codex web", destination: URL(string: "https://chatgpt.com/codex")!)
        Text(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")
      }
    }.navigationTitle("Ajustes")
  }
}
