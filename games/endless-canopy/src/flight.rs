//! Flight, autopilot and camera.
use crate::noise::*;
use crate::world::*;

#[derive(Default, Clone, Copy)]
pub struct Input { pub turn: f32, pub climb: f32, pub flap: bool, pub dive: bool, pub auto: bool }

pub struct Bird {
    pub x: f64, pub y: f32, pub z: f64,
    pub yaw: f32, pub pitch: f32, pub roll: f32,
    pub speed: f32, pub beat: f32, pub effort: f32, pub tuck: f32,
    pub distance: f64,
    pub over: Ground,
    pub skim: f32,
    think: f32, want_yaw: f32, want_y: f32, clock: f32,
}

fn wrap(a: f32) -> f32 { (a + 3.14159).rem_euclid(6.28318) - 3.14159 }
/// Frame-rate independent easing.
pub fn ease(a: f32, b: f32, rate: f32, dt: f32) -> f32 { a + (b - a) * (1.0 - (-rate * dt).exp()) }

impl Bird {
    pub fn new(x: f64, y: f32, z: f64, yaw: f32) -> Self {
        Bird { x, y, z, yaw, pitch: 0.0, roll: 0.0, speed: 22.0, beat: 0.0, effort: 0.3, tuck: 0.0, distance: 0.0,
            over: Ground { h: 0.0, wet: 1.0, river: 1.0 }, skim: 0.0, think: 0.0, want_yaw: yaw, want_y: y, clock: 0.0 }
    }

    /// Looks a few hundred metres ahead in several directions and follows the lowest ground,
    /// which leads it along rivers and valleys.
    fn autopilot(&mut self, seed: u32, dt: f32) -> Input {
        self.think -= dt;
        self.clock += dt;
        if self.think <= 0.0 {
            self.think = 0.5;
            let mut best = f32::MAX;
            let mut rise = 0.0f32;
            for k in -4i32..=4 {
                let a = self.yaw + k as f32 * 0.24;
                let (mut cost, mut top) = (k.abs() as f32 * 2.2, 0.0f32);
                for d in [90.0, 190.0, 320.0] {
                    let g = ground(seed, self.x + (a.sin() * d) as f64, self.z + (a.cos() * d) as f64);
                    cost += g.h.max(-1.0) * 0.55 + g.river * 26.0 - g.wet * 14.0;
                    top = top.max(g.h);
                }
                if cost < best { best = cost; self.want_yaw = a; rise = top }
            }
            self.want_y = rise.max(0.0) + 26.0 + 13.0 * (self.clock * 0.21).sin();
        }
        let dy = self.want_y - self.y;
        Input {
            turn: (wrap(self.want_yaw - self.yaw) * 1.5).clamp(-0.85, 0.85),
            climb: (dy * 0.035).clamp(-0.55, 0.8),
            flap: dy > 9.0, dive: false, auto: true,
        }
    }

    pub fn step(&mut self, seed: u32, mut i: Input, dt: f32) {
        if i.auto { i = self.autopilot(seed, dt) }
        self.over = ground(seed, self.x, self.z);
        let floor = self.over.h.max(0.0) + 1.3;
        let (sn, cs) = (self.yaw.sin() as f64, self.yaw.cos() as f64);
        let look = (self.speed * 1.3) as f64;
        let ahead = ground(seed, self.x + sn * look, self.z + cs * look).h.max(0.0) + 3.0;

        self.tuck = ease(self.tuck, if i.dive { 1.0 } else { 0.0 }, 4.0, dt);
        let mut want = i.climb * 0.78 - self.tuck * 0.85;
        if self.y > 620.0 { want = want.min((700.0 - self.y) * 0.004) }
        // level out before the ground instead of crashing into it
        let need = ((ahead - self.y) / look as f32).atan();
        if need > want - 0.02 { want = want.max(need + 0.05).min(1.1) }
        self.pitch = ease(self.pitch, want, 2.4, dt);
        self.roll = ease(self.roll, i.turn * (1.08 - 0.3 * self.tuck), 3.2, dt);
        self.yaw = wrap(self.yaw + self.roll.sin() * 1.15 * (22.0 / self.speed).powf(0.35) * dt);

        // energy: gravity along the path, drag, and thrust from the wings
        let drag = 0.0083 - 0.0052 * self.tuck;
        let cruise = if i.dive { 0.0 } else { drag * 22.0 * 22.0 + (22.0 - self.speed).max(0.0) * 0.5 };
        let power = if i.flap && !i.dive { 12.5 } else { cruise };
        self.speed += (power - drag * self.speed * self.speed - 9.8 * self.pitch.sin() * 0.62) * dt;
        self.speed = self.speed.clamp(9.0, 70.0);

        let flat = (self.speed * self.pitch.cos() * dt) as f64;
        self.x += sn * flat;
        self.z += cs * flat;
        self.y += self.speed * self.pitch.sin() * dt;
        self.distance += (self.speed * dt) as f64;
        if self.y < floor { self.y = ease(self.y, floor, 14.0, dt).max(floor - 0.6) }
        self.skim = if self.over.h < 0.0 { smooth(3.2, 1.2, self.y) } else { 0.0 };

        let hard = if i.dive { 0.0 } else if i.flap { 1.0 } else if self.pitch > 0.16 { 0.75 } else {
            // glide, then a few easy beats
            if (self.distance * 0.011).sin() > 0.25 { 0.5 } else { 0.0 }
        };
        self.effort = ease(self.effort, hard, 2.6, dt);
        self.beat = (self.beat + dt * (4.2 + 8.0 * self.effort)) % 6.28318;
    }

