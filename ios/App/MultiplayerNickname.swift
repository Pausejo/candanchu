import SwiftUI

struct MultiplayerNickname: View {
    @State private var draft: String
    let english: Bool
    let shuffle: (@escaping (String) -> Void) -> Void
    let finish: (String?) -> Void

    init(name: String, english: Bool, shuffle: @escaping (@escaping (String) -> Void) -> Void,
         finish: @escaping (String?) -> Void) {
        _draft = State(initialValue: name)
        self.english = english
        self.shuffle = shuffle
        self.finish = finish
    }

    var body: some View {
        GeometryReader { geometry in
            let area = panelArea(in: geometry)
            ZStack {
                Color.black.opacity(0.25)
                    .ignoresSafeArea()
                    .onTapGesture { finish(nil) }
                    .accessibilityHidden(true)
                ViewThatFits(in: .vertical) {
                    card
                    ScrollView { card }
                }
                .frame(width: min(372, max(1, area.width - 32)))
                .frame(maxHeight: max(1, area.height - 24))
                .position(x: area.midX, y: area.midY)
            }
        }
        .accessibilityAction(.escape) { finish(nil) }
    }

    private func panelArea(in geometry: GeometryProxy) -> CGRect {
        let bounds = CGRect(origin: .zero, size: geometry.size)
        if #available(iOS 27.1, *),
           let division = geometry.reservedRegions(kind: .division).first(where: \.isActive) {
            let fold = bounds.intersection(division.frame)
            if !fold.isNull {
                if fold.height > fold.width {
                    let left = CGRect(x: 0, y: 0, width: fold.minX, height: bounds.height)
                    let right = CGRect(x: fold.maxX, y: 0, width: bounds.maxX - fold.maxX, height: bounds.height)
                    return right.width >= left.width ? right : left
                }
                let top = CGRect(x: 0, y: 0, width: bounds.width, height: fold.minY)
                let bottom = CGRect(x: 0, y: fold.maxY, width: bounds.width, height: bounds.maxY - fold.maxY)
                return bottom.height >= top.height ? bottom : top
            }
        }
        if bounds.width >= 720, bounds.width > bounds.height {
            return CGRect(x: bounds.midX, y: 0, width: bounds.width / 2, height: bounds.height)
        }
        return bounds
    }

    @ViewBuilder private var card: some View {
        let title = english ? "Your name on the mountain" : "你在山上的名字"
        let shape = RoundedRectangle(cornerRadius: 26)
        let content = VStack(alignment: .leading, spacing: 16) {
            Text(title).font(.title3.weight(.semibold)).accessibilityAddTraits(.isHeader)
            TextField(title, text: $draft)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.done)
                .onChange(of: draft) { value in
                    guard value.utf16.count > 12 else { return }
                    var limited = value
                    while limited.utf16.count > 12 { limited.removeLast() }
                    draft = limited
                }
                .onSubmit { finish(draft) }
                .padding(.horizontal, 12)
                .frame(minHeight: 44)
                .background(Color(uiColor: .tertiarySystemFill), in: RoundedRectangle(cornerRadius: 12))
                .accessibilityIdentifier("nickname-field")
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) { actions }
                VStack(spacing: 10) { actions }
            }
        }
        .padding(20)
        .accessibilityIdentifier("nickname-panel")
        if #available(iOS 26, *) {
            content.glassEffect(.regular, in: shape)
        } else {
            content.background(.regularMaterial, in: shape)
        }
    }

    @ViewBuilder private var actions: some View {
        action(english ? "Another" : "换一个", id: "nickname-shuffle", primary: false) {
            let before = draft
            shuffle { name in if draft == before { draft = name } }
        }
        action(english ? "Use this" : "就叫这个", id: "nickname-submit", primary: true) { finish(draft) }
    }

    @ViewBuilder private func action(_ title: String, id: String, primary: Bool, perform: @escaping () -> Void) -> some View {
        let button = Button(action: perform) {
            Text(title).fontWeight(primary ? .semibold : .regular).fixedSize(horizontal: true, vertical: false)
                .frame(maxWidth: .infinity, minHeight: 44)
        }.accessibilityIdentifier(id)
        if #available(iOS 26, *) {
            if primary { button.buttonStyle(.glassProminent).tint(.orange) }
            else { button.buttonStyle(.glass) }
        } else if primary {
            button.buttonStyle(.borderedProminent).tint(.orange)
        } else {
            button.buttonStyle(.bordered)
        }
    }
}
