// Participation agreement for the Jan 16, 2027 friends and family build day.
// The page build-day.html shows this same text, and /api/build-day puts this text in the
// signed copy that is emailed, so a test keeps the two in step. If you change a word here,
// run `node scripts/render-build-day.js` to copy it into build-day.html, and raise AGREEMENT_VERSION.
// Source of the wording: the "Kinetic Edu participation agreement, Jan 16" doc (rev 14, Dec 28).
// DRAFT: not reviewed by an attorney.

export const AGREEMENT_VERSION = 'build-day-2027-01-16-v3';

export const AGREEMENT_EVENT =
  'Kinetic Edu friends and family build day, Saturday, January 16, 2027, 10:30 AM to 1:30 PM with lunch, run by Kinetic Edu LLC ("Kinetic Edu")';

export const AGREEMENT_TITLE = 'Count us in! Build day consent and release';

export const AGREEMENT_INTRO =
  "Your child will create their own AI avatar, drive a robot car, then build a project they picked and show it off to you. They'll design and 3D print their own tag to take home, too. Come build right alongside them, and enjoy lunch together.";

// Each item is shown on the page and emailed with the signed copy.
// To change one, edit it here, run `node scripts/render-build-day.js`, and raise AGREEMENT_VERSION.
export const AGREEMENT_ITEMS = [
  { title: 'Yes, my child is joining.', body: "I am this child's parent or legal guardian, and I choose for them to take part." },
  { title: 'What my child will do.', body: "Make a cartoon avatar with an AI tool, drive a robot car, build and run a project they picked, share lunch, and design a Kinetic Edu tag that we 3D print for them to take home. An adult runs the printer. They'll work with craft tools, latex balloons, rubber bands, small motors and propellers, AA batteries and small electronic parts." },
  { title: "We're building together.", body: 'I, or another adult I choose, will be there with my child the whole time.' },
  { title: 'Their avatar, their tag, their ideas.', body: "For the avatar, my child comes up with the idea, and an adult types it into Google Gemini on the adult's own account. For the tag, my child uses Tinkercad, a 3D design website, in Kinetic Edu's class with a nickname and no email. We use imagination in place of photos and real names." },
  { title: 'Building safely.', body: 'My child will follow the safety tips, and Kinetic Edu may pause an activity to keep everyone safe.' },
  { title: 'Hands-on fun has some ordinary risks.', body: 'Even with care and adults watching, a child could get a cut, a pinch, a burn, a fall, an eye injury, an allergic reaction, or an injury from a small part, a propeller, a battery or a hot or moving printer part. I understand these risks and accept them for my child.' },
  { title: 'Food and allergies.', body: "I'll tell Kinetic Edu about any food or latex allergy before the day." },
  { title: 'If my child needs care.', body: "If my child is hurt or ill and I can't be reached, Kinetic Edu may get emergency medical care for them, and I am responsible for the cost of that care." },
  { title: 'Release.', body: "To the fullest extent the law allows, I release Kinetic Edu, its owner and its helpers from claims for injury or property damage caused by ordinary negligence during this event. This does not cover gross negligence or intentional harm. If any part of this agreement can't be enforced, the rest still applies." },
  { title: 'Photos and video.', body: 'Kinetic Edu will take photos or video of my child only in the way I choose on the family form.' },
];

export const AGREEMENT_CLOSING = "I have read this agreement, I've had the chance to ask questions, and I agree to it.";

export function agreementText() {
  const lines = [AGREEMENT_TITLE.toUpperCase() + ' (' + AGREEMENT_VERSION + ')', 'Event: ' + AGREEMENT_EVENT, '', AGREEMENT_INTRO, ''];
  AGREEMENT_ITEMS.forEach((item, i) => lines.push(`${i + 1}. ${item.title} ${item.body}`));
  lines.push('', AGREEMENT_CLOSING);
  return lines.join('\n');
}
