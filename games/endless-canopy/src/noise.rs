//! Seeded hashing and gradient noise. Lattice coordinates come from f64, so the world stays
//! smooth thousands of kilometres from the start.

#[inline]
pub fn hash(seed: u32, x: i32, z: i32) -> u32 {
    let mut h = seed ^ (x as u32).wrapping_mul(0x9E37_79B1) ^ (z as u32).wrapping_mul(0x85EB_CA77);
    h = (h ^ (h >> 15)).wrapping_mul(0x2C1B_3C6D);
    h = (h ^ (h >> 12)).wrapping_mul(0x297A_2D39);
    h ^ (h >> 15)
}

/// Small random stream for one chunk or one mesh.
pub struct Rng(pub u32);
impl Rng {
    pub fn next(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x9E37_79B9);
        hash(self.0, 17, 31)
    }
    /// 0..1
    pub fn f(&mut self) -> f32 { (self.next() >> 8) as f32 / 16_777_216.0 }
    pub fn range(&mut self, a: f32, b: f32) -> f32 { a + (b - a) * self.f() }
}

/// 2D gradient noise, about -1..1.
pub fn noise(seed: u32, x: f64, z: f64) -> f32 {
    let (fx, fz) = (x.floor(), z.floor());
    let (ix, iz) = (fx as i64 as i32, fz as i64 as i32);
    let (tx, tz) = ((x - fx) as f32, (z - fz) as f32);
    const G: [(f32, f32); 8] = [
        (1.0, 0.0), (-1.0, 0.0), (0.0, 1.0), (0.0, -1.0),
        (0.7071, 0.7071), (-0.7071, 0.7071), (0.7071, -0.7071), (-0.7071, -0.7071),
    ];
    let g = |dx: i32, dz: i32| {
        let (gx, gz) = G[(hash(seed, ix.wrapping_add(dx), iz.wrapping_add(dz)) & 7) as usize];
        gx * (tx - dx as f32) + gz * (tz - dz as f32)
    };
    let s = |t: f32| t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
    let (u, v) = (s(tx), s(tz));
    let a = g(0, 0) + (g(1, 0) - g(0, 0)) * u;
    let b = g(0, 1) + (g(1, 1) - g(0, 1)) * u;
    (a + (b - a) * v) * 1.5
}

pub fn fbm(seed: u32, x: f64, z: f64, octaves: u32) -> f32 {
    let (mut sum, mut amp, mut f) = (0.0, 0.5, 1.0);
    for o in 0..octaves {
        sum += amp * noise(seed.wrapping_add(o * 101), x * f, z * f);
        amp *= 0.5;
        f *= 2.03;
    }
    sum
}

pub fn smooth(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
pub fn mix(a: f32, b: f32, t: f32) -> f32 { a + (b - a) * t }
