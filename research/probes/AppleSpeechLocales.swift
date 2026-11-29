import Foundation
import Speech

// Read system asset inventories. This probe neither installs assets nor starts recognition.
struct LocaleStatus: Codable {
    let locale: String
    let speechEquivalent: String?
    let speechInstalled: Bool
    let dictationEquivalent: String?
    let dictationInstalled: Bool
}

struct Probe: Codable {
    let system: String
    let speechTranscriberAvailable: Bool
    let locales: [LocaleStatus]
}

let speechAssets = Set(await SpeechTranscriber.installedLocales.map { $0.identifier(.bcp47) })
let dictationAssets = Set(await DictationTranscriber.installedLocales.map { $0.identifier(.bcp47) })
var rows: [LocaleStatus] = []
for id in ["en-US", "de-DE", "fr-FR", "es-ES"] {
    let locale = Locale(identifier: id)
    let speech = await SpeechTranscriber.supportedLocale(equivalentTo: locale)?.identifier(.bcp47)
    let dictation = await DictationTranscriber.supportedLocale(equivalentTo: locale)?.identifier(.bcp47)
    rows.append(LocaleStatus(locale: id, speechEquivalent: speech,
                             speechInstalled: speech.map(speechAssets.contains) ?? false,
                             dictationEquivalent: dictation,
                             dictationInstalled: dictation.map(dictationAssets.contains) ?? false))
}
let encoder = JSONEncoder()
encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
let probe = Probe(system: ProcessInfo.processInfo.operatingSystemVersionString,
                  speechTranscriberAvailable: SpeechTranscriber.isAvailable, locales: rows)
print(String(decoding: try encoder.encode(probe), as: UTF8.self))
