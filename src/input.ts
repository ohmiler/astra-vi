export class Input {
  held = new Set<string>()
  pressed = new Set<string>()
  released = new Set<string>()
  dx = 0
  dy = 0
  drag = false
  constructor(view: HTMLCanvasElement, action: (code: string) => void, blur: () => void) {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (e.code === 'Space' && e.target === document.body) e.preventDefault()
      if (!e.repeat) {
        this.held.add(e.code)
        this.pressed.add(e.code)
        action(e.code)
      }
    })
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code)
      this.released.add(e.code)
    })
    view.onpointerdown = (e) => {
      view.setPointerCapture(e.pointerId)
      this.drag = true
    }
    view.onpointermove = (e) => {
      if (this.drag) {
        this.dx += e.movementX
        this.dy += e.movementY
      }
    }
    view.onlostpointercapture = () => (this.drag = false)
    const stop = () => {
      this.clear()
      blur()
    }
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop()
    })
  }
  key = (c: string) => this.held.has(c)
  axis = (a: string, b: string) => Number(this.key(a)) - Number(this.key(b))
  finish() {
    this.pressed.clear()
    this.released.clear()
  }
  clear() {
    this.held.clear()
    this.finish()
    this.dx = this.dy = 0
    this.drag = false
  }
}
