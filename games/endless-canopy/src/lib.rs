//! Endless Canopy: the whole game in Rust, compiled to WebAssembly.
//! The page only forwards input, uploads the buffers below to the GPU and draws them.
mod flight;
mod mesh;
mod noise;
mod world;

use flight::*;
use noise::*;
use std::collections::HashMap;
use world::*;

struct Slot { lod: usize, herd: Vec<Animal> }

struct Egret { p: [f64; 3], v: [f32; 3] }

struct Game {
    seed: u32,
    bird: Bird,
    cam: Camera,
    time: f64,
    day: f32,
    origin: [f64; 2],
    reach: i32,
    slots: HashMap<(i32, i32), Slot>,
    build: Build,
    job: [i32; 4],
    mesh: mesh::Mesh,
    index: Vec<u32>,
    flock: Vec<Egret>,
    animals: Vec<Vec<f32>>,
    all: Vec<f32>,
    counts: Vec<u32>,
    seen: u32,
    fresh: i32,
    state: [f32; 64],
}

static mut GAME: *mut Game = std::ptr::null_mut();
fn game() -> &'static mut Game { unsafe { &mut *GAME } }

/// Finds a pretty place to begin: over a river, inside the rainforest, with hills in view.
fn start(seed: u32) -> (f64, f64, f32) {
    let mut best = (0.0, 0.0, 0.0);
    let mut top = f32::MIN;
    let mut r = Rng(seed);
    for _ in 0..2500 {
        let (x, z) = (r.range(-9000.0, 9000.0) as f64, r.range(-9000.0, 9000.0) as f64);
        let g = ground(seed, x, z);
        if g.h > -2.0 || g.wet < 0.6 { continue }
        let yaw = r.range(-3.1, 3.1);
        let mut s = 0.0;
        for k in 1..=6 {
            let d = k as f64 * 70.0;
            let q = ground(seed, x + yaw.sin() as f64 * d, z + yaw.cos() as f64 * d);
            if q.h < 0.0 { s += 1.0 }
            if q.wet > 0.6 { s += 0.3 }
        }
        for k in 3..=7 {
            let d = k as f64 * 230.0;
            s += (ground(seed, x + yaw.sin() as f64 * d, z + yaw.cos() as f64 * d).h / 130.0).clamp(0.0, 1.2);
        }
        if s > top { top = s; best = (x, z, yaw) }
    }
    best
}

#[no_mangle]
pub extern "C" fn init(seed: u32, reach: i32, day: f32) {
    let (x, z, yaw) = start(seed);
    let g = Game {
        seed, bird: Bird::new(x, 24.0, z, yaw), cam: Camera::default(), time: 0.0, day,
        origin: [0.0; 2], reach, slots: HashMap::new(), build: Build::default(), job: [0; 4],
        mesh: mesh::Mesh::default(), index: vec![], flock: vec![], animals: vec![vec![]; ANIMALS],
        all: vec![], counts: vec![0; ANIMALS], seen: 0, fresh: -1, state: [0.0; 64],
    };
    unsafe {
        if !GAME.is_null() { drop(Box::from_raw(GAME)) }
        GAME = Box::into_raw(Box::new(g));
    }
    rebase();
}

/// The GPU works in f32, so everything is drawn relative to an origin that follows the bird.
fn rebase() -> bool {
    let g = game();
    let o = [(g.bird.x / 2048.0).round() * 2048.0, (g.bird.z / 2048.0).round() * 2048.0];
    let moved = o != g.origin;
    g.origin = o;
    moved
}

/// Detail level by distance in chunks. Smaller worlds (phones) also keep fewer leafy trees.
fn lod_for(d: f32) -> usize { if d < if game().reach < 6 { 1.15 } else { 1.65 } { 0 } else if d < 4.0 { 1 } else { 2 } }

