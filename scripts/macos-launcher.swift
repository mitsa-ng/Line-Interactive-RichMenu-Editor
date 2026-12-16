import Cocoa
import WebKit

class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
    var window: NSWindow!
    var webView: WKWebView!
    var serverProcess: Process?

    func applicationDidFinishLaunching(_ notification: Notification) {
        let port = findFreePort()
        startServer(port: port)

        let rect = NSRect(x: 0, y: 0, width: 1360, height: 900)
        window = NSWindow(contentRect: rect,
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered,
                          defer: false)
        window.title = "LINE RichMenu GUI"
        window.center()
        window.minSize = NSSize(width: 1100, height: 720)

        let config = WKWebViewConfiguration()
        webView = WKWebView(frame: rect, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.autoresizingMask = [.width, .height]
        window.contentView = webView
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        // Wait briefly for server then load
        DispatchQueue.global().async {
            self.waitForServer(port: port, timeout: 10)
            DispatchQueue.main.async {
                let url = URL(string: "http://127.0.0.1:\(port)")!
                self.webView.load(URLRequest(url: url))
            }
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }

    func applicationWillTerminate(_ notification: Notification) {
        if let p = serverProcess, p.isRunning {
            p.terminate()
        }
    }

    func findFreePort() -> Int {
        return Int.random(in: 3200...3900)
    }

    func startServer(port: Int) {
        let fm = FileManager.default
        let exeDir = URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath().deletingLastPathComponent()
        let resourceServer = exeDir.deletingLastPathComponent().appendingPathComponent("Resources/LINE-RichMenu-GUI-server").path
        let localServer = exeDir.appendingPathComponent("LINE-RichMenu-GUI-server").path
        let serverPath = fm.isExecutableFile(atPath: resourceServer) ? resourceServer : localServer
        guard fm.isExecutableFile(atPath: serverPath) else {
            showError("找不到內建伺服器：\(serverPath)")
            return
        }

        let p = Process()
        p.executableURL = URL(fileURLWithPath: serverPath)
        p.environment = ProcessInfo.processInfo.environment.merging(["GUI_PORT": String(port), "RICHMENU_NO_OPEN": "1"]) { _, new in new }
        // set working dir to folder containing .app so config/images can be found
        let appBundle = exeDir.deletingLastPathComponent().deletingLastPathComponent()
        if appBundle.pathExtension == "app" {
            p.currentDirectoryURL = appBundle.deletingLastPathComponent()
        } else {
            p.currentDirectoryURL = exeDir
        }
        let out = Pipe()
        p.standardOutput = out
        p.standardError = out
        do {
            try p.run()
            serverProcess = p
        } catch {
            showError("無法啟動伺服器：\(error)")
        }
    }

    func waitForServer(port: Int, timeout: TimeInterval) {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if let url = URL(string: "http://127.0.0.1:\(port)/api/status") {
                var ok = false
                let sem = DispatchSemaphore(value: 0)
                let task = URLSession.shared.dataTask(with: url) { _, resp, _ in
                    if let http = resp as? HTTPURLResponse, http.statusCode == 200 { ok = true }
                    sem.signal()
                }
                task.resume()
                _ = sem.wait(timeout: .now() + 1)
                if ok { return }
            }
            Thread.sleep(forTimeInterval: 0.2)
        }
    }

    func showError(_ message: String) {
        DispatchQueue.main.async {
            let alert = NSAlert()
            alert.messageText = "LINE RichMenu GUI"
            alert.informativeText = message
            alert.alertStyle = .critical
            alert.runModal()
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = NSAlert()
        alert.messageText = "LINE RichMenu GUI"
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        alert.runModal()
        completionHandler()
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = "LINE RichMenu GUI"
        alert.informativeText = message
        alert.addButton(withTitle: "確定")
        alert.addButton(withTitle: "取消")
        let result = alert.runModal()
        completionHandler(result == .alertFirstButtonReturn)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        let alert = NSAlert()
        alert.messageText = "LINE RichMenu GUI"
        alert.informativeText = prompt
        let input = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        input.stringValue = defaultText ?? ""
        alert.accessoryView = input
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "取消")
        let result = alert.runModal()
        completionHandler(result == .alertFirstButtonReturn ? input.stringValue : nil)
    }
}

// WKWebView does nothing by default for new-window links, file inputs and downloads.
extension AppDelegate {
    func isLocal(_ url: URL) -> Bool { ["127.0.0.1", "localhost"].contains(url.host ?? "") }

    // target="_blank" links: open in the default browser
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url { NSWorkspace.shared.open(url) }
        return nil
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if #available(macOS 11.3, *), navigationAction.shouldPerformDownload {
            return decisionHandler(.download)
        }
        if let url = navigationAction.request.url, ["http", "https"].contains(url.scheme ?? ""), !isLocal(url) {
            NSWorkspace.shared.open(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    // <input type="file">
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
    }
}

@available(macOS 11.3, *)
extension AppDelegate: WKDownloadDelegate {
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename
        panel.directoryURL = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
        panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.url : nil) }
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
