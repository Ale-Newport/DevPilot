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

final class LocalPairing: XCTestCase {
  @MainActor func testTemporaryCoordinator() throws {
    let env = ProcessInfo.processInfo.environment
    guard let code = env["PILOT_TEST_CODE"], let port = env["PILOT_TEST_PORT"] else {
      throw XCTSkip("Requires a temporary local hub")
    }
    let app = XCUIApplication()
    app.launchArguments = ["--reset-loopback-test"]
    app.launch()
    XCTAssertTrue(app.textFields.firstMatch.waitForExistence(timeout: 12))
    app.textFields.firstMatch.tap()
    app.textFields.firstMatch.typeText("http://127.0.0.1:" + port)
    app.secureTextFields.firstMatch.tap()
    app.secureTextFields.firstMatch.typeText(code)
    app.buttons["Vincular dispositivo"].firstMatch.tap()
    XCTAssertTrue(app.navigationBars["DevPilot"].waitForExistence(timeout: 15))
    app.tabBars.buttons["Proyectos"].firstMatch.tap()
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let decline = springboard.buttons.matching(
      NSPredicate(format: "label IN %@", ["Ahora no", "Not Now"])
    ).firstMatch
    if decline.waitForExistence(timeout: 2) { decline.tap() }
    let fixture = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Fixture'")).firstMatch
    XCTAssertTrue(fixture.waitForExistence(timeout: 45))
    fixture.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
    if !app.navigationBars["Fixture"].waitForExistence(timeout: 3) {
      if app.buttons["Ahora no"].exists { app.buttons["Ahora no"].tap() }
      app.staticTexts["Fixture"].firstMatch.tap()
    }
    let status = app.buttons["Estado y worktrees"].firstMatch
    XCTAssertTrue(status.waitForExistence(timeout: 8))
    status.tap()
    XCTAssertTrue(app.buttons["Cerrar"].firstMatch.waitForExistence(timeout: 10))
    app.buttons["Cerrar"].firstMatch.tap()
    app.tabBars.buttons["Ajustes"].firstMatch.tap()
    let clear = app.buttons["Borrar datos locales"].firstMatch
    if !clear.isHittable { app.swipeUp() }
    clear.tap()
    XCTAssertTrue(app.staticTexts["Conexión manual"].firstMatch.waitForExistence(timeout: 8))
  }
}
