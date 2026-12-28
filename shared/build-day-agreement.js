// Participation agreement for the Jan 16, 2027 friends and family build day.
// The page build-day.html shows this same text, and /api/build-day puts this text in the
// signed copy that is emailed, so a test keeps the two in step. If you change a word here,
// run `node scripts/render-build-day.js` to copy it into build-day.html, and raise AGREEMENT_VERSION.
// Source of the wording: the "Kinetic Edu participation agreement, Jan 16" doc.
// DRAFT: not reviewed by an attorney.

export const AGREEMENT_VERSION = 'build-day-2027-01-16-v1';

export const AGREEMENT_EVENT =
  'Kinetic Edu friends and family build day, Saturday, January 16, 2027, 10:30 AM to 1:30 PM with lunch, run by Kinetic Edu LLC ("Kinetic Edu")';

// Each item is shown on the page and emailed with the signed copy.
// suggested: true marks the three lines still waiting on Komlan's decision. To drop one,
// delete its line here, run `node scripts/render-build-day.js`, and raise AGREEMENT_VERSION.
export const AGREEMENT_ITEMS = [
  { title: 'Taking part is my choice.', body: "I am this child's parent or legal guardian, and I choose to let my child take part. Kinetic Edu is not a school, a licensed child care program or a licensed camp." },
  { title: 'What my child will do.', body: "Activities may include scissors, tape, glue and craft tools, latex balloons, rubber bands, small propellers and motors, AA batteries, small electronic parts powered by a USB cable, a battery-powered robot car, and walking and moving around the room. My child may also use an AI tool, Google Gemini, to make a cartoon avatar. An adult types on the adult's own account, and no photo or real name of my child is entered." },
  { title: 'The risks.', body: 'Even with care and adults watching, a child could get a cut, a pinch, a trip or fall, an eye injury, an allergic reaction, or an injury from a small part, a propeller, a battery or an electronic part. I understand these risks and accept them for my child.' },
  { suggested: true, title: "What won't happen that day.", body: 'There will be no soldering, no real drone flying and no 3D printing.' },
  { suggested: true, title: 'I will stay.', body: 'I, or an adult I name on the family form, will stay for the whole session.' },
  { suggested: true, title: 'No insurance or background checks yet.', body: "I understand that Kinetic Edu does not have liability or accident insurance for this day, that its formal background checks aren't done yet, and that my own health insurance would be used for my child's medical care." },
  { title: 'Safety rules.', body: "My child will follow the safety instructions. Kinetic Edu may pause an activity, or end my child's session, if the rules aren't followed." },
  { title: 'Emergency care.', body: "If my child is hurt or ill and I can't be reached, Kinetic Edu may get emergency medical care for my child. I am responsible for the cost of that care." },
  { title: 'Release.', body: 'To the fullest extent the law allows, I release Kinetic Edu, its owner and its helpers from claims for injury or property damage caused by ordinary negligence during this event. This does not cover gross negligence or intentional harm.' },
  { title: 'Photos and video.', body: 'No photos or video of my child until I make a choice on the family form. After that, my choice applies.' },
  { title: 'If one part fails.', body: "If any part of this agreement can't be enforced, the rest still applies." },
];

export const AGREEMENT_CLOSING = "I have read this agreement, I've had the chance to ask questions, and I agree to it.";

export function agreementText() {
  const lines = ['PARTICIPATION AGREEMENT AND RELEASE (' + AGREEMENT_VERSION + ')', 'Event: ' + AGREEMENT_EVENT, ''];
  AGREEMENT_ITEMS.forEach((item, i) => lines.push(`${i + 1}. ${item.title} ${item.body}`));
  lines.push('', AGREEMENT_CLOSING);
  return lines.join('\n');
}
