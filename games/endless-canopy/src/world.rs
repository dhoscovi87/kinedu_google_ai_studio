//! The endless world: height, climate, ground color, trees and herds, all pure functions of
//! position and seed. Nothing is stored, so there is no edge to reach.
use crate::mesh::{lin, V3};
use crate::noise::*;

pub const CHUNK: f64 = 256.0;
pub const SPECIES: usize = 7; // six plants close up, one simple crown far away
pub const FAR: usize = 6;
pub const CELLS: [usize; 3] = [48, 24, 12];

#[derive(Clone, Copy)]
pub struct Ground {
    pub h: f32,
    /// 0 dry savanna .. 1 rainforest
    pub wet: f32,
    /// 0 in the river, 1 far from it
    pub river: f32,
}

pub fn ground(seed: u32, x: f64, z: f64) -> Ground {
    let wx = x + 160.0 * noise(seed ^ 11, x / 760.0, z / 760.0) as f64;
    let wz = z + 160.0 * noise(seed ^ 12, x / 760.0, z / 760.0) as f64;
    let land = fbm(seed ^ 1, x / 2600.0, z / 2600.0, 2);
    let hills = fbm(seed ^ 2, x / 430.0, z / 430.0, 4);
    let peaks = smooth(0.12, 0.62, noise(seed ^ 3, x / 4300.0, z / 4300.0));
    let mut h = 26.0 + land * 46.0 + hills * (22.0 + 26.0 * peaks);
    if peaks > 0.0 {
        let r = 1.0 - fbm(seed ^ 4, wx / 1500.0, wz / 1500.0, 4).abs() * 1.7;
        h += peaks * r.max(0.0).powi(3) * 330.0;
    }
    let r = noise(seed ^ 5, wx / 1750.0, wz / 1750.0).abs();
    let river = smooth(0.022, 0.17, r);
    h = mix(-7.0 + 2.0 * hills, h, river);
    let wet = 0.70 + 0.78 * noise(seed ^ 6, x / 2900.0 + 7.3, z / 2900.0) + 0.12 * hills + 0.18 * (1.0 - river);
    Ground { h, wet: wet.clamp(0.0, 1.0), river }
}

