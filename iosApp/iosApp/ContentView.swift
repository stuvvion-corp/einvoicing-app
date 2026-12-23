import SharedUI
import SwiftUI

/// Toda la interfaz es Compose (`sharedUI`), la misma de Android y escritorio. Swift solo aporta la ventana y la configuración.
struct ContentView: View {
    var body: some View {
        ComposeView().ignoresSafeArea()
    }
}

private struct ComposeView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController {
        func info(_ key: String) -> String { Bundle.main.object(forInfoDictionaryKey: key) as? String ?? "" }
        return MainViewControllerKt.MainViewController(
            authBaseUrl: info("StuvvionAuthBaseUrl"),
            apiBaseUrl: info("StuvvionApiBaseUrl"),
            environment: info("StuvvionEnvironment")
        )
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {}
}