/// Does one unit of world building. 0: nothing to do, 1: a chunk is ready in the buffers,
/// 2: a chunk should be dropped. Details are in `job`.
#[no_mangle]
pub extern "C" fn pump() -> u32 {
    let g = game();
    let (px, pz) = (g.bird.x / CHUNK, g.bird.z / CHUNK);
    let (cx, cz) = (px.floor() as i32, pz.floor() as i32);
    let far = |k: &(i32, i32)| (((k.0 as f64 + 0.5 - px).powi(2) + (k.1 as f64 + 0.5 - pz).powi(2)).sqrt()) as f32;
    if let Some(k) = g.slots.keys().find(|k| far(k) > g.reach as f32 + 1.6).copied() {
        g.slots.remove(&k);
        g.job = [k.0, k.1, 0, 0];
        return 2;
    }
    let (sn, cs) = (g.bird.yaw.sin(), g.bird.yaw.cos());
    let mut best = None;
    let mut score = f32::MAX;
    for dz in -g.reach..=g.reach {
        for dx in -g.reach..=g.reach {
            let k = (cx + dx, cz + dz);
            let d = far(&k);
            if d > g.reach as f32 + 0.5 { continue }
            let lod = lod_for(d);
            let late = match g.slots.get(&k) {
                None => 0.0,
                Some(s) if s.lod == lod => continue,
                // keep the old detail a little longer, so a chunk on the border does not flicker
                Some(s) if s.lod < lod && lod_for(d - 0.4) == s.lod => continue,
                Some(_) => 2.0,
            };
            let front = (dx as f32 * sn + dz as f32 * cs) / d.max(0.7);
            let p = d * (1.25 - 0.55 * front) + late;
            if p < score { score = p; best = Some((k, lod)) }
        }
    }
    let Some((k, lod)) = best else { return 0 };
    build_ground(g.seed, k.0, k.1, lod, &mut g.build);
    build_trees(g.seed, k.0, k.1, lod == 0, lod == 2, &mut g.build);
    let mut animals = vec![];
    if lod < 2 { herd(g.seed, k.0, k.1, &mut animals) }
    g.slots.insert(k, Slot { lod, herd: animals });
    g.job = [k.0, k.1, lod as i32, 0];
    1
}

fn place(out: &mut Vec<f32>, p: [f32; 3], yaw: f32, pitch: f32, roll: f32, s: f32) {
    let ((sy, cy), (sp, cp), (sr, cr)) = (yaw.sin_cos(), (-pitch).sin_cos(), roll.sin_cos());
    out.extend([
        (cy * cr + sy * sp * sr) * s, cp * sr * s, (-sy * cr + cy * sp * sr) * s, 0.0,
        (-cy * sr + sy * sp * cr) * s, cp * cr * s, (sy * sr + cy * sp * cr) * s, 0.0,
        sy * cp * s, -sp * s, cy * cp * s, 0.0,
        p[0], p[1], p[2], 1.0,
    ]);
}

fn wildlife(g: &mut Game) {
    for v in g.animals.iter_mut() { v.clear() }
    let t = g.time as f32;
    let first = g.cam.first;
    // looking through the eagle's eyes spots animals from much farther away
    let range = if first { 90.0 * (77.0 / g.cam.fov).min(4.5) } else { 85.0 };
    let cone = if first { (g.cam.fov * 0.6).to_radians().cos() } else { 0.45 };
    let dir = { let (a, b) = (g.cam.aim, g.cam.pos); let d = [(a[0] - b[0]) as f32, (a[1] - b[1]) as f32, (a[2] - b[2]) as f32]; let l = (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]).sqrt(); [d[0] / l, d[1] / l, d[2] / l] };
    let spot = |seen: &mut u32, fresh: &mut i32, kind: usize, p: [f64; 3], cam: &Camera, bird: &Bird| {
        if *seen >> kind & 1 == 1 { return }
        let b = [(p[0] - bird.x) as f32, p[1] as f32 - bird.y, (p[2] - bird.z) as f32];
        if (b[0] * b[0] + b[1] * b[1] + b[2] * b[2]).sqrt() > range { return }
        let c = [(p[0] - cam.pos[0]) as f32, (p[1] - cam.pos[1]) as f32, (p[2] - cam.pos[2]) as f32];
        let l = (c[0] * c[0] + c[1] * c[1] + c[2] * c[2]).sqrt();
        if (c[0] * dir[0] + c[1] * dir[1] + c[2] * dir[2]) / l > cone { *seen |= 1 << kind; *fresh = kind as i32 }
    };
    for s in g.slots.values() {
        for a in &s.herd {
            let k = a.kind as usize;
            let d2 = (a.x - g.bird.x).powi(2) + (a.z - g.bird.z).powi(2);
            if d2 > 950.0 * 950.0 || g.animals[k].len() >= 16 * 160 { continue }
            // each animal ambles around its own small circle
            let th = a.phase + if a.speed > 0.0 { t * a.speed / a.r } else { 0.0 };
            let (x, z, yaw) = if a.speed > 0.0 {
                (a.x + (th.cos() * a.r) as f64, a.z + (th.sin() * a.r) as f64, -th)
            } else { (a.x, a.z, a.phase + 0.25 * (t * 0.3 + a.phase * 9.0).sin()) };
            let h = ground(g.seed, x, z).h;
            let y = match k { 3 => h.max(-0.12 + 0.05 * (t + a.phase).sin()), 4 => h.max(-0.12), _ => h };
            if (k == 5 && h > 0.6) || (k < 3 && h < 0.2) { continue }
            place(&mut g.animals[k], [(x - g.origin[0]) as f32, y, (z - g.origin[1]) as f32], yaw, 0.0, 0.0, a.size * if k == 5 { 2.0 } else { 1.6 });
            spot(&mut g.seen, &mut g.fresh, k, [x, y as f64 + 1.0, z], &g.cam, &g.bird);
        }
    }
    for e in &g.flock {
        let yaw = e.v[0].atan2(e.v[2]);
        let l = (e.v[0] * e.v[0] + e.v[1] * e.v[1] + e.v[2] * e.v[2]).sqrt();
        place(&mut g.animals[7], [(e.p[0] - g.origin[0]) as f32, e.p[1] as f32, (e.p[2] - g.origin[1]) as f32], yaw, (e.v[1] / l).asin(), 0.0, 1.6);
        spot(&mut g.seen, &mut g.fresh, 7, e.p, &g.cam, &g.bird);
    }
    g.all.clear();
    for k in 0..ANIMALS {
        g.counts[k] = (g.animals[k].len() / 16) as u32;
        g.all.extend_from_slice(&g.animals[k]);
    }
}

