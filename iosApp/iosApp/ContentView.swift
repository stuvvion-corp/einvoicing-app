import SwiftUI

/// La app iOS (SwiftUI) aún no está implementada. sharedLogic ya exporta createIosSession(authBaseUrl:apiBaseUrl:environment:)
/// e IosApiGateway para construirla; mientras tanto se usan las apps Android y Web.
struct ContentView: View {
    var body: some View {
        VStack(spacing: 12) {
            Text("STUVVION Facturación").font(.title2).bold()
            Text("La app para iOS está en desarrollo. Usa la versión web o Android.")
                .multilineTextAlignment(.center)
                .foregroundColor(.secondary)
        }
        .padding()
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
