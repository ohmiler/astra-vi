import { Bout, roster, roundTicks, type Boxer } from './boxing'
import { Ringside } from './ringside'
import { el, html } from './ui'
import { dt } from './math'
import type { Input } from './input'
import type { Sound } from './audio'
import type { Wallet } from './save'
import './club.css'

export class Club {
  active = false
  preview = true
  time = 0
  bout!: Bout
  private level = 0
  private attempt = 0
  private panel = ''
  private lang?: boolean
  constructor(
    private stage: Ringside,
    private wallet: Wallet,
    private audio: Sound,
    private leave: () => void,
  ) {}
  open(cars: Parameters<Ringside['enter']>[0]) {
    this.stage.enter(cars)
    this.active = true
    el('hud').hidden = true
    el('bout').hidden = false
    this.select(this.level)
  }
  close() {
    this.stage.leave()
    this.active = false
    el('bout').hidden = true
    html('bout', '')
  }
  private select(level: number, preview = true) {
    this.preview = preview
    this.level = level
    this.stage.choose(level)
    this.bout = new Bout(level, 713 + this.attempt * 151, (cue) =>
      this.audio.ringside(cue, this.wallet.data.settings.volume),
    )
    if (!preview) this.attempt++
    this.panel = ''
  }
  key(code: string) {
    if (code === 'KeyB') return this.leave()
    if (!this.preview && (!this.bout.outcome || this.bout.finishTicks < 36)) return
    if (code === 'Enter' || code === 'NumpadEnter') this.select(this.level, false)
    if (/^Digit[123]$/.test(code)) this.select(Number(code.slice(-1)) - 1)
  }
  tick(input: Input) {
    this.time += dt
    if (this.preview) return
    const tap = input.pressed
    const b = this.bout
    b.tick({
      x: input.axis('KeyD', 'KeyA'),
      z: input.axis('KeyS', 'KeyW'),
      guard: input.key('KeyL') || tap.has('KeyL'),
      move: tap.has('Space')
        ? 'dodge'
        : tap.has('KeyK')
          ? 'power'
          : tap.has('KeyJ')
            ? 'quick'
            : undefined,
    })
    if (b.outcome && !b.finishTicks) b.settle(this.wallet)
  }
  render(t: number) {
    const b = this.bout,
      settings = this.wallet.data.settings
    const tr = (en: string, th: string) => (settings.thai ? th : en)
    const result = !!b.outcome && b.finishTicks >= 36
    this.stage.render(b, this.time, t, this.preview)
    const panel = this.preview ? 'select' : result ? 'result' : 'play'
    const rival = roster[this.level]
    const ranks = [tr('Rookie', 'มือใหม่'), tr('Contender', 'มืออาชีพ'), tr('Champion', 'แชมป์')]
    const records = this.wallet.data.records
    if (this.panel !== panel || this.lang !== settings.thai) {
      this.panel = panel
      this.lang = settings.thai
      el('bout').dataset.panel = panel
      const bar = (i: number, name: string, tag: string) =>
        '<div class="fighter"><div class="identity"><em>' +
        tag +
        '</em><strong>' +
        name +
        '</strong><span id="points' +
        i +
        '">100</span></div>' +
        '<div class="life"><i id="life' +
        i +
        '"></i></div><div class="energy"><i id="energy' +
        i +
        '"></i></div>' +
        '<div class="call" id="call' +
        i +
        '"></div></div>'
      const center =
        '<div class="clock"><small>TIDE CLUB</small><b id="ticks"></b><small>' +
        tr('SOLARA BAY', 'โซลารา เบย์') +
        '</small></div>'
      const header =
        '<header>' +
        bar(0, 'Ray Calder', tr('YOU', 'คุณ')) +
        center +
        bar(1, rival.name, ranks[this.level]) +
        '</header>'
      const controls = [
        ['WASD', tr('Move', 'เคลื่อนที่')],
        ['J', tr('Quick', 'ชกเบา')],
        ['K', tr('Power', 'ชกหนัก')],
        ['L', tr('Hold guard', 'กดค้างตั้งการ์ด')],
        ['Space', tr('Dodge', 'หลบ')],
        ['B', tr('Leave', 'ออก')],
      ]
      const footer =
        '<footer>' +
        controls
          .map(([key, action]) => '<span><kbd>' + key + '</kbd>' + action + '</span>')
          .join('') +
        '</footer>'
      const win = b.outcome === 'win'
      const caption = win
        ? tr('Victory', 'ชนะ')
        : b.outcome === 'loss'
          ? tr('Defeat', 'แพ้')
          : tr('Draw', 'เสมอ')
      const outcome =
        '<div class="decision"><strong>' +
        caption +
        '</strong><span>' +
        [
          b.hero.hits + ' ' + tr('hits', 'ครั้งที่ชกโดน'),
          b.hero.blocks + ' ' + tr('blocks', 'บล็อก'),
          tr('Best combo', 'คอมโบสูงสุด') + ' ×' + b.hero.best,
        ].join(' · ') +
        '</span>' +
        (b.award ? '<b>+$' + b.award + '</b>' : '') +
        '</div>'
      const paid = this.wallet.data.paid.includes('Tide.' + this.level)
      const wins = records['Tide.' + this.level + '.wins'] || 0
      const choose =
        '<div class="match">' +
        (result
          ? outcome
          : '<p>' +
            tr('Choose an opponent', 'เลือกคู่ชก') +
            ' &nbsp; / &nbsp; ' +
            (paid
              ? wins + ' ' + tr('wins', 'ชัยชนะ')
              : tr('First win', 'ชนะครั้งแรก') + ' +$' + rival.purse) +
            '</p>') +
        '<div class="lineup">' +
        roster
          .map(
            (r, i) =>
              '<button data-code="Digit' +
              (i + 1) +
              '" aria-pressed="' +
              (i === this.level) +
              '"><kbd>' +
              (i + 1) +
              '</kbd>' +
              r.name +
              '</button>',
          )
          .join('') +
        '<button class="ready" data-code="Enter">' +
        (result ? tr('Rematch', 'ชกอีกครั้ง') : tr('Fight', 'เริ่มชก')) +
        ' <kbd>Enter</kbd></button></div></div>'
      html(
        'bout',
        header + '<div id="announcement"></div>' + (this.preview || result ? choose : '') + footer,
      )
      el('bout')
        .querySelectorAll('button')
        .forEach(
          (btn) =>
            (btn.onclick = () => {
              btn.blur()
              this.key(btn.dataset.code!)
            }),
        )
    }
    html('ticks', String(Math.ceil(b.remaining / 60)).padStart(2, '0'))
    const banner =
      this.preview || b.outcome
        ? ''
        : b.countdown
          ? String(Math.ceil(b.countdown / 30))
          : b.remaining > roundTicks - 23
            ? tr('Fight', 'เริ่มชก')
            : ''
    html('announcement', banner)
    const readout = (p: Boxer, index: number) => {
      const hp = el('life' + index),
        energy = el('energy' + index)
      hp.style.transform = 'scaleX(' + p.health / 100 + ')'
      energy.style.transform = 'scaleX(' + p.stamina / 100 + ')'
      energy.style.backgroundColor = p.stamina < 20 ? '#ff9e54' : ''
      html('points' + index, String(p.health))
      const labels = {
        hit: tr('Hit', 'โดนชก'),
        block: tr('Blocked', 'ป้องกันได้'),
        break: tr('Guard broken', 'การ์ดแตก'),
        parry: tr('Perfect guard', 'การ์ดสมบูรณ์'),
        tired: tr('Low stamina', 'พลังงานต่ำ'),
        evade: tr('Dodged', 'หลบได้'),
        miss: tr('Miss', 'พลาด'),
        '': '',
      }
      const call =
        p.winding && index === 1
          ? p.state === 'power'
            ? tr('Power incoming', 'ระวังหมัดหนัก')
            : tr('Quick incoming', 'ระวังหมัดเบา')
          : p.chain > 1
            ? tr('Combo', 'คอมโบ') + ' ×' + p.chain
            : labels[p.notice] || (p.state === 'guard' ? tr('Guard', 'ตั้งการ์ด') : '')
      html('call' + index, b.outcome ? '' : call)
    }
    readout(b.hero, 0)
    readout(b.rival, 1)
  }
}