/// A flock of egrets that steers by the classic three rules and stays near the water.
fn fly_flock(g: &mut Game, dt: f32) {
    let b = &g.bird;
    let lost = g.flock.first().map_or(true, |e| (e.p[0] - b.x).powi(2) + (e.p[2] - b.z).powi(2) > 620.0 * 620.0);
    if lost {
        let mut r = Rng(hash(g.seed, (b.x / 50.0) as i32, (b.z / 50.0) as i32));
        let far = if g.flock.is_empty() { 95.0 } else { 520.0 };
        let a = b.yaw + r.range(-0.35, 0.35);
        let (x, z) = (b.x + (a.sin() * far) as f64, b.z + (a.cos() * far) as f64);
        let base = ground(g.seed, x, z).h.max(0.0);
        let way = b.yaw + r.range(-0.5, 0.5);
        g.flock = (0..26).map(|_| Egret {
            p: [x + r.range(-16.0, 16.0) as f64, (base + r.range(17.0, 26.0)) as f64, z + r.range(-16.0, 16.0) as f64],
            v: [way.sin() * 15.0, 0.0, way.cos() * 15.0],
        }).collect();
        return;
    }
    let n = g.flock.len() as f64;
    let mid = g.flock.iter().fold([0.0; 3], |m, e| [m[0] + e.p[0] / n, m[1] + e.p[1] / n, m[2] + e.p[2] / n]);
    let way = g.flock.iter().fold([0.0f32; 3], |m, e| [m[0] + e.v[0] / n as f32, m[1] + e.v[1] / n as f32, m[2] + e.v[2] / n as f32]);
    let yaw = way[0].atan2(way[2]);
    let side = |a: f32| { let q = ground(g.seed, mid[0] + ((yaw + a).sin() * 90.0) as f64, mid[2] + ((yaw + a).cos() * 90.0) as f64); q.river + q.h.max(0.0) * 0.012 };
    let bend = ((side(-0.6) - side(0.6)) * 6.0).clamp(-3.5, 3.5);
    let want_y = (ground(g.seed, mid[0] + way[0] as f64 * 2.0, mid[2] + way[2] as f64 * 2.0).h.max(0.0) + 23.0) as f64;
    let at: Vec<[f64; 3]> = g.flock.iter().map(|e| e.p).collect();
    for (i, e) in g.flock.iter_mut().enumerate() {
        let mut f = [0.0f32; 3];
        for k in 0..3 { f[k] = (mid[k] - e.p[k]) as f32 * 0.09 + (way[k] - e.v[k]) * 0.9 }
        for (j, q) in at.iter().enumerate() {
            if i == j { continue }
            let d = [(e.p[0] - q[0]) as f32, (e.p[1] - q[1]) as f32, (e.p[2] - q[2]) as f32];
            let l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
            if l2 < 20.0 { for k in 0..3 { f[k] += d[k] * 9.0 / (l2 + 0.6) } }
        }
        let d = [(e.p[0] - b.x) as f32, e.p[1] as f32 - b.y, (e.p[2] - b.z) as f32]; // scatter from the eagle
        let l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        if l2 < 150.0 { for k in 0..3 { f[k] += d[k] * 60.0 / (l2 + 3.0) } }
        f[0] += yaw.cos() * bend;
        f[2] -= yaw.sin() * bend;
        f[1] += ((want_y - e.p[1]) as f32 * 0.35).clamp(-4.0, 4.0);
        for k in 0..3 { e.v[k] += f[k] * dt }
        let l = (e.v[0] * e.v[0] + e.v[1] * e.v[1] + e.v[2] * e.v[2]).sqrt();
        let s = l.clamp(12.0, 19.0) / l;
        for k in 0..3 { e.v[k] *= s; e.p[k] += (e.v[k] * dt) as f64 }
    }
}

