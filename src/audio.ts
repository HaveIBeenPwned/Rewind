import type { Scene } from './story'

const melody = [62,65,69,72,74,77,81]
const musicLevel = .2
const musicRate = .94
const hz = (note:number) => 440 * 2**((note-69)/12)
export type Accent = 'arrival' | 'new' | 'year' | 'reveal'

export class Score {
  private voices = new Set<OscillatorNode>()
  private origin = 0
  private buffers = new Map<string,Promise<AudioBuffer>>()
  private music?: { source:AudioBufferSourceNode; volume:GainNode }
  private revision = 0
  private running = false
  private lastAccent = -Infinity
  private output: GainNode
  private musicBus: GainNode

  constructor(readonly context:AudioContext, private track:string, private status:(message:string)=>void) {
    this.output = context.createGain()
    this.output.gain.value = .7
    this.output.connect(context.destination)
    this.musicBus = context.createGain()
    this.musicBus.gain.value = musicLevel
    const bass = context.createBiquadFilter()
    bass.type = 'lowshelf'
    bass.frequency.value = 150
    bass.gain.value = -5
    const treble = context.createBiquadFilter()
    treble.type = 'highshelf'
    treble.frequency.value = 3500
    treble.gain.value = -4
    this.musicBus.connect(bass).connect(treble).connect(this.output)
  }

  private note(frequency:number, time:number, length:number, level:number, wave:OscillatorType='sine', end=frequency, attack=.008) {
    if (this.voices.size >= 24) return
    const osc = this.context.createOscillator()
    const volume = this.context.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(frequency,time)
    osc.frequency.exponentialRampToValueAtTime(end,time+length*.65)
    volume.gain.setValueAtTime(0,time)
    volume.gain.linearRampToValueAtTime(level,time+attack)
    volume.gain.exponentialRampToValueAtTime(.0001,time+length)
    osc.connect(volume).connect(this.output)
    this.voices.add(osc)
    osc.onended = () => {
      this.voices.delete(osc)
      osc.disconnect()
      volume.disconnect()
    }
    osc.start(time)
    osc.stop(time+length)
  }

  stop() {
    this.running = false
    this.fade(.035)
    const now = this.context.currentTime
    this.output.gain.cancelScheduledValues(now)
    this.output.gain.setTargetAtTime(0,now,.004)
    for (const voice of this.voices) voice.stop(now+.02)
    this.voices.clear()
    this.lastAccent = -Infinity
  }

  start(offset:number) {
    if (this.running) return
    this.running = true
    this.origin = this.context.currentTime - offset
    this.output.gain.setTargetAtTime(.7,this.context.currentTime,.012)
    void this.select(this.track)
  }

  private fade(seconds:number) {
    this.revision++
    if (!this.music) return
    const {source,volume} = this.music
    this.music = undefined
    const now = this.context.currentTime
    volume.gain.setTargetAtTime(0,now,seconds/5)
    source.stop(now+seconds)
  }

  private async load(track:string) {
    const response = await fetch(`/${track}.mp3`)
    if (!response.ok) throw Error(`Music request failed: ${response.status}`)
    return this.context.decodeAudioData(await response.arrayBuffer())
  }

  async select(track:string) {
    this.track = track
    this.status('')
    if (!this.running) return
    const revision = ++this.revision
    const pending = this.buffers.get(track) ?? this.load(track)
    this.buffers.set(track,pending)
    let buffer:AudioBuffer
    try {
      buffer = await pending
    } catch {
      this.buffers.delete(track)
      if (revision===this.revision) {
        this.fade(.25)
        this.status('Music unavailable. Choose another soundtrack or retry on replay.')
      }
      return
    }
    // A later selection, pause or replay can supersede a pending decode.
    if (revision!==this.revision) return
    const now = this.context.currentTime
    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = musicRate
    source.loop = true
    const volume = this.context.createGain()
    volume.gain.setValueAtTime(0,now)
    volume.gain.setTargetAtTime(1,now,this.music ? .12 : .09)
    source.connect(volume).connect(this.musicBus)
    source.onended = () => { source.disconnect(); volume.disconnect() }
    this.fade(.6)
    source.start(now,((now-this.origin)*musicRate)%buffer.duration)
    this.music = {source,volume}
  }

  accent(type:Accent, ordinal:number) {
    const now = this.context.currentTime
    if (now-this.lastAccent < .105) return
    this.lastAccent = now
    if (type==='arrival' || type==='new') {
      // A rapid sequence holds the music down rather than pumping between icons.
      const gain = this.musicBus.gain
      gain.cancelScheduledValues(now)
      gain.setTargetAtTime(.12,now,.012)
      gain.setTargetAtTime(musicLevel,now+.13,.16)
    }
    const pitch = hz(melody[ordinal%melody.length])
    if (type==='reveal') {
      this.note(220,now,.32,.19,'sine',55)
      this.note(880,now,.65,.12)
    } else if (type==='new') {
      this.note(pitch*.5,now,.23,.15,'triangle',pitch)
      this.note(pitch*2,now+.04,.36,.08)
    } else {
      this.note(pitch,now,type==='year'?.26:.13,.105,'sine',pitch*1.01)
    }
  }

  entrance(kind:Scene['kind']) {
    const now = this.context.currentTime
    const closing = kind==='summary'
    if (closing) {
      this.running = false
      this.fade(1.5)
    }
    if (!this.running) this.output.gain.setTargetAtTime(.7,now,.03)
    const notes = closing ? [62,69,74,77] : kind==='question' ? [69,65] : [62,69]
    notes.forEach((key,i)=>this.note(hz(key),now+i*.09,closing ? 1.6 : .55,closing ? .075 : .045,'sine',hz(key),.04))
  }
}
