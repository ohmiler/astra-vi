import * as T from 'three'
import { V } from './math'
import { district } from './roads'
export const el = (id: string) => document.getElementById(id)!
export function html(id: string, s: string) {
  if (el(id).innerHTML !== s) el(id).innerHTML = s
}
export function promptAt(p: V, cam: T.Camera, key: string, s: string) {
  const v = p.clone().project(cam),
    e = el('prompt')
  e.style.left = 50 + v.x * 50 + '%'
  e.style.top = 50 - v.y * 50 + '%'
  html('prompt', Math.abs(v.z) > 1 ? '' : '<kbd>' + key + '</kbd> ' + s)
}
export function hud(p: V, speed?: number, km = false) {
  html('place', district(p) + '<small>Solara Bay</small>')
  html(
    'speed',
    speed === undefined
      ? ''
      : Math.round(Math.abs(speed) * (km ? 3.6 : 2.237)) + ' <span>' + (km ? 'KM/H' : 'MPH') + '</span>',
  )
}
