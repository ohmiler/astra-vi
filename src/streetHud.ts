import type { StreetFight } from './streetFight'
import type { Boxer } from './boxing'
import { el, html } from './ui'
import './street.css'

export function streetHud(fight: StreetFight, thai: boolean) {
  const f = fight.current,
    hud = el('skirmish')
  hud.hidden = !f
  if (!f) return
  const b = f.bout
  const tr = (en: string, th: string) => (thai ? th : en)
  const lines = {
    block: tr('Blocked', 'ป้องกันได้'),
    hit: tr('Hit', 'โดนชก'),
    break: tr('Guard broken', 'การ์ดแตก'),
    parry: tr('Perfect guard', 'ตั้งการ์ดถูกจังหวะ'),
    evade: tr('Dodged', 'หลบได้'),
    miss: tr('Miss', 'พลาด'),
    tired: tr('Exhausted', 'หมดแรง'),
    '': '',
  }
  if (!hud.children.length) {
    const row = (i: number) =>
      '<div class="combatant"><div><b id="fighter' +
      i +
      '"></b><span id="feedback' +
      i +
      '"></span><em id="hp' +
      i +
      '"></em></div><div class="meter"><i id="health' +
      i +
      '"></i></div><div class="meter reserve"><i id="stamina' +
      i +
      '"></i></div></div>'
    html('skirmish', row(0) + row(1))
  }
  const render = (i: number, name: string, p: Boxer) => {
    html('fighter' + i, name)
    html('hp' + i, String(Math.ceil(p.health)))
    el('health' + i).style.transform = 'scaleX(' + p.health / (i ? f.brain.maxHealth : 100) + ')'
    el('stamina' + i).style.transform = 'scaleX(' + p.stamina / 100 + ')'
    const text = f.release
      ? tr('Leaving', 'ถอนตัว')
      : b.outcome
        ? b.outcome === 'draw'
          ? tr('Draw', 'เสมอ')
          : Number(b.outcome === 'loss') === i
            ? tr('Won', 'ชนะ')
            : tr('Down', 'ล้ม')
        : p.winding && i
          ? p.state === 'power'
            ? tr('Power incoming', 'ระวังหมัดหนัก')
            : tr('Quick incoming', 'ระวังหมัดเบา')
          : p.chain > 1
            ? tr('Combo', 'คอมโบ') + ' ×' + p.chain
            : lines[p.notice] ||
              (p.state === 'guard' ? tr('Guard', 'ตั้งการ์ด') : p.stamina < 13 ? lines.tired : '')
    html('feedback' + i, text)
  }
  render(0, 'Ray Calder', b.hero)
  render(1, fight.name, b.rival)
  html('prompt', '')
  html(
    'hint',
    b.outcome
      ? tr('Returning to free roam', 'กำลังกลับสู่โหมดสำรวจเมือง')
      : tr(
          '<kbd>J</kbd>Quick &nbsp; <kbd>K</kbd>Power &nbsp; <kbd>L</kbd>Guard &nbsp; <kbd>Space</kbd>Dodge &nbsp; <kbd>Q</kbd>Leave',
          '<kbd>J</kbd>ชกเบา &nbsp; <kbd>K</kbd>ชกหนัก &nbsp; <kbd>L</kbd>ตั้งการ์ด &nbsp; <kbd>Space</kbd>หลบ &nbsp; <kbd>Q</kbd>ถอนตัว',
        ),
  )
}