/// Sky, fog and light colors through the day (linear RGB).
fn light(g: &mut Game) {
    // time, zenith, horizon, sun, sun strength, ambient strength
    const K: [(f32, u32, u32, u32, f32, f32); 9] = [
        (0.00, 0x142450, 0x35507c, 0xa9c4f4, 1.35, 1.10),
        (0.21, 0x1b2b5a, 0x4a5684, 0xa9c4f4, 0.75, 0.95),
        (0.255, 0x39598f, 0xeba36e, 0xff9a52, 1.5, 0.85),
        (0.32, 0x4a86c4, 0xf2cf9e, 0xffc98a, 3.0, 1.15),
        (0.50, 0x3a7fcb, 0xc4dfe6, 0xfff3dd, 3.7, 1.45),
        (0.68, 0x4680c0, 0xefcf9c, 0xffc37c, 3.1, 1.15),
        (0.745, 0x3c4a86, 0xf08a52, 0xff7a3a, 1.6, 0.85),
        (0.80, 0x1b2a5c, 0x6a5684, 0xa9c4f4, 0.70, 0.95),
        (1.00, 0x142450, 0x35507c, 0xa9c4f4, 1.35, 1.10),
    ];
    let t = g.day;
    let i = (0..8).rfind(|&i| t >= K[i].0).unwrap_or(0);
    let (a, b) = (K[i], K[i + 1]);
    let k = smooth(a.0, b.0, t);
    let s = &mut g.state;
    for (o, (ca, cb)) in [(a.1, b.1), (a.2, b.2), (a.3, b.3)].into_iter().enumerate() {
        let (p, q) = (mesh::lin(ca), mesh::lin(cb));
        for c in 0..3 { s[32 + o * 3 + c] = mix(p[c], q[c], k) }
    }
    s[41] = mix(a.4, b.4, k);
    s[42] = mix(a.5, b.5, k);
    let night = t < 0.232 || t > 0.772;
    let ang = (t - 0.25) * 6.28318 + if night { 3.14159 } else { 0.0 };
    let (e, c) = (ang.sin().max(0.045), ang.cos());
    let v = [c * 0.86, e * 0.92, 0.42 + 0.2 * c];
    let l = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
    for c in 0..3 { s[43 + c] = v[c] / l }
    s[46] = 1.0 - smooth(0.20, 0.27, t) * smooth(0.80, 0.73, t); // darkness: stars, fireflies
}

#[no_mangle]
pub extern "C" fn tick(dt: f32, turn: f32, climb: f32, flags: u32, zoom: f32, orbit: f32, day_rate: f32) {
    let g = game();
    let i = Input { turn, climb, flap: flags & 1 != 0, dive: flags & 2 != 0, auto: flags & 4 != 0 };
    let mut left = dt.min(0.1);
    while left > 0.0 {
        let h = left.min(1.0 / 60.0);
        g.bird.step(g.seed, i, h);
        fly_flock(g, h);
        left -= h;
    }
    g.time += dt as f64;
    g.day = (g.day + day_rate * dt).rem_euclid(1.0);
    g.cam.step(g.seed, &g.bird, zoom, orbit, dt);
    let moved = rebase();
    g.fresh = -1;
    wildlife(g);
    light(g);
    let (b, c, o) = (&g.bird, &g.cam, g.origin);
    let (shoulder, wrist) = b.wings();
    let place = if b.over.h < 0.0 { 0 } else if b.over.h > 215.0 { 4 } else if b.over.h > 120.0 { 3 } else if b.over.wet < 0.43 { 2 } else { 1 };
    let v = [
        (b.x - o[0]) as f32, b.y, (b.z - o[1]) as f32, b.yaw, b.pitch, b.roll, b.speed, shoulder, wrist, b.tuck,
        (c.pos[0] - o[0]) as f32, c.pos[1] as f32, (c.pos[2] - o[1]) as f32,
        (c.aim[0] - o[0]) as f32, c.aim[1] as f32, (c.aim[2] - o[1]) as f32,
        c.fov, c.up, c.first as u8 as f32, b.y - b.over.h.max(0.0), b.distance as f32, place as f32,
        g.seen as f32, g.fresh as f32, moved as u8 as f32, b.effort, b.skim, g.day, b.beat, b.over.h,
    ];
    g.state[..v.len()].copy_from_slice(&v);
    g.state[48] = (o[0] / CHUNK) as f32;
    g.state[49] = (o[1] / CHUNK) as f32;
}

