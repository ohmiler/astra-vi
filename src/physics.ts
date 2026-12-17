import R from '@dimforge/rapier3d-compat'
import { V, Q, dt, at, down, identity, spin } from './math'
export class Physics {
  world = new R.World({ x: 0, y: -9.81, z: 0 })
  constructor() {
    this.world.timestep = dt
  }
  box(p: V, w: number, h: number, d: number, q: Q = identity) {
    return this.world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(p.x, p.y, p.z)
        .setRotation(q)
        .setFriction(0.7),
    )
  }
  ground(p: V, exclude?: R.RigidBody, drop = 2) {
    const hit = this.world.castRay(
      new R.Ray(p, down),
      drop,
      true,
      undefined,
      undefined,
      undefined,
      exclude,
    )
    return hit ? p.y - hit.timeOfImpact : -100
  }
  stand(p: V, ignore?: R.RigidBody) {
    const y = this.ground(p.clone().add(at(0, 0, 0.75)), ignore, 2.5)
    if (y < -0.45 || Math.abs(p.y - y) > 1.05) return
    const feet = at(p.x, p.z, y + 0.03)
    if (
      !this.world.intersectionWithShape(
        feet.clone().add(at(0, 0, 0.9)),
        identity,
        new R.Capsule(0.56, 0.31),
        undefined,
        undefined,
        undefined,
        ignore,
      )
    )
      return feet
  }
  sight(start: V, end: V, ignore?: R.RigidBody, r = 0.2, alsoIgnore?: R.RigidBody) {
    const delta = end.clone().sub(start),
      l = delta.length()
    const hit = this.world.castShape(
      start,
      spin(0),
      delta.normalize(),
      new R.Ball(r),
      0,
      l,
      true,
      undefined,
      undefined,
      undefined,
      ignore,
      alsoIgnore ? (c) => c.parent()?.handle !== alsoIgnore.handle : undefined,
    )
    return hit ? Math.max(0.08, hit.time_of_impact - 0.05) : l
  }
}
