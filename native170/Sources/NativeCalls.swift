import Foundation
import Combine
import AVFoundation
import CallKit
import UIKit
import WebRTC
import WebKit
import CoreMedia
import ReplayKit

// Only signaling goes to the server. Audio uses native WebRTC, independent of WKWebView timers.
@MainActor final class NativeCalls: NSObject, ObservableObject, CXProviderDelegate, RTCPeerConnectionDelegate {
    @Published var visible = false { didSet { if oldValue != visible { if visible { bluetooth = hasBluetooth }; if !visible { bluetooth = false; minimized = false; connectedAt = nil; speaker = false; userSpeaker = false; usingFront = true; swapped = false } else if let route = UserDefaults.standard.string(forKey: "mzCallOutput"), !route.isEmpty { speaker = route == "speaker"; userSpeaker = true }; emit() } } }
    // 2.1.1: background call (minimized panel + green bar in the web layer), speaker/earpiece, camera flip, self view.
    // 3.4.1: why the last call ended, shown once in the App (so a call that drops by itself can be traced).
    var endReason = ""
    // true when this phone placed the call (the web layer says "calling…" only then, "connecting…" after answering).
    var isCaller = false
    @Published var minimized = false { didSet { if oldValue != minimized { emit() } } }
    @Published var connectedAt: Date? = nil { didSet { emit() } }
    @Published var speaker = false
    // 3.4.1: a Bluetooth headset as a third choice (earpiece → speaker → Bluetooth), when one is connected.
    @Published var bluetooth = false
    var hasBluetooth: Bool { (AVAudioSession.sharedInstance().availableInputs ?? []).contains { [.bluetoothHFP, .bluetoothLE].contains($0.portType) } }
    @Published var usingFront = true
    @Published var swapped = false
    @Published var localPreview: RTCVideoTrack? = nil
    @Published var peerImage: UIImage? = nil
    // 3.4.0 r11: your own picture, for the two-faces-and-earbuds call screen.
    @Published var myImage: UIImage? = nil
    private var userSpeaker = false
    private var peerAvatars: [String: String] = [:]
    static weak var web: WKWebView?
    // 2.1.5: theme colours / custom backgrounds for the call screen, in-app screen live sharing.
    @Published var themeTop = UIColor(red: 0.63, green: 0.50, blue: 0.73, alpha: 1)
    @Published var themeBottom = UIColor(red: 0.46, green: 0.33, blue: 0.56, alpha: 1)
    @Published var peerBackground: UIImage? = nil
    @Published var themeDark = false
    @Published var cameraError = ""
    @Published var screenSharing = false
    @Published var screenPaused = false
    @Published var remoteScreenPaused = false
    private var peerBackgrounds: [String: String] = [:]
    private var screenSource: RTCVideoSource?
    private var screenCapturer: RTCVideoCapturer?
    private var screenTrack: RTCVideoTrack?
    @Published var incoming = false
    @Published var peer = ""
    @Published var peerName = ""
    private var peerNames: [String:String] = [:]
    private var usesCallKit = true
    private var previousPC:RTCPeerConnection?
    private var transferID = ""
    private var transferInitiator = false
    @Published var message = ""
    @Published var remoteCamera:RTCVideoTrack?
    @Published var remoteScreen:RTCVideoTrack?
    @Published var cameraShowing=false
    @Published var screenShowing=false
    @Published var cameraEnabled=false
    private var capturer:RTCCameraVideoCapturer?
    private var localVideo:RTCVideoTrack?
    @Published var muted = false
    @Published var lastError = ""
    private var base = "", token = "", callID = ""
    private var cursor = 0, polling = false
    private var callUUID: UUID?
    private var offer: [String: Any]?
    private var queuedICE: [[String: Any]] = [], remoteICE: [[String: Any]] = []
    private var pc: RTCPeerConnection?
    private var track: RTCAudioTrack?
    private var timer: Timer?
    private lazy var controller = CXCallController()
    private lazy var provider:CXProvider = {
        let config=CXProviderConfiguration(localizedName:"Mizuki")
        config.supportsVideo=true;config.maximumCallsPerCallGroup=1;config.supportedHandleTypes=[.generic]
        let provider=CXProvider(configuration:config);provider.setDelegate(self,queue:.main);return provider
    }()
    private lazy var factory:RTCPeerConnectionFactory = {
        RTCInitializeSSL();RTCAudioSession.sharedInstance().useManualAudio=true
        return RTCPeerConnectionFactory(encoderFactory:RTCDefaultVideoEncoderFactory(),decoderFactory:RTCDefaultVideoDecoderFactory())
    }()
    override init(){
        super.init()
        NotificationCenter.default.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { [weak self] _ in Task { @MainActor in self?.setScreenPaused(true) } }
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in Task { @MainActor in guard let self else { return }; self.setScreenPaused(false); if self.visible && !self.usesCallKit && !RTCAudioSession.sharedInstance().isAudioEnabled { try? self.activateAudio() } } }
        NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: AVAudioSession.sharedInstance(), queue: .main) { [weak self] note in
            guard let self else { return }
            let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt ?? 0
            guard let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
            Task { @MainActor in self.handleAudioInterruption(type, userInfo: note.userInfo) }
        }
        NotificationCenter.default.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in Task { @MainActor in guard let self, self.visible, !self.usesCallKit else { return }; try? self.activateAudio() } }
        timer=Timer.scheduledTimer(withTimeInterval:1.5,repeats:true){[weak self] _ in Task{@MainActor in await self?.poll()}}
    }
    func receive(_ b: [String: Any]) {
        if let names=b["names"] as? [String:String] { peerNames=names }
        if let avatars=b["avatars"] as? [String:String] { for (k,v) in avatars { peerAvatars[k]=v }; if avatars["__me"] != nil { myImage=image(for:"__me") } }
        if let backgrounds=b["backgrounds"] as? [String:String] { peerBackgrounds=backgrounds; if visible { peerBackground=decode(peerBackgrounds[peer]) } }
        if let theme=b["theme"] as? [String:String] {
            themeDark = theme["dark"] == "true"
            // Match the Web/Electron .mz-call-bg linear-gradient exactly in both modes.
            let webBg=NativeCalls.color(theme["bg"]) ?? .white
            let darkTop=UIColor(red:33/255,green:27/255,blue:42/255,alpha:1)
            let darkBottom=UIColor(red:13/255,green:12/255,blue:18/255,alpha:1)
            if let accent=NativeCalls.color(theme["accent"]) { themeTop=NativeCalls.blend(accent,with:themeDark ? darkTop : webBg,amount:themeDark ? 0.78 : 0.42) }
            if let deep=NativeCalls.color(theme["deep"]) { themeBottom=NativeCalls.blend(deep,with:themeDark ? darkBottom : webBg,amount:themeDark ? 0.83 : 0.52) }
        }
        let nextBase = b["server"] as? String ?? "", nextToken = b["token"] as? String ?? ""
        let normalized = nextBase.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        if !normalized.isEmpty && !nextToken.isEmpty && (base != normalized || token != nextToken) {
            // Credentials refresh every few seconds from the web layer; only a real account switch ends a call.
            if visible && !base.isEmpty && base != normalized { endFromUI() }
            base = normalized; token = nextToken; cursor = 0
        }
        switch b["command"] as? String {
        case "start":
            guard !visible, !token.isEmpty, let target = b["peer"] as? String else { return }
            isCaller = true; endReason = ""; peer = target; peerName=b["name"] as? String ?? peerNames[target] ?? target; if let a=b["avatar"] as? String { peerAvatars[target]=a }; peerImage=image(for:target); peerBackground=decode(peerBackgrounds[target]); minimized=false; callUUID = UUID(); incoming = false; visible = true; message = "正在準備通話…"
            // App is open: always use the in-app call screen (same as Android), never the system CallKit sheet.
            if UIApplication.shared.applicationState != .background { usesCallKit=false; Task { @MainActor in do { try AVAudioSession.sharedInstance().setCategory(.playAndRecord,mode:.voiceChat,options:[.allowBluetooth,.mixWithOthers]); try await self.start(); try self.activateAudio() } catch { self.fail(error) } }; return }
            usesCallKit=true
            let action = CXStartCallAction(call: callUUID!, handle: CXHandle(type: .generic, value: target))
            controller.request(CXTransaction(action: action)) { [weak self] error in if error != nil { Task { @MainActor in guard let self else{return}; self.usesCallKit=false; do { try await self.start(); try self.activateAudio() } catch { self.fail(error) } } } }
        case "takeover":
            guard let id=b["id"] as? String, !visible else { return }
            Task { do {
                let r=try await request("poll?since=2147483647")
                guard let current=(r["calls"] as? [[String:Any]])?.first(where:{$0["id"] as? String == id}), current["status"] as? String == "active" else { throw problem("通話已結束") }
                callID=id; peer=current["caller"] as? String ?? ""
                if peer == (b["me"] as? String ?? "") { peer=current["callee"] as? String ?? "" }
                peerName=peerNames[peer] ?? peer; usesCallKit=false; visible=true; incoming=false; message="正在切換通話裝置…"
                try await prepare(); let offer=try await description(answer:false); try await local(offer)
                let claim=try await request("handoff",["id":id,"offer":["type":"offer","sdp":offer.sdp]])
                transferID=claim["transfer"] as? String ?? "";transferInitiator=true
                await flushICE(); try activateAudio()
                let expected=transferID
                Task { try? await Task.sleep(nanoseconds:25_000_000_000); if self.transferInitiator && self.transferID == expected { _=try? await self.request("handoff-cancel",["id":id]);self.cleanup() } }
            } catch { cleanup();message=error.localizedDescription } }
        case "end": endFromUI()
        case "show": if visible { minimized = false }
        default: break
        }
    }
    private func request(_ path: String, _ body: [String: Any]? = nil) async throws -> [String: Any] {
        guard let url = URL(string: base + "/v1/calls/" + path), url.scheme == "https", !token.isEmpty else { throw problem("請先登入好友帳號") }
        var r = URLRequest(url: url); r.timeoutInterval = 30
        r.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        if let body { r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "Content-Type"); r.httpBody = try JSONSerialization.data(withJSONObject: body) }
        let (data, response) = try await URLSession.shared.mzData(for: r)
        let value = try JSONSerialization.jsonObject(with: data) as? [String: Any] ?? [:]
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { throw problem(value["error"] as? String ?? "通話伺服器錯誤") }
        return value
    }
    // Without CallKit (app in foreground) WebRTC's manual audio must be told the session is active, otherwise no sound flows.
    func activateAudio() throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetooth,.mixWithOthers])
        try session.setActive(true)
        RTCAudioSession.sharedInstance().audioSessionDidActivate(session)
        RTCAudioSession.sharedInstance().isAudioEnabled = true
        applyRoute()
    }
    func applyRoute() {
        let s = AVAudioSession.sharedInstance()
        if speaker { try? s.overrideOutputAudioPort(.speaker); return }
        try? s.overrideOutputAudioPort(.none)
        let inputs = s.availableInputs ?? []
        if bluetooth, let bt = inputs.first(where: { [.bluetoothHFP, .bluetoothLE].contains($0.portType) }) { try? s.setPreferredInput(bt) }
        else if let mic = inputs.first(where: { $0.portType == .builtInMic }) { try? s.setPreferredInput(mic) }
    }
    // Another app (e.g. a video app) can interrupt the call's audio session
    // while Mizuki is in the background; the microphone then stays dead
    // until the session is reactivated. Resume it when the interruption
    // ends, and when the user returns to Mizuki mid-call (see init).
    // iOS can drop the audio without telling a backgrounded app, so a live call keeps checking on every poll.
    private func keepAudioAlive() {
        guard visible, !usesCallKit, connectedAt != nil, !RTCAudioSession.sharedInstance().isAudioEnabled else { return }
        try? activateAudio()
    }
    private func handleAudioInterruption(_ type: AVAudioSession.InterruptionType, userInfo: [AnyHashable: Any]?) {
        guard visible else { return }
        switch type {
        case .began:
            if !usesCallKit { RTCAudioSession.sharedInstance().audioSessionDidDeactivate(AVAudioSession.sharedInstance()); RTCAudioSession.sharedInstance().isAudioEnabled = false }
        case .ended:
            // The call is still on, so its audio comes back whether or not iOS suggests resuming.
            if !usesCallKit { try? activateAudio() }
        @unknown default: break
        }
    }
    func toggleSpeaker() {
        userSpeaker = true
        if bluetooth { bluetooth = false; speaker = false }
        else if speaker { speaker = false; bluetooth = hasBluetooth }
        else { speaker = true }
        applyRoute()
    }
    func minimize() { if visible { minimized = true } }
    private func autoSpeakerForVideo() { if !userSpeaker && !speaker && (cameraEnabled || cameraShowing || screenShowing) { speaker = true; applyRoute() } }
    private func image(for id: String) -> UIImage? {
        guard let raw = peerAvatars[id], let comma = raw.firstIndex(of: ","), raw.hasPrefix("data:image/") else { return nil }
        guard let data = Data(base64Encoded: String(raw[raw.index(after: comma)...])) else { return nil }
        return UIImage(data: data)
    }
    func emit() {
        var d: [String: Any] = ["active": visible, "minimized": minimized, "peer": peer, "name": peerName, "incoming": incoming, "caller": isCaller]
        if !visible && !endReason.isEmpty { d["reason"] = endReason; endReason = "" }
        if let connectedAt { d["connectedAt"] = Int(connectedAt.timeIntervalSince1970 * 1000) } else { d["connectedAt"] = 0 }
        guard let data = try? JSONSerialization.data(withJSONObject: d), let json = String(data: data, encoding: .utf8) else { return }
        NativeCalls.web?.evaluateJavaScript("window.mizukiNativeCallState&&window.mizukiNativeCallState(\(json))", completionHandler: nil)
    }
    private func problem(_ text: String) -> NSError { NSError(domain: "MushuiCall", code: 1, userInfo: [NSLocalizedDescriptionKey: text]) }
    private func prepare(incoming:Bool=false) async throws {
        let allowed = await withCheckedContinuation { (c: CheckedContinuation<Bool, Never>) in AVAudioSession.sharedInstance().requestRecordPermission { c.resume(returning: $0) } }
        guard allowed else { throw problem("需要麥克風權限，請到 iPhone 設定允許後再撥打或接聽") }
        if AVCaptureDevice.authorizationStatus(for: .video) == .notDetermined { _ = await AVCaptureDevice.requestAccess(for: .video) }
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.allowBluetooth,.mixWithOthers])
        let config = try await request("config")
        let rtc = RTCConfiguration(); rtc.sdpSemantics = .unifiedPlan; rtc.continualGatheringPolicy = .gatherContinually
        rtc.iceServers = (config["iceServers"] as? [[String: Any]] ?? []).map { d in
            let urls = d["urls"] as? [String] ?? [d["urls"] as? String ?? ""]
            return RTCIceServer(urlStrings: urls, username: d["username"] as? String, credential: d["credential"] as? String)
        }
        guard let connection = factory.peerConnection(with: rtc, constraints: RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: ["DtlsSrtpKeyAgreement": "true"]), delegate: self) else { throw problem("無法建立 WebRTC 連線") }
        pc = connection
        let source = factory.audioSource(with: RTCMediaConstraints(mandatoryConstraints: ["googAutoGainControl": "true", "googNoiseSuppression": UserDefaults.standard.string(forKey: "mzNoise") == "off" ? "false" : "true", "googEchoCancellation": "true"], optionalConstraints: nil))
        track = factory.audioTrack(with: source, trackId: "mushui-audio")
        if let track { connection.add(track, streamIds: ["mushui"]) };if !incoming{let video=RTCRtpTransceiverInit();video.direction = .sendRecv;_ = connection.addTransceiver(of:.video,init:video);_ = connection.addTransceiver(of:.video,init:video)}
    }
    private func description(answer: Bool) async throws -> RTCSessionDescription {
        guard let pc else { throw problem("通話未初始化") }
        return try await withCheckedThrowingContinuation { continuation in
            let completion: (RTCSessionDescription?, Error?) -> Void = { sdp, error in
                if let sdp { continuation.resume(returning: sdp) } else { continuation.resume(throwing: error ?? NSError(domain: "MushuiCall", code: 1, userInfo: [NSLocalizedDescriptionKey: "無法協商通話"])) }
            }
            let constraints = RTCMediaConstraints(mandatoryConstraints: ["OfferToReceiveAudio": "true"], optionalConstraints: nil)
            if answer { pc.answer(for: constraints, completionHandler: completion) } else { pc.offer(for: constraints, completionHandler: completion) }
        }
    }
    private func local(_ s: RTCSessionDescription) async throws {
        guard let pc else { throw problem("通話未初始化") }
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in pc.setLocalDescription(s) { error in if let error { c.resume(throwing: error) } else { c.resume() } } }
    }
    private func remote(_ d: [String: Any]) async throws {
        guard let pc, let sdp = d["sdp"] as? String else { throw problem("無效的通話描述") }
        let s = RTCSessionDescription(type: d["type"] as? String == "offer" ? .offer : .answer, sdp: sdp)
        try await withCheckedThrowingContinuation { (c: CheckedContinuation<Void, Error>) in pc.setRemoteDescription(s) { error in if let error { c.resume(throwing: error) } else { c.resume() } } }
        let waiting = remoteICE; remoteICE = []; for ice in waiting { addICE(ice) }
    }
    private func addICE(_ d: [String: Any]) {
        guard let text = d["candidate"] as? String else { return }
        if pc?.remoteDescription == nil { remoteICE.append(d); return }
        let ice = RTCIceCandidate(sdp: text, sdpMLineIndex: (d["sdpMLineIndex"] as? NSNumber)?.int32Value ?? 0, sdpMid: d["sdpMid"] as? String)
        pc?.add(ice) { _ in }
    }
    private func sendICE(_ d: [String: Any]) async {
        if callID.isEmpty { queuedICE.append(d); return }
        _ = try? await request("ice", ["id": callID, "candidate": d])
    }
    private func flushICE() async { let pending = queuedICE; queuedICE = []; for d in pending { await sendICE(d) } }
    private func start() async throws {
        try await prepare(); let s = try await description(answer: false); try await local(s)
        let r = try await request("start", ["to": peer, "offer": ["type": "offer", "sdp": s.sdp]])
        guard let id = r["id"] as? String else { throw problem("伺服器未建立通話") }; callID = id; await flushICE(); message = "等待對方接聽…"
        if usesCallKit, let uuid = callUUID { provider.reportOutgoingCall(with: uuid, startedConnectingAt: Date()) }
    }
    private func answer() async throws {
        guard let offer else { throw problem("通話已結束") }; incoming = false
        try await prepare(incoming:true); try await remote(offer); for transceiver in pc?.transceivers ?? [] where transceiver.mediaType == .video { var directionError:NSError?;transceiver.setDirection(.sendRecv,error:&directionError);if let directionError{throw directionError} }; let s = try await description(answer: true); try await local(s)
        _ = try await request("answer", ["id": callID, "answer": ["type": "answer", "sdp": s.sdp]])
        await flushICE(); message = "正在連線…"
    }
    func acceptFromUI() { if !usesCallKit { Task { do { try await answer(); try self.activateAudio() } catch { fail(error) } };return }; guard let uuid = callUUID else { return }; controller.request(CXTransaction(action: CXAnswerCallAction(call: uuid))) { [weak self] error in if let error { Task { @MainActor in self?.fail(error) } } } }
    func endFromUI() { if endReason.isEmpty { endReason = "按了掛斷" }; if !usesCallKit {Task {await end()};return};guard let uuid = callUUID else { cleanup(); return }; controller.request(CXTransaction(action: CXEndCallAction(call: uuid))) { [weak self] error in if error != nil { Task { @MainActor in await self?.end() } } } }
    func toggleMute() { muted.toggle(); track?.isEnabled = !muted }
    private func end() async { if !callID.isEmpty { _ = try? await request("end", ["id": callID, "force": true]) }; cleanup() }
    private func cleanup() {
        if screenSharing { RPScreenRecorder.shared().stopCapture { _ in } }; screenSharing=false;screenPaused=false;remoteScreenPaused=false;screenTrack=nil;screenSource=nil;screenCapturer=nil;peerBackground=nil
        capturer?.stopCapture();capturer=nil;localVideo=nil;localPreview=nil;remoteCamera=nil;remoteScreen=nil;cameraEnabled=false;cameraShowing=false;screenShowing=false;cameraError="";
        previousPC?.close();previousPC=nil
        pc?.close(); pc = nil; track = nil; offer = nil; queuedICE = []; remoteICE = []
        transferID="";transferInitiator=false
        callID = ""; callUUID = nil; visible = false; incoming = false; muted = false
        RTCAudioSession.sharedInstance().isAudioEnabled = false
        if !usesCallKit { RTCAudioSession.sharedInstance().audioSessionDidDeactivate(AVAudioSession.sharedInstance()); try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }
    private func fail(_ error: Error) { endReason = "連線失敗：" + error.localizedDescription; message = error.localizedDescription; lastError = error.localizedDescription; if usesCallKit, let uuid = callUUID { provider.reportCall(with: uuid, endedAt: Date(), reason: .failed) }; Task { await end() } }
    private func poll() async {
        keepAudioAlive()
        guard !token.isEmpty, !polling else { return }; polling = true; defer { polling = false }
        do {
            let r = try await request("poll?since=\(cursor)"), calls = r["calls"] as? [[String: Any]] ?? []
            for e in r["events"] as? [[String: Any]] ?? [] {
                cursor = max(cursor, (e["id"] as? NSNumber)?.intValue ?? 0)
                guard let id = e["callid"] as? String, let current = calls.first(where: { $0["id"] as? String == id }), ["ringing", "active"].contains(current["status"] as? String ?? ""), let payload = e["payload"] as? [String: Any] else { continue }
                switch e["kind"] as? String {
                case "offer":
                    if current["status"] as? String != "ringing" { continue }
                    if callID == id { continue }
                    // Only reject as busy when a real call is in progress; a stale panel must not hang up new calls instantly.
                    if visible && !callID.isEmpty && pc != nil { continue } // 3.4.0 r12: busy here must not end it for the friend's other devices
                    if visible { cleanup() }
                    isCaller = false; endReason = ""; callID = id; callUUID = UUID(); peer = e["sender"] as? String ?? "好友";peerName=peerNames[peer] ?? peer;peerImage=image(for:peer);peerBackground=decode(peerBackgrounds[peer]);minimized=false;usesCallKit=true; offer = payload; incoming = true; visible = true; message = "好友語音來電"
                    if UIApplication.shared.applicationState == .active { usesCallKit=false; message = "\(peerName) 來電"; try? AVAudioSession.sharedInstance().setCategory(.playAndRecord,mode:.voiceChat,options:[.allowBluetooth,.mixWithOthers]); continue }
                    let update = CXCallUpdate(); update.remoteHandle = CXHandle(type: .generic, value: peer); update.hasVideo = false;update.localizedCallerName=peerName
                    provider.reportNewIncomingCall(with: callUUID!, update: update) { [weak self] error in if let error { Task { @MainActor in guard let self else{return}; self.usesCallKit=false;self.lastError=error.localizedDescription;self.message="語音來電 · 請在Mizuki內接聽" } } }
                case "handoff-offer":
                    if callID == id, pc != nil, let nextOffer=payload["offer"] as? [String:Any], let nextTransfer=payload["transfer"] as? String {
                        let started=connectedAt;previousPC=pc;pc=nil;track=nil;queuedICE=[];remoteICE=[]
                        transferID=nextTransfer;transferInitiator=false
                        try await prepare(incoming:true);try await remote(nextOffer)
                        let answer=try await description(answer:true);try await local(answer)
                        _=try await request("handoff-answer",["id":id,"transfer":nextTransfer,"answer":["type":"answer","sdp":answer.sdp]])
                        await flushICE();connectedAt=started;message="對方正在切換裝置…"
                    }
                case "handoff-answer": if callID == id, transferID == payload["transfer"] as? String, let answer=payload["answer"] as? [String:Any] { try await remote(answer) }
                case "answer": if callID == id && !transferInitiator { try await remote(payload) }
                case "ice": if callID == id { if transferInitiator && payload["_transfer"] == nil { continue };if let transfer=payload["_transfer"] as? String, transfer != transferID { continue };addICE(payload) }
                case "media": if callID == id {
                    cameraShowing=payload["camera"] as? Bool ?? false
                    screenShowing=payload["screen"] as? Bool ?? false
                    remoteScreenPaused=payload["paused"] as? Bool ?? false
                    refreshIncomingVideoTracks()
                    autoSpeakerForVideo()
                }
                default: break
                }
            }
            // 3.4.0 r12: a call the server no longer lists at all ended long ago; clear it so it can't block new calls.
            if !callID.isEmpty, !transferInitiator, !calls.contains(where:{$0["id"] as? String == callID}) { endReason = "伺服器上已經沒有這通電話"; if usesCallKit,let uuid=callUUID { provider.reportCall(with:uuid,endedAt:Date(),reason:.remoteEnded) };cleanup() }
            if !callID.isEmpty, let c=calls.first(where:{$0["id"] as? String == callID}), c["activeHere"] as? Bool == false, c["transferringHere"] as? Bool != true { endReason = "通話已在另一台裝置";
                if usesCallKit,let uuid=callUUID { provider.reportCall(with:uuid,endedAt:Date(),reason:.answeredElsewhere) };cleanup()
            }
            // Android may publish camera/screen after the SDP answer without a second didAdd callback.
            // Rebind receivers on subsequent signaling polls until the native video view sees frames.
            if cameraShowing || screenShowing { refreshIncomingVideoTracks() }
            // Answered on another device: our incoming call (never answered here) is
            // already active. End the CallKit UI as answeredElsewhere and tidy up
            // locally WITHOUT sending an end — the call itself continues over there.
            if !callID.isEmpty, incoming, pc == nil, let c = calls.first(where: { $0["id"] as? String == callID }), (c["status"] as? String ?? "") == "active" { endReason = "已在另一台裝置接聽";
                if usesCallKit, let uuid = callUUID { provider.reportCall(with: uuid, endedAt: Date(), reason: .answeredElsewhere) }; cleanup()
            }
            if !callID.isEmpty, let c = calls.first(where: { $0["id"] as? String == callID }), !["ringing", "active"].contains(c["status"] as? String ?? "") { endReason = "對方掛斷或通話已結束";
                if usesCallKit, let uuid = callUUID { provider.reportCall(with: uuid, endedAt: Date(), reason: .remoteEnded) }; cleanup()
            }
        } catch { if visible { message = "通話連線：" + error.localizedDescription } }
    }
    // CallKit owns audio activation. Native WebRTC continues when the web UI is suspended.
    func providerDidReset(_ provider: CXProvider) { endReason = "系統重設了通話"; Task { await end() } }
    func provider(_ provider: CXProvider, perform action: CXStartCallAction) { Task { do { try await start(); action.fulfill() } catch { action.fail(); fail(error) } } }
    func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) { Task { do { try await answer(); action.fulfill() } catch { action.fail(); fail(error) } } }
    func provider(_ provider: CXProvider, perform action: CXEndCallAction) { if endReason.isEmpty { endReason = "系統通話畫面結束了通話（例如按了側邊鍵）" }; Task { await end(); action.fulfill() } }
    func provider(_ provider: CXProvider, perform action: CXSetMutedCallAction) { muted = action.isMuted; track?.isEnabled = !muted; action.fulfill() }
    func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) { RTCAudioSession.sharedInstance().audioSessionDidActivate(audioSession); RTCAudioSession.sharedInstance().isAudioEnabled = true; applyRoute() }
    func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) { RTCAudioSession.sharedInstance().audioSessionDidDeactivate(audioSession); RTCAudioSession.sharedInstance().isAudioEnabled = false }
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange stateChanged: RTCSignalingState) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didAdd stream: RTCMediaStream) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didRemove stream: RTCMediaStream) {}
    func peerConnectionShouldNegotiate(_ peerConnection: RTCPeerConnection) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceGatheringState) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didRemove candidates: [RTCIceCandidate]) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didOpen dataChannel: RTCDataChannel) {}
    func peerConnection(_ peerConnection: RTCPeerConnection, didGenerate candidate: RTCIceCandidate) {
        let d: [String: Any] = ["candidate": candidate.sdp, "sdpMLineIndex": candidate.sdpMLineIndex, "sdpMid": candidate.sdpMid ?? ""]
        Task { @MainActor in await sendICE(d) }
    }
    func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceConnectionState) {
        Task { @MainActor in
            guard self.pc === peerConnection else { return }
            if newState == .connected || newState == .completed {
                if transferInitiator && !transferID.isEmpty { let transfer=transferID;transferInitiator=false;do{_=try await request("handoff-ready",["id":callID,"transfer":transfer])}catch{cleanup();return} }
                previousPC?.close();previousPC=nil
                message = "通話中"; if connectedAt == nil { connectedAt = Date() }; if !usesCallKit { try? activateAudio() } else { applyRoute() }; if usesCallKit, let uuid = callUUID { provider.reportOutgoingCall(with: uuid, connectedAt: Date()) } }
            if newState == .failed, let previous=previousPC { pc?.close();pc=previous;previousPC=nil;transferID="";message="裝置切換未完成，原通話繼續";return }
            // 3.4.1: a dropped connection no longer hangs up at once (switching Wi-Fi / mobile data, or the other side
            // reloading, made iPhone calls end by themselves). Like Android and the computer, a call that was connected
            // waits for the other side to come back; only one that never connected gives up after 45 seconds.
            if newState == .failed || newState == .disconnected {
                message = "連線中斷，等待重新連上…"
                if connectedAt == nil, newState == .failed {
                    let pcNow = peerConnection
                    Task { @MainActor in try? await Task.sleep(nanoseconds: 45_000_000_000); if self.pc === pcNow, self.connectedAt == nil, self.visible { self.fail(self.problem("通話一直連不上，請檢查網路")) } }
                }
            }
        }
    }

    // A native WebRTC remote receiver can exist before Android replaces its empty video sender.
    // Do not rely solely on didAdd: rebind both negotiated tracks when the media signal arrives.
    private func refreshIncomingVideoTracks(){
        guard let connection=pc else{return}
        for transceiver in connection.transceivers where transceiver.mediaType == .video {
            guard let video=transceiver.receiver.track as? RTCVideoTrack else{continue}
            if transceiver.mid == "2" { if remoteScreen !== video { remoteScreen=video } }
            else if transceiver.mid == "1" { if remoteCamera !== video { remoteCamera=video } }
        }
    }
    func peerConnection(_ connection:RTCPeerConnection,didAdd receiver:RTCRtpReceiver,streams:[RTCMediaStream]){
        Task{@MainActor in self.refreshIncomingVideoTracks()}
    }
    // Video senders start near 300 kbps; raise the ceiling so camera and live screen stay sharp and smooth.
    private func tuneVideo(_ sender: RTCRtpSender, bitrate: Int, fps: Int) {
        let params = sender.parameters
        for encoding in params.encodings {
            encoding.maxBitrateBps = NSNumber(value: bitrate)
            encoding.maxFramerate = NSNumber(value: fps)
        }
        sender.parameters = params
    }
    func toggleCamera(){Task{@MainActor in
        guard let pc=self.pc else { cameraError="通話連線尚未建立"; return }
        guard let sender=pc.transceivers.first(where:{$0.mid=="1"})?.sender else { cameraError="視訊通道未建立，請重新撥打";return }
        if cameraEnabled {
            sender.track=nil
            await capturer?.stopCapture()
            capturer=nil;localVideo=nil;localPreview=nil;cameraEnabled=false;cameraError=""
        } else {
            guard await AVCaptureDevice.requestAccess(for:.video) else {cameraError="需要相機權限，請到 iPhone 設定允許";return}
            cameraError=""
            let source=factory.videoSource(),capture=RTCCameraVideoCapturer(delegate:source)
            let next=factory.videoTrack(with:source,trackId:"mushui-camera")
            // Capture must actually start before publishing a sender track or a preview.
            do {
                try await startCapture(capture,front:usingFront)
                guard self.pc === pc else { await capture.stopCapture(); return }
                capturer=capture;localVideo=next;sender.track=next;tuneVideo(sender,bitrate:2_500_000,fps:30)
                cameraEnabled=true;localPreview=next;autoSpeakerForVideo()
            } catch {
                await capture.stopCapture();sender.track=nil
                capturer=nil;localVideo=nil;localPreview=nil;cameraEnabled=false
                cameraError="相機啟動失敗："+error.localizedDescription
                message=cameraError
            }
        }
        _ = try? await request("media",["id":callID,"media":mediaState()])
    }}
    private func startCapture(_ capture:RTCCameraVideoCapturer,front:Bool) async throws {
        let devices=RTCCameraVideoCapturer.captureDevices()
        guard let device=devices.first(where:{$0.position == (front ? .front : .back)}) ?? devices.first else{throw problem("找不到相機")}
        let formats=RTCCameraVideoCapturer.supportedFormats(for:device)
        // Prefer a common camera format which genuinely supports >=24 FPS.
        let capable=formats.filter{ f in f.videoSupportedFrameRateRanges.contains{ $0.maxFrameRate >= 24 } }
        let sorted=capable.sorted{ a,b in
            let x=CMVideoFormatDescriptionGetDimensions(a.formatDescription)
            let y=CMVideoFormatDescriptionGetDimensions(b.formatDescription)
            let da=abs(Int(x.width)*Int(x.height)-1280*720)
            let db=abs(Int(y.width)*Int(y.height)-1280*720)
            return da<db
        }
        guard let format=sorted.first ?? formats.first else{throw problem("相機不支援的格式")}
        let fps=min(30,Int(format.videoSupportedFrameRateRanges.map{$0.maxFrameRate}.max() ?? 30))
        try await capture.startCapture(with:device,format:format,fps:max(1,fps))
    }
    func switchCamera(){Task{@MainActor in
        guard cameraEnabled,let capture=capturer else{return}
        let next = !usingFront
        await capture.stopCapture()
        do{try await startCapture(capture,front:next);usingFront=next}catch{message=error.localizedDescription;try? await startCapture(capture,front:usingFront)}
    }}

    private func decode(_ raw: String?) -> UIImage? {
        guard let raw, raw.hasPrefix("data:image/"), let comma = raw.firstIndex(of: ","), let data = Data(base64Encoded: String(raw[raw.index(after: comma)...])) else { return nil }
        return UIImage(data: data)
    }
    static func blend(_ color:UIColor,with other:UIColor,amount:CGFloat)->UIColor {
        var r:CGFloat=0,g:CGFloat=0,b:CGFloat=0,a:CGFloat=0
        var x:CGFloat=0,y:CGFloat=0,z:CGFloat=0,w:CGFloat=0
        color.getRed(&r,green:&g,blue:&b,alpha:&a)
        other.getRed(&x,green:&y,blue:&z,alpha:&w)
        return UIColor(red:r*(1-amount)+x*amount,green:g*(1-amount)+y*amount,blue:b*(1-amount)+z*amount,alpha:1)
    }
    static func color(_ hex: String?) -> UIColor? {
        guard var h = hex?.trimmingCharacters(in: .whitespaces), h.hasPrefix("#") else { return nil }
        h.removeFirst(); if h.count == 3 { h = h.map { "\($0)\($0)" }.joined() }
        guard h.count >= 6, let v = UInt32(h.prefix(6), radix: 16) else { return nil }
        return UIColor(red: CGFloat((v >> 16) & 0xff) / 255, green: CGFloat((v >> 8) & 0xff) / 255, blue: CGFloat(v & 0xff) / 255, alpha: 1)
    }
    private func mediaState() -> [String: Any] {
        var m: [String: Any] = ["camera": cameraEnabled, "screen": screenSharing, "muted": muted]
        if screenSharing && screenPaused { m["paused"] = true }
        return m
    }
    private func sendMedia() async { if !callID.isEmpty { _ = try? await request("media", ["id": callID, "media": mediaState()]) } }
    func setScreenPaused(_ paused: Bool) { guard screenSharing, screenPaused != paused else { return }; screenPaused = paused; Task { await sendMedia() } }
    nonisolated static func screenHandler(source: RTCVideoSource, capturer: RTCVideoCapturer) -> (CMSampleBuffer, RPSampleBufferType, Error?) -> Void {
        return { sample, type, error in
            guard error == nil, type == .video, let pixel = CMSampleBufferGetImageBuffer(sample) else { return }
            let seconds = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sample))
            let frame = RTCVideoFrame(buffer: RTCCVPixelBuffer(pixelBuffer: pixel), rotation: ._0, timeStampNs: Int64(seconds * 1_000_000_000))
            source.capturer(capturer, didCapture: frame)
        }
    }
    // iOS can only live-share this app's own screen without a broadcast extension; it pauses while the app is in the background.
    func toggleScreen() {
        guard let pc else { return }
        let recorder = RPScreenRecorder.shared()
        let sender = pc.transceivers.first(where: { $0.mid == "2" })?.sender
        if screenSharing {
            recorder.stopCapture { _ in }
            sender?.track = nil; screenTrack = nil; screenSource = nil; screenCapturer = nil
            screenSharing = false; screenPaused = false
            Task { await sendMedia() }
            return
        }
        guard recorder.isAvailable else { message = "這台 iPhone 目前無法直播畫面"; return }
        guard let sender else { message = "這通電話無法直播畫面，請重新撥打"; return }
        let source = factory.videoSource()
        source.adaptOutputFormat(toWidth: 1080, height: 1920, fps: 24)
        let cap = RTCVideoCapturer(delegate: source)
        let track = factory.videoTrack(with: source, trackId: "mushui-screen")
        sender.track = track
        tuneVideo(sender, bitrate: 4_000_000, fps: 24)
        screenSource = source; screenCapturer = cap; screenTrack = track
        recorder.isMicrophoneEnabled = false
        recorder.startCapture(handler: NativeCalls.screenHandler(source: source, capturer: cap)) { [weak self] error in
            Task { @MainActor in
                guard let self else { return }
                if let error { self.message = "直播失敗：" + error.localizedDescription; sender.track = nil; self.screenTrack = nil; return }
                self.screenSharing = true; self.screenPaused = false
                await self.sendMedia()
            }
        }
    }
}
