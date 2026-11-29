import AVFAudio
import CryptoKit
import Darwin
import Foundation
import Speech

struct Clip: Decodable {
  let id: String
  let lang: String
  let audio: String
  let reference: String
  let source: String
  let seconds: Double
  let sha256: String
}

struct Measurement: Encodable {
  let id: String
  let sha256: String
  let source: String
  let reference: String
  let durationSeconds: Double
  let finalSegments: [String]
  let transcript: String
  let wallSeconds: Double
  let error: String?
}

struct Report: Encodable {
  let dateUTC: String
  let hardware: String
  let physicalMemoryBytes: UInt64
  let os: String
  let runtime: String
  let locale: String
  let timing: String
  let rows: [Measurement]
}

func processor() -> String {
  var size = 0
  guard sysctlbyname("machdep.cpu.brand_string", nil, &size, nil, 0) == 0 else { return "Unknown" }
  var buffer = [CChar](repeating: 0, count: size)
  guard sysctlbyname("machdep.cpu.brand_string", &buffer, &size, nil, 0) == 0 else {
    return "Unknown"
  }
  return String(
    decoding: buffer.prefix(while: { $0 != 0 }).map { UInt8(bitPattern: $0) }, as: UTF8.self)
}

let site = URL(
  fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "site",
  isDirectory: true)
let clips = try JSONDecoder().decode(
  [Clip].self, from: Data(contentsOf: site.appending(path: "data/corpus.json")))
let locale = Locale(identifier: "en-US")
guard SpeechTranscriber.isAvailable,
  await SpeechTranscriber.installedLocales.contains(where: { $0.identifier(.bcp47) == "en-US" })
else {
  throw NSError(domain: "The English US SpeechTranscriber asset must already be installed", code: 1)
}

var rows: [Measurement] = []
for clip in clips where clip.lang == "en" {
  let url = site.appending(path: clip.audio)
  let hash = SHA256.hash(data: try Data(contentsOf: url)).map { String(format: "%02x", $0) }
    .joined()
  guard hash == clip.sha256 else {
    throw NSError(domain: "Clip hash mismatch: " + clip.id, code: 2)
  }
  let start = ProcessInfo.processInfo.systemUptime
  var segments: [String] = []
  var failure: String?
  do {
    let file = try AVAudioFile(forReading: url)
    let module = SpeechTranscriber(
      locale: locale, transcriptionOptions: [], reportingOptions: [], attributeOptions: [])
    let analyzer = SpeechAnalyzer(modules: [module])
    try await analyzer.start(inputAudioFile: file, finishAfterFile: true)
    for try await result in module.results {
      if result.isFinal { segments.append(String(result.text.characters)) }
    }
  } catch {
    failure = String(describing: error)
  }
  rows.append(
    Measurement(
      id: clip.id, sha256: hash, source: clip.source, reference: clip.reference,
      durationSeconds: clip.seconds, finalSegments: segments, transcript: segments.joined(),
      wallSeconds: ProcessInfo.processInfo.systemUptime - start, error: failure))
}

let report = Report(
  dateUTC: String(ISO8601DateFormatter().string(from: Date()).prefix(10)),
  hardware: processor(), physicalMemoryBytes: ProcessInfo.processInfo.physicalMemory,
  os: ProcessInfo.processInfo.operatingSystemVersionString,
  runtime:
    "Local SpeechAnalyzer + SpeechTranscriber on macOS; final output only; one pass per file.",
  locale: "en-US",
  timing:
    "Wall time includes AVAudioFile open, fresh analyzer and request, and all final results. Shared OS services can stay warm. No microphone, prompted context, asset download, or cloud recognition.",
  rows: rows)
let encoder = JSONEncoder()
encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
print(String(decoding: try encoder.encode(report), as: UTF8.self))
