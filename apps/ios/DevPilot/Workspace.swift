import SwiftUI

struct Options: View {
  @Environment(Client.self) var app
  @Binding var provider: String
  @Binding var model: String
  @Binding var mode: String
  @Binding var policy: String
  @Binding var effort: String
  var pinned = false
  var body: some View {
    Picker("Agente", selection: $provider) {
      Text("Codex").tag("codex")
      Text("Claude Code").tag("claude")
    }.disabled(pinned).onChange(of: provider) { model = "" }
    Picker("Entorno", selection: $mode) {
      Text("Automático").tag("auto")
      Text("Mac").tag("mac")
      Text("Cloud").tag("cloud")
    }.disabled(pinned)
    TextField("Modelo predeterminado", text: $model).textInputAutocapitalization(.never)
      .autocorrectionDisabled()
    if provider == "codex" && !app.models.isEmpty {
      Menu("Modelos disponibles") {
        ForEach(app.models, id: \.self) { m in Button(m) { model = m } }
      }
    }
    Picker("Esfuerzo", selection: $effort) {
      Text("Predeterminado").tag("")
      Text("Bajo").tag("low")
      Text("Medio").tag("medium")
      Text("Alto").tag("high")
    }
    Picker("Permisos", selection: $policy) {
      Text(provider == "claude" ? "Plan" : "Lectura").tag("read")
      Text("Supervisado").tag("supervised")
      Text("Permitir ediciones").tag("edit")
    }
  }
}
struct Compose: View {
  @Environment(Client.self) var app
  @Environment(\.dismiss) var dismiss
  var creating = false
  @State var name = ""
  @State var provider = "codex"
  @State var mode = "auto"
  @State var model = ""
  @State var effort = ""
  @State var policy = "read"
  @State var visibility = ""
  @State var text = ""
  @State var arg = ""
  @State var confirm = false
  @State var busy = false
  @State var id = UUID().uuidString
  var draftKey: String { "compose/" + name }
  var body: some View {
    Form {
      Section("Proyecto") {
        if creating {
          TextField("Nombre", text: $name).autocorrectionDisabled().textInputAutocapitalization(
            .never)
          Picker("Repositorio", selection: $visibility) {
            Text("Seleccionar").tag("")
            Text("Privado").tag("private")
            Text("Público").tag("public")
            Text("Importar existente").tag("clone")
          }
          if visibility == "clone" {
            TextField("propietario/repositorio", text: $arg).textInputAutocapitalization(.never)
          }
        } else {
          Picker("Carpeta", selection: $name) {
            Text("Elegir").tag("")
            ForEach(app.projects) { Text($0.name).tag($0.name) }
          }
        }
      }
      if visibility != "clone" {
        Section("Instrucciones") {
          TextField("Describe el objetivo…", text: $text, axis: .vertical).lineLimit(4...16)
        }
        Section {
          Options(provider: $provider, model: $model, mode: $mode, policy: $policy, effort: $effort)
        } footer: {
          Text(
            "Puedes revisar cambios antes de hacer commit. Autoriza solo herramientas y proyectos de confianza."
          )
        }
      }
      Button(creating ? "Confirmar proyecto" : "Enviar tarea") { confirm = true }.disabled(
        name.isEmpty || busy || (creating && visibility.isEmpty)
          || (visibility == "clone"
            ? arg.isEmpty : text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
      )
    }.navigationTitle(creating ? "Nuevo proyecto" : "Nueva tarea").navigationBarTitleDisplayMode(
      .inline
    )
    .onAppear { text = app.drafts[draftKey] ?? text }
    .onChange(of: text) {
      app.drafts[draftKey] = text
      app.persist()
    }
    .confirmationDialog(
      creating ? "\(name) · GitHub \(visibility)" : "\(name) · \(provider) · \(mode)",
      isPresented: $confirm, titleVisibility: .visible
    ) {
      Button(creating && visibility == "public" ? "Crear repositorio público" : "Continuar") {
        busy = true
        var j: [String: Any] = [
          "id": id, "op": creating ? (visibility == "clone" ? "clone" : "create") : "prompt",
          "project": name, "provider": provider, "mode": mode, "policy": policy, "text": text,
          "arg": arg,
        ]
        if creating && visibility != "clone" { j["visibility"] = visibility }
        if !model.isEmpty { j["model"] = model }
        if !effort.isEmpty { j["effort"] = effort }
        Task {
          if await app.submit(j) {
            app.drafts[draftKey] = nil
            app.persist()
            dismiss()
          }
          busy = false
        }
      }
    }
  }
}
struct Workspace: View {
  @Environment(Client.self) var app
  let p: Project
  @State private var mode = "auto"
  @State private var arg = ""
  @State private var op = "branch"
  func action(_ label: String, _ command: String, _ icon: String) -> some View {
    Button(label, systemImage: icon) { app.job(p.name, command, mode: mode) }
  }
  var body: some View {
    List {
      Section {
        ForEach(app.state.hosts) { h in
          if let item = h.info.projects.first(where: { $0.name == p.name }) {
            LabeledContent(
              h.label,
              value: [
                item.branch, item.head.map { String($0.prefix(7)) },
                item.dirty == true ? "Cambios sin sincronizar" : nil,
              ].compactMap { $0 }.joined(separator: " · "))
          }
        }
        Picker("Entorno", selection: $mode) {
          Text("Automático").tag("auto")
          Text("Mac").tag("mac")
          Text("Cloud").tag("cloud")
        }
        NavigationLink {
          Compose(name: p.name, mode: mode)
        } label: {
          Label("Nueva tarea", systemImage: "square.and.pencil")
        }
        action("Archivos", "files", "doc.on.doc")
      }
      Section("Sesiones del proveedor") {
        ForEach(["codex", "claude"], id: \.self) { provider in
          Button(provider == "codex" ? "Codex" : "Claude Code") {
            app.job(p.name, "sessions", mode: mode, provider: provider)
          }
        }
      }
      Section("Git") {
        action("Estado y worktrees", "status", "arrow.triangle.branch")
        action("Revisar cambios", "diff", "plus.forwardslash.minus")
        action("Commits", "log", "clock")
        Picker("Operación", selection: $op) {
          Text("Crear rama").tag("branch")
          Text("Cambiar rama").tag("switch")
          Text("Commit de versionados").tag("commit")
        }
        TextField(op == "commit" ? "Mensaje de commit" : "Nombre de rama", text: $arg)
          .textInputAutocapitalization(.never)
        Button("Ejecutar \(op)") { app.job(p.name, op, mode: mode, arg: arg, text: arg) }.disabled(
          arg.isEmpty)
        if let r = p.repo, let url = URL(string: "https://github.com/" + r) {
          Link(r, destination: url)
          action("Push", "push", "arrow.up.circle")
          action("Pull · avance rápido", "pull", "arrow.down.circle")
          action("Abrir PR en borrador", "pr", "arrow.triangle.pull")
          action("Checks", "checks", "checkmark.circle")
          action("Issues", "issues", "list.bullet")
          action("Actions", "runs", "play")
          action("Releases", "releases", "tag")
        }
        action("Mis repositorios", "repos", "books.vertical")
      }
      Section("Consola") {
        action("Ejecutar tests · Swift o npm", "test", "play.fill")
        action("Schemes de Xcode", "schemes", "hammer")
        action("Simuladores", "simulators", "iphone")
        TextField("Scheme de Xcode", text: $arg)
        ForEach(["build", "xctest", "release", "archive"], id: \.self) { cmd in
          Button(cmd.capitalized) { app.job(p.name, cmd, mode: mode, arg: arg) }.disabled(
            arg.isEmpty)
        }
      }
      Section("Actividad") {
        ForEach(app.state.tasks.filter { $0.project == p.name }) { JobRow(job: $0) }
      }
    }.navigationTitle(p.name)
  }
}
