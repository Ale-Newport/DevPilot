import SwiftUI

struct Conversation: View {
  @Environment(Client.self) var app
  let id: String
  @State private var message = ""
  @State private var search = ""
  @State private var answer = ""
  @State private var model = ""
  @State private var effort = ""
  @State private var policy = "read"
  @State private var count = 100
  @State private var busy = false
  @State private var requestID = UUID().uuidString
  var events: [Event] { app.state.events.filter { $0.task == id } }
  var native: String? { events.last { $0.kind == "native" }?.body }
  var body: some View {
    Group {
      if let j = app.state.tasks.first(where: { $0.id == id }) {
        VStack(spacing: 0) {
          Text(
            [j.provider.capitalized, j.model, j.host ?? j.mode, j.status].compactMap { $0 }.joined(
              separator: " · ")
          ).font(.caption.monospaced()).foregroundStyle(.secondary).padding(.bottom, 6)
          if let s = j.reason { Text(s).font(.footnote).foregroundStyle(.orange) }
          List {
            if events.count > count { Button("Ver anteriores") { count += 100 } }
            ForEach(grouped()) { e in
              item(e, j).listRowSeparator(.hidden)
            }
          }.listStyle(.plain).searchable(text: $search, prompt: "Buscar en la tarea")
            .scrollDismissesKeyboard(.interactively)
          if j.active || native != nil || j.op == "history" {
            HStack(alignment: .bottom) {
              TextField(
                j.active ? "Añadir instrucción…" : "Continuar…", text: $message, axis: .vertical
              ).lineLimit(1...7).padding(10).background(
                .quaternary, in: RoundedRectangle(cornerRadius: 16))
              Button {
                send(j)
              } label: {
                Image(systemName: "arrow.up.circle.fill").font(.title)
              }.disabled(
                message.isEmpty || busy
                  || (j.active && (j.provider != "codex" || j.status != "running"))
              ).accessibilityLabel("Enviar")
            }.padding()
          }
        }.navigationTitle(j.project).navigationBarTitleDisplayMode(.inline)
          .toolbar {
            ToolbarItem(placement: .cancellationAction) { Button("Cerrar") { app.detail = nil } }
            ToolbarItemGroup(placement: .primaryAction) {
              if j.active {
                Button("Detener", systemImage: "stop.circle", role: .destructive) {
                  Task { await app.send("control", ["command": "cancel", "id": j.id]) }
                }
              }
              Menu("Acciones", systemImage: "ellipsis.circle") {
                Button("Revisar diff") { app.job(j.project, "diff", mode: j.host ?? j.mode) }
                Button("Archivos") { app.job(j.project, "files", mode: j.host ?? j.mode) }
                if !j.active {
                  Button("Transferir a \(j.provider=="codex" ? "Claude":"Codex")") {
                    send(j, handoff: true)
                  }
                  Picker("Permisos", selection: $policy) {
                    Text("Lectura o plan").tag("read")
                    Text("Supervisado").tag("supervised")
                    Text("Editar").tag("edit")
                  }
                  Picker("Esfuerzo", selection: $effort) {
                    Text("Predeterminado").tag("")
                    ForEach(["low", "medium", "high"], id: \.self) { Text($0).tag($0) }
                  }
                  if j.provider == "codex" {
                    Picker("Modelo", selection: $model) {
                      Text("Actual").tag("")
                      ForEach(app.models, id: \.self) { Text($0).tag($0) }
                    }
                  }
                }
              }
            }
          }
      } else {
        ContentUnavailableView("Esperando tarea", systemImage: "clock")
      }
    }
    .onAppear { message = app.drafts[id] ?? "" }
    .onChange(of: message) {
      app.drafts[id] = message
      app.persist()
    }
  }
  func grouped() -> [Event] {
    var rows = [Event]()
    for e in events.suffix(count) {
      if e.kind == "text" && rows.last?.kind == "text" {
        rows[rows.count - 1].body += e.body
      } else {
        rows.append(e)
      }
    }
    return rows.filter { search.isEmpty || $0.body.localizedCaseInsensitiveContains(search) }
  }
  @ViewBuilder func item(_ e: Event, _ j: Job) -> some View {
    switch e.kind {
    case "text", "agentMessage":
      Text(LocalizedStringKey(e.body)).textSelection(.enabled).contextMenu {
        ShareLink(item: e.body)
      }
    case "prompt", "instruction":
      Text(e.body).textSelection(.enabled).padding(12).background(
        Color.accent.opacity(0.1), in: RoundedRectangle(cornerRadius: 16)
      ).frame(maxWidth: .infinity, alignment: .trailing)
    case "session":
      Button(e.body) {
        app.job(j.project, "history", mode: j.host ?? j.mode, provider: j.provider, native: e.key)
      }
    case "files":
      ForEach(e.body.split(separator: "\n").map(String.init), id: \.self) { file in
        Button(file) { app.job(j.project, "read", mode: j.host ?? j.mode, arg: file) }.font(
          .callout.monospaced())
      }
    case "diff", "code":
      ScrollView(.horizontal) {
        LazyVStack(alignment: .leading) {
          ForEach(Array(e.body.components(separatedBy: "\n").enumerated()), id: \.offset) {
            idx, s in
            Text("\(idx+1)   " + s).font(.caption.monospaced()).foregroundStyle(
              e.kind == "diff" && s.hasPrefix("+")
                ? Color.green : e.kind == "diff" && s.hasPrefix("-") ? .red : .primary)
          }
        }
      }.textSelection(.enabled)
    case "approval":
      VStack(alignment: .leading, spacing: 12) {
        Label("Autorización", systemImage: "hand.raised.fill").font(.headline)
        Text(e.body).font(.callout.monospaced()).textSelection(.enabled)
        if j.active && !events.contains(where: { $0.kind == "answered" && $0.key == e.key }) {
          TextField("Respuesta o indicaciones", text: $answer, axis: .vertical)
          HStack {
            Button("Denegar", role: .destructive) { respond(e, false) }.buttonStyle(.bordered)
            Button(answer.isEmpty ? "Aprobar una vez" : "Responder") { respond(e, true) }
              .buttonStyle(.borderedProminent)
          }
        }
      }.padding(14).background(.orange.opacity(0.11), in: RoundedRectangle(cornerRadius: 16))
    case "error": Text(e.body).foregroundStyle(.red).textSelection(.enabled)
    default:
      DisclosureGroup(e.kind) { Text(e.body).font(.caption.monospaced()).textSelection(.enabled) }
    }
  }
  func respond(_ e: Event, _ allow: Bool) {
    Task {
      await app.send(
        "control",
        [
          "id": id, "command": "answer", "question": e.key, "allow": allow && answer.isEmpty,
          "text": answer,
        ], sensitive: allow)
      answer = ""
    }
  }
  func send(_ j: Job, handoff: Bool = false) {
    busy = true
    Task {
      defer { busy = false }
      if j.active {
        if await app.send(
          "control", ["command": "steer", "text": message, "id": j.id], sensitive: true)
        {
          message = ""
        }
        return
      }
      var payload: [String: Any] = [
        "op": "prompt", "project": j.project, "id": requestID, "provider": j.provider,
        "mode": j.host ?? j.mode, "policy": policy, "text": message,
      ]
      if handoff {
        payload["source"] = j.id
        payload["provider"] = j.provider == "codex" ? "claude" : "codex"
        if message.isEmpty { payload["text"] = "Review the previous work and identify next steps." }
      } else {
        payload["native"] =
          native ?? app.state.events.last(where: { $0.kind == "external" && $0.task == j.id })?.body
        payload["fork"] = j.op == "history"
        if !model.isEmpty { payload["model"] = model }
        if !effort.isEmpty { payload["effort"] = effort }
      }
      if await app.submit(payload) {
        app.drafts[id] = nil
        app.persist()
      }
    }
  }
}
