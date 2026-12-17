import { StreetFight } from './streetFight'
import { streetHud } from './streetHud'
import { Club } from './club'
import { Ringside } from './ringside'
import { drivingHeight } from './cabin'
import { createRae } from './character'
import { FixedClock } from './timing'
import { furnishings } from './assets'
import { Diagnostics } from './diagnostics'
import { Sound } from './audio'
import { Weather } from './weather'
import { Traffic } from './traffic'
import { Photo, Showroom, Ghost, discoveries, vistas } from './extras'
import { Kind } from './vehicle'
import { Navigation, icons } from './navigation'
import { Wallet } from './save'
import { Activities, spots, before, Job, names } from './jobs'
import R from '@dimforge/rapier3d-compat'
import { at, dt, V, clamp, offset } from './math'
import { Physics } from './physics'
import { Car } from './vehicle'
import { Player, home } from './player'
import { Input } from './input'
import { View } from './render'
import { city } from './world'
import { automobile, person, syncCar } from './actors'
import { el, html, promptAt, hud } from './ui'
import { StreetCells } from './streets'
import { nearest, roads } from './roads'
import './style.css'
async function boot() {
  const canvas = el('view') as HTMLCanvasElement
  if (!canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' }))
    throw Error('Enable WebGL 2 and reload')
  await R.init()
  const phy = new Physics(),
    view = new View(canvas),
    { scene, camera, renderer } = view
  const world = city(scene, phy),
    player = new Player(phy),
    rae = createRae()
  const wallet = new Wallet(),
    save = wallet.data,
    settings = save.settings,
    jobs = new Activities(wallet),
    nav = new Navigation(scene, jobs)
  const details = new StreetCells(scene)
  const visitor = person(false, 0x308497, 0x263548, 0xb87753, 6)
  visitor.root.position.copy(spots.Ride)
  visitor.root.position.x += 2.8
  visitor.root.rotation.y = 1.57
  scene.add(visitor.root)
  const pickup = visitor.root.position.clone()
  let passengerCar: Car | undefined
  visitor.root.name = 'Harbor Ride passenger'
  const staff = person(false, 0xde543f, 0x2b3648, 0xc68762, 10)
  staff.root.position.copy(spots.Last)
  staff.root.rotation.y = -1.45
  scene.add(staff.root)
  const coupe = new Car(phy, 'coupe', at(-7.47, -3.78), -0.17),
    cars = [coupe],
    models = [automobile('coupe', save.paint)]
  scene.add(rae.root, models[0].root)
  const climate = new Weather(view),
    audio = new Sound(),
    profiler = new Diagnostics(view)
  window.addEventListener('pointerdown', () => {
    if (!paused) audio.start()
  })
  const traffic = new Traffic(scene, phy),
    photo = new Photo(view, player, wallet),
    shop = new Showroom(view, wallet),
    ghost = new Ghost(scene)
  const owned = new Map<Kind, Car>([['coupe', coupe]])
  function spawn(k: Kind, p: V, a: number, color: string) {
    const m = automobile(k, color),
      car = new Car(phy, k, p, a)
    scene.add(m.root)
    models.push(m)
    cars.push(car)
    return car
  }
  for (const [k, x, z] of [
    ['bike', -11, 14],
    ['suv', -128, -319],
    ['supercar', -166, -484],
    ['coupe', -498, 164],
  ] as const)
    spawn(k, at(x, z), 0, '#35bcad')
  if (save.selected !== 'coupe')
    owned.set(save.selected, spawn(save.selected, at(-8, 8), 0, save.paint))
  const street = new StreetFight(player, traffic, audio, settings, staff, visitor)
  let club: Club | undefined
  function leaveClub() {
    club?.close()
    recover = 0
    el('hud').hidden = hidden
    pause(false)
  }
  function enterClub() {
    if (street.active) return
    if (jobs.active || player.car || player.boarding || player.exiting || !player.ground) {
      toast(tr('Tide Club · Stand on foot in free roam', 'Tide Club · ยืนบนพื้นในโหมดสำรวจเมืองก่อน'))
      return
    }
    club ??= new Club(new Ringside(view, rae), wallet, audio, leaveClub)
    club.open(models.map((m) => m.root))
    pause(false)
  }
  function garage(p: V) {
    show('garage', '', '')
    el('hud').hidden = true
    shop.open(
      (k, color) => {
        const old = owned.get(k)
        const bay = [0, 4, -4]
          .map((z) => at(p.x, p.z + z))
          .find(
            (q) =>
              !cars.some((v) => v !== old && v.pos.distanceTo(q) < 3.2) &&
              !traffic.drivers.some((v) => v.active && v.pos.distanceTo(q) < 4) &&
              !phy.world.intersectionWithShape(
                q.clone().add(at(0, 0, 0.82)),
                { x: 0, y: 0.707, z: 0, w: 0.707 },
                new R.Cuboid(1, 0.73, 2.3),
                undefined,
                undefined,
                undefined,
                old?.body,
              ),
          )
        if (!bay) return false
        const v = old ?? spawn(k, bay, 0, color)
        owned.set(k, v)
        v.reset(bay, -Math.PI / 2)
        models[cars.indexOf(v)].paint.color.set(color)
        player.car = v
        player.shape.setEnabled(false)
        view.look = v.yaw
        return true
      },
      () => pause(false),
    )
  }
  const fixed = new FixedClock()
  let paused = false,
    hidden = false,
    last = performance.now(),
    time = 0,
    recover = 0,
    message = 0
  function toast(s: string) {
    html('toast', s)
    message = time + 3
  }
  let lastHeat = 0,
    lastShot = 0,
    storageAlerted = wallet.temporary
  let menu = '',
    hour = 18.25
  const loc = () => player.car?.pos ?? player.pos
  const tr = (en: string, th: string) => (settings.thai ? th : en)
  const button = (id: string, title: string) => '<button id="' + id + '">' + title + '</button>'
  const on = (id: string, f: () => void) => (el(id).onclick = f)
  function show(type: string, title: string, content: string) {
    audio.pause()
    paused = true
    menu = type
    fixed.reset()
    input.clear()
    html('overlay', '<div class="sheet"><h2>' + title + '</h2>' + content + '</div>')
  }
  function atlas() {
    show('map', '', '')
    html(
      'overlay',
      '<div class="atlas"><canvas width="1080" height="1000" id="atlas"></canvas><aside><h2>Solara Bay</h2>' +
        icons.map((i) => '<p><b>' + i[1] + '</b> ' + i[2] + '</p>').join('') +
        '<p>' +
        tr('Click a road to navigate', 'คลิกถนนเพื่อปักหมุด') +
        '</p>' +
        button('clear', tr('Clear route', 'ล้างเส้นทาง')) +
        button('back', tr('Back', 'กลับ')) +
        '</aside></div>',
    )
    const draw = () =>
      nav.draw(el('atlas') as HTMLCanvasElement, loc(), player.car?.yaw ?? player.yaw, true)
    draw()
    on('clear', () => {
      nav.pin = undefined
      nav.routes = []
      draw()
    })
    on('back', () => pause(false))
  }
  function prepareCar(j: Job) {
    if (j !== 'Last') return
    if (!cars.some((car) => car.pos.distanceTo(spots.Last) < 13)) {
      const gap = [-3.78, 4, -10]
        .map((z) => at(-7.47, z))
        .find((q) => !traffic.drivers.some((d) => d.active && d.pos.distanceTo(q) < 8))
      if (gap) coupe.reset(gap, -0.17)
    }
  }
  function offer(j: Job) {
    if (jobs.active) return
    const details = {
      After: tr(
        'Cross three film marks in 90 s. Stay out of Held zones. $900',
        'ผ่านจุดถ่ายทำ 3 จุดใน 90 วินาที ระวังเกจ Held รับ $900',
      ),
      Sprint: tr(
        'Follow five stripes. $200 + $100 for a clean lap.',
        'ผ่านเส้นทั้ง 5 จุด รับ $200 เพิ่ม $100 ถ้าไม่ชน',
      ),
      Ride: tr('Pick up the visitor and park at the marina. $150', 'รับผู้โดยสารแล้วจอดที่มารีนา รับ $150'),
      Heat: '',
      Last: '',
    }
    show(
      'offer',
      names[j],
      '<p>' +
        (j === 'Last'
          ? tr(
              'One take. Cross the northbound start, pass both camera crews and park for one second. Choose your premiere on the road.',
              'ขับไปทางเหนือ ผ่านกองถ่ายสองจุด เลือกจุดฉายหนังแล้วจอดนิ่งหนึ่งวินาที',
            ) + '</p><p>Marina · $600   /   Rooftop · $850</p>'
          : details[j] + '</p>') +
        button('accept', tr('Accept', 'รับงาน')) +
        button('back', tr('Decline', 'ปฏิเสธ')),
    )
    on('accept', () => {
      prepareCar(j)
      jobs.start(j, player.car?.hits)
      nav.pin = undefined
      pause(false)
    })
    on('back', () => pause(false))
  }
  function context() {
    if (jobs.active || player.boarding || Math.abs(player.car?.speed ?? 0) > 1) return
    if (!player.car && loc().distanceTo(spots.Last) < 4) return 'Last'
    if (!player.car && loc().distanceTo(spots.Motel) < 4) return 'Motel'
    for (const id of ['Garage', 'Workshop', 'After', 'Sprint', 'Ride'] as const) {
      if (id === 'Ride' && (!player.car || player.car.kind === 'bike')) continue
      if (loc().distanceTo(spots[id]) < 10 && (player.car || id === 'Garage' || id === 'Workshop'))
        return id
    }
  }
  function interact() {
    if (street.active || jobs.active) return
    const id = context()
    if (id === 'Garage' || id === 'Workshop') return garage(spots[id])
    if (id && id !== 'Motel') return offer(id)
    if (!player.car && loc().distanceTo(spots.Motel) < 4) {
      show(
        'clock',
        'Sundrop Motel',
        [
          ['7', 'Morning'],
          ['18.25', 'Sunset'],
          ['22', 'Night'],
        ]
          .map(([v, s]) => button(v, s))
          .join(''),
      )
      for (const id of ['7', '18.25', '22'])
        on(id, () => {
          hour = Number(id)
          pause(false)
        })
    }
  }
  function pause(b: boolean) {
    if (menu === 'photo') photo.end()
    paused = b
    input.clear()
    fixed.reset()
    last = performance.now()
    menu = b ? 'pause' : ''
    if (!b) {
      audio.start()
      html('overlay', '')
      return
    }
    if (club?.active) {
      show(
        'pause',
        'Tide Club',
        '<p>' +
          tr(
            'WASD · Move / J · Quick / K · Power / Hold L · Guard / Space · Dodge<br>Gold shows stamina. Rest between moves to recover. Highest health at the bell wins.',
            'WASD เดิน • J ชกเบา • K ชกหนัก • กด L ค้างเพื่อตั้งการ์ด • Space หลบ<br>แถบสีทองคือพลังงาน หยุดพักเพื่อฟื้นพลัง เมื่อหมดเวลาใครเหลือพลังชีวิตมากกว่าชนะ',
          ) +
          '</p>' +
          button('resume', tr('Resume', 'เล่นต่อ')) +
          button('prefs', tr('Settings', 'ตั้งค่า')) +
          button('lang', settings.thai ? 'English' : 'ภาษาไทย') +
          button('leave', tr('Leave ring', 'ออกจากเวที')),
      )
      on('resume', () => pause(false))
      on('prefs', prefs)
      on('lang', () => {
        settings.thai = !settings.thai
        wallet.store()
        pause(true)
      })
      on('leave', leaveClub)
      return
    }
    if (street.active) {
      show(
        'pause',
        tr('Street fight', 'ต่อสู้ในเมือง'),
        '<p>' +
          tr(
            'WASD · Move / J · Quick / K · Power / Hold L · Guard / Space · Dodge<br>Drag to orbit. Use Q or sprint to disengage.',
            'WASD เคลื่อนที่ • J ชกเบา • K ชกหนัก • กด L ค้างตั้งการ์ด • Space หลบ<br>ลากเมาส์หมุนกล้อง กด Q หรือวิ่งเพื่อถอนตัว',
          ) +
          '</p>' +
          button('resume', tr('Resume', 'เล่นต่อ')) +
          button('leave', tr('Disengage', 'ถอนตัว')) +
          button('prefs', tr('Settings', 'ตั้งค่า')) +
          button('lang', settings.thai ? 'English' : 'ภาษาไทย'),
      )
      on('resume', () => pause(false))
      on('leave', () => {
        street.disengage()
        pause(false)
      })
      on('prefs', prefs)
      on('lang', () => {
        settings.thai = !settings.thai
        wallet.store()
        pause(true)
      })
      return
    }
    show(
      'pause',
      'Astra VI',
      '<p>Solara Bay &nbsp; • &nbsp; $' +
        save.money +
        '</p><p>' +
        tr(
          'WASD · Move / drive &nbsp; Shift · Sprint &nbsp; Space · Jump / brake<br>F · Enter / leave &nbsp; E · Interact &nbsp; Hold R · Recover<br>Drag · Orbit &nbsp; V · Rear view &nbsp; C · Distance &nbsp; X · Portrait / cockpit &nbsp; H · HUD<br>P · Photo &nbsp; Enter · Save photo &nbsp; Q / Z · Height<br>J / K · Street fight &nbsp; L · Guard &nbsp; Q · Disengage',
          'WASD เดิน / ขับ • Shift วิ่ง • Space กระโดด / เบรก<br>F ขึ้นหรือลงรถ • E โต้ตอบ • กด R ค้างเพื่อกู้รถ<br>ลากเมาส์ หมุนกล้อง • V มองหลัง • C ระยะกล้อง • X ใบหน้า / ในรถ • H ซ่อนหน้าจอ<br>P ถ่ายภาพ • Enter บันทึก • Q / Z ปรับความสูง<br>J / K ต่อสู้กับ NPC • L ตั้งการ์ด • Q ถอนตัว',
        ) +
        '</p>' +
        button('resume', tr('Resume', 'เล่นต่อ')) +
        button('map', 'M · ' + tr('Map', 'แผนที่')) +
        (!jobs.active && !player.car && !player.boarding && !player.exiting && player.ground
          ? button('box', 'B · ' + tr('Beach boxing', 'ชกมวยชายหาด'))
          : '') +
        button('prefs', tr('Settings', 'ตั้งค่า')) +
        button('lang', settings.thai ? 'English' : 'ภาษาไทย') +
        (jobs.job ? button('cancel', tr('Abandon', 'ยกเลิกงาน')) : ''),
    )
    on('prefs', prefs)
    on('resume', () => pause(false))
    on('map', atlas)
    if (document.getElementById('box')) on('box', enterClub)
    on('lang', () => {
      settings.thai = !settings.thai
      wallet.store()
      pause(true)
    })
    if (jobs.job)
      on('cancel', () => {
        jobs.end('Cancelled')
        pause(false)
      })
  }
  function prefs() {
    show(
      'prefs',
      tr('Settings', 'ตั้งค่า'),
      '<div id="settings"></div>' + button('back', tr('Back', 'กลับ')),
    )
    const options: Partial<Record<keyof typeof settings, string>> = {
      km: 'km/h',
      cruise: 'Relaxed cruise',
      calm: 'Reduced camera motion',
      fixed: 'Lock FOV',
      quiet: 'Quiet sirens',
      flash: 'Reduced flashing',
      captions: 'Captions',
      ghost: 'Sprint ghost',
      radio: 'Radio',
      volume: 'Volume',
      music: 'Music',
      cycle: 'Day length (minutes)',
      quality: 'Graphics',
    }
    for (const k of Object.keys(options) as (keyof typeof settings)[]) {
      const v = settings[k],
        row = document.createElement('label')
      row.textContent = options[k]!
      const field = document.createElement(typeof v === 'string' ? 'select' : 'input')
      if (field instanceof HTMLSelectElement)
        for (const q of ['Low', 'Medium', 'High']) field.add(new Option(q, q, false, q === v))
      else if (typeof v === 'boolean') {
        field.type = 'checkbox'
        field.checked = v
      } else {
        field.type = 'range'
        field.min = k === 'cycle' ? '8' : '0'
        field.max = k === 'cycle' ? '90' : '100'
        field.value = String(v)
      }
      field.onchange = () => {
        Object.assign(settings, {
          [k]:
            typeof v === 'boolean'
              ? (field as HTMLInputElement).checked
              : typeof v === 'number'
                ? Number(field.value)
                : field.value,
        })
        wallet.store()
      }
      row.append(field)
      el('settings').append(row)
    }
    on('back', () => pause(true))
  }
  const input = new Input(
    canvas,
    (code) => {
      if (!paused) audio.start()
      if (code === 'Backquote') profiler.toggle()
      if (code === 'Escape') {
        if (menu === 'prefs') pause(true)
        else pause(!paused)
        return
      }
      if (club?.active) {
        if (!paused) club.key(code)
        return
      }
      if (street.active) {
        if (!paused && code === 'KeyH') hidden = !hidden
        return
      }
      if (!paused && !player.car && ['KeyJ', 'KeyK', 'KeyL'].includes(code)) {
        if (jobs.active || player.boarding || player.exiting || !player.ground)
          toast(tr('Fight on foot in free roam', 'ต่อสู้ได้ตอนเดินอิสระและไม่มีภารกิจ'))
        else if (
          !street.engage(view, code === 'KeyL' ? undefined : code === 'KeyJ' ? 'quick' : 'power')
        )
          toast(tr('Face someone nearby with a clear path', 'หันเข้าหา NPC ที่อยู่ใกล้และไม่มีสิ่งกีดขวาง'))
        else {
          html('toast', '')
          recover = 0
        }
        return
      }
      if (code === 'KeyP' && (!paused || menu === 'photo')) {
        if (paused) pause(false)
        else {
          show('photo', '', '')
          photo.begin()
        }
        return
      }
      if (menu === 'photo' && code === 'Enter') {
        const msg = photo.capture()
        pause(false)
        toast(msg)
        return
      }
      if (code === 'KeyM') {
        if (menu === 'map') pause(false)
        else if (!paused || menu === 'pause') atlas()
        return
      }
      if (paused) return
      if (code === 'KeyB') return enterClub()
      if (code === 'KeyE') interact()
      if (code === 'KeyH') hidden = !hidden
      if (code === 'KeyX') {
        if (player.car && player.car.kind !== 'bike') view.cabin = !view.cabin
        else if (!player.car) {
          view.portrait = !view.portrait
          view.orbit = 0.32
          view.portraitPitch = -0.069
        }
      }
      if (code === 'KeyC') {
        view.cabin = view.portrait = false
        view.mode = (view.mode + 1) % 3
      }
    },
    () => pause(true),
  )
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    pause(true)
    html('overlay', 'Graphics interrupted · reload to resume')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const nearby = () =>
    cars
      .filter((c) => c.pos.distanceTo(player.pos) < 5.7)
      .sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0]
  function step() {
    if (club?.active) {
      club.tick(input)
      input.finish()
      return
    }
    time += dt
    hour = (hour + (dt * 24) / (settings.cycle * 60)) % 24
    if (!street.active && input.pressed.has('KeyF')) {
      if (player.car) {
        if (!player.leave()) toast('Stop and leave space beside the vehicle')
      } else if (nearby() && !player.mount(nearby())) toast('Move closer to a clear door')
    }
    let c = player.car
    recover = !street.active && input.key('KeyR') ? recover + dt : 0
    if (recover >= 1 || (!c && player.pos.y < -1)) {
      if (c) {
        if (jobs.gate) {
          const b = before(jobs.gate)
          c.reset(b.p, b.yaw)
        } else c.reset(c.safe, c.safeYaw)
      } else if (!player.boarding) player.place(home)
      recover = -100
    }
    if (!street.tick(time, input, view, rae))
      player.walk(
        input.axis('KeyD', 'KeyA'),
        input.axis('KeyS', 'KeyW'),
        view.look,
        input.key('ShiftLeft'),
        input.pressed.has('Space'),
      )
    c = player.car
    for (const car of cars) {
      if (c === car)
        car.drive(
          input.axis('KeyA', 'KeyD'),
          input.axis('KeyW', 'KeyS'),
          input.key('Space'),
          climate.wet,
        )
      else car.drive(0, 0, false, 0, true)
    }
    if (!c && player.pos.x > 40 && player.pos.z > -149 && player.pos.z < 305) {
      player.place(at(Math.max(39, player.pos.x - 5 * dt), player.pos.z, -0.25))
      toast(tr('Deep water · returning to shore', 'น้ำลึก · กลับขึ้นฝั่ง'))
    }
    const zone = traffic.update(
      dt,
      time,
      loc(),
      camera,
      cars,
      c,
      jobs,
      settings.flash,
      settings.cruise,
      climate.rain,
      hour,
      climate.wet,
    )
    phy.world.step()
    for (const car of cars) {
      car.read()
      if (car.pos.y < -1) car.reset(car.safe, car.safeYaw)
      if (
        car === c &&
        car.contacts === car.wheels.length &&
        car.pos.distanceTo(car.safe) > 6 &&
        nearest(car.feet()).dist < 5 &&
        Math.abs(car.speed) > 1
      ) {
        car.safe.copy(car.feet())
        car.safeYaw = car.yaw
      }
    }
    if (jobs.job !== 'Ride' || jobs.phase === 'Pickup') passengerCar = undefined
    jobs.update(
      c?.prev ?? player.prev,
      loc(),
      c?.speed ?? player.pace,
      passengerCar && passengerCar !== c ? undefined : c?.kind,
      c?.hits ?? 0,
      zone,
      dt,
      c?.yaw,
    )
    if (jobs.job === 'Ride' && jobs.phase !== 'Pickup' && !passengerCar) passengerCar = c
    if (jobs.job !== 'Ride') passengerCar = undefined
    if (settings.captions && jobs.heat > lastHeat) toast(tr('Patrol sirens', 'เสียงไซเรน'))
    if (settings.captions && jobs.job === 'Last' && jobs.index > lastShot)
      toast(
        jobs.index === 1 ? tr('Camera rolling', 'เริ่มถ่ายทำ') : tr('Shot captured', 'เก็บภาพสำเร็จ'),
      )
    lastShot = jobs.index
    lastHeat = jobs.heat
    if (jobs.result) {
      if (jobs.result === 'Held') {
        if (c) c.reset(c.safe, c.safeYaw)
        else player.place(home)
      }
      toast(jobs.result)
      jobs.result = ''
      if (jobs.last) {
        const lastJob = jobs.last
        show(
          'retry',
          names[lastJob],
          '<p>' +
            el('toast').textContent +
            '</p>' +
            button('retry', tr('Retry', 'ลองอีกครั้ง')) +
            button('free', tr('Free roam', 'สำรวจเมือง')),
        )
        on('free', () => pause(false))
        on('retry', () => {
          jobs.start(lastJob, c?.hits)
          if (c && jobs.gate) {
            const b = before(jobs.gate)
            c.reset(b.p, b.yaw)
          }
          pause(false)
        })
      }
    }
    input.finish()
  }
  function frame(now: number) {
    const t = clamp((now - last) / 1000, 0, 0.12)
    last = now
    if (menu === 'photo') photo.update(input, t)
    if (!paused) {
      const { steps, alpha: a } = fixed.advance(t, () => paused, step)
      if (paused) {
        requestAnimationFrame(frame)
        return
      }
      if (club?.active) {
        // This is a separate bout. Leave the city physics, jobs and return point untouched.
        club.render(t)
        climate.climate(hour, time, t, settings)
        audio.update(time + club.time, camera, undefined, jobs, climate, settings, false)
        renderer.info.reset()
        climate.reflect()
        renderer.render(scene, camera)
        profiler.update(t * 1000, steps, cars, traffic, jobs)
        requestAnimationFrame(frame)
        return
      }
      const c = player.car
      const encounter = street.current
      if (encounter)
        view.street(player, encounter.target.root.position, encounter.direction, input, t)
      else view.follow(player, input, a, t)

      climate.climate(hour, time, t, settings, c)
      world(time, climate.night)
      details.update(view.focus, c ? offset(c.pos, c.yaw, 0, -c.speed * 1.6) : view.focus)
      cars.forEach((v, i) => {
        const model = models[i]
        model.root.visible = loc().distanceTo(v.pos) < 175
        if (model.root.visible) syncCar(v, model, a)
        model.controls?.update(
          v,
          settings.km,
          c === v && view.interior,
          loc().distanceTo(v.pos) < 32,
          el('radar') as HTMLCanvasElement,
          time,
          hour,
          climate.shelter ? 0 : climate.rain,
          t,
        )
        model.cabin.visible = !(view.interior && c === v)
        model.lamp.emissiveIntensity = 0.3 + climate.night * 2.4
        model.scuff.visible = v.hits > 0
        if (save.unlocks.includes('Brushed') && owned.get(v.kind) === v)
          model.rim.color.setHex(0xbba176)
      })
      const transition = player.boarding ?? player.exiting
      const vehicle = c ?? transition?.car
      const bike = vehicle?.kind === 'bike'
      const seat = c ? 1 : player.seatBlend
      rae.root.visible = true
      rae.root.scale.setScalar(1)
      rae.head.visible = true
      rae.root.position.lerpVectors(player.prev, player.pos, a)
      rae.root.rotation.set(0, player.yaw, 0, 'YXZ')
      if (player.exiting) {
        const { car, side } = player.exiting
        rae.root.position.lerp(offset(car.feet(), car.yaw, bike ? 0 : -0.37, 0.08), seat)
        rae.root.rotation.y = car.yaw + side * Math.sin(Math.PI * seat) * 0.76
      }
      if (c && bike) {
        const m = models[cars.indexOf(c)].root
        rae.root.position.copy(m.position).sub(at(0, 0, c.cfg.height))
        rae.root.quaternion.copy(m.quaternion)
      }
      rae.animate(
        time,
        player.gait,
        player.vy,
        seat,
        bike,
        transition?.side ?? 0,
        view.portrait || camera.position.distanceTo(rae.root.position) < 2.68,
        view.portrait ? view.orbit : 0,
      )
      if (transition && !bike) {
        const car = transition.car,
          body = models[cars.indexOf(car)].body
        body.updateWorldMatrix(true, false)
        const anchor = new V(-0.383, drivingHeight(car.kind), 0.104).applyMatrix4(body.matrixWorld)
        const slide = seat * seat * (3 - 2 * seat)
        rae.root.position.y += (anchor.y - car.feet().y) * seat
        rae.root.position.z += 0.028 * Math.sin(Math.PI * slide)
        rae.root.scale.lerp(body.scale, seat)
        const model = models[cars.indexOf(car)]
        rae.root.quaternion.slerp(model.root.quaternion, seat ** 4)
        const board = player.boarding
        const approaching = board ? clamp(1 - player.pos.distanceTo(board.door) / 0.7, 0, 1) : 0
        const door = model.doors[transition.side < 0 ? 0 : 1]
        const opening =
          seat > 0.55
            ? Math.sin(Math.PI * Math.abs(car.door))
            : Math.max(approaching * (1 - seat), Math.sin(Math.PI * Math.abs(car.door)))
        rae.reach(door, transition.side, seat, opening, !!board)
      }
      if (c && !bike) {
        const model = models[cars.indexOf(c)],
          body = model.body
        body.updateWorldMatrix(true, false)
        rae.root.position.set(-0.383, drivingHeight(c.kind), 0.104).applyMatrix4(body.matrixWorld)
        rae.root.quaternion.copy(model.root.quaternion)
        rae.root.scale.copy(body.scale)
        if (model.controls)
          rae.drive(model.controls.wheel, c.steer, view.interior, c.speed, c.braking, time, t)
      }
      ghost.update(c, jobs)
      for (const [p, name] of discoveries)
        if (p.distanceTo(loc()) < 10 && !save.visits.includes(name)) {
          save.visits.push(name)
          wallet.store()
          toast('Discovered · ' + name)
        }
      el('hud').hidden = hidden
      if (passengerCar) {
        const vehicle = models[cars.indexOf(passengerCar)]
        vehicle.body.updateWorldMatrix(true, false)
        visitor.root.visible = vehicle.root.visible
        visitor.root.position
          .set(0.389, drivingHeight(passengerCar.kind), 0.083)
          .applyMatrix4(vehicle.body.matrixWorld)
        visitor.root.quaternion.copy(vehicle.root.quaternion)
        visitor.root.scale.copy(vehicle.body.scale).multiplyScalar(0.95)
        visitor.animate(
          time,
          0,
          0,
          false,
          false,
          0.17 +
            0.56 * Math.max(0, Math.sin(time * 0.86)) +
            0.17 * Number(view.interior) * Math.max(0, -view.cabinYaw),
          false,
          true,
        )
      } else if (!traffic.responding.has(visitor)) {
        visitor.root.position.copy(pickup)
        visitor.root.visible = loc().distanceTo(spots.Ride) < 95
        visitor.root.rotation.set(0, 1.57, 0)
        visitor.root.scale.setScalar(1)
        visitor.animate(time, 0, 0, false, false, 0.12, true)
      }
      if (!traffic.responding.has(staff))
        staff.animate(
          time,
          0,
          0,
          false,
          false,
          0.13,
          player.pos.distanceTo(staff.root.position) < 4,
        )
      street.animate(rae, time)
      traffic.render(a)
      nav.update(loc(), time)
      nav.draw(el('radar') as HTMLCanvasElement, loc(), c?.yaw ?? view.look)
      html(
        'status',
        String(Math.floor(hour)).padStart(2, '0') +
          ':' +
          String(Math.floor((hour % 1) * 60)).padStart(2, '0') +
          ' &nbsp; · &nbsp; $' +
          save.money,
      )
      html(
        'goal',
        passengerCar && c !== passengerCar
          ? tr('Return to your passenger', 'กลับไปที่รถที่ผู้โดยสารนั่งอยู่')
          : jobs.objective(settings.thai, !!c),
      )
      html(
        'heat',
        jobs.heat
          ? 'HEAT  ' +
              '◆'.repeat(jobs.heat) +
              '◇'.repeat(3 - jobs.heat) +
              ' · Pursuit<br>Held ' +
              Math.round(jobs.held * 100) +
              '%'
          : jobs.chase === 'Cooldown'
            ? 'Cooldown'
            : '',
      )
      hud(c?.pos ?? player.pos, c?.speed, settings.km)
      if (!street.active)
        html(
          'hint',
          !c && time < 12
            ? tr(
                '<kbd>WASD</kbd> Move &nbsp; <kbd>Shift</kbd> Sprint &nbsp; Drag to look &nbsp; <kbd>X</kbd> Portrait &nbsp; <kbd>B</kbd> Boxing &nbsp; <kbd>J</kbd> Fight NPC',
                '<kbd>WASD</kbd> เดิน &nbsp; <kbd>Shift</kbd> วิ่ง &nbsp; ลากเมาส์เพื่อมอง &nbsp; <kbd>X</kbd> ใบหน้า &nbsp; <kbd>B</kbd> ชกมวย &nbsp; <kbd>J</kbd> สู้กับ NPC',
              )
            : c && !bike && time < 12
              ? tr(
                  '<kbd>X</kbd> Cockpit &nbsp; <kbd>C</kbd> Camera',
                  '<kbd>X</kbd> ในรถ &nbsp; <kbd>C</kbd> มุมกล้อง',
                )
              : !c && !jobs.active && !player.boarding && !player.exiting
                ? tr(
                    '<kbd>J</kbd> Fight NPC &nbsp; <kbd>B</kbd> Beach boxing',
                    '<kbd>J</kbd> สู้กับ NPC &nbsp; <kbd>B</kbd> ชกมวยชายหาด',
                  )
                : '',
        )
      streetHud(street, settings.thai)
      if (street.active) html('prompt', '')
      else if (view.portrait) {
        html('prompt', '')
        html('hint', '')
      } else if (
        !c &&
        !player.boarding &&
        nearby() &&
        !(context() === 'Last' && player.pos.distanceTo(spots.Last) < 2.5)
      )
        promptAt(
          nearby()
            .pos.clone()
            .add(at(0, 0, 1.053)),
          camera,
          'F',
          tr('Drive', 'ขับรถ'),
        )
      else if (context()) {
        const id = context()!
        promptAt(
          loc()
            .clone()
            .add(at(0, 0, c ? 1.3 : 1.96)),
          camera,
          'E',
          id === 'Motel'
            ? tr('Rest', 'พัก')
            : id === 'Garage' || id === 'Workshop'
              ? tr('Garage', 'โรงรถ')
              : names[id],
        )
      } else if (!c && vistas.some((v) => player.pos.distanceTo(v.spot) < 9))
        promptAt(player.pos.clone().add(at(0, 0, 2)), camera, 'P', 'Blue Hour')
      else html('prompt', '')
      if (wallet.temporary && !storageAlerted) {
        storageAlerted = true
        toast(tr('Session only · Storage unavailable', 'บันทึกได้เฉพาะรอบนี้'))
      }
      if (time > message) html('toast', '')
      audio.update(
        time,
        camera,
        c,
        jobs,
        climate,
        settings,
        input.key('KeyW'),
        traffic.drivers.find((d) => d.active && d.pos.distanceTo(loc()) < 42)?.pos,
        view.interior,
        player.gait.phase,
        player.ground && !c ? player.gait.weight : 0,
        player.boarding?.car.door ?? player.exiting?.car.door ?? 0,
      )
      renderer.info.reset()
      climate.reflect()
      if (c && view.interior) {
        const model = models[cars.indexOf(c)]
        if (model.controls)
          view.updateRear(model.controls.mirror, model.root, c.cfg.height, model.controls.sides)
      }
      renderer.render(scene, camera)
      profiler.update(t * 1000, steps, cars, traffic, jobs)
    }
    requestAnimationFrame(frame)
  }
  if (import.meta.env.DEV || import.meta.env.MODE === 'qa') {
    const params = new URLSearchParams(location.search)
    const hourOverride = params.get('hour')
    if (hourOverride !== null && Number.isFinite(Number(hourOverride)))
      hour = ((Number(hourOverride) % 24) + 24) % 24
    climate.forced = params.get('weather') ?? ''
    const selector = params.get('route')
    const starts: Record<string, V> = {
      bridge: at(-53, -415, 7),
      rain: at(-618, -234),
      roof: at(-89, -480, 8.72),
      slipway: at(-486, 161),
    }
    if (selector && Object.hasOwn(starts, selector)) {
      const yaw = selector === 'roof' ? 1.57 : 0
      coupe.reset(starts[selector], yaw)
      player.car = coupe
      player.shape.setEnabled(false)
      view.look = yaw
    }
    Object.assign(window, {
      sim: {
        rae,
        street,
        staff,
        get club() {
          return club
        },
        visitor,
        roads,
        models,
        player,
        input,
        view,
        cars,
        phy,
        step,
        jobs,
        climate,
        traffic,
        nav,
        audio,
        profiler,
        wallet,
        pause,
        setHour: (v: number) => (hour = v),
      },
    })
  }
  if (wallet.temporary) toast(tr('Session only · Storage unavailable', 'บันทึกได้เฉพาะรอบนี้'))
  el('load').hidden = true
  requestAnimationFrame(frame)
  requestAnimationFrame(() => void furnishings(scene, phy))
}
boot().catch((e) => {
  console.error(e)
  el('load').textContent = 'Astra VI · ' + e.message + ' · Reload to try again'
})
