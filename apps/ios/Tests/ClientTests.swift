import XCTest

@testable import DevPilot

final class ClientTests: XCTestCase {
  @MainActor func testOrigin() async {
    XCTAssertTrue(Client.valid("https://pilot.example"))
    for url in [
      "https://user:pass@host", "http://host", "https://host/path", "https://host?key=value",
    ] {
      XCTAssertFalse(Client.valid(url))
    }
  }
  func testCursor() throws {
    let json =
      #"{"tasks":[],"hosts":[],"devices":[],"events":[{"seq":18,"task":"job","kind":"text","body":"hello","key":""}]}"#
    let snap = try JSONDecoder().decode(Snapshot.self, from: Data(json.utf8))
    XCTAssertEqual(snap.events.last?.seq, 18)
  }
}
