import XCTest

final class Navigation: XCTestCase {
  @MainActor func testDashboard() {
    let app = XCUIApplication()
    app.launchArguments = ["--demo"]
    app.launch()
    XCTAssertTrue(app.navigationBars["DevPilot"].waitForExistence(timeout: 12))
    app.tabBars.buttons["Proyectos"].firstMatch.tap()
    XCTAssertTrue(app.staticTexts["Orbit"].waitForExistence(timeout: 5))
    app.tabBars.buttons["Uso"].firstMatch.tap()
    XCTAssertTrue(app.staticTexts["Codex"].waitForExistence(timeout: 5))
  }
  @MainActor func testPairing() {
    let app = XCUIApplication()
    app.launch()
    XCTAssertTrue(app.staticTexts["Conexión manual"].waitForExistence(timeout: 10))
  }
}