    /// Shoulder and wrist angles for the wings.
    pub fn wings(&self) -> (f32, f32) {
        let e = self.effort * (1.0 - self.tuck);
        (0.10 + 0.07 * e + (0.03 + 0.62 * e) * self.beat.sin(), -0.06 - 0.10 * e + (0.02 + 0.52 * e) * (self.beat - 1.05).sin())
    }
}

/// `zoom` runs from 0 (through the eagle's eyes, magnified) to 1 (420 m overhead).
#[derive(Default)]
pub struct Camera { pub pos: [f64; 3], pub aim: [f64; 3], pub fov: f32, pub up: f32, pub first: bool, yaw: f32, pitch: f32, z: f32, started: bool }

pub const EYES: f32 = 0.16;

impl Camera {
    pub fn step(&mut self, seed: u32, b: &Bird, zoom: f32, orbit: f32, dt: f32) {
        if !self.started { self.started = true; self.yaw = b.yaw; self.z = zoom }
        self.z = ease(self.z, zoom, 6.0, dt);
        self.first = self.z < EYES * 0.92;
        let (sn, cs) = (b.yaw.sin(), b.yaw.cos());
        if self.first {
            let k = self.z / EYES;
            self.fov = 15.0 + 62.0 * k;
            let p = b.pitch * 0.8 - 0.10;
            self.pos = [b.x + sn as f64 * 0.7, b.y as f64 + 0.16, b.z + cs as f64 * 0.7];
            self.aim = [self.pos[0] + (sn * p.cos()) as f64 * 50.0, self.pos[1] + p.sin() as f64 * 50.0, self.pos[2] + (cs * p.cos()) as f64 * 50.0];
            self.up = -b.roll * 0.55;
            self.yaw = b.yaw;
            return;
        }
        let k = ((self.z - EYES) / (1.0 - EYES)).clamp(0.0, 1.0);
        let lag = wrap(b.yaw - self.yaw);
        self.yaw = wrap(self.yaw + lag * (1.0 - (-2.6 * dt).exp()));
        self.pitch = ease(self.pitch, b.pitch, 2.2, dt);
        let dist = 3.4 * (420.0f32 / 3.4).powf(k);
        let tilt = mix(0.20, 1.28, k.powf(1.5)) - self.pitch * 0.55 * (1.0 - k);
        let a = self.yaw + orbit;
        self.fov = 62.0 - 14.0 * k + (b.speed - 22.0).max(0.0) * 0.28 * (1.0 - k);
        let (flat, high) = (tilt.cos() * dist, tilt.sin() * dist);
        let mut p = [b.x - (a.sin() * flat) as f64, b.y as f64 + high as f64, b.z - (a.cos() * flat) as f64];
        let low = ground(seed, p[0], p[2]).h.max(0.0) as f64 + 0.9;
        if p[1] < low { p[1] = low }
        self.pos = p;
        let lead = (2.0 + dist * 0.16) * (1.0 - k * 0.6);
        self.aim = [b.x + (sn * lead) as f64, b.y as f64 + (0.25 + dist * 0.07 * (1.0 - k)) as f64, b.z + (cs * lead) as f64];
        self.up = -b.roll * 0.22 * (1.0 - k);
    }
}
