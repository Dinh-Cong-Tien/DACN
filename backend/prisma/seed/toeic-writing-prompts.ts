/**
 * Đề Viết TOEIC gốc (tự soạn theo format ETS):
 *  - Q6–7 "Respond to a written request": đọc email → trả lời theo yêu cầu (10 phút)
 *  - Q8 "Write an opinion essay": nêu quan điểm ≥ 300 từ (30 phút)
 * Idempotent theo stem. Chạy: npx tsx prisma/seed/toeic-writing-prompts.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

type Mail = { from: string; to: string; subject: string; body: string; role: string; task: string };

const EMAILS: Mail[] = [
  { from: 'Linda Park, Brightway Office Supplies', to: 'Valued customer', subject: 'Your recent order', body: 'Thank you for your recent order of printer paper and toner. Unfortunately, the toner cartridges you requested are temporarily out of stock. We expect new stock within two weeks. Please let us know how you would like us to proceed.', role: 'the customer', task: 'explain how you would like to proceed and ask TWO questions about the delivery' },
  { from: 'Michael Grant, Human Resources', to: 'All staff', subject: 'Company volunteer day', body: 'Next month our company will hold its first volunteer day. Employees can choose to help at a local park, a food bank, or a children\'s library. We would like to hear your ideas before we finalize the plan.', role: 'an employee', task: 'give TWO suggestions for the volunteer day and ask ONE question' },
  { from: 'Grandview Hotel Reservations', to: 'Guest', subject: 'Your booking for the sales conference', body: 'We are pleased to confirm your reservation for three nights during the regional sales conference. Please let us know if you have any special requirements for your stay.', role: 'the guest', task: 'make TWO requests about your stay and ask ONE question about the hotel facilities' },
  { from: 'Sarah Kim, City Library', to: 'Library members', subject: 'New evening workshops', body: 'The City Library is planning a series of free evening workshops for adults starting next month. We are asking members which topics and times would be most useful to them.', role: 'a library member', task: 'suggest TWO workshop topics and explain ONE problem you might have attending' },
  { from: 'David Lee, Facilities Manager', to: 'All employees', subject: 'Office renovation', body: 'The third floor of our building will be renovated next month. During the work, employees on that floor will need to move to temporary desks for about three weeks. Please send me any concerns you may have.', role: 'an employee who works on the third floor', task: 'describe TWO concerns about the move and make ONE request' },
  { from: 'Fresh Table Catering', to: 'Event organizer', subject: 'Menu for your company dinner', body: 'Thank you for choosing Fresh Table Catering for your company dinner on May 20. Before we prepare the menu, we would like some more information about your guests and the event.', role: 'the event organizer', task: 'give TWO pieces of information about the guests and ask ONE question about the menu' },
  { from: 'Peter Wong, Training Department', to: 'New employees', subject: 'Orientation program', body: 'Welcome to the company! Your orientation program will begin next Monday. Before then, please tell us about any training topics that would help you start your new job successfully.', role: 'a new employee', task: 'mention TWO training topics you are interested in and ask ONE question about the program' },
  { from: 'Metro Fitness Center', to: 'Members', subject: 'Changes to opening hours', body: 'Starting next month, Metro Fitness Center will close at 9 p.m. instead of 11 p.m. on weekdays. We understand this may affect some members and welcome your feedback.', role: 'a member of the fitness center', task: 'explain TWO ways this change affects you and make ONE suggestion' },
  { from: 'Anna Lopez, Marketing Team', to: 'Sales staff', subject: 'New product launch', body: 'We are preparing to launch our new line of eco-friendly water bottles in the summer. The marketing team would like the sales staff to share ideas on how to promote the product to customers.', role: 'a member of the sales staff', task: 'give TWO ideas to promote the product and ask ONE question about the launch' },
  { from: 'Riverside Apartments Management', to: 'Residents', subject: 'Parking lot repairs', body: 'The parking lot will be repaved from June 3 to June 7. Residents will not be able to park their cars there during this time. We apologize for the inconvenience.', role: 'a resident', task: 'explain TWO problems this will cause you and ask ONE question' },
  { from: 'James Carter, Conference Committee', to: 'Speakers', subject: 'Annual technology conference', body: 'Thank you for agreeing to speak at our annual technology conference in September. We are now preparing the schedule and need some details from each speaker.', role: 'a speaker at the conference', task: 'give TWO details about your presentation and make ONE request' },
  { from: 'Green Valley Bank', to: 'Customer', subject: 'Online banking update', body: 'We are updating our online banking system next weekend. Some services may be unavailable for several hours. If you have any questions or concerns, please reply to this e-mail.', role: 'a bank customer', task: 'ask TWO questions about the update and explain ONE concern' },
  { from: 'Emily Chen, Office Manager', to: 'All staff', subject: 'End-of-year party', body: 'It is time to plan our end-of-year party. This year we would like everyone\'s input on the location, the date, and the activities.', role: 'an employee', task: 'make TWO suggestions about the party and explain ONE thing you would like to avoid' },
  { from: 'Skyline Airlines Customer Service', to: 'Passenger', subject: 'Your delayed baggage', body: 'We are sorry that your suitcase did not arrive with you on flight SK 204. We are working to locate it as soon as possible. Please reply with any information that could help us.', role: 'the passenger', task: 'give TWO pieces of information about your suitcase and make ONE request' },
  { from: 'Robert Hall, Product Development', to: 'Customers who tested our app', subject: 'Feedback on our new mobile app', body: 'Thank you for testing the new version of our shopping app. We would appreciate it if you could share your opinion so that we can improve it before the official release.', role: 'a customer who tested the app', task: 'describe TWO things you liked or disliked and make ONE suggestion' },
];

const ESSAYS: string[] = [
  'Some people think that employees should be allowed to work from home several days a week. Others believe employees should work in the office every day. Which do you prefer and why?',
  'Do you agree or disagree with the following statement? "The most important quality of a good manager is the ability to communicate clearly."',
  'Some companies give their employees a large bonus at the end of the year. Others offer smaller rewards throughout the year. Which approach do you think motivates employees more?',
  'Do you agree or disagree with the following statement? "It is better to work for a large company than a small one."',
  'Some people prefer to plan every detail of a business trip in advance. Others prefer to be flexible. Which do you prefer and why?',
  'What is the most important factor to consider when choosing a job: salary, job security, or the opportunity to learn new skills?',
  'Do you agree or disagree with the following statement? "Companies should spend more money on training their employees."',
  'Some people believe that it is important to stay with one company for a long time. Others think it is better to change jobs often. Which view do you agree with?',
  'Do you agree or disagree with the following statement? "Meetings are usually a waste of time in the workplace."',
  'Some people learn best by working alone, while others learn best by working in teams. Which way of working do you prefer and why?',
  'Do you agree or disagree with the following statement? "Technology has made people\'s working lives more stressful."',
  'If your company decided to reduce its environmental impact, what is the most effective change it could make? Give reasons and examples.',
  'Do you agree or disagree with the following statement? "Young employees should be given leadership responsibilities early in their careers."',
  'Some people think that customer service is more important than product quality for a company\'s success. Do you agree or disagree?',
  'Do you agree or disagree with the following statement? "Employees should be allowed to choose their own working hours."',
];

const emailStem = (m: Mail) =>
  `Directions: Read the e-mail below.\n\nFROM: ${m.from}\nTO: ${m.to}\nSUBJECT: ${m.subject}\n\n${m.body}\n\nRespond to the e-mail as if you are ${m.role}. In your e-mail, ${m.task}.`;
const essayStem = (q: string) => `Directions: Read the question below. Write an essay of at least 300 words that states, explains, and supports your opinion.\n\n${q}\n\nGive reasons and specific examples to support your opinion.`;

async function main() {
  const tag = await prisma.skillTag.findFirst({ where: { slug: 'toeic-writing' }, select: { id: true } });
  const rubric = await prisma.rubric.findFirst({ where: { examType: 'TOEIC', skill: 'WRITING' }, select: { id: true } });
  const author = await prisma.user.findFirst({ where: { email: 'admin@orbi.edu.vn' }, select: { id: true } });
  if (!tag || !rubric) throw new Error('Thiếu tag toeic-writing hoặc rubric TOEIC Writing');
  const rows = [
    ...EMAILS.map((m, i) => ({ stem: emailStem(m), cfg: { task: 'RESPOND_EMAIL', label: 'Trả lời email', title: `Trả lời email (Q6–7) — Đề ${i + 1}`, minutes: 10, minWords: 50 } })),
    ...ESSAYS.map((q, i) => ({ stem: essayStem(q), cfg: { task: 'OPINION_ESSAY', label: 'Bài luận nêu quan điểm', title: `Bài luận nêu quan điểm (Q8) — Đề ${i + 1}`, minutes: 30, minWords: 300 } })),
  ];
  let created = 0;
  for (const r of rows) {
    const exists = await prisma.question.findFirst({ where: { stem: r.stem, examType: 'TOEIC', type: 'ESSAY' }, select: { id: true } });
    if (exists) continue;
    await prisma.question.create({
      data: { examType: 'TOEIC', part: 'TOEIC_P1', skill: 'WRITING', type: 'ESSAY', stem: r.stem, taskConfig: r.cfg, tagIds: [tag.id], rubricId: rubric.id, source: 'ORIGINAL', status: 'PUBLISHED', authorId: author?.id },
    });
    created++;
  }
  console.log(`TOEIC writing prompts: +${created} (tổng ${rows.length})`);
}

main().finally(() => prisma.$disconnect());
