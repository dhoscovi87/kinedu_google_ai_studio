import {
  initKineticFirebase,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  waitForAuth,
  doc,
  setDoc,
  serverTimestamp,
} from './kinetic-firebase.js';

const ITEMS = [
  {
    id: 'kinetic-circuit-tee',
    name: 'Circuit K Studio Tee',
    price: '$26',
    img: 'assets/img/merch/kinetic-tee.jpg',
    alt: 'Deep navy crew-neck tee featuring geometric teal and yellow K circuit emblem',
    desc: 'Soft ring-spun navy cotton tee with our signature geometric circuit emblem in teal and spark yellow.',
    sizes: ['Youth S', 'Youth M', 'Youth L', 'Adult S', 'Adult M', 'Adult L', 'Adult XL']
  },
  {
    id: 'kinetic-spark-hoodie',
    name: 'Spark K Fleece Hoodie',
    price: '$48',
    img: 'assets/img/merch/kinetic-hoodie.jpg',
    alt: 'Heavyweight deep navy pullover hoodie with embroidered teal and spark yellow K logo',
    desc: 'Warm heavyweight fleece hoodie with subtle embroidered chest spark mark — made for chilly Saturday lab mornings.',
    sizes: ['Youth S', 'Youth M', 'Youth L', 'Adult S', 'Adult M', 'Adult L', 'Adult XL']
  },
  {
    id: 'kinetic-maker-kit-tote',
    name: 'Maker Gear Tote & Stickers',
    price: '$32',
    img: 'assets/img/merch/kinetic-tote.jpg',
    alt: 'Deep navy canvas maker tote bag beside insulated bottle and hexagonal robotics stickers',
    desc: 'Heavy canvas utility tote built to carry micro:bit project boxes, notebooks, and hexagonal badge stickers.',
    sizes: ['One Size']
  },
  {
    id: 'kinetic-prebuilt-robot',
    name: 'Home Starter Robot Kit',
    price: '$45',
    img: 'assets/img/merch/kinetic-robot-kit.jpg',
    alt: 'Matte navy Kinetic Edu smart robot car with teal wheels, ultrasonic distance sensor, and geometric K circuit emblem beside its keepsake box',
    desc: 'Single-unit solder-free smart robot car kit for home tinkering — includes Ink Navy chassis, ultrasonic sensor, and keepsake box. Ordering 5+ for a school? Visit For Schools.',
    sizes: ['One Size']
  }
];

let fb = null;
let currentUser = null;

function renderCatalog() {
  const grid = document.getElementById('merch-grid');
  grid.innerHTML = ITEMS.map((item) => `
    <article class="merch-card">
      <div class="merch-card__img"><img src="${item.img}" alt="${item.alt}" width="1200" height="900" loading="lazy"></div>
      <div class="merch-card__body">
        <div class="cluster" style="justify-content:space-between">
          <h2 style="font-size:20px;font-family:var(--font-body);font-weight:600;color:#fff">${item.name}</h2>
          <span class="merch-price">${item.price}</span>
        </div>
        <p class="small muted">${item.desc}</p>
        <div class="grid grid--2" style="margin-top:8px">
          <label class="field"><span class="small muted">Size</span><select data-size="${item.id}">${item.sizes.map((s) => `<option>${s}</option>`).join('')}</select></label>
          <label class="field"><span class="small muted">Qty</span><select data-qty="${item.id}"><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
        </div>
        <button type="button" class="btn btn--primary" style="margin-top:8px" data-request="${item.id}">Request pre-order</button>
        <p class="status-muted" data-msg="${item.id}" aria-live="polite"></p>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('[data-request]').forEach((btn) => {
    btn.addEventListener('click', () => handleRequest(btn.dataset.request, btn));
  });
}

async function handleRequest(itemId, btn) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item) return;
  const msgEl = document.querySelector(`[data-msg="${itemId}"]`);
  const size = document.querySelector(`[data-size="${itemId}"]`).value;
  const quantity = parseInt(document.querySelector(`[data-qty="${itemId}"]`).value, 10) || 1;

  if (!fb) {
    try {
      fb = await initKineticFirebase();
    } catch {
      msgEl.className = 'status-err';
      msgEl.textContent = 'Unable to connect right now. Please try again.';
      return;
    }
  }

  if (!currentUser) {
    msgEl.className = 'status-muted';
    msgEl.innerHTML = 'Sign in to save your pre-order request: <a href="portal.html" style="color:#8CF0E3">Sign in with any email →</a> or <button type="button" class="auth-link-btn" data-merch-google>Continue with Google</button>.';
    msgEl.querySelector('[data-merch-google]')?.addEventListener('click', async () => {
      try {
        const cred = await signInWithGoogle();
        if (cred?.user) {
          currentUser = cred.user;
          handleRequest(itemId, btn);
        }
      } catch {
        msgEl.className = 'status-err';
        msgEl.textContent = 'Sign in via Member Portal (any email) or email hello@kineticedustem.com.';
      }
    });
    return;
  }

  if (!currentUser.emailVerified) {
    msgEl.className = 'status-err';
    msgEl.innerHTML = 'Please verify your email in the <a href="portal.html" style="color:#8CF0E3">Member Portal</a> before submitting a pre-order.';
    return;
  }

  btn.disabled = true;
  msgEl.className = 'status-muted';
  msgEl.textContent = 'Saving pre-order request…';

  const reqId = `${itemId}_${currentUser.uid}_${Date.now().toString(36)}`;
  try {
    await setDoc(doc(fb.db, 'merchRequests', reqId), {
      ownerId: currentUser.uid,
      itemId: item.id,
      itemName: item.name,
      size,
      quantity,
      email: currentUser.email,
      notes: 'Tester MVP pre-order',
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    msgEl.className = 'status-ok';
    msgEl.textContent = `Requested ${quantity} × ${size}! View it anytime in your Member Portal.`;
  } catch (err) {
    msgEl.className = 'status-err';
    msgEl.innerHTML = 'Could not save request. If you have not yet finished your family profile, do that in the <a href="portal.html" style="color:#8CF0E3">Member Portal</a> first, then try again.';
    try {
      handleFirestoreError(fb.auth, err, OperationType.CREATE, `merchRequests/${reqId}`);
    } catch {
      // Logged safely without unhandled rejection
    }
  } finally {
    btn.disabled = false;
  }
}

renderCatalog();

initKineticFirebase().then((instance) => {
  fb = instance;
  waitForAuth((user) => {
    currentUser = user;
    const hint = document.getElementById('merch-auth-hint');
    if (!hint) return;
    if (user && user.emailVerified) {
      hint.textContent = `Signed in (${user.email}) — pre-order requests save directly to your Member Portal.`;
    } else if (user && !user.emailVerified) {
      hint.innerHTML = 'Signed in, pending email verification — finish verification in your <a href="portal.html">Member Portal</a> to submit requests.';
    } else {
      hint.innerHTML = 'Sign in with Google or any email in the <a href="portal.html">Member Portal</a> to track your sizes ($0 charged today).';
    }
  });
}).catch(() => {});
