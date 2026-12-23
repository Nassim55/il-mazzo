import AVFoundation
// One of the Mac's Italian voices reads each line, into files, and says where its words fall (words.js).
//   voice <voice> <speed> <folder>, with a JSON array of lines on stdin
// writes <folder>/<n>.raw (16-bit mono) and <folder>/words.json: for each line, its samples a second (hz) and, for each
// word, [its first letter's place in the line, the sample it starts at]. The voice says it's about to say a word just
// before it hands over that word's sound, so what has come so far is where the word starts.
let args = CommandLine.arguments, out = args[3]
let lines = try! JSONDecoder().decode([String].self, from: FileHandle.standardInput.readDataToEndOfFile())
guard let voice = AVSpeechSynthesisVoice.speechVoices().first(where: { $0.language == "it-IT" && $0.name.hasPrefix(args[1]) }) else { FileHandle.standardError.write("this Mac has no Italian voice called \(args[1])\n".data(using: .utf8)!); exit(2) }
var pcm = Data(), at: [[Int]] = [], hz = 0.0
class Ear: NSObject, AVSpeechSynthesizerDelegate {
  func speechSynthesizer(_ s: AVSpeechSynthesizer, willSpeakRangeOfSpeechString r: NSRange, utterance: AVSpeechUtterance) { at.append([r.location, pcm.count / 2]) }
}
var said: [[String: Any]] = []
for (n, line) in lines.enumerated() {
  pcm = Data(); at = []
  var done = false
  let synth = AVSpeechSynthesizer(), ear = Ear()
  synth.delegate = ear
  let u = AVSpeechUtterance(string: line)
  u.voice = voice; u.rate = Float(args[2])!
  synth.write(u) { b in
    guard let p = b as? AVAudioPCMBuffer else { return }
    if p.frameLength == 0 { done = true; return }
    hz = p.format.sampleRate
    if let f = p.floatChannelData { for i in 0..<Int(p.frameLength) { var v = Int16(max(-1, min(1, f[0][i])) * 32000).littleEndian; withUnsafeBytes(of: &v) { pcm.append(contentsOf: $0) } } }
    else if let f = p.int16ChannelData { for i in 0..<Int(p.frameLength) { var v = f[0][i].littleEndian; withUnsafeBytes(of: &v) { pcm.append(contentsOf: $0) } } }
  }
  let end = Date().addingTimeInterval(60)
  while !done && Date() < end { RunLoop.main.run(until: Date().addingTimeInterval(0.01)) }
  if !done || at.isEmpty { FileHandle.standardError.write("it stopped at: \(line)\n".data(using: .utf8)!); exit(3) }
  try! pcm.write(to: URL(fileURLWithPath: "\(out)/\(n).raw"))
  said.append(["hz": hz, "at": at])
}
try! JSONSerialization.data(withJSONObject: said).write(to: URL(fileURLWithPath: "\(out)/words.json"))