#[no_mangle]
pub extern "C" fn set_day(t: f32) { game().day = t }
#[no_mangle]
pub extern "C" fn set_reach(r: i32) { game().reach = r }
#[no_mangle]
pub extern "C" fn restore(seen: u32, distance: f32) { let g = game(); g.seen = seen; g.bird.distance = distance as f64 }

/// 0-5 plants, 6 far crown, 10-17 animals, 20-22 eagle body and wing parts, 30-32 terrain indices.
#[no_mangle]
pub extern "C" fn model(kind: u32) {
    let g = game();
    match kind {
        0..=9 => g.mesh = mesh::plant(kind),
        10..=19 => g.mesh = mesh::animal(kind - 10),
        20..=29 => g.mesh = mesh::eagle(kind - 20),
        _ => { g.index = ground_index(kind as usize - 30); return }
    }
    g.index = std::mem::take(&mut g.mesh.i);
}

/// Address and length of a buffer that the page reads in place.
fn buffer(id: u32) -> (usize, usize) {
    fn at<T>(v: &[T]) -> (usize, usize) { (v.as_ptr() as usize, v.len()) }
    let g = game();
    match id {
        0 => at(&g.mesh.p), 1 => at(&g.mesh.n), 2 => at(&g.mesh.c), 3 => at(&g.mesh.uv), 4 => at(&g.index),
        5 => at(&g.build.pos), 6 => at(&g.build.nor), 7 => at(&g.build.col),
        8 => at(&g.build.mat), 9 => at(&g.build.tint), 10 => at(&g.build.counts),
        11 => at(&g.job), 12 => at(&g.state), 13 => at(&g.all), 14 => at(&g.counts),
        _ => (0, 0),
    }
}
#[no_mangle]
pub extern "C" fn ptr(id: u32) -> usize { buffer(id).0 }
#[no_mangle]
pub extern "C" fn len(id: u32) -> usize { buffer(id).1 }
#[no_mangle]
pub extern "C" fn chunk_top() -> f32 { game().build.top }

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn chunks_meet_exactly() {
        let (mut a, mut b) = (Build::default(), Build::default());
        build_ground(7, 3, -2, 0, &mut a);
        build_ground(7, 4, -2, 0, &mut b);
        let w = CELLS[0] + 1;
        for j in 0..w { assert_eq!(a.pos[(j * w + w - 1) * 3 + 1], b.pos[j * w * 3 + 1]) }
    }

    #[test]
    fn land_is_smooth_a_million_kilometres_out() {
        for k in 0..2000 {
            let x = 1.0e9 + k as f64;
            assert!((ground(7, x, 5.0e8).h - ground(7, x + 1.0, 5.0e8).h).abs() < 4.0);
        }
    }

    #[test]
    fn the_eagle_never_sinks_into_the_ground() {
        init(7, 5, 0.3);
        let mut r = Rng(3);
        let mut i = Input::default();
        for k in 0..60 * 600 {
            if k % 90 == 0 { i = Input { turn: r.range(-1.0, 1.0), climb: r.range(-1.0, 0.6), flap: r.f() < 0.4, dive: r.f() < 0.4, auto: false } }
            game().bird.step(7, i, 1.0 / 60.0);
            let b = &game().bird;
            assert!(b.y > ground(7, b.x, b.z).h.max(0.0) - 0.5, "step {k}: {} over {}", b.y, ground(7, b.x, b.z).h);
            assert!(b.y < 760.0 && b.speed.is_finite());
        }
    }

    #[test]
    fn autopilot_stays_low_and_keeps_moving() {
        init(7, 5, 0.3);
        let i = Input { auto: true, ..Default::default() };
        for _ in 0..60 * 600 { game().bird.step(7, i, 1.0 / 60.0) }
        assert!(game().bird.distance > 10_000.0 && game().bird.y < 420.0);
    }

    #[test]
    fn every_species_can_be_found() {
        let mut n = [0; ANIMALS];
        let mut v = vec![];
        for z in -40..40 { for x in -40..40 { herd(7, x, z, &mut v) } }
        for a in v { n[a.kind as usize] += 1 }
        println!("{n:?}");
        assert!(n[..7].iter().all(|&c| c > 20), "{n:?}");
    }
}
