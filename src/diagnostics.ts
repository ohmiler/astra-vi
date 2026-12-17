import { View } from './render'
import { Traffic } from './traffic'
import { Activities } from './jobs'
import { Car } from './vehicle'
import { el } from './ui'
export class Diagnostics {
  visible = false
  history: number[] = []
  frames = 0
  constructor(public view: View) {
    view.renderer.info.autoReset = false
  }
  toggle() {
    this.visible = !this.visible
    el('stats').textContent = ''
  }
  update(t: number, steps: number, cars: Car[], traffic: Traffic, jobs: Activities) {
    const info = this.view.renderer.info.render
    this.history.push(t)
    if (this.history.length > 240) this.history.shift()
    if (!this.visible || this.frames++ % 12) return
    const sorted = [...this.history].sort((a, b) => a - b),
      q = (f: number) => sorted[Math.floor(sorted.length * f)].toFixed(1)
    el('stats').textContent = [
      t.toFixed(1) + ' ms    median ' + q(0.5) + '    p95 ' + q(0.95),
      info.calls + ' calls    ' + info.triangles + ' triangles',
      traffic.drivers.filter((v) => v.active).length +
        cars.length +
        ' vehicles    ' +
        traffic.walkers.length +
        ' pedestrians',
      steps + ' steps    ' + cars.reduce((n, c) => n + c.hits, 0) + ' impacts',
      (jobs.job ?? 'FreeRoam') + ' · ' + jobs.phase + ' · ' + jobs.chase,
    ].join('\n')
  }
}