fn blend(a: V3, b: V3, t: f32) -> V3 {
    [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
}

/// The ground palette, converted to linear light once per chunk.
struct Soil { moss: V3, fern: V3, straw: V3, olive: V3, clay: V3, alp: V3, rock: V3, snow: V3, sand: V3, shore: V3, deep: V3 }

fn soil() -> Soil {
    Soil {
        moss: lin(0x1c3a14), fern: lin(0x35571c), straw: lin(0xa98a3c), olive: lin(0x7c8434), clay: lin(0x9c4a24),
        alp: lin(0x56703a), rock: lin(0x6d6459), snow: lin(0xf2f4f8), sand: lin(0xc2a670), shore: lin(0x3b4a2c), deep: lin(0x12302c),
    }
}

fn ground_color(s: &Soil, seed: u32, x: f64, z: f64, g: Ground, up: f32) -> V3 {
    let patch = noise(seed ^ 21, x / 38.0, z / 38.0);
    let fine = noise(seed ^ 22, x / 9.0, z / 9.0);
    let jungle = blend(s.moss, s.fern, 0.5 + 0.5 * patch);
    let savanna = blend(s.straw, s.olive, 0.5 + 0.5 * patch);
    let mut c = blend(savanna, jungle, smooth(0.34, 0.52, g.wet));
    c = blend(c, s.clay, smooth(0.35, 0.75, patch + 0.35 * fine) * 0.6); // red laterite soil
    c = blend(c, s.alp, smooth(110.0, 180.0, g.h));
    c = blend(c, s.rock, smooth(0.86, 0.70, up));
    c = blend(c, s.snow, smooth(225.0, 262.0, g.h + 14.0 * patch) * smooth(0.55, 0.75, up));
    c = blend(c, s.sand, smooth(2.1, 0.7, g.h + 0.7 * fine)); // sandbank
    c = blend(c, s.shore, smooth(0.4, -2.0, g.h));
    c = blend(c, s.deep, smooth(-1.5, -6.0, g.h));
    let k = 1.0 + 0.14 * fine;
    [c[0] * k, c[1] * k, c[2] * k]
}

#[derive(Default)]
pub struct Build {
    pub pos: Vec<f32>,
    pub nor: Vec<f32>,
    pub col: Vec<f32>,
    pub mat: Vec<f32>,
    pub tint: Vec<f32>,
    pub counts: Vec<u32>,
    pub top: f32,
    pub low: f32,
}

/// Terrain mesh for one chunk, with a skirt around the edge that hides cracks between
/// chunks of different detail.
pub fn build_ground(seed: u32, cx: i32, cz: i32, lod: usize, b: &mut Build) {
    let n = CELLS[lod];
    let step = CHUNK / n as f64;
    let (ox, oz) = (cx as f64 * CHUNK, cz as f64 * CHUNK);
    let w = n + 3;
    let mut g = Vec::with_capacity(w * w);
    for j in 0..w {
        for i in 0..w {
            g.push(ground(seed, ox + (i as f64 - 1.0) * step, oz + (j as f64 - 1.0) * step));
        }
    }
    b.pos.clear(); b.nor.clear(); b.col.clear();
    b.top = -1e9; b.low = 1e9;
    let paint = soil();
    let mut put = |i: usize, j: usize, drop: f32| {
        let k = (j + 1) * w + i + 1;
        let s = step as f32;
        let (dx, dz) = ((g[k - 1].h - g[k + 1].h) / (2.0 * s), (g[k - w].h - g[k + w].h) / (2.0 * s));
        let l = 1.0 / (dx * dx + dz * dz + 1.0).sqrt();
        let (x, z) = (i as f64 * step, j as f64 * step);
        b.top = b.top.max(g[k].h);
        b.low = b.low.min(g[k].h);
        b.pos.extend([x as f32, g[k].h - drop, z as f32]);
        b.nor.extend([dx * l, l, dz * l]);
        b.col.extend(ground_color(&paint, seed, ox + x, oz + z, g[k], l));
    };
    for j in 0..=n { for i in 0..=n { put(i, j, 0.0) } }
    let d = 4.0 + step as f32;
    for i in 0..=n { put(i, 0, d) }
    for i in 0..=n { put(i, n, d) }
    for j in 0..=n { put(0, j, d) }
    for j in 0..=n { put(n, j, d) }
}

pub fn ground_index(lod: usize) -> Vec<u32> {
    let n = CELLS[lod];
    let w = n + 1;
    let mut v = vec![];
    for j in 0..n { for i in 0..n {
        let a = (j * w + i) as u32;
        let (r, d) = (a + 1, a + w as u32);
        // alternate the diagonal so slopes do not look combed
        if (i + j) & 1 == 0 { v.extend([a, d, r, r, d, d + 1]) } else { v.extend([a, d, d + 1, a, d + 1, r]) }
    } }
    let base = (w * w) as u32;
    let edge: [&dyn Fn(usize) -> usize; 4] = [&|i| i, &|i| n * w + i, &|j| j * w, &|j| j * w + n];
    for (e, f) in edge.iter().enumerate() {
        for i in 0..n {
            let (a, b) = (f(i) as u32, f(i + 1) as u32);
            let s = base + (e * w + i) as u32;
            if e == 0 || e == 3 { v.extend([a, b, s, b, s + 1, s]) } else { v.extend([a, s, b, b, s, s + 1]) }
        }
    }
    v
}

fn matrix(out: &mut Vec<f32>, p: V3, yaw: f32, s: V3) {
    let (sn, cs) = yaw.sin_cos();
    out.extend([cs * s[0], 0.0, -sn * s[0], 0.0, 0.0, s[1], 0.0, 0.0, sn * s[2], 0.0, cs * s[2], 0.0, p[0], p[1], p[2], 1.0]);
}

/// Plants for one chunk. `near` gives leafy models; otherwise every tree becomes a simple crown.
pub fn build_trees(seed: u32, cx: i32, cz: i32, near: bool, thin: bool, b: &mut Build) {
    let mut mats: Vec<Vec<f32>> = vec![vec![]; SPECIES];
    let mut tints: Vec<Vec<f32>> = vec![vec![]; SPECIES];
    let (ox, oz) = (cx as f64 * CHUNK, cz as f64 * CHUNK);
    let lo = [0x4f7a2c, 0x2c5f22, 0x4c8230, 0x74843a, 0x7a7f45].map(lin);
    let hi = [0x7c9a3a, 0x6b8f2e, 0x86a03c, 0x98963f, 0x8d8a50].map(lin);
    let (tulip, jacaranda, hay, grass) = (lin(0xd8481c), lin(0xb48ad0), lin(0xb09a48), lin(0x47802c));
    const GRID: i32 = 27;
    let cell = CHUNK / GRID as f64;
    for j in 0..GRID {
        for i in 0..GRID {
            let mut r = Rng(hash(seed ^ 77, cx.wrapping_mul(GRID).wrapping_add(i), cz.wrapping_mul(GRID).wrapping_add(j)));
            if thin && (i + j) & 1 == 1 { continue }
            let (x, z) = ((i as f64 + r.f() as f64) * cell, (j as f64 + r.f() as f64) * cell);
            let g = ground(seed, ox + x, oz + z);
            if g.h < 0.9 || g.h > 205.0 { continue }
            let glade = noise(seed ^ 31, (ox + x) / 210.0, (oz + z) / 210.0);
            let mut density = mix(0.05, 0.96, smooth(0.36, 0.56, g.wet));
            density *= 1.0 - 0.93 * smooth(0.36, 0.55, glade);
            density *= smooth(205.0, 130.0, g.h);
            let roll = r.f();
            let (pick, yaw, size) = (r.f(), r.f() * 6.283, r.range(0.72, 1.28));
            if roll < density {
                let wild = g.wet > 0.46;
                let sp = if g.h < 7.0 && pick < 0.6 { 2 }
                    else if wild { if pick < 0.11 { 0 } else if pick < 0.86 { 1 } else { 2 } }
                    else if pick < 0.14 { 4 } else { 3 };
                let mut c = blend(lo[sp], hi[sp], r.f());
                if sp == 1 && r.f() < 0.022 { c = if r.f() < 0.6 { tulip } else { jacaranda } } // flowering tulip trees
                let y = g.h - 0.4;
                if near {
                    matrix(&mut mats[sp], [x as f32, y, z as f32], yaw, [size, size * r.range(0.9, 1.15), size]);
                    tints[sp].extend(c);
                } else {
                    // height and width of the simple crown that stands in for each tree
                    let (w, h) = [(12.5, 40.0), (8.0, 22.0), (4.6, 14.5), (7.0, 9.0), (6.0, 15.0)][sp];
                    let k = size * if thin { 1.35 } else { 1.0 };
                    matrix(&mut mats[FAR], [x as f32, y, z as f32], yaw, [w * k, h * size, w * k]);
                    tints[FAR].extend(c);
                }
            }
            if near && r.f() < mix(0.75, 0.9, g.wet) {
                for _ in 0..2 {
                    let (bx, bz) = (x + r.range(-4.0, 4.0) as f64, z + r.range(-4.0, 4.0) as f64);
                    let q = ground(seed, ox + bx, oz + bz);
                    if q.h < 0.8 { continue }
                    let s = r.range(0.6, 1.5);
                    let c = blend(hay, grass, smooth(0.32, 0.55, q.wet));
                    matrix(&mut mats[5], [bx as f32, q.h - 0.1, bz as f32], r.f() * 6.283, [s, s, s]);
                    tints[5].extend(c);
                }
            }
        }
    }
    b.mat.clear(); b.tint.clear(); b.counts.clear();
    for s in 0..SPECIES {
        b.counts.push((mats[s].len() / 16) as u32);
        b.mat.append(&mut mats[s]);
        b.tint.append(&mut tints[s]);
    }
}

pub const ANIMALS: usize = 8; // elephant giraffe zebra hippo crocodile flamingo gorilla egret
#[derive(Clone, Copy)]
pub struct Animal { pub kind: u8, pub x: f64, pub z: f64, pub r: f32, pub phase: f32, pub speed: f32, pub size: f32 }

/// At most one herd per chunk, chosen to suit the ground it stands on.
pub fn herd(seed: u32, cx: i32, cz: i32, out: &mut Vec<Animal>) {
    let mut r = Rng(hash(seed ^ 909, cx, cz));
    if r.f() > 0.62 { return }
    for _ in 0..14 {
        let (x, z) = ((cx as f64 + r.f() as f64) * CHUNK, (cz as f64 + r.f() as f64) * CHUNK);
        let g = ground(seed, x, z);
        let glade = noise(seed ^ 31, x / 210.0, z / 210.0);
        let p = r.f();
        let (kind, n, spread) = if g.h < -0.3 && g.h > -1.5 { if p < 0.5 { (5, 26, 13.0) } else { (3, 6, 12.0) } }
            else if g.h < -1.5 && g.h > -5.0 && p < 0.5 { (3, 5, 14.0) }
            else if g.h > 0.4 && g.h < 1.5 { (4, 3, 9.0) }
            else if g.h > 2.5 && g.h < 95.0 && g.wet < 0.40 { if p < 0.34 { (0, 7, 24.0) } else if p < 0.66 { (1, 6, 30.0) } else { (2, 14, 26.0) } }
            else if g.h > 2.5 && g.h < 120.0 && glade > 0.42 { if p < 0.6 { (6, 6, 11.0) } else { (0, 5, 20.0) } }
            else { continue };
        for i in 0..n {
            let (a, d) = (r.f() * 6.283, r.f().sqrt() * spread);
            let calf = i > 1 && r.f() < 0.25;
            out.push(Animal {
                kind, x: x + (a.cos() * d) as f64, z: z + (a.sin() * d) as f64,
                r: r.range(10.0, 26.0), phase: r.f() * 6.283,
                speed: [0.8, 0.9, 1.0, 0.25, 0.0, 0.0, 0.5, 0.0][kind as usize],
                size: if calf { 0.55 } else { r.range(0.88, 1.12) },
            });
        }
        return;
    }
}
