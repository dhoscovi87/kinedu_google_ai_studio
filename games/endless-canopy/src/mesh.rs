//! Every model in the game is built here from a few primitives. There are no asset files.
use crate::noise::Rng;

pub type V3 = [f32; 3];
pub fn lin(hex: u32) -> V3 {
    let f = |s: u32| (((hex >> s) & 255) as f32 / 255.0).powf(2.2);
    [f(16), f(8), f(0)]
}
fn add(a: V3, b: V3) -> V3 { [a[0] + b[0], a[1] + b[1], a[2] + b[2]] }
fn sub(a: V3, b: V3) -> V3 { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
fn mul(a: V3, k: f32) -> V3 { [a[0] * k, a[1] * k, a[2] * k] }
fn cross(a: V3, b: V3) -> V3 { [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
fn unit(a: V3) -> V3 { let l = (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]).sqrt().max(1e-6); mul(a, 1.0 / l) }
fn blend(a: V3, b: V3, t: f32) -> V3 { add(mul(a, 1.0 - t), mul(b, t)) }

/// Tiles of the leaf texture the page paints: leaves, palm frond, grass, solid.
const LEAF: (f32, f32) = (0.0, 0.5);
const FROND: (f32, f32) = (0.5, 0.5);
const GRASS: (f32, f32) = (0.0, 0.0);
const SOLID: [f32; 2] = [0.7, 0.25];
/// Also solid, but the page does not tint it: bark keeps its color on a flowering tree.
const BARK: [f32; 2] = [0.92, 0.25];

#[derive(Default)]
pub struct Mesh { pub p: Vec<f32>, pub n: Vec<f32>, pub c: Vec<f32>, pub uv: Vec<f32>, pub i: Vec<u32> }

impl Mesh {
    fn v(&mut self, p: V3, n: V3, c: V3, uv: [f32; 2]) -> u32 {
        self.p.extend(p); self.n.extend(n); self.c.extend(c); self.uv.extend(uv);
        (self.p.len() / 3 - 1) as u32
    }

    /// Ellipsoid; `paint` colors a point on the unit sphere.
    fn blob(&mut self, at: V3, r: V3, rings: u32, segs: u32, paint: impl Fn(V3) -> V3) {
        let base = (self.p.len() / 3) as u32;
        for a in 0..=rings {
            let (sy, cy) = (a as f32 / rings as f32 * 3.14159).sin_cos();
            for s in 0..=segs {
                let (sn, cs) = (s as f32 / segs as f32 * 6.28318).sin_cos();
                let u = [sy * cs, cy, sy * sn];
                self.v(add(at, [u[0] * r[0], u[1] * r[1], u[2] * r[2]]), unit([u[0] / r[0], u[1] / r[1], u[2] / r[2]]), paint(u), SOLID);
            }
        }
        for a in 0..rings { for s in 0..segs {
            let k = base + a * (segs + 1) + s;
            let d = k + segs + 1;
            self.i.extend([k, k + 1, d, k + 1, d + 1, d]);
        } }
    }

    /// Round tube through `path` (point, radius).
    fn tube(&mut self, path: &[(V3, f32)], sides: u32, paint: impl Fn(f32) -> V3) {
        let base = (self.p.len() / 3) as u32;
        let last = path.len() - 1;
        let mut side: V3 = [1.0, 0.0, 0.0];
        for (k, &(p, r)) in path.iter().enumerate() {
            let d = unit(sub(path[(k + 1).min(last)].0, path[k.max(1) - 1].0));
            // carry the frame along the path, so the tube never twists
            if k == 0 && d[0].abs() > 0.9 { side = [0.0, 0.0, 1.0] }
            let along = side[0] * d[0] + side[1] * d[1] + side[2] * d[2];
            side = unit(sub(side, mul(d, along)));
            let up = cross(side, d);
            for s in 0..=sides {
                let (sn, cs) = (s as f32 / sides as f32 * 6.28318).sin_cos();
                let n = add(mul(side, cs), mul(up, sn));
                self.v(add(p, mul(n, r)), n, paint(k as f32 / last as f32), BARK);
            }
        }
        for k in 0..last as u32 { for s in 0..sides {
            let a = base + k * (sides + 1) + s;
            let d = a + sides + 1;
            self.i.extend([a, d, a + 1, a + 1, d, d + 1]);
        } }
    }

    fn card(&mut self, at: V3, x: V3, y: V3, n: V3, tile: (f32, f32), c0: V3, c1: V3) {
        let e = 0.008;
        let k = self.v(sub(sub(at, x), y), n, c0, [tile.0 + e, tile.1 + e]);
        self.v(sub(add(at, x), y), n, c0, [tile.0 + 0.5 - e, tile.1 + e]);
        self.v(add(add(at, x), y), n, c1, [tile.0 + 0.5 - e, tile.1 + 0.5 - e]);
        self.v(add(sub(at, x), y), n, c1, [tile.0 + e, tile.1 + 0.5 - e]);
        self.i.extend([k, k + 1, k + 2, k, k + 2, k + 3]);
    }

    /// A clump of foliage: dark core, leaf cards around it, lit as one round shape.
    fn clump(&mut self, r: &mut Rng, at: V3, rad: V3, cards: u32, size: f32, crown: V3) {
        let shade = |y: f32| { let t = (0.5 + 0.5 * y).clamp(0.0, 1.0); [0.34 + 0.72 * t, 0.36 + 0.72 * t, 0.34 + 0.62 * t] };
        self.blob(at, mul(rad, 0.74), 3, 6, |u| mul(shade(u[1]), 0.62));
        for k in 0..cards {
            let y = 1.0 - 1.72 * (k as f32 + 0.5) / cards as f32;
            let a = k as f32 * 2.39996 + r.f();
            let q = (1.0 - y * y).max(0.0).sqrt();
            let u = [a.cos() * q, y, a.sin() * q];
            let p = add(at, [u[0] * rad[0], u[1] * rad[1], u[2] * rad[2]]);
            let face = unit(add(u, [r.range(-0.6, 0.6), r.range(-0.2, 0.9), r.range(-0.6, 0.6)]));
            let sx = unit(cross(face, [r.f() - 0.5, 0.3, r.f() - 0.5]));
            let sy = cross(face, sx);
            let s = size * r.range(0.75, 1.25);
            let n = unit(add(add(u, mul(unit(sub(p, crown)), 0.8)), [0.0, 0.35, 0.0]));
            let c = shade(u[1] * 0.7 + 0.3 * u[1].signum() * u[1] * u[1]);
            self.card(p, mul(sx, s), mul(sy, s), n, LEAF, c, mul(c, 1.12));
        }
    }

    /// One feather: narrow at the root, broad, then a rounded tip.
    fn feather(&mut self, root: V3, dir: V3, side: V3, len: f32, w: f32, c0: V3, c1: V3) {
        let n = unit(cross(dir, side));
        let n = if n[1] < 0.0 { mul(n, -1.0) } else { n };
        let base = (self.p.len() / 3) as u32;
        for (t, k) in [(0.0, 0.45), (0.35, 1.0), (0.8, 0.92), (0.95, 0.55), (1.0, 0.12)] {
            let p = add(root, mul(dir, len * t));
            let c = blend(c0, c1, t);
            self.v(add(p, mul(side, -w * k)), unit(add(n, mul(side, -0.35))), mul(c, 0.8), SOLID);
            self.v(add(p, mul(n, w * 0.18)), n, c, SOLID);
            self.v(add(p, mul(side, w * k)), unit(add(n, mul(side, 0.35))), mul(c, 0.8), SOLID);
        }
        for s in 0..4 { let a = base + s * 3; for q in 0..2 { let a = a + q; self.i.extend([a, a + 1, a + 3, a + 1, a + 4, a + 3]) } }
    }
}

// ---- plants: white crowns, tinted per tree ----


pub fn plant(kind: u32) -> Mesh {
    let mut m = Mesh::default();
    let mut r = Rng(kind * 977 + 5);
    match kind {
        0 => { // kapok: buttressed trunk above the canopy, flat spreading crown
            let b = lin(0x8c8070);
            m.tube(&[([0.0, -1.0, 0.0], 3.4), ([0.0, 2.0, 0.0], 1.9), ([0.1, 6.0, 0.1], 1.25), ([0.3, 18.0, 0.0], 1.0), ([0.0, 30.0, 0.2], 0.7)], 7, |t| mul(b, 0.55 + 0.45 * t));
            for k in 0..6 {
                let a = k as f32 * 1.047 + r.f() * 0.5;
                let d = r.range(6.5, 9.5);
                let tip = [a.cos() * d, r.range(33.0, 36.5), a.sin() * d];
                m.tube(&[([0.0, 25.0 + k as f32, 0.0], 0.5), (blend([0.0, 29.0, 0.0], tip, 0.6), 0.32), (tip, 0.15)], 4, |_| b);
                m.clump(&mut r, tip, [6.2, 2.5, 6.2], 17, 2.9, [0.0, 27.0, 0.0]);
            }
            m.clump(&mut r, [0.0, 38.0, 0.0], [6.5, 2.8, 6.5], 18, 2.9, [0.0, 27.0, 0.0]);
        }
        1 => { // broadleaf that fills the canopy
            let b = lin(0x5d4a38);
            m.tube(&[([0.0, -1.0, 0.0], 1.0), ([0.2, 6.0, 0.0], 0.6), ([0.0, 15.0, 0.2], 0.35)], 5, |t| mul(b, 0.5 + 0.5 * t));
            for k in 0..5 {
                let a = k as f32 * 1.2566 + r.f();
                let y = r.range(12.5, 16.5);
                m.clump(&mut r, [a.cos() * 4.2, y, a.sin() * 4.2], [4.1, 3.3, 4.1], 14, 2.4, [0.0, 11.0, 0.0]);
            }
            m.clump(&mut r, [0.0, 18.6, 0.0], [4.6, 3.4, 4.6], 16, 2.5, [0.0, 11.0, 0.0]);
        }
        2 => { // oil palm
            let b = lin(0x7a6650);
            let top = [1.4, 13.0, 0.3];
            m.tube(&[([0.0, -1.0, 0.0], 0.5), ([0.2, 4.0, 0.0], 0.34), ([0.7, 9.0, 0.2], 0.3), (top, 0.34)], 6, |t| mul(b, 0.6 + 0.4 * t));
            for k in 0..15 {
                let a = k as f32 * 2.39996;
                let lift = 0.95 - 1.15 * (k as f32 / 15.0);
                let (d, s) = ([a.cos(), 0.0, a.sin()], [-a.sin(), 0.0, a.cos()]);
                let base = (m.p.len() / 3) as u32;
                for q in 0..=4 {
                    let t = q as f32 / 4.0;
                    let p = add(add(top, mul(d, 5.4 * t)), [0.0, 4.6 * (lift * t - 0.95 * t * t), 0.0]);
                    let c = mul([1.0, 1.0, 0.9], 0.62 + 0.5 * t);
                    for e in [-1.0f32, 1.0] {
                        let n = unit(add([0.0, 1.0, 0.0], add(mul(d, 0.4), mul(s, 0.3 * e))));
                        m.v(add(p, mul(s, 1.15 * e)), n, c, [FROND.0 + 0.25 + 0.24 * e, FROND.1 + 0.01 + 0.48 * t]);
                    }
                }
                for q in 0..4 { let a = base + q * 2; m.i.extend([a, a + 1, a + 2, a + 1, a + 3, a + 2]) }
            }
        }
        3 => { // umbrella acacia
            let b = lin(0x5a4632);
            m.tube(&[([0.0, -0.6, 0.0], 0.5), ([0.3, 2.6, 0.1], 0.34)], 6, |_| b);
            for k in 0..6 {
                let a = k as f32 * 1.047 + r.f() * 0.6;
                let d = r.range(2.6, 4.4);
                let tip = [a.cos() * d, r.range(6.4, 7.4), a.sin() * d];
                m.tube(&[([0.3, 2.4, 0.1], 0.24), (blend([0.3, 3.4, 0.1], tip, 0.55), 0.15), (tip, 0.07)], 4, |_| b);
                m.clump(&mut r, tip, [2.9, 0.75, 2.9], 12, 1.5, [0.0, 2.0, 0.0]);
            }
            m.clump(&mut r, [0.0, 7.7, 0.0], [3.4, 0.8, 3.4], 12, 1.6, [0.0, 2.0, 0.0]);
        }
        4 => { // baobab
            let b = lin(0x9a8672);
            m.tube(&[([0.0, -1.0, 0.0], 3.0), ([0.0, 1.0, 0.0], 2.4), ([0.0, 5.0, 0.0], 2.25), ([0.0, 9.0, 0.0], 1.8), ([0.0, 10.4, 0.0], 0.7)], 10, |t| mul(b, 0.65 + 0.35 * t));
            for k in 0..8 {
                let a = k as f32 * 0.785 + r.f() * 0.4;
                let d = r.range(3.6, 5.6);
                let tip = [a.cos() * d, r.range(12.0, 15.0), a.sin() * d];
                m.tube(&[([a.cos() * 0.9, 9.0, a.sin() * 0.9], 0.75), (blend([0.0, 10.0, 0.0], tip, 0.55), 0.4), (tip, 0.12)], 5, |_| b);
                m.clump(&mut r, tip, [1.7, 0.9, 1.7], 7, 1.3, [0.0, 9.0, 0.0]);
            }
        }
        5 => { // grass and fern tuft
            for k in 0..5 {
                let a = k as f32 * 0.6283 * 2.0 + r.f() * 0.4;
                let (d, lean) = ([a.cos(), 0.0, a.sin()], [-a.sin() * 0.35, 1.0, a.cos() * 0.35]);
                let h = r.range(0.7, 1.05);
                m.card(add([lean[0] * 0.8, 0.0, lean[2] * 0.8], mul(lean, h)), mul(d, 1.25), mul(lean, h), unit([lean[0], 1.6, lean[2]]), GRASS, [0.45, 0.5, 0.4], [1.15, 1.15, 1.0]);
            }
        }
        _ => { // far crown, one unit wide and tall: a small core with a few big sprays of leaves
            let b = lin(0x5d4a38);
            m.tube(&[([0.0, -0.05, 0.0], 0.05), ([0.0, 0.66, 0.0], 0.035)], 3, |_| b);
            let shade = |y: f32| { let t = 0.5 + 0.5 * y; [0.30 + 0.66 * t, 0.32 + 0.66 * t, 0.30 + 0.56 * t] };
            m.blob([0.0, 0.76, 0.0], [0.72, 0.17, 0.72], 3, 6, |u| mul(shade(u[1]), 0.8));
            for k in 0..11 {
                let y = 0.95 - 1.35 * k as f32 / 10.0;
                let a = k as f32 * 2.39996;
                let q = (1.0 - y * y).max(0.0).sqrt();
                let u = [a.cos() * q, y, a.sin() * q];
                let face = unit(add(u, [r.range(-0.4, 0.4), 0.55, r.range(-0.4, 0.4)]));
                let sx = unit(cross(face, [0.2, 0.1, 1.0]));
                let sy = cross(face, sx);
                let s = r.range(0.42, 0.6);
                // squash in height only, since every tree stretches this model to its own shape
                let flat = |v: V3| [v[0], v[1] * 0.3, v[2]];
                let c = shade(y);
                m.card([u[0] * 0.66, 0.77 + u[1] * 0.17, u[2] * 0.66], flat(mul(sx, s)), flat(mul(sy, s)), unit(add(u, [0.0, 0.5, 0.0])), LEAF, c, mul(c, 1.1));
            }
        }
    }
    m
}

// ---- animals: face +z, feet at y = 0 ----

fn legs(m: &mut Mesh, x: f32, zf: f32, zb: f32, h: f32, r: f32, c: V3, foot: V3) {
    for (sx, z) in [(-x, zf), (x, zf), (-x, zb), (x, zb)] {
        m.tube(&[([sx, h, z], r * 1.35), ([sx, h * 0.5, z + 0.02], r * 0.9), ([sx, h * 0.12, z], r * 0.8), ([sx, 0.0, z + r * 0.2], r)], 6, |t| if t > 0.7 { foot } else { c });
    }
}

pub fn animal(kind: u32) -> Mesh {
    let mut m = Mesh::default();
    let dark = lin(0x15110e);
    match kind {
        0 => {
            let g = lin(0x7b7069); let d = lin(0x5b514b);
            let skin = |u: V3| blend(d, g, 0.5 + 0.5 * u[1]);
            legs(&mut m, 0.62, 1.1, -1.15, 1.9, 0.29, d, lin(0x4a423d));
            m.blob([0.0, 2.25, -0.1], [1.12, 1.15, 1.95], 9, 12, skin);
            m.blob([0.0, 2.75, 2.1], [0.68, 0.82, 0.75], 7, 9, skin);
            for s in [-1.0f32, 1.0] {
                m.blob([s * 1.15, 2.7, 1.75], [0.72, 0.88, 0.09], 6, 9, skin);
                m.tube(&[([s * 0.34, 2.2, 2.6], 0.1), ([s * 0.42, 1.75, 3.15], 0.08), ([s * 0.36, 1.8, 3.65], 0.02)], 5, |_| lin(0xf0e6d0));
                m.blob([s * 0.56, 2.95, 2.55], [0.06, 0.06, 0.06], 4, 5, |_| dark);
            }
            m.tube(&[([0.0, 2.6, 2.7], 0.36), ([0.0, 1.8, 3.1], 0.26), ([0.0, 0.9, 3.12], 0.17), ([0.0, 0.35, 3.35], 0.11)], 7, |t| blend(g, d, t));
            m.tube(&[([0.0, 2.6, -2.0], 0.08), ([0.0, 1.4, -2.25], 0.04)], 4, |_| d);
        }
        1 => {
            let cream = lin(0xe8cf9a); let brown = lin(0x8a4b1e);
            let spots = |u: V3| { let q = (u[0] * 9.0 + 2.0 * (u[1] * 7.0).sin()).sin() * (u[1] * 8.0 + u[2] * 3.0).sin() * (u[2] * 10.0 + u[1] * 3.0).cos(); if q.abs() < 0.10 { cream } else { brown } };
            legs(&mut m, 0.34, 0.75, -0.8, 2.3, 0.13, cream, lin(0x4a3524));
            m.blob([0.0, 2.75, 0.0], [0.56, 0.72, 1.2], 16, 20, spots);
            m.tube(&[([0.0, 2.9, 0.85], 0.42), ([0.0, 3.7, 1.35], 0.26), ([0.0, 4.5, 1.7], 0.2), ([0.0, 5.3, 2.0], 0.16)], 9, |t| if (t * 23.0).sin() > -0.4 { brown } else { cream });
            m.blob([0.0, 5.4, 2.25], [0.17, 0.19, 0.42], 6, 8, |u| if u[2] > 0.5 { lin(0x6b4a30) } else { cream });
            for s in [-1.0f32, 1.0] {
                m.tube(&[([s * 0.09, 5.5, 2.05], 0.035), ([s * 0.1, 5.85, 1.98], 0.045)], 4, |_| dark);
                m.blob([s * 0.27, 5.48, 1.98], [0.14, 0.06, 0.04], 3, 5, |_| cream);
            }
            m.tube(&[([0.0, 3.0, -1.15], 0.05), ([0.0, 1.9, -1.35], 0.05)], 4, |t| if t > 0.6 { dark } else { cream });
        }
        2 => {
            let w = lin(0xf1ece2);
            legs(&mut m, 0.22, 0.52, -0.6, 0.85, 0.075, w, dark);
            m.blob([0.0, 1.12, 0.0], [0.37, 0.41, 0.88], 9, 40, |u| if (u[2] * 21.0 + u[1] * 1.5).sin() > 0.0 { w } else { dark });
            m.tube(&[([0.0, 1.25, 0.6], 0.27), ([0.0, 1.55, 0.95], 0.17), ([0.0, 1.8, 1.15], 0.13), ([0.0, 1.72, 1.4], 0.11), ([0.0, 1.55, 1.62], 0.075)], 8, |t| if t > 0.9 { dark } else if (t * 12.0) as i32 % 2 == 0 { w } else { dark });
            m.tube(&[([0.0, 1.55, 0.7], 0.05), ([0.0, 1.98, 1.05], 0.05)], 4, |_| dark);
            m.tube(&[([0.0, 1.3, -0.85], 0.04), ([0.0, 0.75, -1.0], 0.05)], 4, |_| dark);
        }
        3 => {
            let g = lin(0x6d5750); let p = lin(0xa8776c);
            m.blob([0.0, 0.12, 0.0], [0.78, 0.6, 1.5], 7, 10, |_| g);
            m.blob([0.0, 0.34, 1.65], [0.42, 0.36, 0.55], 6, 8, |_| g);
            m.blob([0.0, 0.2, 2.15], [0.46, 0.28, 0.4], 6, 8, |u| if u[1] < 0.1 { p } else { g });
            for s in [-1.0f32, 1.0] {
                m.blob([s * 0.26, 0.68, 1.4], [0.09, 0.11, 0.05], 4, 5, |_| p);
                m.blob([s * 0.25, 0.62, 1.75], [0.08, 0.08, 0.08], 4, 5, |_| dark);
                m.blob([s * 0.2, 0.47, 2.35], [0.07, 0.05, 0.07], 4, 5, |_| dark);
            }
        }
        4 => {
            let g = lin(0x55603a); let y = lin(0xa8a06a);
            let skin = |u: V3| if u[1] < -0.2 { y } else if (u[2] * 26.0).sin() > 0.4 { lin(0x39432a) } else { g };
            m.blob([0.0, 0.26, 0.0], [0.42, 0.25, 1.15], 6, 24, skin);
            m.blob([0.0, 0.27, 1.3], [0.24, 0.16, 0.42], 5, 8, skin);
            m.blob([0.0, 0.22, 1.85], [0.14, 0.09, 0.5], 5, 8, skin);
            m.tube(&[([0.0, 0.26, -0.9], 0.26), ([0.15, 0.2, -1.8], 0.15), ([0.5, 0.12, -2.6], 0.03)], 6, |t| if (t * 30.0).sin() > 0.3 { lin(0x39432a) } else { g });
            for (x, z) in [(-0.5, 0.65), (0.5, 0.65), (-0.5, -0.65), (0.5, -0.65)] { m.tube(&[([x * 0.6, 0.25, z], 0.11), ([x * 1.3, 0.06, z + 0.1], 0.08)], 4, |_| g) }
        }
        5 => {
            let p = lin(0xf58ba0); let q = lin(0xfbc3c6);
            for s in [-0.07f32, 0.07] { m.tube(&[([s, 0.95, 0.0], 0.022), ([s, 0.0, 0.02], 0.016)], 3, |_| lin(0xe0607a)) }
            m.blob([0.0, 1.08, -0.02], [0.17, 0.17, 0.33], 6, 8, |u| if u[2] < -0.7 { dark } else { blend(q, p, 0.5 + 0.5 * u[1]) });
            m.tube(&[([0.0, 1.15, 0.24], 0.055), ([0.0, 1.32, 0.42], 0.035), ([0.0, 1.58, 0.33], 0.03), ([0.0, 1.76, 0.42], 0.035)], 5, |_| q);
            m.blob([0.0, 1.77, 0.46], [0.045, 0.05, 0.07], 4, 6, |_| p);
            m.tube(&[([0.0, 1.76, 0.51], 0.03), ([0.0, 1.70, 0.6], 0.025), ([0.0, 1.63, 0.62], 0.006)], 4, |t| if t > 0.4 { dark } else { q });
        }
        6 => {
            let f = lin(0x221f20); let s = lin(0x8d8b88);
            m.blob([0.0, 0.95, -0.15], [0.5, 0.5, 0.7], 8, 10, |u| if u[1] > 0.35 && u[2] < 0.35 { s } else { f });
            m.blob([0.0, 1.2, 0.35], [0.52, 0.42, 0.42], 7, 9, |_| f);
            m.blob([0.0, 1.5, 0.68], [0.25, 0.3, 0.27], 6, 8, |u| if u[2] > 0.72 { lin(0x4a4240) } else { f });
            for x in [-0.46f32, 0.46] {
                m.tube(&[([x, 1.25, 0.4], 0.2), ([x * 1.25, 0.65, 0.6], 0.15), ([x * 1.1, 0.0, 0.68], 0.13)], 6, |_| f);
                m.tube(&[([x * 0.8, 0.75, -0.55], 0.22), ([x * 0.9, 0.0, -0.5], 0.15)], 6, |_| f);
            }
        }
        _ => { // egret in flight; the page's shader bends its wings
            let w = lin(0xfdfcf8);
            m.blob([0.0, 0.0, 0.0], [0.1, 0.1, 0.34], 5, 7, |_| w);
            m.tube(&[([0.0, 0.03, 0.28], 0.05), ([0.0, 0.08, 0.5], 0.045), ([0.0, 0.05, 0.62], 0.03)], 5, |_| w);
            m.tube(&[([0.0, 0.05, 0.6], 0.025), ([0.0, 0.03, 0.8], 0.004)], 4, |_| lin(0xf0b030));
            m.tube(&[([0.0, -0.02, -0.3], 0.02), ([0.0, -0.03, -0.78], 0.012)], 3, |_| dark);
            for s in [-1.0f32, 1.0] { for k in 0..7 {
                let x = 0.08 + k as f32 * 0.125;
                m.feather([s * x, 0.02, 0.16 - 0.01 * (k * k) as f32 * 0.4], unit([s * (0.1 + 0.13 * k as f32), 0.0, -1.0]), [1.0, 0.0, 0.0], 0.46 - 0.018 * k as f32, 0.085, w, w);
            } }
        }
    }
    m
}

// ---- the player: an African fish eagle ----

pub fn eagle(part: u32) -> Mesh {
    let mut m = Mesh::default();
    let (black, brown, chest, white) = (lin(0x1b1613), lin(0x3a2519), lin(0x7c3a1b), lin(0xf6f2ea));
    match part {
        0 => {
            let body = [([0.0, 0.0, -0.46], 0.05), ([0.0, 0.0, -0.3], 0.105), ([0.0, -0.01, -0.08], 0.15), ([0.0, -0.01, 0.12], 0.148), ([0.0, 0.015, 0.28], 0.11), ([0.0, 0.045, 0.38], 0.088), ([0.0, 0.05, 0.47], 0.078)];
            m.tube(&body, 14, |t| if t > 0.6 { white } else if t > 0.45 { blend(chest, white, (t - 0.45) / 0.15) } else { blend(black, chest, t / 0.45) });
            m.blob([0.0, 0.06, 0.49], [0.077, 0.074, 0.1], 9, 12, |_| white);
            for s in [-1.0f32, 1.0] {
                m.blob([s * 0.058, 0.078, 0.545], [0.017, 0.017, 0.017], 5, 6, |u| if u[0] * s > 0.75 { black } else { lin(0xd98a12) });
                m.tube(&[([s * 0.05, -0.13, -0.12], 0.032), ([s * 0.05, -0.15, -0.3], 0.02), ([s * 0.05, -0.14, -0.42], 0.024)], 5, |t| if t > 0.4 { lin(0xe8b020) } else { chest });
            }
            m.tube(&[([0.0, 0.055, 0.565], 0.04), ([0.0, 0.055, 0.62], 0.034), ([0.0, 0.03, 0.665], 0.02), ([0.0, -0.005, 0.672], 0.004)], 7, |t| if t < 0.4 { lin(0xf0c030) } else { black });
            for k in 0..9 {
                let a = (k as f32 - 4.0) * 0.115;
                m.feather([a * 0.13, 0.012 - a.abs() * 0.02, -0.4], [a.sin(), 0.0, -a.cos()], [a.cos(), 0.0, a.sin()], 0.36, 0.042, white, white);
            }
            for k in 0..7 { // saddle of dark back feathers
                let a = (k as f32 - 3.0) * 0.16;
                m.feather([a * 0.5, 0.165 - a * a * 0.3, 0.12], [a * 0.3, -0.16, -1.0], [1.0, 0.0, 0.0], 0.5, 0.056, black, brown);
            }
        }
        // wings point along +x; the page mirrors them
        1 => {
            m.tube(&[([0.0, 0.02, 0.1], 0.062), ([0.2, 0.03, 0.17], 0.05), ([0.5, 0.02, 0.2], 0.036)], 8, |_| chest);
            for k in 0..10 {
                let t = k as f32 / 9.0;
                m.feather([0.02 + 0.5 * t, 0.004, 0.06 + 0.06 * t], unit([0.05 + 0.14 * t, -0.03, -1.0]), [1.0, 0.0, 0.0], 0.42 - 0.02 * t, 0.046, black, brown);
            }
            for k in 0..9 {
                let t = k as f32 / 8.0;
                m.feather([0.02 + 0.5 * t, 0.026, 0.12 + 0.06 * t], unit([0.08, -0.06, -1.0]), [1.0, 0.0, 0.0], 0.25, 0.048, chest, black);
                m.feather([0.02 + 0.5 * t, 0.045, 0.15 + 0.06 * t], unit([0.08, -0.12, -1.0]), [1.0, 0.0, 0.0], 0.14, 0.046, chest, chest);
            }
        }
        _ => {
            m.tube(&[([0.0, 0.02, 0.2], 0.036), ([0.16, 0.015, 0.2], 0.026), ([0.34, 0.01, 0.13], 0.012)], 7, |_| chest);
            for k in 0..10 {
                let t = k as f32 / 9.0;
                let a = 0.12 + 1.12 * t.powf(1.25);
                m.feather([0.02 + 0.31 * t, 0.004 - 0.003 * t, 0.12 + 0.02 * (1.0 - t)], [a.sin(), 0.0, -a.cos()], [a.cos(), 0.0, a.sin()], 0.42 + 0.2 * (t * 2.4).sin().max(0.0), 0.04 - 0.012 * t, black, brown);
            }
            for k in 0..7 {
                let t = k as f32 / 6.0;
                let a = 0.1 + 0.95 * t;
                m.feather([0.02 + 0.29 * t, 0.024, 0.17 - 0.03 * t], [a.sin(), -0.05, -a.cos()], [a.cos(), 0.0, a.sin()], 0.22, 0.044, chest, black);
            }
        }
    }
    m
}
