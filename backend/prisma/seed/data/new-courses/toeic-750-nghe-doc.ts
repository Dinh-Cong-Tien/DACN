/**
 * Khoá TOEIC 750+ Nghe – Đọc nâng cao (B2) — dữ liệu soạn tay, seed: prisma/seed/new-courses.ts
 * Đối tượng: học viên 550–650 điểm hướng tới 750+. Phủ 7 Part, đào sâu bẫy nâng cao, suy luận, đoạn kép / đoạn ba.
 */
import type { NcCourse, NcItem } from './types';

const P1V = 'Chọn câu mô tả đúng nhất bức tranh được miêu tả.';
const P2 = 'Listen to the question or statement and choose the best response.';
const P3 = 'Listen to the conversation and answer the question.';
const P4 = 'Listen to the talk and answer the question.';
const P5 = 'Choose the word or phrase that best completes the sentence.';
const P6 = 'Read the text and choose the best answer for each blank.';
const P7 = 'Read the text(s) and choose the best answer.';
const VC = 'Chọn phương án đúng.';

const L = (...lines: string[]) => lines.join('\n');
/** Câu nghe Part 3/4: cùng một lời đọc (speak) cho 3 câu; graphic đi kèm qua passage */
const lq = (speak: string, text: string, options: string[], explain: string, passage?: { title: string; content: string }): NcItem => ({ speak, text, options, explain, ...(passage ? { passage } : {}) });

// ---------- Chương 2: Part 3 ----------
const C2A = L(
  'W: Thanks for joining us, Daniel. As you know, Raj and I are planning the move to the new office on Harbor Street, and we\'d like your input on the IT setup.',
  'M1: Happy to help. When is the move scheduled?',
  'M2: The lease starts on the first of next month, but the building manager says the network cabling won\'t be finished until the tenth.',
  'M1: In that case, I\'d suggest we keep the servers here for an extra two weeks. Moving them before the cabling is done would just mean shutting everything down twice.',
  'W: That makes sense, but we\'d be paying rent on both locations for those two weeks.',
  'M2: True, though our current landlord did offer a reduced rate if we stay a little longer. I\'ll call him this afternoon to confirm the exact figure.',
  'W: Great. Daniel, could you send us a timeline for the server transfer by Friday?'
);
const C2B = L(
  'M1: Thanks for meeting me. I\'ve reviewed the lunch menu you proposed for our sales conference, and overall it looks excellent.',
  'W: I\'m glad to hear that. Was there anything you wanted to change?',
  'M1: Just one thing. About a third of our attendees are flying in from overseas, and several have mentioned dietary restrictions. I\'m not sure the current menu offers enough choices for them.',
  'M2: From the kitchen\'s side, that\'s easy to fix. We could replace the beef dish with a grilled vegetable platter and add a gluten-free dessert.',
  'W: And that wouldn\'t change the price per person, since the vegetable platter actually costs a bit less.',
  'M1: Perfect. Then I\'ll just need a final headcount from our registration team.',
  'M2: If you can get that to us by Wednesday, we\'ll have enough time to order the ingredients.'
);
const C2C = L(
  'W: Hi, Tomás. I just saw the draft of the annual report. The design team did a nice job on the charts.',
  'M: They did. The only problem is that the printer told me this morning they need the final files by Thursday if we want copies before the shareholders\' meeting.',
  'W: Thursday? Half the financial data hasn\'t even been confirmed by accounting.',
  'M: I know. I asked whether they could give us until Monday, and they said they\'d have to charge a rush fee.',
  'W: Well, we certainly can\'t send unverified numbers to shareholders. How much is the fee?',
  'M: About four hundred dollars.',
  'W: That\'s a lot less than I expected. I\'ll get approval from Ms. Grant, and you can tell the printer we\'re taking the extra time.'
);
const C2D = L(
  'M: Excuse me, I\'m here for the two o\'clock tour of the factory. Is this where the group meets?',
  'W: It is, but I\'m afraid the tour is running a bit behind today. The guide is still with the morning group.',
  'M: Oh. I have a train to catch at four-fifteen.',
  'W: I understand. The full tour takes about ninety minutes, but there\'s also a shorter version that skips the packaging area. It starts in ten minutes.',
  'M: Is the assembly line included in that one? That\'s really what I came to see.',
  'W: Yes, the assembly line is the main part of both tours.',
  'M: Then that will work perfectly. Do I need a separate ticket?',
  'W: No, I\'ll just switch your reservation. You\'ll need to wear these safety glasses, though.'
);
const G2E = { title: 'Graphic', content: L('Meeting Room | Capacity | Projector', 'Room A | 8 | Yes', 'Room B | 12 | No', 'Room C | 16 | Yes', 'Room D | 25 | Yes') };
const C2E = L(
  'W: Peter, I need to book a room for the training session with the new hires next Tuesday.',
  'M: How many people are coming?',
  'W: There are eleven new employees, plus me and the two presenters from HR.',
  'M: OK. And you\'ll need a projector for the slides, right?',
  'W: Definitely. Most of the session is a presentation on company policies.',
  'M: Then you\'ll want the smallest room that fits everyone and has a projector. The largest one is already booked for the board that day, anyway.',
  'W: Perfect. Could you also order lunch for the group? The session runs from nine to two.',
  'M: Sure. I\'ll ask the café downstairs to prepare some sandwiches.'
);
const G2F = { title: 'Graphic', content: L('Delivery Option | Business Days | Cost', 'Economy | 7–10 | $12', 'Standard | 4–6 | $20', 'Express | 2–3 | $35', 'Overnight | 1 | $60') };
const C2F = L(
  'M: Hello, I\'d like to send these sample tiles to a client in Chicago.',
  'W: Certainly. When do they need to arrive?',
  'M: Our client is presenting the designs to her board on Friday, so they have to be there by Thursday at the latest. Today is Monday.',
  'W: Then overnight delivery would definitely get there in time, but express should be fine too. It takes two to three business days.',
  'M: I\'ll go with the cheaper of those two, then. Our department is trying to cut costs this quarter.',
  'W: Understood. Since the tiles are fragile, I\'d recommend extra padding. It\'s free for business customers.',
  'M: Great, please add that. Could I also get the tracking number sent to me by e-mail?'
);
const C2G = L(
  'W: Hi, I\'m calling about the apartment listing on Maple Avenue. Is it still available?',
  'M: It is. In fact, we\'ve had quite a few inquiries this week, so I\'d encourage you to see it soon.',
  'W: Could I come by tomorrow evening? I work until six.',
  'M: Unfortunately, the current tenant only allows viewings before five on weekdays. Saturday morning is another option.',
  'W: Saturday works. Does the rent include utilities? The listing didn\'t say.',
  'M: Water and internet are included, but electricity is separate. It usually runs about forty dollars a month in that building.',
  'W: That\'s reasonable. Can I bring my sister? She\'d be sharing the place with me.',
  'M: Of course. I\'ll text you the exact address and the code for the front gate.'
);
const C2H = L(
  'M: Sandra, have you seen the customer survey results for the new commercial coffee machine?',
  'W: I just glanced at them. Satisfaction with the taste is high, but a lot of people complained that it\'s hard to clean.',
  'M: That\'s what worries me. If cleaning takes too long, restaurants won\'t buy it, no matter how good the coffee is.',
  'W: Agreed. Engineering told me they could redesign the filter so it slides out in one piece, but that would push the launch back by at least two months.',
  'M: Two months would mean missing the holiday season, which is when we expect most of our sales.',
  'W: What if we launch on schedule and include a free cleaning kit with every machine? Then we can introduce the new filter next year.',
  'M: Let\'s propose that to the director at Thursday\'s meeting.'
);
const C2Q1 = L(
  'W: OK, the last item on today\'s agenda is the website redesign. Felix, where are we with that?',
  'M1: The developers finished the new product pages yesterday. We\'re just waiting for updated photos from the studio.',
  'M2: About that, the photographer called this morning. She\'s been sick all week.',
  'W: Oh no. We promised the client the site would go live on the fifteenth.',
  'M1: We could use the old photos temporarily. Most of the products haven\'t changed much.',
  'M2: Actually, three of them were completely redesigned. The old pictures would be misleading.',
  'W: Then let\'s launch with the pages that are ready and add those three once the new photos arrive. Felix, can you let the client know?',
  'M1: Sure, I\'ll e-mail them right after this meeting.'
);
const G2Q2 = { title: 'Graphic', content: L('Departures to Lyon | Platform | Status', '10:05 | 3 | Canceled', '10:40 | 5 | On time', '11:15 | 2 | Delayed 20 min', '11:50 | 4 | On time') };
const C2Q2 = L(
  'M: Excuse me, my ten-oh-five train to Lyon has been canceled. Can I use my ticket on another train?',
  'W: Yes, your ticket is valid on any train today. The next one leaves at ten-forty.',
  'M: I have a meeting in Lyon at one-thirty, and the trip takes about two hours. Would that give me enough time?',
  'W: It should. The ten-forty gets in at twelve forty-five.',
  'M: Great. And the eleven-fifteen is delayed, isn\'t it? I saw it on the board.',
  'W: That\'s right. There\'s a signal problem near Dijon, so you\'re better off on the earlier one.',
  'M: Thanks. Is there somewhere I can get a coffee before I board?',
  'W: There\'s a kiosk right next to your platform.'
);
const C2Q3 = L(
  'W: Martin, the regional sales numbers just came in. The northern stores are up twelve percent compared with last quarter.',
  'M: That\'s impressive. Was it the new loyalty program?',
  'W: Partly. But they also extended their opening hours on weekends, and that seems to have made a big difference.',
  'M: Interesting. The southern stores were planning to try that too, but their managers were worried about staffing costs.',
  'W: Well, the northern stores hired part-time students for the weekend shifts, so the extra cost was fairly small.',
  'M: I\'d like to hear more about how they did that. Could we invite one of their managers to the next regional meeting?',
  'W: I\'ll ask Lena Fischer. She ran the pilot program in Hamburg.'
);
const C2Q4 = L(
  'M: Hi, this is Ahmed from the Fairview Hotel. I\'m calling about the conference room your company reserved for the twenty-second.',
  'W: Yes, is there a problem?',
  'M: Not exactly. A larger group has asked to book the whole second floor that day, so we were wondering whether you\'d consider moving to our ballroom instead. We\'d offer it at the same rate.',
  'W: The ballroom? Isn\'t that a lot bigger than what we need? There are only thirty of us.',
  'M: It is, but we can divide it with partitions. We\'d also include free parking for your guests as a thank-you.',
  'W: Well, parking was going to be a problem for us, so that\'s appealing. Let me check with my manager and call you back this afternoon.'
);

// ---------- Chương 3: Part 4 ----------
const T3A = L(
  'W: Hello, Mr. Novak. This is Irene Walsh from Greenline Office Interiors, returning your call about the furniture order for your new branch. I checked with our warehouse, and unfortunately the ergonomic chairs you selected are out of stock until the end of next month. I know you wanted everything in place before your staff move in on the third. We do have a very similar model from the same manufacturer, and it\'s actually rated slightly higher for back support. It normally costs about five percent more, but because of the inconvenience, we\'d be happy to supply it at the original price. If that sounds acceptable, I\'ll need your confirmation by Wednesday so our delivery team can keep the original installation date. You can reach me directly at 555-0142.'
);
const T3B = L(
  'M: Good morning, everyone, and welcome to the second day of the Regional Logistics Forum. Before we begin, a few quick updates. First, Dr. Haruka Mori, who was scheduled to give this morning\'s keynote, has been delayed by bad weather in Osaka. She will now speak at three o\'clock this afternoon, and her session will be held in Hall B rather than the main auditorium. In her place this morning, we\'re delighted to welcome Carlos Medina, operations director at Pacific Freight, who will talk about automation in mid-sized warehouses. Second, many of you asked for copies of yesterday\'s slides. They\'ve been uploaded to the forum app, which you can access with the code printed on the back of your badge. Finally, lunch will be served on the terrace, weather permitting.'
);
const T3C = L(
  'W: OK, let\'s get started. As you all know, our team received just over two thousand calls last month, which is a record. The good news is that our average wait time actually went down slightly, thanks to the new routing software. The not-so-good news is that almost a third of those calls were about the same issue: customers who couldn\'t find the tracking number for their orders. Now, the tracking number appears in the confirmation e-mail. It\'s right there at the top. Still, I\'ve asked the web team to also display it in each customer\'s online account, and they expect to finish that by the end of the month. In the meantime, I\'d like each of you to send customers a direct link to the tracking page whenever this question comes up.'
);
const T3D = L(
  'M: You\'re listening to Business Hour on City Radio. The big story today is the new Riverside Market, which officially welcomes shoppers this Saturday. The market will house more than eighty vendors, most of them local farmers and food producers. Organizers hope it will bring life back to the old warehouse district, which has been largely empty since the shipping company moved out a decade ago. Of course, some residents have raised concerns about traffic and parking. The city\'s response? Two new bus routes will stop right outside the main entrance. Will that be enough? Well, we\'ll find out on Saturday. Later in the program, I\'ll be speaking with Julia Brennan, one of the market\'s founders, about how the vendors were selected. But first, a look at this week\'s weather.'
);
const G3E = { title: 'Graphic', content: L('City Tour Stop | Time', 'Old Town Square | 9:30', 'Clock Tower | 10:30', 'Riverside Gardens | 11:30', 'Glass Museum | 1:00') };
const T3E = L(
  'W: Good morning and welcome aboard. My name is Clara, and I\'ll be your guide on today\'s city tour. Before we set off, I need to mention one change to the schedule printed in your brochure. The Clock Tower is closed this morning for maintenance, so we\'ll skip that stop and spend the extra time at Riverside Gardens instead, where the spring flower festival is taking place. Everything else stays the same. Lunch is not included in the tour price, but there are several excellent cafés near the gardens, and I\'m happy to recommend one. Please remember that the bus will leave each stop exactly on time, so do keep an eye on your watch. Oh, and if you\'d like a souvenir photo, our driver can take one of the whole group at the first stop.'
);
const G3F = { title: 'Graphic', content: L('Portable Speaker Sales (units)', 'Q1 | 4,200', 'Q2 | 3,100', 'Q3 | 5,600', 'Q4 | 4,900') };
const T3F = L(
  'M: Thanks for coming, everyone. I want to quickly go over last year\'s sales figures for our portable speakers before we discuss this year\'s targets. As you can see, we started the year reasonably well, but sales dropped noticeably in the following quarter. That was the period when our main supplier had production problems and we couldn\'t fill many orders. Things recovered strongly after that, and our best quarter by far came right after we launched the waterproof model. In fact, that model now accounts for nearly half of our revenue. So this year, marketing will focus heavily on outdoor and travel customers. I\'d like each regional manager to submit a promotion plan by the end of next week, and we\'ll review them together at our next meeting.'
);
const T3G = L(
  'W: Welcome to Northfield Bakery\'s production center. Before we walk onto the floor, please make sure your hairnets are on and that you\'ve left any jewelry in the lockers. As new members of our quality assurance team, you\'ll spend most of your first week shadowing experienced inspectors. You\'ll learn how to check dough consistency, oven temperatures, and the final weight of each loaf. Now, I should warn you that it gets quite warm near the ovens, so there\'s chilled water at every station. Please help yourselves. After the tour, we\'ll head back to the training room, where Mr. Okafor will explain the digital reporting system. You\'ll be entering all your inspection results on tablets, so it\'s important that you get comfortable with it early on.'
);
const T3H = L(
  'M: Is your small business still handling payroll on spreadsheets? Every month, you enter hours, calculate taxes, and double-check everything by hand, and a single mistake can take hours to fix. PayStream makes all of that automatic. Simply connect your time-tracking app, and PayStream calculates wages, deductions, and tax filings in minutes. Our customers report saving an average of six hours a month. And unlike other payroll services, we don\'t charge setup fees or lock you into long contracts. You can cancel at any time. For a limited time, new customers who sign up before June thirtieth will receive their first three months free. Visit our website to watch a two-minute demonstration, or call our support team, available around the clock, to get started today.'
);
const T3Q1 = L(
  'M: Hi, Ms. Duarte, it\'s Kevin from the facilities office. I\'m following up on your request to repaint the reception area this weekend. I spoke with the contractor, and they can definitely do it on Saturday. However, they mentioned that the paint needs at least forty-eight hours to dry completely before the furniture can be moved back in. And you\'re hosting the investor delegation first thing Monday morning, right? So you may want to think about whether the timing is ideal. One alternative would be to start on Friday evening after everyone leaves. That would cost a bit more because of the overtime, but the room would definitely be ready. Let me know which option you prefer by tomorrow at noon, and I\'ll confirm with the contractor.'
);
const G3Q2 = { title: 'Graphic', content: L('Floor Directory', '1F | Reception and Café', '2F | Human Resources', '3F | Accounting', '4F | Training Center') };
const T3Q2 = L(
  'W: Good morning and welcome to your first day at Kellerman Insurance. I\'m Rosa from Human Resources, and I\'ll be guiding you through orientation today. We\'ll begin here in the café with coffee and introductions. At ten o\'clock, we\'ll head up to the training center, where you\'ll receive your laptops and set up your company accounts. Please note that the elevators on the east side are out of service this week, so use the ones next to the café. After lunch, you\'ll each meet your department supervisors. Those of you joining the claims team will go to the accounting floor, since claims shares space with accounting until our renovation is finished. Before you leave today, please stop by my office to drop off your signed contracts.'
);
const T3Q3 = L(
  'M: In local business news, the electronics maker Vantor announced yesterday that it will open a research center in the city\'s technology park next spring. The facility is expected to create around three hundred jobs, mostly for engineers and software developers. Vantor\'s chief executive, Lydia Moreau, said the company chose the city because of its strong universities and its growing number of tech startups. The announcement comes just months after a rival firm moved its headquarters out of the region, citing high office rents. City officials say they offered Vantor a reduced property tax rate for the first five years. Not everyone is pleased, however. Some council members argue that the tax break should have gone to small local businesses instead. The council will discuss the agreement at a public meeting next Tuesday.'
);
const T3Q4 = L(
  'W: Thank you all for signing up for today\'s workshop on presenting financial data. Over the next two hours, we\'ll look at how to turn complicated spreadsheets into clear, simple charts that executives can understand at a glance. Now, I know many of you are used to putting every number on your slides. Believe me, I did the same for years. But research shows that audiences remember far less when a slide contains more than three key figures. So today, I\'ll show you how to decide what to leave out. In a moment, I\'ll hand out a sample quarterly report. Working in pairs, you\'ll have twenty minutes to design a single slide that summarizes it. Then we\'ll compare the results and discuss what worked best.'
);

// ---------- Chương 5: Part 6 ----------
type Psg = { title: string; content: string };
/** Câu đọc dùng chung đoạn văn (Part 6 / Part 7) */
const pi = (passage: Psg, text: string, options: string[], explain: string): NcItem => ({ passage, text, options, explain });

const P6A: Psg = {
  title: 'E-mail: Scheduled system upgrade',
  content: L(
    'To: All staff',
    'From: IT Department',
    'Subject: Scheduled system upgrade',
    '',
    'Please be aware that our customer database will be unavailable from 8:00 P.M. on Friday until 6:00 A.M. on Monday while we migrate it to a new server. (1) _____.',
    '',
    'During this period, any orders received through the website will be stored automatically and (2) _____ once the system is back online. We recommend that you download any reports you may need for the weekend before Friday afternoon. (3) _____, please save all open files and log out of the system by 7:30 P.M. on Friday.',
    '',
    '(4) _____. If you experience any problems after the upgrade, contact the help desk at extension 4410.'
  ),
};
const P6B: Psg = {
  title: 'Notice to Tenants: Lobby Renovation',
  content: L(
    'Beginning on April 3, the lobby of Westbrook Tower will undergo a complete renovation. The work is expected to last approximately six weeks. (1) _____ this period, the main entrance on Pine Street will be closed.',
    '',
    'Tenants and visitors should use the side entrance on Elm Street, (2) _____ will remain open from 6:00 A.M. to 10:00 P.M. daily. Temporary signs will be posted to direct visitors.',
    '',
    'We understand that the construction may cause some noise. (3) _____, the contractor has agreed to carry out the loudest work before 9:00 A.M. or after 6:00 P.M. (4) _____.',
    '',
    'Westbrook Tower Management Office'
  ),
};
const P6C: Psg = {
  title: 'Press release: Calder Foods',
  content: L(
    'FOR IMMEDIATE RELEASE',
    '',
    'Calder Foods (1) _____ its acquisition of Brightfield Organics, a regional producer of organic snacks, yesterday. The deal, valued at $48 million, (2) _____ Calder\'s product range considerably in the coming year.',
    '',
    'Brightfield\'s founder, Nadia Rahman, will stay on as head of the new organic division. "Joining Calder gives us the resources to reach customers nationwide," Ms. Rahman said. (3) _____.',
    '',
    'Calder expects the integration of the two companies to be (4) _____ by the end of the year.'
  ),
};
const P6D: Psg = {
  title: 'E-mail: Your Lumen Home order',
  content: L(
    'Dear Mr. Haddad,',
    '',
    'Thank you for your recent purchase from Lumen Home. We regret to inform you that the floor lamp you ordered is temporarily (1) _____ because of unusually high demand. We expect new stock to arrive within ten days.',
    '',
    '(2) _____. Alternatively, we can ship a similar model, the Aria lamp, immediately at no extra charge.',
    '',
    'Please let us know your (3) _____ by replying to this e-mail. As a token of our appreciation for your patience, we have added a 15 percent discount (4) _____ your account, which can be used on any future order.',
    '',
    'Sincerely,',
    'Lumen Home Customer Care'
  ),
};
const P6Q1: Psg = {
  title: 'Memo: New expense policy',
  content: L(
    'To: Sales staff',
    'Re: New expense policy',
    '',
    'Effective July 1, all travel expenses must be submitted through the online portal (1) _____ than on paper forms. Receipts should be photographed and uploaded within five business days of the end of each trip. (2) _____. Claims submitted after this deadline may not be reimbursed.',
    '',
    'Managers will review each claim and either approve it or return it with comments. (3) _____ a claim is approved, payment will be made with the employee\'s next paycheck. A short training video explaining the portal is (4) _____ on the company intranet.'
  ),
};
const P6Q2: Psg = {
  title: 'Job advertisement: Head Chef',
  content: L(
    'Olive & Thyme, a popular Mediterranean restaurant in the city center, is seeking an experienced head chef. The successful candidate (1) _____ a team of twelve kitchen staff and will be responsible for designing seasonal menus. (2) _____, he or she will manage food orders and ensure that the kitchen meets all hygiene standards.',
    '',
    'Applicants should have at least five years of experience in a professional kitchen, (3) _____ two in a supervisory role. (4) _____. To apply, send a résumé and two references to the restaurant manager, Mr. Paolo Ricci.'
  ),
};
const P6Q3: Psg = {
  title: 'Community news: Library extends hours',
  content: L(
    'The Greenvale Public Library has announced that it will extend its opening hours starting next month. The library will stay open until 9:00 P.M. on weekdays, two hours later than it (1) _____ does. The change follows a survey in which many residents said they could not visit during the day because of work.',
    '',
    'To cover the additional hours, the library is planning (2) _____ four part-time assistants. (3) _____. Head librarian Tom Becker said he hopes the longer hours will attract more students and working adults. "We want the library to be (4) _____ to everyone in the community," he said.'
  ),
};

// ---------- Chương 6: Part 7 ----------
const P7A: Psg = {
  title: 'Schedule and e-mail',
  content: L(
    '--- Document 1: Schedule ---',
    'Brennan Business Center: Spring Professional Development Series',
    'Negotiation Skills | April 8 | Room 204 | $90',
    'Advanced Spreadsheets | April 15 | Computer Lab 1 | $120',
    'Public Speaking | April 22 | Room 310 | $90',
    'Project Management Basics | April 29 | Room 204 | $110',
    'Members of the Brennan Business Association receive a 20 percent discount on all sessions. Registration closes one week before each session.',
    '',
    '--- Document 2: E-mail ---',
    'To: registration@brennancenter.org',
    'From: Mariko Sato',
    'Date: April 5',
    'Subject: Registration',
    '',
    'Hello,',
    'I would like to register for the session in Computer Lab 1. My company recently switched to a new accounting system, and I need to improve my skills with formulas and pivot tables. I am a member of the Brennan Business Association, so I assume the discount applies.',
    'I would also like to sign up for the session on public speaking, but I will be in Osaka for a client meeting that week. Could you let me know whether the same session will be offered again in the summer?',
    'Best regards,',
    'Mariko Sato'
  ),
};
const P7B: Psg = {
  title: 'Advertisement, order form and e-mail',
  content: L(
    '--- Document 1: Advertisement ---',
    'Northline Office Supply: Spring Sale',
    'All orders over $200 ship free. Order by March 31 and receive 10 percent off all printer paper and toner. Business account holders can also request next-day delivery for a flat fee of $15.',
    '',
    '--- Document 2: Order form ---',
    'Customer: Delgado Architecture (business account no. 4471)',
    'Order date: March 28',
    'Toner cartridge, model TX-40 | Qty 2 | $160.00',
    'Desk organizer | Qty 4 | $48.00',
    'Subtotal: $208.00',
    'Delivery: Next-day | $15.00',
    'Total: $223.00',
    '',
    '--- Document 3: E-mail ---',
    'To: orders@northline.com',
    'From: Owen Brooks, Delgado Architecture',
    'Date: March 29',
    '',
    'Our order arrived this morning as requested. Unfortunately, one of the two toner cartridges is model TX-30, which does not fit our printers. Could you arrange for it to be exchanged? I also noticed that we were charged the full price for the toner, even though our order was placed before the end of the sale. Please adjust the invoice accordingly.',
    'Owen Brooks, Office Manager'
  ),
};
const P7C: Psg = {
  title: 'Article and e-mail',
  content: L(
    '--- Document 1: Article ---',
    'Harlow Bikes Expands Rental Program',
    'Harlow Bikes, the city\'s largest bicycle rental company, will add 150 electric bikes to its fleet next month. [1] The company\'s founder, Greta Lindqvist, said demand for electric models has tripled since last year. [2] Customers will be able to unlock the bikes with the Harlow app, which also shows the location of the nearest charging station. [3] Rental prices will start at $4 per hour. [4] The company also plans to open two new rental stations near the university campus in the autumn.',
    '',
    '--- Document 2: E-mail ---',
    'To: Harlow monthly members',
    'From: Harlow Bikes',
    'Subject: Electric bikes are coming',
    '',
    'Dear Member,',
    'We are excited to let you know that electric bikes will be available at all of our stations from June 1. As a monthly member, you will pay just $3 per hour, a 25 percent saving on the standard rate. Members who refer a friend before June 30 will also receive one month of membership free.',
    'The Harlow Bikes Team'
  ),
};
const P7D: Psg = {
  title: 'Job posting and e-mail',
  content: L(
    '--- Document 1: Job posting ---',
    'Hollis Media: Part-Time Video Editor',
    'Responsibilities: edit short promotional videos for clients; add subtitles; organize and maintain the company\'s video archive.',
    'Requirements: at least two years of experience with professional editing software; ability to work under tight deadlines. Knowledge of Spanish is a plus.',
    'Hours: 20 per week, flexible. Some weekend work is required during product launches.',
    'Send applications to Dana Whitfield by May 15.',
    '',
    '--- Document 2: E-mail ---',
    'To: Dana Whitfield',
    'From: Luis Ortega',
    'Date: May 12',
    'Subject: Part-time video editor position',
    '',
    'Dear Ms. Whitfield,',
    'I am writing to apply for the part-time video editor position. For the past three years, I have edited travel documentaries for an online channel, where I regularly produced subtitles in English and in Spanish, my native language. I currently work mornings at a graphic design studio, so I would be available in the afternoons and on weekends. A link to my portfolio is included below.',
    'Sincerely,',
    'Luis Ortega'
  ),
};
const P7E: Psg = {
  title: 'Notice, room list and e-mail',
  content: L(
    '--- Document 1: Notice ---',
    'Riverton Community Center: Room Booking Policy',
    'Rooms may be booked up to 60 days in advance. Groups of more than 30 people must use the Main Hall. A refundable deposit of $50 is required for all bookings. Cancellations made less than 48 hours before an event will forfeit the deposit.',
    '',
    '--- Document 2: Rooms ---',
    'Garden Room | up to 15 people | $20 per hour',
    'Oak Room | up to 30 people | $35 per hour',
    'Main Hall | up to 120 people | $80 per hour (projector included)',
    '',
    '--- Document 3: E-mail ---',
    'To: bookings@rivertoncc.org',
    'From: Priya Nair',
    'Date: June 2',
    '',
    'Hello,',
    'I would like to book a room on June 20 from 6:00 to 9:00 P.M. for our neighborhood association\'s annual meeting. We expect around 45 residents to attend, and we will need a projector for a short presentation. Our guest speaker has not yet confirmed her availability, so I may need to cancel. I will let you know for certain by June 15.',
    'Thank you,',
    'Priya Nair'
  ),
};
const P7Q1: Psg = {
  title: 'Invoice and e-mail',
  content: L(
    '--- Document 1: Invoice ---',
    'Crestview Catering',
    'Client: Atlas Consulting | Event: Staff appreciation lunch, September 14',
    'Lunch buffet (40 guests x $22) | $880',
    'Dessert platter | $120',
    'Beverage package | $160',
    'Service charge (10%) | $116',
    'Total due | $1,276',
    '',
    '--- Document 2: E-mail ---',
    'To: billing@crestviewcatering.com',
    'From: Helen Park, Atlas Consulting',
    'Date: September 16',
    '',
    'Thank you for the excellent food at our staff lunch. Everyone was impressed, especially with the desserts. However, I believe there is an error on the invoice. When I confirmed the order on September 10, I reduced the number of guests to 35 because several team members were attending a conference in Toronto that week. Could you please send a corrected invoice? Also, our director would like to discuss booking your services again for our year-end party in December.',
    'Helen Park'
  ),
};
const P7Q2: Psg = {
  title: 'Web page, confirmation and e-mail',
  content: L(
    '--- Document 1: Web page ---',
    'Green Building Summit, October 6–8, Halden Convention Center',
    'Early registration (until August 31): $350 | Standard registration: $450 | Students: $150 with valid ID',
    'October 6: Sustainable materials',
    'October 7: Energy-efficient design',
    'October 8: Site visits to certified buildings (limited to 60 participants; sign up at the registration desk on October 6)',
    '',
    '--- Document 2: Registration confirmation ---',
    'Name: Jonas Weber | Organization: Weber & Lund Architects',
    'Registration type: Standard | Amount paid: $450 | Date of payment: September 4',
    '',
    '--- Document 3: E-mail ---',
    'To: Anna Lund',
    'From: Jonas Weber',
    'Date: October 5',
    '',
    'Hi Anna,',
    'I\'m heading to Halden tomorrow morning. I\'m most interested in the energy-efficient design sessions, since they relate directly to the school project we are bidding on. I\'ll also try to get a place on the site visits, so I plan to be at the registration desk as soon as it opens. I\'ll send you my notes from the materials sessions in case they are useful for the hospital renovation.',
    'Jonas'
  ),
};
const P7Q3: Psg = {
  title: 'Memo and e-mail',
  content: L(
    '--- Document 1: Memo ---',
    'To: All Corbin Tower employees',
    'From: Facilities Management',
    'Subject: Parking changes',
    '',
    'Starting November 1, the east parking lot will be closed for resurfacing for approximately three weeks. During this period, employees may park in the Lindell Street garage, two blocks away, at no cost. A free shuttle will run between the garage and the main entrance every 15 minutes from 7:00 to 10:00 A.M. and from 4:00 to 7:00 P.M. Employees with accessibility permits may continue to use the reserved spaces near the west entrance.',
    '',
    '--- Document 2: E-mail ---',
    'To: Facilities Management',
    'From: Sam Ferreira',
    'Date: October 28',
    '',
    'Thank you for the information about the parking changes. I work the late shift, from 11:00 A.M. to 8:00 P.M., so the shuttle will not be running when I arrive or when I leave. Would it be possible to extend the evening shuttle service until at least 8:30 P.M.? At least six colleagues on my team work the same hours.',
    'Sam Ferreira, Customer Support'
  ),
};

// ---------- Bài kiểm tra cuối khoá ----------
const CK3 = L(
  'W: Hi, Carlos, Jun. Did you get a chance to look at the bids for the new packaging machine?',
  'M1: I did. The Kessler bid is the lowest, but their delivery time is twelve weeks.',
  'M2: That\'s a problem. Our current machine probably won\'t last that long. It broke down twice last month.',
  'W: What about the other supplier, Arden?',
  'M1: Arden is about eight percent more expensive, but they can install the machine in four weeks, and their warranty covers parts and labor for three years.',
  'M2: Considering what we\'re spending on repairs, that difference would pay for itself pretty quickly.',
  'W: I agree. Jun, could you put together a cost comparison for the finance director? I\'d like to present it at Monday\'s meeting.'
);
const CK4 = L(
  'W: Attention, passengers on Flight 482 to Vancouver. Due to a mechanical issue with our original aircraft, we will be boarding a replacement plane at Gate 17 instead of Gate 12. The new departure time is 4:50 P.M., about an hour and a half later than scheduled. We know many of you have connecting flights in Vancouver. If your connection is likely to be affected, please speak with an agent at the service desk near Gate 15, who can rebook you at no charge. As an apology for the inconvenience, all passengers will receive a meal voucher worth fifteen dollars, which can be used at any restaurant in this terminal. Vouchers are being handed out at the new gate now. Thank you for your patience.'
);
const CK6: Psg = {
  title: 'Letter: Branch closure',
  content: L(
    'Dear Valued Customer,',
    '',
    'We are writing to let you know that Brookside Bank will (1) _____ its branch on Mill Road on March 31. Over the past three years, the number of customers visiting the branch has fallen sharply as more people bank online. (2) _____.',
    '',
    'Your accounts will not be affected by this change. (3) _____, all of your account numbers, cards, and online banking details will remain the same. The nearest alternative branch is on High Street, just 1.5 kilometers away, and it now offers (4) _____ opening hours on Saturdays.',
    '',
    'Brookside Bank Customer Relations'
  ),
};
const CK7: Psg = {
  title: 'Notice and e-mail',
  content: L(
    '--- Document 1: Notice ---',
    'Fernwood Gym: Class Schedule Change',
    'Starting May 1, the Tuesday evening yoga class will move from 6:00 P.M. to 7:30 P.M. to make room for a new indoor cycling class. Members who cannot attend at the new time may join the Thursday 6:00 P.M. yoga class instead, which is taught by the same instructor, Mei Lin.',
    '',
    '--- Document 2: E-mail ---',
    'To: Fernwood Gym',
    'From: Daniel Price',
    'Date: April 25',
    '',
    'I have attended Ms. Lin\'s Tuesday class for two years. Unfortunately, I coach my son\'s soccer team on Thursday evenings, and the new Tuesday time is too late for me because I start work at 5:00 A.M. Is there any chance that a morning class with Ms. Lin will be offered? If not, I may have to consider canceling my membership.',
    'Daniel Price'
  ),
};

export const COURSE: NcCourse = {
  slug: 'toeic-750-nghe-doc',
  title: 'TOEIC 750+ Nghe – Đọc nâng cao',
  description:
    'Dành cho người đã đạt khoảng 550–650 điểm muốn lên 750+: luyện sâu bẫy Part 1–2, hội thoại ba người và câu hỏi suy luận Part 3–4, ngữ pháp – từ vựng khó Part 5–6 và đoạn kép, đoạn ba Part 7 kèm chiến thuật phân bổ thời gian.',
  track: 'TOEIC',
  level: 'B2',
  trackGroup: 'Nghe – Đọc 750+',
  classPrefix: 'Q',
  coverUrl: 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=1000&q=75&auto=format&fit=crop',
  sections: [
    // ===================== CHƯƠNG 1 =====================
    {
      title: 'Part 1–2 – Bẫy nâng cao',
      lessons: [
        {
          title: 'Part 1: Bị động tiếp diễn, bị động hoàn thành và tranh không người',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 18,
          summary:
            'Phân biệt "is being + V3" với "has been + V3", bẫy wearing / putting on và cách quét tranh 3 giây để loại nhanh câu sai ở những bức tranh không có người.',
          knowledge: L(
            '# Kỹ năng',
            'Tranh không có người | Loại ngay các câu "is/are being + V3" vì cấu trúc này cần một người đang thực hiện hành động; ưu tiên "has/have been + V3" hoặc "is/are + V3" mô tả trạng thái. | Ngoại lệ: "is being displayed / is being shown" vẫn có thể đúng với hàng trưng bày. | Some boxes have been stacked near the door.',
            'Quét tranh 3 giây trước khi nghe | Trong lúc chờ audio, tự gọi tên: người (ai, đang làm gì), vật (ở đâu, trạng thái gì), khung cảnh (trong nhà, ngoài trời). Đoán trước 2–3 động từ có thể xuất hiện. | Câu chứa động từ không khớp hành động trong tranh bị loại ngay khi nghe. | Đoán trước: examining, reaching for, leaning against',
            'Phân biệt trạng thái và hành động | "wearing" là đã mặc sẵn; "putting on / trying on / removing" là hành động đang diễn ra. Tương tự "holding" khác "picking up". | Đây là bẫy thường gặp nhất ở mức 750+. | She is wearing safety goggles. (đúng khi kính đã đeo trên mắt)',
            '# Ngữ pháp',
            'Bị động tiếp diễn | is/are being + V3 | Chỉ đúng khi trong tranh có người đang làm hành động đó. | The floor is being mopped by a cleaner.',
            'Bị động hoàn thành | has/have been + V3 | Diễn tả kết quả, phù hợp tranh không người. | The tables have been cleared.',
            '# Từ vựng',
            'stack | /stæk/ | v | xếp chồng | Chairs have been stacked against the wall.',
            'lean | /liːn/ | v | dựa, tựa | A ladder is leaning against the building.',
            'unoccupied | /ʌnˈɒkjəpaɪd/ | adj | bỏ trống, không có người | Several seats in the waiting area are unoccupied.',
            'overlook | /ˌəʊvəˈlʊk/ | v | nhìn ra, hướng ra | The balcony overlooks a busy harbor.',
            'scaffolding | /ˈskæfəldɪŋ/ | n | giàn giáo | Scaffolding has been put up around the tower.',
            'canopy | /ˈkænəpi/ | n | mái che, tán che | A canopy shades the outdoor tables.'
          ),
          prompt: P1V,
          itemType: 'vocab-context',
          items: [
            {
              text: 'Tranh: nhiều chiếc ghế được xếp chồng lên nhau trong một hội trường trống, không có ai.',
              options: ['Some chairs have been piled up.', 'Some people are stacking chairs.', 'Some chairs are being arranged in rows.', 'The hall is filled with guests.'],
              explain:
                'Tranh không người nên chọn bị động hoàn thành "have been piled up" (= stacked, paraphrase). "are stacking" và "are being arranged" đều cần người đang làm; "filled with guests" sai vì hội trường trống.',
            },
            {
              text: 'Tranh: một người phụ nữ ngồi ở bàn làm việc, đang chăm chú đọc một tập tài liệu.',
              options: ['She\'s looking over some paperwork.', 'She\'s filing some documents in a cabinet.', 'She\'s handing a folder to a colleague.', 'She\'s putting on her glasses.'],
              explain:
                '"look over" = xem xét, paraphrase của reading/examining. "filing in a cabinet" và "handing to a colleague" là hành động khác; "putting on her glasses" là bẫy hành động (dù cô ấy có thể đang đeo kính).',
            },
            {
              text: 'Tranh: một làn đường có các cọc tiêu màu cam đặt dọc theo, không thấy công nhân nào.',
              options: ['Traffic cones have been placed along the road.', 'Workers are setting up some cones.', 'The road is being paved.', 'Some vehicles are parked in a garage.'],
              explain:
                'Không có người → "have been placed" mô tả trạng thái. "Workers are setting up" và "is being paved" cần người đang làm; "parked in a garage" sai bối cảnh.',
            },
          ],
          bank: [{ source: 'P1', count: 4 }],
        },
        {
          title: 'Part 2: Câu trả lời gián tiếp – khi đáp án không trả lời thẳng',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 20,
          summary:
            'Ở mức 750+, đáp án Part 2 thường là câu né, chuyển người, hỏi lại hoặc "chưa biết". Học cách nhận dạng 5 kiểu trả lời gián tiếp và loại bẫy lặp từ, bẫy âm gần.',
          knowledge: L(
            '# Kỹ năng',
            'Ưu tiên câu trả lời gián tiếp | Nếu không có phương án trả lời thẳng, chọn câu: chưa biết / đang chờ (still reviewing), chuyển người (ask Ms. Kim), hỏi lại (Didn\'t you get the e-mail?), đưa điều kiện (Only if...). | Đây là dạng đáp án đúng phổ biến nhất ở Part 2 điểm cao. | When is the report due? → I haven\'t seen the schedule yet.',
            'Loại bẫy trước, chọn sau | Nghe từng phương án và gạch ngay: (1) lặp lại từ trong câu hỏi, (2) từ âm gần (copy / coffee), (3) Yes/No cho câu hỏi Wh-, (4) sai thì. Phương án còn lại thường là đáp án dù nghe "lạ". | Đừng chờ nghe đáp án "hoàn hảo". | Where is the invoice? → "Yes, I sent the invoice" bị loại vì Yes + lặp từ.',
            'Giữ từ để hỏi trong đầu | Chỉ cần nhớ chắc 3–4 từ đầu câu hỏi (Who, When, Why hasn\'t...). Khi câu dài, đọc thầm lại từ để hỏi trước lúc nghe phương án. | Mất từ để hỏi là nguyên nhân sai nhiều nhất. | Why hasn\'t... → cần lý do hoặc phản hồi về lý do',
            '# Mẫu câu',
            'Chưa có thông tin | I haven\'t heard yet. / It hasn\'t been decided. / We\'re still waiting on... | Trả lời gián tiếp cho When, How much, Which. | We\'re still waiting on quotes from the suppliers.',
            'Chuyển sang người khác | You\'d better ask... / ... would know. / ... is handling that. | Trả lời gián tiếp cho Who, Where. | Ms. Ortiz is handling the invoices.',
            '# Từ vựng',
            'clause | /klɔːz/ | n | điều khoản | The lawyers are revising a clause in the contract.',
            'quote | /kwəʊt/ | n | bảng báo giá | We asked three vendors for a quote.',
            'cover for | /ˈkʌvə fɔː/ | v | làm thay, trực thay | Can you cover for me while I\'m away?',
            'on leave | /ɒn liːv/ | adj | đang nghỉ phép | Mr. Takeda is on leave until May.',
            'push back | /pʊʃ bæk/ | v | lùi lại (lịch) | The client pushed the meeting back an hour.',
            'strike | /straɪk/ | n | cuộc đình công | A port strike delayed the shipment.'
          ),
          prompt: P2,
          itemType: 'toeic-p2',
          items: [
            {
              speak: 'When will the revised contract be ready for signing?',
              options: ['The legal team is still reviewing a few clauses.', 'Yes, I signed it yesterday.', 'At the reception desk.'],
              explain:
                'Trả lời gián tiếp: chưa xong vì pháp chế còn rà điều khoản → chưa biết thời gian. "Yes" không trả lời câu hỏi When và "signed" là bẫy lặp từ; "At the reception desk" trả lời Where.',
            },
            {
              speak: 'Who\'s covering for Mr. Takeda while he\'s on leave?',
              options: ['I\'d check with the department head.', 'He\'s leaving at five.', 'There was some coverage in the newspaper.'],
              explain:
                'Chuyển người: người nói không biết và gợi ý hỏi trưởng phòng. "leaving" là bẫy âm gần với leave; "coverage" là bẫy âm gần với covering.',
            },
            {
              speak: 'How much will it cost to upgrade the conference room projector?',
              options: ['We\'re waiting on quotes from two suppliers.', 'It takes about two hours.', 'Sales are projected to rise.'],
              explain:
                'Chưa có giá vì đang chờ báo giá → trả lời gián tiếp hợp lý. "about two hours" trả lời How long; "projected" là bẫy âm gần với projector.',
            },
            {
              speak: 'Should we reserve a larger venue for the product launch?',
              options: ['Let\'s see how many people register first.', 'The launch was a great success.', 'A large coffee, please.'],
              explain:
                'Đưa điều kiện: chờ số người đăng ký rồi quyết định. "was a great success" sai thì (buổi ra mắt chưa diễn ra); "large" là bẫy lặp âm với larger.',
            },
            {
              speak: 'Where did you put the signed invoices from last week?',
              options: ['Ms. Ortiz took them to accounting.', 'By the end of the week.', 'Yes, they were all signed.'],
              explain:
                'Không nói vị trí trực tiếp nhưng cho biết ai đã mang đi đâu → trả lời được Where. "By the end of the week" trả lời When; "Yes" không dùng cho câu hỏi Wh-.',
            },
            {
              speak: 'Why hasn\'t the shipment from Rotterdam arrived yet?',
              options: ['Didn\'t you get the e-mail about the port strike?', 'It ships every Tuesday.', 'Because I arrived early.'],
              explain:
                'Hỏi ngược lại nhưng vẫn hàm ý lý do (đình công ở cảng). "ships every Tuesday" lặp ý ship nhưng không giải thích; "Because I arrived early" có Because nhưng nói về người nói, lặp từ arrived.',
            },
            {
              speak: 'Are we still meeting with the clients at three?',
              options: ['They\'ve asked to push it back an hour.', 'We met them last year.', 'Three copies, please.'],
              explain:
                'Không nói Yes/No nhưng cho biết lịch đã lùi một tiếng. "met them last year" sai thì; "Three copies" là bẫy lặp từ three.',
            },
          ],
        },
        {
          title: 'Part 2: Câu trần thuật, câu hỏi đuôi và câu hỏi phủ định',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 20,
          summary:
            'Câu trần thuật không có từ để hỏi, câu hỏi đuôi và câu hỏi phủ định là ba dạng gây mất điểm nhiều nhất. Học cách nghe ý định (than phiền, nhắc nhở, xác nhận) để chọn phản hồi tự nhiên.',
          knowledge: L(
            '# Kỹ năng',
            'Câu trần thuật: nghe ý định | Hỏi bản thân: người nói đang than phiền, thông báo hay đề nghị? Đáp án thường là một giải pháp (I\'ll call...), một câu hỏi lại (Have you tried...?) hoặc một lời đồng tình. | Không có từ để hỏi nên không dùng mẹo bắt từ để hỏi. | The printer is jammed again. → I\'ll call the technician.',
            'Câu hỏi đuôi và phủ định = câu Yes/No | Bỏ qua phần đuôi (haven\'t you, isn\'t it) và phần phủ định; coi như câu hỏi thường. "Isn\'t the meeting on Thursday?" = "Is the meeting on Thursday?". | Đáp án có thể bỏ Yes/No và trả lời bằng thông tin. | You\'ve submitted it, haven\'t you? → I\'m still missing one receipt.',
            'Bẫy đồng ý sai | Với câu hỏi phủ định, đáp án "Yes, ..." phải đi kèm thông tin khớp; nếu nội dung sau Yes mâu thuẫn hoặc lạc đề thì loại. | Kiểm tra vế sau, không chỉ từ Yes/No. | Didn\'t they approve it? → "Only the first draft." (đúng)',
            '# Mẫu câu',
            'Phản hồi lời than phiền | I\'ll take care of it. / Have you tried...? / Let me call... | Câu trần thuật nêu vấn đề. | Have you tried resetting your password?',
            'Xác nhận lịch | Actually, it was moved to... / Not that I know of. | Câu hỏi phủ định về kế hoạch. | Actually, it was moved to Friday.',
            '# Từ vựng',
            'jammed | /dʒæmd/ | adj | bị kẹt (giấy, máy) | The copier is jammed again.',
            'expense report | /ɪkˈspens rɪˌpɔːt/ | n | báo cáo chi phí | Submit your expense report by the fifth.',
            'receipt | /rɪˈsiːt/ | n | biên lai | Keep every receipt from the trip.',
            'quarterly | /ˈkwɔːtəli/ | adj | hằng quý | The quarterly review starts at nine.',
            'layout | /ˈleɪaʊt/ | n | bố cục, cách trình bày | The marketing team approved the new layout.',
            'run low on | /rʌn ləʊ ɒn/ | v | sắp hết | We\'re running low on brochures.'
          ),
          prompt: P2,
          itemType: 'toeic-p2',
          items: [
            {
              speak: 'The printer on the fourth floor is jammed again.',
              options: ['I\'ll call the technician right away.', 'Print it in color, please.', 'It\'s on the fourth floor.'],
              explain:
                'Câu trần thuật than phiền → đáp án là giải pháp. "Print" là bẫy lặp gốc từ printer; "on the fourth floor" lặp nguyên cụm và không phản hồi vấn đề.',
            },
            {
              speak: 'You\'ve already submitted your travel expense report, haven\'t you?',
              options: ['I\'m still missing one receipt.', 'It\'s a long way to travel.', 'The trip was to Singapore last month.'],
              explain:
                'Câu hỏi đuôi = "Đã nộp chưa?". Đáp án ngầm hiểu "chưa, còn thiếu một biên lai". "travel" là bẫy lặp từ; nói chuyến đi ở đâu không trả lời việc nộp báo cáo.',
            },
            {
              speak: 'Isn\'t the quarterly review scheduled for this Thursday?',
              options: ['No, it was moved to Friday.', 'It was a very positive review.', 'Every three months.'],
              explain:
                'Câu hỏi phủ định = "Có phải thứ Năm không?" → "Không, dời sang thứ Sáu". "positive review" là bẫy lặp từ review; "Every three months" là bẫy liên tưởng với quarterly.',
            },
            {
              speak: 'I can\'t seem to log in to the new scheduling system.',
              options: ['Have you reset your password yet?', 'The new system was installed in May.', 'Please sign in at the front desk.'],
              explain:
                'Than phiền về lỗi đăng nhập → hỏi lại gợi ý giải pháp. "was installed in May" chỉ lặp "new system"; "sign in at the front desk" là bẫy liên tưởng nghĩa (sign in ≈ log in) nhưng sai bối cảnh.',
            },
            {
              speak: 'Mr. Lee won\'t be able to attend the board meeting, will he?',
              options: ['He\'s flying back from Seoul that morning.', 'The board approved the plan.', 'Yes, the meeting room is quite large.'],
              explain:
                'Đáp án gián tiếp: ông ấy đang bay về sáng hôm đó → không dự được. "board" là bẫy lặp từ; "Yes" đi kèm thông tin lạc đề về phòng họp.',
            },
            {
              speak: 'Didn\'t the marketing team already approve this layout?',
              options: ['Only the first draft.', 'A new marketing manager.', 'Lay it on the table, please.'],
              explain:
                '"Chỉ bản nháp đầu" = họ mới duyệt một phần → trả lời đúng trọng tâm. "marketing" bị lặp; "Lay" là bẫy âm gần với layout.',
            },
            {
              speak: 'We\'re running low on brochures for the trade show.',
              options: ['I\'ll have more printed by Friday.', 'It was a great show.', 'Low prices are guaranteed.'],
              explain:
                'Thông báo sắp hết tài liệu → đề xuất in thêm. "show" là bẫy lặp từ và sai thì; "Low" lặp âm với "running low".',
            },
          ],
        },
        {
          title: 'Part 2: Câu hỏi lựa chọn, lời đề nghị và ôn tranh Part 1',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 18,
          summary:
            'Câu hỏi lựa chọn (A or B) có thể trả lời bằng "cả hai / không cái nào / tuỳ bạn"; lời đề nghị "Why don\'t we..." không hỏi lý do. Kết thúc bằng tranh Part 1 thật để ôn bẫy hành động.',
          knowledge: L(
            '# Kỹ năng',
            'Câu hỏi lựa chọn | Đáp án đúng thường là: chọn một (I\'d prefer the train), cả hai / không cái nào, "Whichever...", hoặc phương án thứ ba. Loại ngay câu bắt đầu bằng Yes/No. | Câu hỏi lựa chọn không bao giờ trả lời Yes/No. | Meet in person or by video? → Whichever is easier for you.',
            'Lời đề nghị không hỏi lý do | "Why don\'t we / Why don\'t you" là gợi ý; loại câu bắt đầu bằng Because. Đáp án đồng ý (Good idea), từ chối lịch sự hoặc nêu lo ngại. | Bẫy Because xuất hiện rất thường xuyên. | Why don\'t we order lunch? → Sure, I\'ll call the deli.',
            'Lời nhờ vả | Could you / Would you mind... → Sure / No problem / Sorry, I\'m... Với "Would you mind", "Not at all" nghĩa là đồng ý. | Chú ý nghĩa ngược của mind. | Would you mind closing the door? → Not at all.',
            '# Mẫu câu',
            'Không chọn hẳn | Either is fine. / Whichever you prefer. / Neither, actually. | Trả lời câu hỏi lựa chọn. | Neither, actually. I\'ll take the bus.',
            'Đồng ý gợi ý | That\'s a good idea. / Let\'s do that. / I was thinking the same. | Trả lời Why don\'t we / Let\'s. | That\'s a good idea; several guests asked for one.',
            '# Từ vựng',
            'caterer | /ˈkeɪtərə/ | n | đơn vị cung cấp đồ ăn | The caterer will arrive at noon.',
            'handout | /ˈhændaʊt/ | n | tài liệu phát tay | Please print twenty handouts.',
            'finalize | /ˈfaɪnəlaɪz/ | v | hoàn tất | We need to finalize the slides first.',
            'figures | /ˈfɪɡəz/ | n | số liệu | Check the sales figures before sending them.',
            'whichever | /wɪtʃˈevə/ | pron | cái nào cũng được | Whichever date suits you is fine.'
          ),
          prompt: P2,
          itemType: 'toeic-p2',
          items: [
            {
              speak: 'Would you prefer to meet in person or have a video call?',
              options: ['Whichever is easier for you.', 'Yes, I\'d prefer that.', 'I called him yesterday.'],
              explain:
                'Câu hỏi lựa chọn → "cái nào tiện cho bạn" là đáp án tự nhiên. "Yes" không dùng cho câu hỏi lựa chọn; "called" là bẫy lặp gốc từ call.',
            },
            {
              speak: 'Why don\'t we ask the caterer for a vegetarian option?',
              options: ['Good idea; several guests requested one.', 'Because it\'s too expensive.', 'The caterer arrived at noon.'],
              explain:
                '"Why don\'t we" là lời gợi ý → đồng ý kèm lý do. "Because" là bẫy hiểu nhầm thành câu hỏi Why; "caterer arrived" lặp từ và không phản hồi gợi ý.',
            },
            {
              speak: 'Could you look over these sales figures before I send them out?',
              options: ['Sure, leave them on my desk.', 'They sold out quickly.', 'I\'ll send you a postcard.'],
              explain:
                'Lời nhờ → đồng ý và hướng dẫn để lại trên bàn. "sold out" bẫy âm gần với sales; "send" là bẫy lặp từ.',
            },
            {
              speak: 'Should I print the handouts now, or wait until the slides are final?',
              options: ['You\'d better wait; Kenji is still editing them.', 'Yes, print them.', 'About twenty pages.'],
              explain:
                'Chọn vế thứ hai kèm lý do (Kenji còn đang sửa). "Yes" không phù hợp với câu hỏi lựa chọn; "About twenty pages" trả lời How many/How long.',
            },
          ],
          bank: [{ source: 'P1', count: 3 }],
        },
        {
          title: 'Kiểm tra chương 1: Part 1–2 nâng cao',
          type: 'QUIZ',
          skill: 'LISTENING',
          durationMin: 15,
          summary: 'Bài kiểm tra 12 câu gồm Part 2 các dạng gián tiếp, câu trần thuật, câu hỏi đuôi, câu hỏi lựa chọn và tranh Part 1 thật.',
          prompt: P2,
          itemType: 'toeic-p2',
          items: [
            {
              speak: 'Has the new receptionist started working here yet?',
              options: ['She begins on Monday.', 'At the front desk.', 'The reception was held downstairs.'],
              explain: 'Trả lời ngầm "chưa, thứ Hai mới bắt đầu". "At the front desk" trả lời Where; "reception" là bẫy âm gần với receptionist.',
            },
            {
              speak: 'Which of these hotels is closer to the convention center?',
              options: ['I\'ve only stayed at the Marlowe.', 'It closes at ten.', 'A convention of engineers.'],
              explain:
                'Gián tiếp: người nói chỉ biết một khách sạn nên không so sánh được. "closes" là bẫy âm gần với closer; "convention" bị lặp lại.',
            },
            {
              speak: 'The budget meeting has been moved to the main boardroom.',
              options: ['Thanks, I\'ll update the invitation.', 'It moved very quickly.', 'We need a larger budget.'],
              explain: 'Câu thông báo → cảm ơn và hành động tiếp theo. Hai phương án còn lại lặp từ moved và budget nhưng không phản hồi thông báo.',
            },
            {
              speak: 'Aren\'t you supposed to be at the training workshop this morning?',
              options: ['It was postponed until next week.', 'Train tickets are sold here.', 'The trainer is from Boston.'],
              explain: 'Câu hỏi phủ định → giải thích buổi tập huấn đã hoãn. "Train" là bẫy âm gần; "trainer is from Boston" lạc trọng tâm.',
            },
            {
              speak: 'How did the client react to our proposal?',
              options: ['She wants to discuss the pricing further.', 'By express mail.', 'We proposed it last week.'],
              explain: 'How hỏi phản ứng → khách muốn bàn thêm về giá. "By express mail" trả lời How (phương tiện); "proposed" là bẫy lặp gốc từ.',
            },
            {
              speak: 'You\'ll be able to finish the inventory count by Friday, won\'t you?',
              options: ['Only if I get some extra help.', 'Count me in.', 'It was finished on Friday.'],
              explain: 'Đưa điều kiện → trả lời gián tiếp. "Count me in" bẫy âm (count); "was finished" sai thì.',
            },
            {
              speak: 'Do you know where the spare keys to the storage room are kept?',
              options: ['Mr. Park would know.', 'Keep the change.', 'It should be stored at room temperature.'],
              explain: 'Chuyển người: ông Park sẽ biết. "Keep" và "stored / room" đều là bẫy lặp âm, lặp từ.',
            },
            {
              speak: 'Let\'s take a short break before the next presentation.',
              options: ['Good idea; I could use some coffee.', 'It broke last week.', 'He presented the awards.'],
              explain: 'Đồng ý với đề nghị. "broke" là bẫy âm gần với break; "presented" lặp gốc từ presentation.',
            },
            {
              speak: 'Why was the shipment sent to the wrong address?',
              options: ['We\'re looking into it now.', 'Please send it by Friday.', 'Write the address on the envelope.'],
              explain: 'Chưa biết lý do, đang điều tra → trả lời gián tiếp phổ biến. "send" và "address" là bẫy lặp từ.',
            },
            {
              speak: 'Would you rather lead the orientation session or take notes?',
              options: ['I\'m happy to do either.', 'Yes, I would.', 'The notes were very helpful.'],
              explain: 'Câu hỏi lựa chọn → "cái nào cũng được". "Yes" sai dạng; "notes were helpful" lặp từ và sai thì.',
            },
          ],
          bank: [{ source: 'P1', count: 2 }],
        },
      ],
    },
    // ===================== CHƯƠNG 2 =====================
    {
      title: 'Part 3 – Hội thoại 3 người, câu hỏi ý định & biểu đồ',
      lessons: [
        {
          title: 'Part 3: Hội thoại ba người – gán vai và theo dõi ai nói gì',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 22,
          summary:
            'Hội thoại ba người khiến nhiều thí sinh 600 điểm mất dấu người nói. Bài học hướng dẫn đọc trước câu hỏi, gán vai qua tên gọi và chọn đáp án theo thứ tự lời thoại.',
          knowledge: L(
            '# Kỹ năng',
            'Đọc trước câu hỏi, gạch tên và giới tính | Trong lúc audio đọc hướng dẫn, đọc lướt 3 câu hỏi và gạch: the woman, the second man, tên riêng (Raj). Biết trước cần chờ giọng nào và thông tin gì. | Câu hỏi hội thoại ba người thường gắn với tên hoặc "the men". | What does Raj say he will do? → chờ người tên Raj nói "I\'ll..."',
            'Gán vai qua lời gọi tên | Người nói hay gọi tên nhau (Thanks, Daniel / Raj and I...). Ngay khi nghe tên, ghi nháp M1 = Daniel, M2 = Raj để không nhầm ai đề xuất, ai phản đối. | Đừng dựa vào giọng trầm hay cao; hãy dựa vào nội dung và tên gọi. | "Daniel, could you send us a timeline?" → Daniel là người phụ trách IT.',
            'Chọn đáp án theo nhịp lời thoại | Câu 1 thường nằm ở 1/3 đầu (chủ đề, vấn đề), câu 2 ở giữa (lý do, chi tiết), câu 3 ở cuối (kế hoạch, việc sắp làm). Chọn xong câu nào chuyển ngay sang câu sau, không quay lại. | Bỏ lỡ một câu thì đoán nhanh và theo kịp câu tiếp theo. | Câu cuối: "I\'ll call him this afternoon" → Contact the landlord.',
            '# Từ vựng',
            'lease | /liːs/ | n | hợp đồng thuê | The lease on the new office starts in June.',
            'relocation | /ˌriːləʊˈkeɪʃn/ | n | việc chuyển địa điểm | The relocation will take two weekends.',
            'landlord | /ˈlændlɔːd/ | n | chủ nhà, chủ cho thuê | Our landlord offered a reduced rate.',
            'dietary restriction | /ˈdaɪətəri rɪˈstrɪkʃn/ | n | yêu cầu ăn kiêng | Please tell us about any dietary restrictions.',
            'headcount | /ˈhedkaʊnt/ | n | số người tham dự | We need a final headcount by Wednesday.',
            'timeline | /ˈtaɪmlaɪn/ | n | lịch trình các bước | Send me a timeline for the transfer.'
          ),
          prompt: P3,
          itemType: 'listening',
          items: [
            lq(C2A, 'What are the speakers mainly discussing?', ['Plans for moving to a new office', 'Hiring additional IT staff', 'Renewing the lease on their current office', 'Repairing damaged network equipment'], 'Ngay câu đầu: "planning the move to the new office". "Renewing the lease" là bẫy: họ chỉ ở lại thêm ít lâu, không gia hạn hợp đồng; không có tuyển người hay sửa thiết bị.'),
            lq(C2A, 'Why does Daniel suggest keeping the servers at the current location?', ['To avoid shutting the system down twice', 'To reduce the rent at the new office', 'Because the new servers have not been delivered', 'Because the building manager requested it'], 'Daniel (M1): "Moving them before the cabling is done would just mean shutting everything down twice." Building manager chỉ báo lịch đi dây, không yêu cầu; không nhắc server mới.'),
            lq(C2A, 'What does Raj say he will do this afternoon?', ['Contact the current landlord', 'Send a timeline for the transfer', 'Visit the new building', 'Install network cables'], 'Raj là M2 (người phụ nữ nói "Raj and I"). Raj: "I\'ll call him this afternoon" – him = current landlord. Gửi timeline là việc của Daniel – bẫy gán nhầm người.'),
            lq(C2B, 'Who most likely is the second man?', ['A chef', 'A conference attendee', 'A registration clerk', 'A travel agent'], 'M2 nói "From the kitchen\'s side", đề xuất thay món và cần thời gian đặt nguyên liệu → đầu bếp. "registration" chỉ được nhắc khi M1 nói về đội đăng ký.'),
            lq(C2B, 'What concern does the first man raise?', ['Some guests may need different food options', 'The menu is too expensive', 'The conference room is too small', 'Some flights have been delayed'], '"several have mentioned dietary restrictions... not sure the current menu offers enough choices" → paraphrase: cần lựa chọn món khác. "flying in from overseas" là bẫy liên tưởng sang chuyến bay trễ.'),
            lq(C2B, 'What does the woman say about the proposed change?', ['It will not increase the cost', 'It must be approved by a manager', 'It will delay the food order', 'It was requested by the chef'], '"that wouldn\'t change the price per person" = không làm tăng chi phí. Không có chi tiết về phê duyệt hay chậm đơn hàng.'),
          ],
        },
        {
          title: 'Part 3: Câu hỏi ý định – nghĩa hàm ý của câu trích dẫn',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 22,
          summary:
            'Dạng "What does the woman mean when she says…" không hỏi nghĩa đen. Học cách đọc trước câu trích, dự đoán hai hướng nghĩa và dùng câu trước – sau để chốt ý định.',
          knowledge: L(
            '# Kỹ năng',
            'Đọc câu trích, dự đoán hai hướng nghĩa | Trước khi nghe, tự hỏi câu trích có thể là phàn nàn, lo lắng, từ chối, đồng ý hay ngạc nhiên. Ghi nhanh 2 khả năng. | Đáp án gần như không bao giờ là nghĩa đen của câu. | "I have a train to catch at 4:15" → lo bị trễ / muốn đi tour ngắn hơn',
            'Dùng câu ngay trước và ngay sau | Câu trước cho biết vấn đề, câu sau cho biết người kia phản ứng thế nào. Ý định nằm giữa hai câu này. | Khi nghe tới câu trích, tập trung cao độ vào câu kế tiếp. | Sau "Half the data hasn\'t been confirmed" là "I asked whether they could give us until Monday" → không kịp thứ Năm.',
            'Loại phương án lặp từ trong câu trích | Phương án chứa lại từ của câu trích (train, accounting) thường là bẫy nghĩa đen. | Ưu tiên phương án diễn đạt thái độ hoặc kết luận. | "accounting has made a mistake" lặp từ accounting → loại.',
            '# Mẫu câu',
            'Hàm ý lo lắng về thời gian | I have a... at... / That doesn\'t leave much time. | Thường dẫn tới việc đổi lịch hoặc chọn phương án nhanh hơn. | That doesn\'t leave us much time to review it.',
            'Hàm ý đồng ý về chi phí | That\'s less than I expected. / That\'s not bad at all. | Người nói chấp nhận trả tiền. | That\'s not bad at all; let\'s go ahead.',
            '# Từ vựng',
            'shareholder | /ˈʃeəhəʊldə/ | n | cổ đông | Copies will be sent to all shareholders.',
            'rush fee | /rʌʃ fiː/ | n | phí làm gấp | The printer charges a rush fee for weekend jobs.',
            'unverified | /ʌnˈverɪfaɪd/ | adj | chưa được xác minh | We can\'t publish unverified figures.',
            'run behind | /rʌn bɪˈhaɪnd/ | v | chậm so với lịch | The tour is running behind today.',
            'assembly line | /əˈsembli laɪn/ | n | dây chuyền lắp ráp | The assembly line produces 400 units a day.',
            'switch | /swɪtʃ/ | v | chuyển, đổi | I\'ll switch your reservation to the earlier tour.'
          ),
          prompt: P3,
          itemType: 'listening',
          items: [
            lq(C2C, 'What problem does the man mention?', ['A printing deadline is very close', 'Some charts contain errors', 'The shareholders\' meeting has been canceled', 'The design team is understaffed'], 'Người đàn ông: nhà in cần file cuối trước thứ Năm. Biểu đồ được khen ("did a nice job") nên "charts contain errors" sai; cuộc họp cổ đông vẫn diễn ra.'),
            lq(C2C, 'What does the woman imply when she says, "Half the financial data hasn\'t even been confirmed by accounting"?', ['The files cannot be finalized by Thursday', 'Accounting has made a serious mistake', 'The report should be shortened', 'She wants to hire a new accountant'], 'Một nửa số liệu chưa xác nhận → không thể chốt file trước thứ Năm; câu sau người đàn ông xin dời tới thứ Hai khẳng định ý này. Các phương án còn lại lặp từ accounting hoặc suy diễn quá xa.'),
            lq(C2C, 'Why does the woman say, "That\'s a lot less than I expected"?', ['She is willing to pay the extra fee', 'She thinks the printer made a mistake', 'She wants to find a cheaper printer', 'She is surprised the report is so short'], 'Phí 400 đô thấp hơn dự kiến, ngay sau đó cô nói sẽ xin duyệt và báo nhà in "we\'re taking the extra time" → đồng ý trả phí làm gấp.'),
            lq(C2D, 'Where most likely are the speakers?', ['At a factory', 'At a train station', 'At a museum', 'At a travel agency'], '"the two o\'clock tour of the factory", "assembly line", "packaging area" → nhà máy. "train" chỉ là lịch trình của người đàn ông.'),
            lq(C2D, 'Why does the man say, "I have a train to catch at four-fifteen"?', ['He is worried that the delay will make him late', 'He wants directions to the station', 'He is asking for a refund', 'He wants to book a later tour'], 'Tour bị trễ, tour đầy đủ mất 90 phút → anh lo không kịp tàu. Người phụ nữ liền đề xuất tour ngắn hơn, xác nhận ý định này.'),
            lq(C2D, 'What does the woman tell the man he must do?', ['Wear protective glasses', 'Buy a separate ticket', 'Skip the assembly line', 'Wait for ninety minutes'], '"You\'ll need to wear these safety glasses" → protective glasses (paraphrase). Cô nói không cần vé riêng; dây chuyền lắp ráp có trong cả hai tour.'),
          ],
        },
        {
          title: 'Part 3: Câu hỏi biểu đồ – bảng phòng họp, bảng giá, lịch trình',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 22,
          summary:
            'Câu hỏi "Look at the graphic" buộc bạn đối chiếu lời thoại với bảng. Học quy tắc "hỏi cột này, nghe cột kia" và cách ghi điều kiện lọc để chọn đúng dòng.',
          knowledge: L(
            '# Kỹ năng',
            'Hỏi cột này, nghe cột kia | Nếu các phương án là tên phòng, audio sẽ không nói tên phòng mà nói sức chứa hoặc điều kiện. Nhìn bảng trước, xác định cột "ẩn" cần nghe. | Đây là quy tắc cốt lõi của câu biểu đồ. | Đáp án là $35 → audio nói "express" hoặc "cheaper of those two".',
            'Ghi điều kiện lọc | Ghi nhanh từng điều kiện khi nghe: 14 người, cần máy chiếu, phòng lớn nhất đã kín. Sau đó lọc từng dòng trong bảng. | Thường có 2–3 điều kiện rải rác trong lời thoại. | 11 + 1 + 2 = 14 → Room C (16 chỗ, có máy chiếu)',
            'Cảnh giác cụm so sánh | smallest room that fits, cheaper of the two, the earlier one buộc phải so sánh trên bảng. Đừng chọn phương án đầu tiên được nhắc tới. | Phương án được nhắc trước thường là bẫy. | "Overnight would get there... but express should be fine too. I\'ll go with the cheaper."',
            '# Từ vựng',
            'capacity | /kəˈpæsəti/ | n | sức chứa | Room C has a capacity of sixteen.',
            'new hire | /njuː ˈhaɪə/ | n | nhân viên mới | All new hires attend orientation.',
            'fragile | /ˈfrædʒaɪl/ | adj | dễ vỡ | Fragile items need extra padding.',
            'padding | /ˈpædɪŋ/ | n | vật liệu chèn lót | Add some padding around the tiles.',
            'business day | /ˈbɪznəs deɪ/ | n | ngày làm việc | Delivery takes two to three business days.',
            'cut costs | /kʌt kɒsts/ | v | cắt giảm chi phí | The department is trying to cut costs.'
          ),
          prompt: P3,
          itemType: 'listening',
          items: [
            lq(C2E, 'Look at the graphic. Which room will the woman most likely use?', ['Room C', 'Room A', 'Room B', 'Room D'], 'Tổng 14 người (11 + cô ấy + 2 người HR), cần máy chiếu, chọn phòng nhỏ nhất đủ chỗ, phòng lớn nhất đã kín → Room C. Room B không có máy chiếu; Room A quá nhỏ.', G2E),
            lq(C2E, 'What is the purpose of the session?', ['To train new employees', 'To interview job candidates', 'To hold a board meeting', 'To present a sales report'], '"training session with the new hires" → đào tạo nhân viên mới. "board" là người đã đặt phòng lớn – bẫy.', G2E),
            lq(C2E, 'What does the man offer to do?', ['Arrange food for the group', 'Set up the projector', 'Prepare presentation slides', 'Contact the HR presenters'], 'Người phụ nữ nhờ đặt bữa trưa, anh nói "I\'ll ask the café downstairs to prepare some sandwiches" → arrange food.', G2E),
            lq(C2F, 'Look at the graphic. How much will the man pay for delivery?', ['$35', '$60', '$20', '$12'], 'Hai lựa chọn kịp hạn là Overnight và Express; anh chọn "the cheaper of those two" → Express $35. $60 là bẫy phương án nhắc đầu tiên.', G2F),
            lq(C2F, 'Why must the package arrive by Thursday?', ['A client will present designs on Friday', 'The man\'s office closes on Friday', 'A trade show begins on Thursday', 'The tiles are needed for construction'], '"Our client is presenting the designs to her board on Friday" → phải tới trước thứ Năm.', G2F),
            lq(C2F, 'What does the woman recommend?', ['Adding protective padding', 'Choosing overnight delivery', 'Sending the tiles in two boxes', 'Buying insurance for the package'], '"I\'d recommend extra padding" vì gạch dễ vỡ. Overnight chỉ được nhắc là kịp giờ, không phải lời khuyên cuối cùng.', G2F),
          ],
        },
        {
          title: 'Part 3: Câu hỏi suy luận và hành động tiếp theo',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 20,
          summary:
            'Các câu "What can be inferred", "most likely" và "What will the man do next" đòi hỏi nhận ra paraphrase. Luyện tìm bằng chứng trong lời thoại và nghe kỹ hai câu cuối.',
          knowledge: L(
            '# Kỹ năng',
            'Suy luận cần bằng chứng | Với "What can be inferred / most likely", đáp án là ý được diễn đạt lại từ ít nhất một câu trong bài, không phải suy đoán thêm. Hỏi: câu nào trong audio chứng minh phương án này? | Loại phương án hợp lý ngoài đời nhưng không có trong bài. | "quite a few inquiries" → It is attracting a lot of interest.',
            'Hành động tiếp theo nằm ở hai câu cuối | Nghe các tín hiệu I\'ll..., Let me..., Could you... ở cuối bài và xác định ai là người làm. | Bẫy phổ biến: gán việc của người này cho người kia. | "I\'ll text you the address and gate code" → send access information',
            'Săn paraphrase | Đáp án ít khi dùng lại từ của audio. Luyện thói quen chuyển cụ thể sang khái quát: free cleaning kit → an accessory; restaurants → commercial customers. | Phương án lặp nguyên từ audio cần kiểm tra kỹ. | text the code for the front gate → provide access details',
            '# Từ vựng',
            'inquiry | /ɪnˈkwaɪəri/ | n | lời hỏi thông tin | We received many inquiries about the flat.',
            'tenant | /ˈtenənt/ | n | người thuê nhà | The current tenant moves out in May.',
            'utilities | /juːˈtɪlətiz/ | n | chi phí điện nước | Utilities are not included in the rent.',
            'viewing | /ˈvjuːɪŋ/ | n | buổi xem nhà | Viewings are available on Saturday.',
            'commercial | /kəˈmɜːʃl/ | adj | dùng cho kinh doanh | This is a commercial coffee machine.',
            'push back | /pʊʃ bæk/ | v | làm chậm lại | The redesign would push back the launch.'
          ),
          prompt: P3,
          itemType: 'listening',
          items: [
            lq(C2G, 'What can be inferred about the apartment?', ['It is attracting a lot of interest', 'It has been empty for months', 'Its rent was recently reduced', 'It is close to the woman\'s workplace'], '"we\'ve had quite a few inquiries this week" → nhiều người quan tâm. Căn hộ còn người thuê hiện tại nên không bỏ trống; không nói về giảm giá hay vị trí.'),
            lq(C2G, 'Why can\'t the woman view the apartment tomorrow evening?', ['Viewings are only allowed before five on weekdays', 'The agent will be out of town', 'The tenant is moving out that day', 'The building is being repaired'], '"the current tenant only allows viewings before five on weekdays" mà cô làm tới sáu giờ.'),
            lq(C2G, 'What will the man most likely do next?', ['Send the woman some access information', 'Lower the rent', 'Call the woman\'s sister', 'Arrange an internet installation'], '"I\'ll text you the exact address and the code for the front gate" → gửi thông tin ra vào. "sister" và "internet" chỉ là chi tiết trong bài.'),
            lq(C2H, 'Who most likely are the intended customers of the product?', ['Restaurants', 'Home users', 'Coffee farmers', 'Hotel guests'], '"If cleaning takes too long, restaurants won\'t buy it" và máy là commercial → khách hàng là nhà hàng.'),
            lq(C2H, 'Why is the man concerned about the redesign?', ['It would delay the launch past a busy sales period', 'It would raise the price of the machine', 'Customers did not like the taste', 'The engineering team is too small'], 'Thiết kế lại lùi ra mắt 2 tháng → lỡ mùa lễ, lúc bán chạy nhất. Khách hài lòng với vị cà phê nên phương án taste sai.'),
            lq(C2H, 'What does the woman suggest?', ['Including an accessory with the product', 'Canceling the product launch', 'Conducting another customer survey', 'Hiring a new engineering team'], '"include a free cleaning kit with every machine" → tặng kèm phụ kiện (paraphrase). Cô muốn ra mắt đúng hạn, không huỷ.'),
          ],
        },
        {
          title: 'Kiểm tra chương 2: Part 3 nâng cao',
          type: 'QUIZ',
          skill: 'LISTENING',
          durationMin: 20,
          summary: 'Bốn đoạn hội thoại (có hội thoại ba người và biểu đồ), 12 câu hỏi về chủ đề, ý định người nói, suy luận và hành động tiếp theo.',
          prompt: P3,
          itemType: 'listening',
          items: [
            lq(C2Q1, 'What is causing a delay?', ['A photographer has been ill', 'The developers made errors', 'The client changed the design', 'The web server failed'], '"the photographer called this morning. She\'s been sick all week" → ảnh mới chưa có. Lập trình viên đã xong trang sản phẩm.'),
            lq(C2Q1, 'Why does the second man say, "Actually, three of them were completely redesigned"?', ['To object to a proposed solution', 'To praise the design team', 'To ask for more photographers', 'To explain an increase in sales'], 'Felix đề xuất dùng ảnh cũ; M2 phản bác vì ba sản phẩm đã thay đổi hoàn toàn, ảnh cũ sẽ gây hiểu lầm.'),
            lq(C2Q1, 'What will Felix do next?', ['Contact the client', 'Take new photographs', 'Update the product pages', 'Reschedule the launch date'], 'Người phụ nữ: "Felix, can you let the client know?" – Felix: "I\'ll e-mail them right after this meeting."'),
            lq(C2Q2, 'Look at the graphic. From which platform will the man\'s train depart?', ['Platform 5', 'Platform 3', 'Platform 2', 'Platform 4'], 'Anh đi chuyến 10:40 (chuyến kế tiếp, tới lúc 12:45) → sân ga 5. Platform 3 là của chuyến 10:05 đã huỷ; Platform 2 là chuyến 11:15 bị trễ.', G2Q2),
            lq(C2Q2, 'Why is the man traveling to Lyon?', ['To attend a meeting', 'To visit a relative', 'To catch a flight', 'To lead a tour'], '"I have a meeting in Lyon at one-thirty".', G2Q2),
            lq(C2Q2, 'What does the woman say about the eleven-fifteen train?', ['It is affected by a technical problem', 'It has been canceled', 'It departs from Platform 3', 'It is fully booked'], '"There\'s a signal problem near Dijon" → sự cố kỹ thuật (paraphrase của signal problem). Chuyến bị huỷ là 10:05.', G2Q2),
            lq(C2Q3, 'What does the woman report?', ['Sales increased at some stores', 'A loyalty program was discontinued', 'Staffing costs rose sharply', 'Some stores will close on weekends'], '"The northern stores are up twelve percent" → doanh số tăng ở một số cửa hàng.'),
            lq(C2Q3, 'According to the woman, how did the northern stores keep costs low?', ['By hiring part-time students', 'By reducing advertising', 'By shortening weekday hours', 'By closing on Sundays'], '"hired part-time students for the weekend shifts, so the extra cost was fairly small".'),
            lq(C2Q3, 'What does the woman imply when she says, "I\'ll ask Lena Fischer"?', ['She will invite a manager to share her experience', 'She will transfer Lena to the southern stores', 'She will ask Lena for the latest sales figures', 'She will request approval from her supervisor'], 'Người đàn ông muốn mời một quản lý miền Bắc tới cuộc họp; câu trả lời "I\'ll ask Lena Fischer. She ran the pilot program" → sẽ mời Lena chia sẻ kinh nghiệm.'),
            lq(C2Q4, 'Why is the man calling?', ['To ask a customer to change rooms', 'To confirm a payment', 'To cancel a reservation', 'To advertise a newly built ballroom'], 'Khách đoàn lớn muốn thuê cả tầng 2 nên khách sạn đề nghị chuyển sang ballroom – "we were wondering whether you\'d consider moving".'),
            lq(C2Q4, 'What does the man offer?', ['Free parking', 'A discounted rate', 'A complimentary lunch', 'An extra night\'s stay'], '"We\'d also include free parking for your guests". Giá vẫn giữ nguyên ("at the same rate"), không giảm.'),
            lq(C2Q4, 'What will the woman most likely do next?', ['Consult her manager', 'Visit the ballroom', 'Book a different hotel', 'Send a guest list'], '"Let me check with my manager and call you back this afternoon."'),
          ],
        },
      ],
    },
    // ===================== CHƯƠNG 3 =====================
    {
      title: 'Part 4 – Bài nói dài & câu hỏi suy luận',
      lessons: [
        {
          title: 'Part 4: Tin nhắn thoại và thông báo – nắm mục đích trong 2 câu đầu',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 22,
          summary:
            'Tin nhắn thoại và thông báo luôn có cấu trúc: giới thiệu, mục đích, chi tiết, yêu cầu. Học cách bắt mục đích ngay từ đầu và nhận ra thông tin bị thay đổi.',
          knowledge: L(
            '# Kỹ năng',
            'Mục đích nằm ở 2–3 câu đầu | Người gọi giới thiệu tên, công ty rồi nói lý do: returning your call about..., I\'m calling to... Câu hỏi "Why is the speaker calling?" gần như luôn được trả lời ở đây. | Sau đó tập trung vào chi tiết cho câu 2 và 3. | "returning your call about the furniture order... out of stock" → report an unavailable item',
            'Nhận diện thay đổi lịch | Thông báo hay có chữ: instead, rather than, now, has been moved, in her place. Ghi lại giá trị MỚI, vì câu hỏi luôn hỏi theo thông tin mới. | Giá trị cũ được nhắc trước chính là bẫy. | "will now speak at three... in Hall B rather than the main auditorium"',
            'Yêu cầu cuối bài | Câu cuối thường là yêu cầu kèm hạn: I\'ll need your confirmation by..., please call me at... → câu hỏi "What is the listener asked to do / Why by Wednesday?". | Nghe kỹ mệnh đề "so (that)..." giải thích lý do. | "by Wednesday so our team can keep the original installation date"',
            '# Từ vựng',
            'out of stock | /aʊt əv stɒk/ | adj | hết hàng | The chairs are out of stock until May.',
            'ergonomic | /ˌɜːɡəˈnɒmɪk/ | adj | thiết kế công thái học | We ordered ergonomic chairs for the staff.',
            'inconvenience | /ˌɪnkənˈviːniəns/ | n | sự bất tiện | We apologize for the inconvenience.',
            'keynote | /ˈkiːnəʊt/ | n | bài phát biểu chính | The keynote has been moved to 3 p.m.',
            'weather permitting | /ˈweðə pəˈmɪtɪŋ/ | adv | nếu thời tiết cho phép | Lunch is outdoors, weather permitting.',
            'comparable | /ˈkɒmpərəbl/ | adj | tương đương | We can offer a comparable model.'
          ),
          prompt: P4,
          itemType: 'listening',
          items: [
            lq(T3A, 'Why is the speaker calling?', ['To report that an item is unavailable', 'To confirm a delivery address', 'To request payment for an order', 'To arrange a job interview'], 'Ngay đầu tin nhắn: ghế đã chọn "out of stock until the end of next month" → báo hàng không có sẵn.'),
            lq(T3A, 'What does the speaker offer?', ['A comparable product at no extra cost', 'A full refund', 'Free installation', 'A discount on future orders'], 'Mẫu tương tự, thường đắt hơn 5% nhưng bán "at the original price" → không tốn thêm tiền.'),
            lq(T3A, 'Why must the listener reply by Wednesday?', ['So that the installation can stay on schedule', 'Because a sale ends that day', 'Because the speaker will be on vacation', 'So that the warehouse can restock'], '"by Wednesday so our delivery team can keep the original installation date".'),
            lq(T3B, 'What is the main purpose of the announcement?', ['To inform attendees of schedule changes', 'To introduce a new mobile app', 'To welcome first-time participants', 'To promote a freight company'], 'Thông báo đổi giờ, đổi phòng, đổi diễn giả → thay đổi lịch trình. App chỉ là một chi tiết phụ.'),
            lq(T3B, 'What will happen at three o\'clock?', ['Dr. Mori will give her talk', 'Lunch will be served', 'Carlos Medina will speak in Hall B', 'The forum will close'], '"She will now speak at three o\'clock this afternoon... in Hall B". Carlos Medina thay thế buổi sáng – bẫy ghép nhầm Hall B.'),
            lq(T3B, 'How can listeners get the slides?', ['By using a code on their badges', 'By asking at the registration desk', 'By e-mailing the organizers', 'By going to the terrace'], '"uploaded to the forum app, which you can access with the code printed on the back of your badge".'),
          ],
        },
        {
          title: 'Part 4: Câu hỏi ý định người nói trong bài nói dài',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 22,
          summary:
            'Trong bài nói một người, câu trích dẫn thường là câu hỏi tu từ hoặc lời nhấn mạnh. Học cách nhận ra giọng điệu (mỉa nhẹ, nghi ngờ, trấn an) và liên hệ với ý chính của bài.',
          knowledge: L(
            '# Kỹ năng',
            'Câu hỏi tu từ trong bài nói | Khi người nói tự hỏi (The city\'s response? Will that be enough?), họ thường bày tỏ nghi ngờ hoặc dẫn sang ý tiếp theo, không chờ trả lời. | Đáp án thường là "suggest it may not be sufficient" hoặc "introduce a topic". | "Will that be enough? We\'ll find out on Saturday." → nghi ngờ giải pháp.',
            'Câu nhấn mạnh hàm ý "lẽ ra phải dễ" | "It\'s right there at the top", "It\'s all in the manual" ngụ ý thông tin dễ tìm, người khác lẽ ra đã thấy. | Nghe tiếp chữ Still / But để biết người nói vẫn sẽ có hành động khác. | It\'s right there at the top. Still, I\'ve asked the web team...',
            'Xác định người nghe từ cách xưng hô | our team received calls, each of you send customers a link → người nghe là nhân viên chăm sóc khách hàng. Gom các chi tiết nghề nghiệp để trả lời "Who most likely are the listeners?". | Đừng chọn theo một từ đơn lẻ (web team). | "send customers a direct link" → customer service staff',
            '# Từ vựng',
            'routing software | /ˈruːtɪŋ ˈsɒftweə/ | n | phần mềm phân luồng cuộc gọi | The routing software cut wait times.',
            'confirmation | /ˌkɒnfəˈmeɪʃn/ | n | sự xác nhận | Check your confirmation e-mail.',
            'vendor | /ˈvendə/ | n | người bán hàng, gian hàng | More than eighty vendors will take part.',
            'district | /ˈdɪstrɪkt/ | n | khu, quận | The warehouse district has been empty for years.',
            'raise concerns | /reɪz kənˈsɜːnz/ | v | bày tỏ lo ngại | Residents raised concerns about parking.',
            'in the meantime | /ɪn ðə ˈmiːntaɪm/ | adv | trong khi chờ đợi | In the meantime, please use the old form.'
          ),
          prompt: P4,
          itemType: 'listening',
          items: [
            lq(T3C, 'Who most likely are the listeners?', ['Customer service staff', 'Web developers', 'Delivery drivers', 'Software salespeople'], 'Team nhận cuộc gọi, có thời gian chờ, được yêu cầu gửi link cho khách → nhân viên chăm sóc khách hàng. "web team" là bộ phận khác.'),
            lq(T3C, 'What does the speaker imply when she says, "It\'s right there at the top"?', ['The information should be easy to find', 'The e-mail must be redesigned immediately', 'Customers rarely open their e-mails', 'The tracking numbers are often wrong'], 'Mã vận đơn nằm ngay đầu e-mail → lẽ ra khách dễ thấy. Chữ "Still" phía sau cho thấy dù vậy vẫn cần thêm giải pháp.'),
            lq(T3C, 'What are the listeners asked to do?', ['Send customers a link to a web page', 'Update the routing software', 'Redesign the confirmation e-mail', 'Shorten their phone calls'], '"I\'d like each of you to send customers a direct link to the tracking page".'),
            lq(T3D, 'What is mainly being reported?', ['The opening of a market', 'The closure of a shipping company', 'A new traffic regulation', 'A farming competition'], '"The big story today is the new Riverside Market, which officially welcomes shoppers this Saturday". Công ty vận tải rời đi từ 10 năm trước – chi tiết nền.'),
            lq(T3D, 'Why does the speaker say, "Will that be enough?"', ['To suggest the solution may not solve the problem', 'To ask listeners to call the station', 'To criticize the market\'s vendors', 'To signal the end of the program'], 'Sau khi nêu hai tuyến xe buýt mới để giải quyết lo ngại giao thông, người nói tự hỏi → bày tỏ nghi ngờ, "we\'ll find out on Saturday".'),
            lq(T3D, 'What will listeners hear next?', ['A weather report', 'An interview with a founder', 'A traffic update', 'An advertisement'], '"Later in the program, I\'ll be speaking with Julia Brennan... But first, a look at this week\'s weather." → nghe thời tiết trước. Phỏng vấn là bẫy "later".'),
          ],
        },
        {
          title: 'Part 4: Bài nói kèm biểu đồ – lịch trình, số liệu theo quý',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 22,
          summary:
            'Câu biểu đồ Part 4 thường dùng lịch trình, bảng số liệu hoặc sơ đồ. Luyện mô tả xu hướng (dropped, recovered, best quarter) và nối thông tin bị thay đổi với bảng in sẵn.',
          knowledge: L(
            '# Kỹ năng',
            'Đọc xu hướng trước khi nghe | Với bảng số liệu, nhìn nhanh: quý nào cao nhất, thấp nhất, tăng hay giảm. Audio sẽ mô tả bằng từ xu hướng thay vì đọc số. | Câu hỏi thường hỏi quý ứng với một sự kiện. | "sales dropped noticeably in the following quarter" → quý thấp nhất sau Q1 = Q2.',
            'Lịch trình bị thay đổi | Với lịch trình, đánh dấu mục bị huỷ / đổi khi nghe (closed, skip, instead) rồi đọc cột còn lại của dòng đó. | Câu hỏi thường hỏi giờ hoặc địa điểm của mục bị thay đổi. | Clock Tower bị bỏ → 10:30',
            'Phân biệt người thực hiện | Trong bài nói hướng dẫn, "I\'m happy to..." là việc của người nói; "our driver can..." là việc của người khác. Câu "What does the speaker offer?" chỉ hỏi việc của người nói. | Bẫy gán nhầm người rất phổ biến ở Part 4. | "I\'m happy to recommend one" ≠ "our driver can take a photo"',
            '# Từ vựng',
            'maintenance | /ˈmeɪntənəns/ | n | bảo trì | The tower is closed for maintenance.',
            'souvenir | /ˌsuːvəˈnɪə/ | n | quà lưu niệm | You can buy souvenirs at the museum.',
            'noticeably | /ˈnəʊtɪsəbli/ | adv | đáng kể, rõ rệt | Sales dropped noticeably in spring.',
            'recover | /rɪˈkʌvə/ | v | phục hồi | Demand recovered strongly in the third quarter.',
            'account for | /əˈkaʊnt fɔː/ | v | chiếm (tỷ lệ) | The new model accounts for half of revenue.',
            'target | /ˈtɑːɡɪt/ | n | chỉ tiêu | We will set this year\'s targets next week.'
          ),
          prompt: P4,
          itemType: 'listening',
          items: [
            lq(T3E, 'Look at the graphic. What time was the canceled stop originally scheduled for?', ['10:30', '9:30', '11:30', '1:00'], 'Điểm bị bỏ là Clock Tower ("closed this morning for maintenance, so we\'ll skip that stop") → theo bảng là 10:30. 11:30 là Riverside Gardens, nơi được thêm thời gian.', G3E),
            lq(T3E, 'What does the speaker say about lunch?', ['Participants must pay for it themselves', 'It will be served on the bus', 'It is included in the tour price', 'It will take place at the Glass Museum'], '"Lunch is not included in the tour price" → khách tự trả.', G3E),
            lq(T3E, 'What does the speaker offer to do?', ['Suggest a café', 'Take a group photo', 'Extend the tour', 'Hand out new brochures'], '"I\'m happy to recommend one" (một quán cà phê). Chụp ảnh nhóm là việc của tài xế – bẫy gán nhầm người.', G3E),
            lq(T3F, 'Look at the graphic. In which quarter did the company have supply problems?', ['Q2', 'Q1', 'Q3', 'Q4'], '"we started the year reasonably well, but sales dropped noticeably in the following quarter. That was the period when our main supplier had production problems" → quý sau Q1 = Q2 (3,100).', G3F),
            lq(T3F, 'What does the speaker say about the waterproof model?', ['It generates nearly half of the revenue', 'It was delayed by the supplier', 'It will be discontinued', 'It sells best to office workers'], '"that model now accounts for nearly half of our revenue" – account for = chiếm.', G3F),
            lq(T3F, 'What are the regional managers asked to do?', ['Submit a promotion plan', 'Visit the main supplier', 'Reduce their budgets', 'Attend a product launch'], '"I\'d like each regional manager to submit a promotion plan by the end of next week".', G3F),
          ],
        },
        {
          title: 'Part 4: Suy luận người nghe, bối cảnh và quảng cáo',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 20,
          summary:
            'Câu "Who most likely are the listeners?" và "Who is the advertisement intended for?" cần gom nhiều manh mối. Luyện đọc tín hiệu nghề nghiệp, lợi ích sản phẩm và điều kiện khuyến mãi.',
          knowledge: L(
            '# Kỹ năng',
            'Gom manh mối nghề nghiệp | Đừng dựa vào một từ; gom 2–3 chi tiết: hairnets + shadowing inspectors + first week → nhân viên mới bộ phận kiểm định. | Câu hỏi người nghe / người nói luôn có phương án "cùng chủ đề nhưng sai vai". | "As new members of our quality assurance team" → new employees',
            'Quảng cáo: vấn đề → giải pháp → lợi ích → khuyến mãi | Câu mở đầu dạng câu hỏi nêu đối tượng khách hàng (Is your small business...?). Lợi ích nằm giữa bài; điều kiện ưu đãi (before June 30) nằm cuối bài. | Đọc trước câu hỏi để biết chờ phần nào. | "new customers who sign up before June thirtieth" → by signing up before a deadline',
            'Phân biệt "mentioned" và "not mentioned" | Với "What is mentioned as an advantage", đối chiếu từng phương án với audio; phương án nghe hợp lý nhưng không được nói là bẫy. | Ghi nhanh từ khoá lợi ích khi nghe: no setup fee, cancel anytime, 24/7 support. | "we don\'t charge setup fees" → There is no setup fee.',
            '# Từ vựng',
            'shadow | /ˈʃædəʊ/ | v | đi theo học việc | New staff shadow experienced inspectors.',
            'consistency | /kənˈsɪstənsi/ | n | độ đặc, độ đồng nhất | Check the consistency of the dough.',
            'payroll | /ˈpeɪrəʊl/ | n | bảng lương, việc trả lương | PayStream automates payroll.',
            'deduction | /dɪˈdʌkʃn/ | n | khoản khấu trừ | Tax deductions are calculated automatically.',
            'around the clock | /əˈraʊnd ðə klɒk/ | adv | suốt ngày đêm | Support is available around the clock.',
            'lock into | /lɒk ˈɪntuː/ | v | ràng buộc vào | We don\'t lock you into long contracts.'
          ),
          prompt: P4,
          itemType: 'listening',
          items: [
            lq(T3G, 'Who most likely are the listeners?', ['New employees', 'Bakery customers', 'Food critics', 'Equipment suppliers'], '"As new members of our quality assurance team, you\'ll spend most of your first week shadowing..." → nhân viên mới.'),
            lq(T3G, 'What does the speaker warn the listeners about?', ['The heat in one area', 'Slippery floors', 'Loud machinery', 'A shortage of tablets'], '"it gets quite warm near the ovens" → nhiệt độ cao ở khu lò. Các phương án khác không được nhắc.'),
            lq(T3G, 'What will happen after the tour?', ['A reporting system will be explained', 'The listeners will bake bread', 'Lunch will be served', 'The inspectors will be evaluated'], '"After the tour... Mr. Okafor will explain the digital reporting system".'),
            lq(T3H, 'Who is the advertisement most likely intended for?', ['Small business owners', 'Tax inspectors', 'Software engineers', 'Job seekers'], 'Câu mở đầu: "Is your small business still handling payroll on spreadsheets?" → chủ doanh nghiệp nhỏ.'),
            lq(T3H, 'What is mentioned as an advantage of PayStream?', ['There is no setup fee', 'It includes free accounting advice', 'It works without an internet connection', 'It offers in-person training'], '"we don\'t charge setup fees or lock you into long contracts". Các phương án khác không có trong bài.'),
            lq(T3H, 'How can listeners receive a special offer?', ['By signing up before a deadline', 'By referring a friend', 'By watching a demonstration', 'By signing a long-term contract'], '"new customers who sign up before June thirtieth will receive their first three months free". Xem demo chỉ là gợi ý thêm.'),
          ],
        },
        {
          title: 'Kiểm tra chương 3: Part 4 nâng cao',
          type: 'QUIZ',
          skill: 'LISTENING',
          durationMin: 20,
          summary: 'Bốn bài nói (tin nhắn thoại, hướng dẫn kèm sơ đồ tầng, bản tin, hội thảo), 12 câu hỏi gồm ý định người nói, biểu đồ và suy luận.',
          prompt: P4,
          itemType: 'listening',
          items: [
            lq(T3Q1, 'What is the message mainly about?', ['Scheduling a painting job', 'Hiring a new contractor', 'Moving to a new office', 'Preparing an investment report'], '"following up on your request to repaint the reception area this weekend" → sắp lịch sơn.'),
            lq(T3Q1, 'What does the speaker imply when he says, "And you\'re hosting the investor delegation first thing Monday morning, right?"', ['The room might not be ready in time', 'He would like to attend the meeting', 'The investors want to arrive early', 'The meeting should be moved to Saturday'], 'Sơn cần 48 giờ để khô; nếu sơn thứ Bảy thì sáng thứ Hai có thể chưa kê lại đồ → phòng có thể chưa sẵn sàng. Câu sau "think about whether the timing is ideal" xác nhận.'),
            lq(T3Q1, 'What disadvantage of the alternative does the speaker mention?', ['A higher cost', 'More noise', 'A longer drying time', 'Fewer color choices'], '"That would cost a bit more because of the overtime".'),
            lq(T3Q2, 'Look at the graphic. Where will the listeners go at ten o\'clock?', ['The fourth floor', 'The second floor', 'The third floor', 'The first floor'], '"At ten o\'clock, we\'ll head up to the training center" → Training Center ở 4F.', G3Q2),
            lq(T3Q2, 'What problem does the speaker mention?', ['Some elevators are not working', 'Some laptops have not arrived', 'The café is closed', 'The renovation has been delayed'], '"the elevators on the east side are out of service this week".', G3Q2),
            lq(T3Q2, 'Look at the graphic. Where should the listeners drop off their contracts?', ['On the second floor', 'On the first floor', 'On the third floor', 'On the fourth floor'], 'Rosa thuộc Human Resources và yêu cầu nộp hợp đồng "by my office" → phòng HR ở 2F. Tầng 3 là nơi nhóm claims gặp quản lý – bẫy.', G3Q2),
            lq(T3Q3, 'What did Vantor announce?', ['Plans to open a research facility', 'The appointment of a new chief executive', 'A merger with a rival company', 'The relocation of its headquarters'], '"it will open a research center in the city\'s technology park". Chuyển trụ sở là việc của công ty đối thủ.'),
            lq(T3Q3, 'According to the speaker, why did Vantor choose the city?', ['It has strong universities', 'It has low office rents', 'It has many factory workers', 'It has a central location'], '"because of its strong universities and its growing number of tech startups". Giá thuê cao là lý do đối thủ rời đi – bẫy ngược nghĩa.'),
            lq(T3Q3, 'What will happen next Tuesday?', ['A public meeting will be held', 'A research center will open', 'Property taxes will rise', 'Vantor will start hiring engineers'], '"The council will discuss the agreement at a public meeting next Tuesday."'),
            lq(T3Q4, 'What is the topic of the workshop?', ['Presenting financial information clearly', 'Filing quarterly tax returns', 'Using new spreadsheet software', 'Recruiting finance executives'], '"workshop on presenting financial data... turn complicated spreadsheets into clear, simple charts".'),
            lq(T3Q4, 'Why does the speaker say, "Believe me, I did the same for years"?', ['To show she understands the listeners\' habit', 'To explain why she left her previous job', 'To recommend putting more numbers on slides', 'To introduce her own research'], 'Ngay trước đó: "many of you are used to putting every number on your slides" → cô thừa nhận từng làm vậy để đồng cảm trước khi khuyên thay đổi.'),
            lq(T3Q4, 'What will the listeners do next?', ['Receive a sample document', 'Watch a short video', 'Take a break', 'Present their own reports'], '"In a moment, I\'ll hand out a sample quarterly report" → nhận tài liệu mẫu, sau đó mới làm theo cặp.'),
          ],
        },
      ],
    },
    // ===================== CHƯƠNG 4 =====================
    {
      title: 'Part 5 – Từ vựng & ngữ pháp nâng cao',
      lessons: [
        {
          title: 'Part 5: Từ loại trong câu dài – xác định chỗ trống cần gì',
          type: 'VIDEO',
          skill: 'GRAMMAR',
          durationMin: 18,
          summary:
            'Câu Part 5 ở mức 750+ dài và có nhiều cụm bổ nghĩa, khiến khó nhận ra chỗ trống cần danh, tính hay trạng từ. Học cách bóc câu về khung S–V–O trong 5 giây.',
          knowledge: L(
            '# Kỹ năng',
            'Bóc câu về khung S – V – O | Gạch bỏ cụm giới từ, mệnh đề phụ, cụm phân từ; chỉ giữ chủ ngữ, động từ chính và chỗ trống. Vị trí còn lại sẽ lộ ra từ loại cần điền. | Làm câu từ loại trong tối đa 15 giây. | Despite rising costs, the company has remained _____ profitable → has remained _____ profitable → trạng từ bổ nghĩa tính từ.',
            'Nhìn hai bên chỗ trống | Trước là mạo từ / tính từ sở hữu / giới từ → danh từ; trước danh từ → tính từ; giữa trợ động từ và động từ hoặc trước tính từ → trạng từ. | Nếu đứng sau "more / far more" và động từ thường → trạng từ. | track expenses far more _____ than → efficiently',
            'Danh từ chỉ người hay vật | Hai danh từ cùng gốc (applicant / application) phải xét nghĩa với động từ: người thì apply, giấy tờ thì be submitted. | Bẫy thường gặp ở câu 750+. | All applications should be submitted.',
            '# Ngữ pháp',
            'Trạng từ bổ nghĩa tính từ | be / remain / become + adv + adj | Trạng từ đứng trước tính từ để chỉ mức độ, tần suất. | The firm has remained consistently profitable.',
            'Danh từ sau "level of / degree of" | a high level of + N (không đếm được) | Các cụm định lượng luôn đi với danh từ. | a high level of proficiency',
            '# Từ vựng',
            'proficiency | /prəˈfɪʃnsi/ | n | sự thành thạo | Proficiency in Japanese is required.',
            'consistently | /kənˈsɪstəntli/ | adv | một cách ổn định, đều đặn | Our sales have grown consistently.',
            'merger | /ˈmɜːdʒə/ | n | sự sáp nhập | The merger was completed in May.',
            'skillful | /ˈskɪlfl/ | adj | khéo léo, có kỹ năng | Her skillful negotiation saved the deal.',
            'applicable | /əˈplɪkəbl/ | adj | có thể áp dụng | The discount is applicable to all items.'
          ),
          prompt: P5,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'The new software allows employees to track project expenses far more _____ than the previous system did.',
              options: ['efficiently', 'efficient', 'efficiency', 'efficiencies'],
              explain: 'Bổ nghĩa cho động từ "track" trong cấu trúc so sánh "more ... than" → trạng từ efficiently. "efficient" là tính từ, không bổ nghĩa động từ; hai phương án còn lại là danh từ.',
            },
            {
              text: 'Ms. Alvarez was praised for her _____ handling of the merger negotiations.',
              options: ['skillful', 'skillfully', 'skill', 'skills'],
              explain: 'Giữa tính từ sở hữu "her" và danh từ "handling" cần tính từ → skillful. Trạng từ không đứng trước danh từ; "skill handling" không phải cụm danh từ ghép tự nhiên.',
            },
            {
              text: 'Applicants must demonstrate a high level of _____ in at least two foreign languages.',
              options: ['proficiency', 'proficient', 'proficiently', 'more proficient'],
              explain: 'Sau giới từ "of" cần danh từ → proficiency. Các phương án còn lại là tính từ, trạng từ và dạng so sánh của tính từ.',
            },
            {
              text: 'Despite rising material costs, the company has remained _____ profitable over the past five years.',
              options: ['consistently', 'consistent', 'consistency', 'consist'],
              explain: 'Đứng trước tính từ "profitable" để bổ nghĩa mức độ / tần suất → trạng từ consistently. "remained consistent profitable" sai vì hai tính từ đứng liền không có liên từ.',
            },
            {
              text: 'All _____ for the regional manager position should be submitted to Human Resources by May 3.',
              options: ['applications', 'applicants', 'apply', 'applicable'],
              explain: 'Chủ ngữ của "should be submitted" phải là vật được nộp → applications (đơn ứng tuyển). "applicants" là người, không thể "be submitted"; apply là động từ; applicable là tính từ.',
            },
          ],
          bank: [{ source: 'P5', tags: ['grammar-tu-loai-word-form'], count: 2 }],
        },
        {
          title: 'Part 5: Rút gọn mệnh đề quan hệ, cụm phân từ và đảo ngữ',
          type: 'VIDEO',
          skill: 'GRAMMAR',
          durationMin: 20,
          summary:
            'Ba cấu trúc phân loại thí sinh 750+: rút gọn mệnh đề quan hệ (V-ing / V3), cụm phân từ hoàn thành "Having + V3" và đảo ngữ sau Only / Rarely / Not until.',
          knowledge: L(
            '# Kỹ năng',
            'Kiểm tra động từ chính trước | Nếu câu đã có động từ chính chia thì, chỗ trống sau danh từ chỉ có thể là V-ing (chủ động) hoặc V3 (bị động) hoặc mệnh đề quan hệ đầy đủ. Loại ngay động từ chia thì. | Đếm động từ chia thì: mỗi mệnh đề chỉ một. | Employees _____ to attend must register → động từ chính là "must register" → wishing.',
            'Chủ động hay bị động | Hỏi: danh từ tự làm hành động (V-ing) hay bị tác động (V3)? Báo cáo "được phát hành" → released; nhân viên "muốn" → wishing. | Có "by + tác nhân" phía sau thường là dấu hiệu V3. | The report, released last week by the committee, ...',
            'Đảo ngữ sau trạng ngữ phủ định / Only | Only after / Only when / Rarely / Not until đứng đầu câu → mệnh đề chính đảo trợ động từ lên trước chủ ngữ. | Chọn phương án có trợ động từ đứng trước chủ ngữ. | Only after the inspection will the building be opened.',
            '# Ngữ pháp',
            'Rút gọn mệnh đề quan hệ | N + V-ing (chủ động) / N + V3 (bị động) | who wish → wishing; which was released → released | Visitors arriving after 9 p.m. should use the side door.',
            'Phân từ hoàn thành | Having + V3, S + V | Hành động xảy ra trước hành động chính, cùng chủ ngữ. | Having reviewed the figures, the auditor found errors.',
            'Đảo ngữ | Only after + clause + trợ động từ + S + V | Rarely / Seldom + has / does + S + V | Rarely has the company received such praise.',
            '# Từ vựng',
            'discrepancy | /dɪˈskrepənsi/ | n | sự sai lệch | The auditor noticed several discrepancies.',
            'inspection | /ɪnˈspekʃn/ | n | cuộc kiểm tra | The final inspection is on Friday.',
            'bid | /bɪd/ | n | hồ sơ dự thầu, giá thầu | Three firms submitted bids for the project.',
            'contractor | /kənˈtræktə/ | n | nhà thầu | The contractor will begin work in March.',
            'auditor | /ˈɔːdɪtə/ | n | kiểm toán viên | An external auditor reviewed the accounts.'
          ),
          prompt: P5,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'Employees _____ to attend the leadership seminar must register through the intranet by Friday.',
              options: ['wishing', 'wish', 'wished', 'to wish'],
              explain: 'Câu đã có động từ chính "must register" → chỗ trống là mệnh đề quan hệ rút gọn chủ động (who wish → wishing). "wish" tạo hai động từ chính; "wished" mang nghĩa bị động; "to wish" không hợp nghĩa.',
            },
            {
              text: 'The report, _____ last week by the finance committee, recommends reducing travel expenses.',
              options: ['released', 'releasing', 'which released', 'was released'],
              explain: 'Báo cáo "được" ủy ban phát hành (có "by the finance committee") → bị động rút gọn: released. "which released" thiếu bị động; "was released" tạo thêm động từ chính.',
            },
            {
              text: 'Only after the final safety inspection _____ the building be opened to the public.',
              options: ['will', 'it will', 'has', 'is'],
              explain: '"Only after + mệnh đề" đứng đầu câu → đảo ngữ: trợ động từ + chủ ngữ + V nguyên mẫu: will the building be opened. "has / is" không đi với "be opened" ở dạng này; "it will" không đảo và thừa chủ ngữ.',
            },
            {
              text: 'The contractor _____ bid was accepted will begin work on the new bridge in March.',
              options: ['whose', 'who', 'which', 'whom'],
              explain: 'Sau chỗ trống là danh từ "bid" (hồ sơ thầu của nhà thầu) → đại từ quan hệ sở hữu whose. who / whom / which không đứng trước danh từ để chỉ sở hữu.',
            },
            {
              text: '_____ the quarterly figures carefully, the auditor noticed several discrepancies in the travel accounts.',
              options: ['Having reviewed', 'Reviewed', 'Being reviewed', 'To have been reviewed'],
              explain: 'Chủ ngữ "the auditor" tự xem xét số liệu (chủ động) và việc xem xét xảy ra trước khi phát hiện sai lệch → Having reviewed. "Reviewed" và "Being reviewed" mang nghĩa bị động, sai với chủ ngữ.',
            },
          ],
          bank: [{ source: 'P5', tags: ['grammar-participle-phrases', 'grammar-menh-de-quan-he'], count: 2 }],
        },
        {
          title: 'Part 5: Câu giả định, điều kiện đảo và liên từ dễ nhầm',
          type: 'VIDEO',
          skill: 'GRAMMAR',
          durationMin: 20,
          summary:
            'Học câu giả định sau request / recommend / essential, điều kiện đảo "Had + S + V3" và "Should + S + V", cùng cách phân biệt although / despite / unless / because of theo cấu trúc phía sau.',
          knowledge: L(
            '# Kỹ năng',
            'Liên từ hay giới từ: nhìn phía sau | Sau chỗ trống là mệnh đề (S + V) → liên từ (although, because, unless). Là cụm danh từ → giới từ (despite, because of, in case of). Loại nhóm sai cấu trúc trước, rồi mới xét nghĩa. | Bước lọc cấu trúc giúp loại 2/4 phương án trong 3 giây. | _____ enough participants register → cần liên từ → unless',
            'Nhận diện giả định | Động từ request, recommend, suggest, insist, require hoặc cụm It is essential / vital that → mệnh đề that dùng V nguyên mẫu cho mọi ngôi. | Không chia -s, không dùng will. | The board requested that every manager submit a budget.',
            'Điều kiện đảo không có If | Had + S + V3 (loại 3), Should + S + V (loại 1, lịch sự), Were + S + to V (loại 2). Thấy câu không có If mà bắt đầu bằng Had / Should → điều kiện. | Hay gặp trong thư dịch vụ khách hàng. | Should you have any questions, please call us.',
            '# Ngữ pháp',
            'Câu giả định | S1 + request / recommend + that + S2 + V (nguyên mẫu) | Dạng phủ định: that + S + not + V | We recommend that he not travel alone.',
            'Điều kiện loại 3 đảo | Had + S + V3, S + would / could have + V3 | Diễn tả điều trái với quá khứ. | Had we known, we could have helped.',
            '# Từ vựng',
            'go ahead | /ɡəʊ əˈhed/ | v | vẫn diễn ra, tiến hành | The concert will go ahead despite the rain.',
            'toiletries | /ˈtɔɪlətriz/ | n | đồ dùng vệ sinh cá nhân | Toiletries are provided in every room.',
            'forecast | /ˈfɔːkɑːst/ | n | dự báo | The forecast calls for heavy rain.',
            'postpone | /pəˈspəʊn/ | v | hoãn | The seminar was postponed until May.',
            'promotion | /prəˈməʊʃn/ | n | chương trình khuyến mãi | The store launched a spring promotion.'
          ),
          prompt: P5,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'The board has requested that every department head _____ a revised budget by the end of the month.',
              options: ['submit', 'submits', 'submitted', 'will submit'],
              explain: 'Sau "request that" dùng câu giả định: động từ nguyên mẫu cho mọi ngôi → submit. "submits" là bẫy hoà hợp chủ ngữ số ít.',
            },
            {
              text: 'Had the shipment been sent on time, the store _____ the promotion as planned.',
              options: ['could have launched', 'could launch', 'can launch', 'has launched'],
              explain: '"Had + S + V3" là điều kiện loại 3 đảo (trái với quá khứ) → mệnh đề chính could have + V3.',
            },
            {
              text: '_____ the forecast calls for heavy rain, the outdoor concert will go ahead as scheduled.',
              options: ['Even though', 'Because', 'Despite', 'So that'],
              explain: 'Phía sau là mệnh đề → cần liên từ, loại "Despite" (giới từ). Ý nghĩa tương phản (dự báo mưa nhưng vẫn diễn ra) → Even though. "Because" sai logic; "So that" chỉ mục đích.',
            },
            {
              text: 'Please notify the front desk _____ you require additional towels or toiletries.',
              options: ['should', 'unless', 'whereas', 'so'],
              explain: '"should you require" = "if you require" (điều kiện đảo, rất phổ biến trong thông báo khách sạn). "unless" làm câu phi logic; "whereas" chỉ đối lập; "so" chỉ kết quả.',
            },
            {
              text: 'The seminar will be postponed _____ enough participants register by Thursday.',
              options: ['unless', 'whereas', 'because of', 'in case of'],
              explain: 'Phía sau là mệnh đề → loại "because of / in case of" (cần danh từ). Nghĩa: sẽ hoãn nếu không đủ người đăng ký → unless.',
            },
          ],
          bank: [{ source: 'P5', tags: ['grammar-cau-truc-cau-gia-dinh-subjunctive-mood', 'grammar-thi-qua-khu-hoan-thanh-past-perfect'], count: 2 }],
        },
        {
          title: 'Part 5: Collocation và từ vựng dễ nhầm trong ngữ cảnh kinh doanh',
          type: 'VIDEO',
          skill: 'VOCABULARY',
          durationMin: 18,
          summary:
            'Câu từ vựng 750+ thường có 4 phương án cùng từ loại, nghĩa gần nhau. Học cách dựa vào collocation (conduct an analysis, full refund) và giới từ đi kèm để chọn nhanh.',
          knowledge: L(
            '# Kỹ năng',
            'Dựa vào collocation, không dịch từng từ | Khi 4 phương án cùng từ loại, tìm từ đi kèm chỗ trống (tân ngữ, giới từ, danh từ phía sau) và hỏi: cụm nào người bản ngữ hay dùng? | Học từ vựng theo cụm, không học từ đơn lẻ. | _____ an analysis → conduct; a full _____ → refund',
            'Loại từ trông giống nhau | Bẫy từ có hình thức gần nhau: refund / reward / receipt / revenue; eligible / feasible. Đọc chậm phần đầu và đuôi của từ trước khi chọn. | Mỗi tuần ghi 10 cặp từ dễ nhầm vào sổ. | feasible to implement ≠ eligible for a discount',
            'Kiểm tra giới từ đi kèm | Một số động từ / tính từ bắt buộc có giới từ: comply with, eligible for, responsible for, in charge of. Nếu câu có sẵn giới từ, chọn từ đi được với giới từ đó. | | comply with regulations',
            '# Mẫu câu',
            'Collocation thường gặp | conduct a survey / an analysis; meet a deadline; place an order; a solid reputation | Học thuộc theo cụm. | We conducted a survey of 500 customers.',
            '# Từ vựng',
            'conduct | /kənˈdʌkt/ | v | tiến hành | The team conducted a detailed analysis.',
            'unforeseen | /ˌʌnfɔːˈsiːn/ | adj | không lường trước | The delay was caused by unforeseen problems.',
            'feasible | /ˈfiːzəbl/ | adj | khả thi | The plan is technically feasible.',
            'refund | /ˈriːfʌnd/ | n | tiền hoàn lại | Customers may request a full refund.',
            'reputation | /ˌrepjuˈteɪʃn/ | n | danh tiếng | The firm has a solid reputation.',
            'implement | /ˈɪmplɪment/ | v | triển khai | The policy will be implemented in June.'
          ),
          prompt: P5,
          itemType: 'vocab-context',
          items: [
            {
              text: 'The marketing director asked her team to _____ a comprehensive analysis of competitors\' pricing.',
              options: ['conduct', 'attend', 'accomplish', 'raise'],
              explain: 'Collocation "conduct an analysis" (tiến hành phân tích). "attend" dùng cho sự kiện; "accomplish" đi với mục tiêu, nhiệm vụ; "raise" đi với vấn đề, tiền.',
            },
            {
              text: 'Due to unforeseen circumstances, the product launch has been _____ until further notice.',
              options: ['postponed', 'prolonged', 'expanded', 'preceded'],
              explain: '"postponed until further notice" = hoãn đến khi có thông báo mới. "prolonged" là kéo dài (thời gian đang diễn ra); "expanded" là mở rộng; "preceded" là đi trước.',
            },
            {
              text: 'Ms. Chen\'s proposal was approved because it was both cost-effective and _____ to implement.',
              options: ['feasible', 'eligible', 'reluctant', 'considerate'],
              explain: '"feasible to implement" = khả thi để triển khai. "eligible" đi với "for" (đủ điều kiện); "reluctant" (miễn cưỡng) và "considerate" (chu đáo) dùng cho người.',
            },
            {
              text: 'Customers who are not completely satisfied may return the item for a full _____ within thirty days.',
              options: ['refund', 'reward', 'receipt', 'revenue'],
              explain: '"a full refund" = hoàn tiền toàn bộ. Các từ còn lại có hình thức gần giống (re-) nhưng sai nghĩa: phần thưởng, biên lai, doanh thu.',
            },
            {
              text: 'The engineering firm has a _____ reputation for delivering projects on schedule and within budget.',
              options: ['solid', 'thick', 'heavy', 'dense'],
              explain: '"a solid reputation" = danh tiếng vững chắc. thick / heavy / dense chỉ tính chất vật lý, không đi với reputation.',
            },
          ],
          bank: [{ source: 'P5', tags: ['vocab-toeic'], count: 2 }],
        },
        {
          title: 'Kiểm tra chương 4: Part 5 nâng cao',
          type: 'QUIZ',
          skill: 'GRAMMAR',
          durationMin: 15,
          summary: 'Bài kiểm tra Part 5 gồm từ loại, hoà hợp chủ ngữ, thì tương lai hoàn thành tiếp diễn, phân từ, đảo ngữ, mệnh đề quan hệ và collocation.',
          prompt: P5,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'Neither the regional managers nor the director _____ aware of the pricing error until the audit.',
              options: ['was', 'were', 'have been', 'being'],
              explain: 'Với "neither ... nor", động từ hoà hợp với chủ ngữ gần nhất "the director" (số ít) → was. "were" là bẫy hoà hợp với "managers".',
            },
            {
              text: 'The new branch is expected to become _____ within its first eighteen months of operation.',
              options: ['profitable', 'profitably', 'profit', 'profitability'],
              explain: 'Sau động từ nối "become" cần tính từ → profitable. Trạng từ không đứng sau become; danh từ không phù hợp nghĩa "trở nên có lãi".',
            },
            {
              text: 'By the time the merger is finalized, the two companies _____ for over a year.',
              options: ['will have been negotiating', 'have negotiated', 'negotiated', 'are negotiating'],
              explain: '"By the time + hiện tại đơn" chỉ mốc tương lai, kèm "for over a year" nhấn mạnh quá trình kéo dài → tương lai hoàn thành tiếp diễn.',
            },
            {
              text: 'Tickets for the charity gala are available _____ a first-come, first-served basis.',
              options: ['on', 'in', 'at', 'by'],
              explain: 'Cụm cố định "on a first-come, first-served basis". Tương tự: on a daily basis, on a regular basis.',
            },
            {
              text: '_____ in 1998, Harbor Logistics now operates in more than forty countries.',
              options: ['Founded', 'Founding', 'Having founded', 'To found'],
              explain: 'Công ty "được thành lập" → bị động rút gọn Founded. "Founding / Having founded" mang nghĩa chủ động (công ty tự thành lập ai đó).',
            },
            {
              text: 'The CEO\'s presentation was so _____ that several investors increased their stakes in the firm.',
              options: ['persuasive', 'persuaded', 'persuasion', 'persuasively'],
              explain: 'Sau "so" và động từ "was" cần tính từ mô tả bài thuyết trình → persuasive (có sức thuyết phục). "persuaded" dùng cho người bị thuyết phục.',
            },
            {
              text: 'Rarely _____ such a large order from a single client in its forty-year history.',
              options: ['has the company received', 'the company has received', 'the company received', 'received the company'],
              explain: '"Rarely" đứng đầu câu → đảo ngữ: trợ động từ + chủ ngữ + V3 → has the company received.',
            },
            {
              text: 'Staff members are reminded to _____ with all safety regulations while on the factory floor.',
              options: ['comply', 'obey', 'follow', 'observe'],
              explain: 'Chỉ "comply" đi với giới từ "with". obey / follow / observe đều là ngoại động từ, đi thẳng với tân ngữ (follow the regulations).',
              type: 'vocab-context',
            },
            {
              text: 'The hotel offers a shuttle service to the airport, _____ guests can reserve at the front desk.',
              options: ['which', 'what', 'whose', 'where'],
              explain: 'Mệnh đề quan hệ không xác định thay cho "a shuttle service", làm tân ngữ của "reserve" → which. "where" cần mệnh đề đầy đủ tân ngữ; "what" không dùng sau dấu phẩy thay danh từ.',
            },
            {
              text: 'Ms. Okafor is the most _____ candidate, having managed similar projects in three countries.',
              options: ['qualified', 'qualifying', 'qualification', 'qualify'],
              explain: 'Sau "the most" và trước danh từ "candidate" cần tính từ; "qualified" = đủ năng lực. "qualifying" nghĩa là "để đủ điều kiện" (qualifying round), không mô tả ứng viên.',
            },
            {
              text: 'The committee will announce its decision _____ all the proposals have been evaluated.',
              options: ['once', 'during', 'despite', 'whereas'],
              explain: 'Phía sau là mệnh đề → cần liên từ, loại "during / despite". Nghĩa "ngay khi tất cả đề xuất được đánh giá" → once.',
            },
          ],
          bank: [{ source: 'P5', tags: ['toeic-p5', 'grammar-cau-truc-cau-so-sanh-comparison'], count: 2 }],
        },
      ],
    },
    // ===================== CHƯƠNG 5 =====================
    {
      title: 'Part 6 – Câu chèn & mạch văn',
      lessons: [
        {
          title: 'Part 6: Câu chèn – chọn câu nối được cả trước lẫn sau',
          type: 'READING',
          skill: 'READING',
          durationMin: 20,
          summary:
            'Mỗi đoạn Part 6 có một câu chèn – dạng khó nhất vì cả 4 câu đều đúng ngữ pháp. Học cách kiểm tra từ khoá nối với câu trước, câu sau và loại câu mâu thuẫn nội dung.',
          contentMd:
            '## Ba bước làm câu chèn\n\n1. Đọc câu ngay trước và ngay sau chỗ trống.\n2. Tìm từ nối ý trong phương án: đại từ (this, these, it), từ lặp lại chủ đề, từ nối (also, however).\n3. Loại câu mâu thuẫn với đoạn hoặc lạc chủ đề, dù câu đó nghe hợp lý.',
          knowledge: L(
            '# Kỹ năng',
            'Kiểm tra hai chiều | Câu chèn phải nối được với câu ngay trước (cùng chủ đề, có đại từ hoặc từ lặp lại) và không làm gãy câu ngay sau. Đọc thử cả đoạn với phương án đã chọn. | Không chọn chỉ vì câu "hay". | migrate to a new server → The new server will allow pages to load faster.',
            'Loại câu mâu thuẫn trước | Loại phương án trái với thông tin đã có (đoạn nói nâng cấp sẽ diễn ra nhưng phương án nói đã huỷ). Sau đó loại câu lạc chủ đề (căng tin, bảng chấm công). | Thường còn lại 1–2 phương án sau bước này. | "Unfortunately, the upgrade has been canceled." → mâu thuẫn',
            'Vị trí cuối thư | Chỗ trống ở đầu đoạn cuối của e-mail / thông báo thường là câu cảm ơn, xin lỗi vì bất tiện hoặc lời kêu gọi hành động. | Kiểm tra giọng văn có khớp với thư hay không. | Thank you for your patience while we make these improvements.',
            '# Từ vựng',
            'migrate | /maɪˈɡreɪt/ | v | chuyển (dữ liệu, hệ thống) | We will migrate the database this weekend.',
            'unavailable | /ˌʌnəˈveɪləbl/ | adj | không truy cập được, không sẵn có | The system will be unavailable on Sunday.',
            'consequently | /ˈkɒnsɪkwəntli/ | adv | do đó | Prices rose; consequently, sales fell.',
            'in contrast | /ɪn ˈkɒntrɑːst/ | adv | ngược lại | In contrast, revenue in Europe declined.',
            'extension | /ɪkˈstenʃn/ | n | số máy lẻ | Call the help desk at extension 4410.'
          ),
          prompt: P6,
          itemType: 'toeic-p6',
          items: [
            pi(P6A, 'Blank (1)', ['The new server will allow pages to load considerably faster.', 'Please remember to submit your timesheets by Thursday.', 'The cafeteria will also be closed for renovations.', 'Our website was redesigned last year.'], 'Câu trước nói chuyển dữ liệu sang server mới → câu chèn nói lợi ích của server mới, có từ lặp "new server". Các phương án khác lạc chủ đề (bảng chấm công, căng tin, website năm ngoái).'),
            pi(P6A, 'Blank (2)', ['processed', 'processing', 'to process', 'have processed'], 'Cấu trúc song song sau "will be": "will be stored ... and processed" (bị động). Các dạng còn lại phá vỡ cấu trúc song song.'),
            pi(P6A, 'Blank (3)', ['In addition', 'Otherwise', 'Nevertheless', 'For instance'], 'Câu trước là một lời khuyên (tải báo cáo), câu sau là yêu cầu thêm (lưu file, đăng xuất) → bổ sung ý: In addition. "Nevertheless" chỉ tương phản; "For instance" nêu ví dụ.'),
            pi(P6A, 'Blank (4)', ['Thank you for your patience while we make these improvements.', 'We are pleased to announce the opening of our new branch.', 'Unfortunately, the upgrade has been canceled.', 'Please return your laptops to the IT office immediately.'], 'Đầu đoạn kết của thông báo → câu cảm ơn vì sự kiên nhẫn trong lúc nâng cấp. "upgrade has been canceled" mâu thuẫn với câu sau "after the upgrade".'),
            {
              text: 'The supplier raised its prices by 15 percent last quarter. _____, we have started looking for alternative vendors.',
              options: ['Consequently', 'Nonetheless', 'Likewise', 'For example'],
              explain: 'Tăng giá là nguyên nhân, tìm nhà cung cấp khác là kết quả → Consequently. "Nonetheless" (tuy vậy) sai logic; "Likewise" (tương tự) và "For example" không nối nhân quả.',
              type: 'grammar-gap',
              prompt: P5,
            },
            {
              text: 'Our sales grew steadily in Asia this year. _____, revenue in Europe declined for the third straight quarter.',
              options: ['In contrast', 'As a result', 'Furthermore', 'Therefore'],
              explain: 'Hai vế đối lập (tăng ở châu Á – giảm ở châu Âu) → In contrast. "As a result / Therefore" chỉ kết quả; "Furthermore" bổ sung cùng chiều.',
              type: 'grammar-gap',
              prompt: P5,
            },
          ],
        },
        {
          title: 'Part 6: Từ nối và đại từ quan hệ – giữ mạch logic giữa các câu',
          type: 'READING',
          skill: 'READING',
          durationMin: 20,
          summary:
            'Phân loại từ nối theo chức năng (bổ sung, tương phản, nhân quả, mục đích) và luyện chọn từ nối, đại từ quan hệ dựa vào quan hệ giữa hai câu chứ không chỉ một câu.',
          contentMd:
            '## Bốn nhóm từ nối thường gặp\n\n- Bổ sung: In addition, Moreover, Furthermore\n- Tương phản: However, Nevertheless, In contrast, Even so\n- Nhân quả: Therefore, Consequently, Accordingly, As a result\n- Diễn giải: In other words, That is\n\nLuôn đọc cả câu trước và câu sau chỗ trống trước khi chọn.',
          knowledge: L(
            '# Kỹ năng',
            'Xác định quan hệ giữa hai câu | Tóm tắt câu trước và câu sau bằng 2–3 từ (VD: "ồn" → "làm việc ồn ngoài giờ") rồi hỏi: bổ sung, tương phản, nhân quả hay mục đích? Chỉ sau đó mới nhìn phương án. | Không chọn từ nối khi mới đọc một câu. | noise → loudest work outside office hours → mục đích: To minimize disruption',
            'Đại từ quan hệ sau dấu phẩy | Sau dấu phẩy, thay cho vật dùng which, thay cho người dùng who; không dùng that. Nếu mệnh đề sau thiếu chủ ngữ → which / who; đủ chủ ngữ và tân ngữ, chỉ nơi chốn → where. | | the side entrance on Elm Street, which will remain open',
            'Giới từ chỉ khoảng thời gian | Throughout / During + khoảng thời gian (this period); Since + mốc; Upon + sự kiện. | | Throughout this period, the main entrance will be closed.',
            '# Từ vựng',
            'undergo | /ˌʌndəˈɡəʊ/ | v | trải qua (sửa chữa, thay đổi) | The lobby will undergo a renovation.',
            'disruption | /dɪsˈrʌpʃn/ | n | sự gián đoạn | We will try to minimize disruption.',
            'accordingly | /əˈkɔːdɪŋli/ | adv | theo đó, vì vậy | Feedback was positive; accordingly, the program will expand.',
            'moreover | /mɔːrˈəʊvə/ | adv | hơn nữa | Moreover, applicants need two years of experience.',
            'tenant | /ˈtenənt/ | n | người thuê | All tenants received the notice.'
          ),
          prompt: P6,
          itemType: 'toeic-p6',
          items: [
            pi(P6B, 'Blank (1)', ['Throughout', 'Since', 'Among', 'Upon'], '"Throughout this period" = suốt khoảng thời gian này. "Since" cần mốc thời gian; "Among" dùng cho nhóm đối tượng; "Upon" đi với sự kiện.'),
            pi(P6B, 'Blank (2)', ['which', 'where', 'who', 'it'], 'Mệnh đề sau dấu phẩy thiếu chủ ngữ, thay cho "the side entrance" (vật) → which. "where" cần mệnh đề đủ chủ ngữ; "it" tạo câu ghép thiếu liên từ.'),
            pi(P6B, 'Blank (3)', ['To minimize disruption', 'In other words', 'Even so', 'On the contrary'], 'Câu trước: thi công có thể ồn; câu sau: làm việc ồn ngoài giờ → mục đích giảm ảnh hưởng. "Even so / On the contrary" tạo tương phản sai logic.'),
            pi(P6B, 'Blank (4)', ['We appreciate your cooperation and apologize for any inconvenience.', 'The new lobby furniture was delivered last month.', 'Rent payments are due on the first of each month.', 'The Pine Street entrance will be closed permanently.'], 'Kết thông báo bằng lời cảm ơn và xin lỗi vì bất tiện. "closed permanently" mâu thuẫn (chỉ đóng trong 6 tuần); nội thất đã giao tháng trước không hợp với việc mới bắt đầu sửa.'),
            {
              text: 'The new customer service training program received excellent feedback. _____, it will be offered at all branches next year.',
              options: ['Accordingly', 'Conversely', 'Otherwise', 'Instead'],
              explain: 'Phản hồi tốt → vì vậy mở rộng ra các chi nhánh: Accordingly (nhân quả). "Conversely" ngược lại; "Otherwise" nếu không thì; "Instead" thay vào đó.',
              type: 'grammar-gap',
              prompt: P5,
            },
            {
              text: 'Applicants must hold a valid driver\'s license. _____, they should have at least two years of delivery experience.',
              options: ['Moreover', 'However', 'Hence', 'Otherwise'],
              explain: 'Hai yêu cầu cùng chiều → bổ sung: Moreover. "However" tương phản; "Hence" kết quả; "Otherwise" điều kiện ngược.',
              type: 'grammar-gap',
              prompt: P5,
            },
          ],
        },
        {
          title: 'Part 6: Thì của động từ theo mốc thời gian của cả đoạn',
          type: 'READING',
          skill: 'READING',
          durationMin: 18,
          summary:
            'Câu chia thì Part 6 không thể làm nếu chỉ đọc một câu. Học cách tìm mốc thời gian ở câu khác (yesterday, in the coming year, since) và cách chọn tính từ sau "be".',
          contentMd:
            '## Mẹo chia thì Part 6\n\n- Thông cáo báo chí: sự kiện đã xảy ra (announced yesterday), tác động ở tương lai (will expand).\n- Thư thông báo: lịch sắp tới dùng will / be going to.\n- Mốc "since + quá khứ" đi với hiện tại hoàn thành ở mệnh đề chính.',
          knowledge: L(
            '# Kỹ năng',
            'Tìm mốc thời gian ngoài câu chứa chỗ trống | Đọc lướt cả đoạn tìm yesterday, last month, in the coming year, by the end of the year, ngày tháng của thư. Mốc có thể nằm ở câu trước hoặc sau. | Đây là lý do Part 6 cần đọc cả đoạn. | (1) _____ its acquisition ... yesterday → announced',
            'Phân biệt sự kiện và tác động | Sự kiện đã xong dùng quá khứ; tác động dự kiến dùng tương lai dù nằm ngay sau. | Thông cáo báo chí rất hay kết hợp hai thì. | The deal ... will expand our range in the coming year.',
            'Tính từ sau be / become | Sau be cần tính từ: be complete, be accessible, be available. Danh từ hoặc V-ing chỉ đúng khi nghĩa phù hợp. | | expects the integration to be complete',
            '# Ngữ pháp',
            'Hiện tại hoàn thành với since | Since + mốc quá khứ, S + has / have + V3 | Mệnh đề since dùng quá khứ đơn. | Since the new manager arrived, turnover has fallen.',
            '# Từ vựng',
            'acquisition | /ˌækwɪˈzɪʃn/ | n | thương vụ mua lại | The acquisition was valued at $48 million.',
            'integration | /ˌɪntɪˈɡreɪʃn/ | n | sự hợp nhất | The integration of the two firms will take months.',
            'division | /dɪˈvɪʒn/ | n | bộ phận, khối | She heads the organic division.',
            'turnover | /ˈtɜːnəʊvə/ | n | tỷ lệ nghỉ việc | Employee turnover has fallen by half.',
            'feature | /ˈfiːtʃə/ | v | có, giới thiệu (bài, mục nổi bật) | The issue will feature an interview with the CEO.'
          ),
          prompt: P6,
          itemType: 'toeic-p6',
          items: [
            pi(P6C, 'Blank (1)', ['announced', 'will announce', 'announces', 'is announcing'], 'Có trạng từ "yesterday" ở cuối câu → quá khứ đơn announced.'),
            pi(P6C, 'Blank (2)', ['will expand', 'expanded', 'has expanded', 'was expanding'], '"in the coming year" → tác động trong tương lai: will expand. Thương vụ vừa công bố nên chưa thể "has expanded".'),
            pi(P6C, 'Blank (3)', ['Brightfield\'s snacks are currently sold in about 300 stores in the Northwest.', 'Calder\'s cafeteria menu will change next month.', 'Ms. Rahman has decided to leave the company.', 'The deal was rejected by Calder\'s board.'], 'Câu trích dẫn nói Brightfield sẽ vươn ra toàn quốc → câu chèn bổ sung hiện trạng (chỉ bán ở khu vực Tây Bắc), nối với "regional producer". "leave the company" mâu thuẫn với "will stay on"; "deal was rejected" mâu thuẫn với việc mua lại.'),
            pi(P6C, 'Blank (4)', ['complete', 'completion', 'completely', 'completing'], 'Sau "to be" cần tính từ: be complete (hoàn tất). "completion" là danh từ, "completely" là trạng từ.'),
            {
              text: 'Since the new manager _____ last spring, employee turnover in the call center has fallen by half.',
              options: ['arrived', 'has arrived', 'arrives', 'had arrived'],
              explain: 'Mệnh đề "since" đi với mốc quá khứ "last spring" → quá khứ đơn arrived; mệnh đề chính dùng hiện tại hoàn thành "has fallen".',
              type: 'grammar-gap',
              prompt: P5,
            },
            {
              text: 'Next month\'s issue of the company newsletter _____ an interview with our chief engineer.',
              options: ['will feature', 'featured', 'has featured', 'was featuring'],
              explain: '"Next month\'s issue" → tương lai: will feature. Các phương án còn lại là thì quá khứ hoặc hiện tại hoàn thành.',
              type: 'grammar-gap',
              prompt: P5,
            },
          ],
        },
        {
          title: 'Part 6: Từ vựng theo ngữ cảnh cả đoạn – thư dịch vụ khách hàng',
          type: 'READING',
          skill: 'READING',
          durationMin: 18,
          summary:
            'Câu từ vựng Part 6 cần hiểu tình huống của cả thư. Luyện trên thư báo hết hàng: chọn tính từ đúng trạng thái, danh từ đúng ý định và giới từ đi kèm động từ.',
          contentMd:
            '## Đọc thư dịch vụ khách hàng\n\nCấu trúc quen thuộc: cảm ơn → báo vấn đề → đưa lựa chọn → đề nghị phản hồi → bù đắp (giảm giá, quà). Nắm cấu trúc này giúp đoán câu chèn và từ vựng nhanh hơn.',
          knowledge: L(
            '# Kỹ năng',
            'Dựng tình huống trước khi chọn từ | Hỏi: thư viết cho ai, vấn đề gì, công ty đề xuất gì? Từ cần điền phải khớp tình huống (hết hàng → unavailable, không phải unaffordable). | Đọc lướt toàn thư 20 giây trước khi làm câu 1. | high demand → temporarily unavailable',
            'Câu chèn trước "Alternatively" | "Alternatively" giới thiệu lựa chọn thứ hai, nên câu trước nó phải là lựa chọn thứ nhất. | Áp dụng tương tự cho "Otherwise", "In addition". | (2) _____. Alternatively, we can ship a similar model → If you prefer, we will send your lamp when it arrives.',
            'Từ cùng đuôi khác nghĩa | preference / reference / inference / conference: cùng đuôi -ence, chỉ khác tiền tố. Hãy đọc nghĩa cả cụm "let us know your ___". | | let us know your preference',
            '# Từ vựng',
            'regret | /rɪˈɡret/ | v | lấy làm tiếc | We regret to inform you of a delay.',
            'alternatively | /ɔːlˈtɜːnətɪvli/ | adv | hoặc là, theo cách khác | Alternatively, you may choose a refund.',
            'token | /ˈtəʊkən/ | n | dấu hiệu, biểu hiện (lòng cảm ơn) | As a token of thanks, we added a discount.',
            'warranty | /ˈwɒrənti/ | n | bảo hành | The warranty does not cover misuse.',
            'accessible | /əkˈsesəbl/ | adj | có thể vào, tiếp cận | The new wing is accessible to wheelchair users.'
          ),
          prompt: P6,
          itemType: 'toeic-p6',
          items: [
            pi(P6D, 'Blank (1)', ['unavailable', 'unaffordable', 'unaware', 'unoccupied'], 'Do nhu cầu cao, hàng mới về trong 10 ngày → tạm thời hết hàng: unavailable. "unaffordable" là quá đắt; "unaware" dùng cho người; "unoccupied" cho phòng, chỗ ngồi.'),
            pi(P6D, 'Blank (2)', ['If you prefer, we will send your lamp as soon as it arrives.', 'Our store hours are 9 A.M. to 7 P.M.', 'Your lamp was delivered yesterday.', 'We no longer sell lighting products.'], '"Alternatively" ở câu sau giới thiệu lựa chọn thứ hai → câu chèn là lựa chọn thứ nhất (chờ hàng về). "was delivered yesterday" và "no longer sell" mâu thuẫn nội dung thư.'),
            pi(P6D, 'Blank (3)', ['preference', 'reference', 'inference', 'conference'], 'Khách được đưa hai lựa chọn → "let us know your preference" (lựa chọn ưa thích). Các từ còn lại cùng đuôi -ence nhưng sai nghĩa.'),
            pi(P6D, 'Blank (4)', ['to', 'from', 'of', 'with'], 'Cấu trúc "add something to something": thêm mã giảm giá vào tài khoản → to.'),
            {
              text: 'The museum\'s new wing will be _____ to the public next spring after three years of construction.',
              options: ['accessible', 'admissible', 'acceptable', 'affordable'],
              explain: '"be accessible to the public" = mở cửa cho công chúng vào. "admissible" (được chấp nhận làm bằng chứng), "acceptable" (chấp nhận được), "affordable" (giá phải chăng) không hợp ngữ cảnh khai trương.',
              type: 'vocab-context',
              prompt: P5,
            },
            {
              text: 'Please read the terms carefully, as the warranty does not _____ damage caused by misuse.',
              options: ['cover', 'enclose', 'conceal', 'attach'],
              explain: '"warranty covers damage" = bảo hành chi trả cho hư hỏng. enclose (gửi kèm), conceal (che giấu), attach (đính kèm) sai nghĩa.',
              type: 'vocab-context',
              prompt: P5,
            },
          ],
        },
        {
          title: 'Kiểm tra chương 5: Part 6 nâng cao',
          type: 'QUIZ',
          skill: 'READING',
          durationMin: 15,
          summary: 'Ba đoạn văn Part 6 (bản ghi nhớ, tin tuyển dụng, tin cộng đồng), 12 câu gồm câu chèn, từ nối, thì của động từ và từ loại.',
          prompt: P6,
          itemType: 'toeic-p6',
          items: [
            pi(P6Q1, 'Blank (1)', ['rather', 'other', 'more', 'sooner'], 'Cụm "rather than" = thay vì: nộp qua cổng trực tuyến thay vì mẫu giấy.'),
            pi(P6Q1, 'Blank (2)', ['Blurry or incomplete images will not be accepted.', 'The sales conference will take place in Denver.', 'Paper forms remain the preferred method.', 'Our new office opened in June.'], 'Câu trước nói chụp và tải ảnh biên lai → câu chèn nêu yêu cầu về ảnh. "Paper forms remain the preferred method" mâu thuẫn chính sách mới.'),
            pi(P6Q1, 'Blank (3)', ['Once', 'Unless', 'Although', 'Whereas'], '"Once a claim is approved" = ngay khi được duyệt, tiền sẽ được trả. "Unless" đảo nghĩa; "Although / Whereas" chỉ tương phản.'),
            pi(P6Q1, 'Blank (4)', ['available', 'availably', 'availability', 'avail'], 'Sau "is" cần tính từ → available (có sẵn trên intranet).'),
            pi(P6Q2, 'Blank (1)', ['will lead', 'led', 'has led', 'leading'], 'Ứng viên trúng tuyển chưa nhận việc và vế sau dùng "will be responsible" → tương lai: will lead.'),
            pi(P6Q2, 'Blank (2)', ['In addition', 'For example', 'Instead', 'Even so'], 'Liệt kê thêm trách nhiệm (quản lý đơn hàng, vệ sinh) → In addition. "For example" không đúng vì đây không phải ví dụ của việc thiết kế thực đơn.'),
            pi(P6Q2, 'Blank (3)', ['including', 'included', 'includes', 'include'], '"five years of experience, including two in a supervisory role" – including là giới từ = bao gồm. Các dạng chia động từ tạo câu sai cấu trúc.'),
            pi(P6Q2, 'Blank (4)', ['Knowledge of Mediterranean cuisine is a strong advantage.', 'The restaurant is closed on public holidays for renovations.', 'Our waitstaff received an award last year.', 'Applications are no longer being accepted.'], 'Đoạn đang nêu yêu cầu ứng viên → câu chèn bổ sung một điểm cộng. "no longer being accepted" mâu thuẫn với câu sau "To apply, send...".'),
            pi(P6Q3, 'Blank (1)', ['currently', 'lately', 'shortly', 'eventually'], 'Giờ mở cửa mới so với giờ hiện tại → "than it currently does". "lately" không đi với hiện tại đơn ở vị trí này; "shortly / eventually" chỉ tương lai.'),
            pi(P6Q3, 'Blank (2)', ['to hire', 'hiring', 'hire', 'hired'], 'Động từ "plan" đi với to V: planning to hire.'),
            pi(P6Q3, 'Blank (3)', ['The positions will be advertised on the library\'s website next week.', 'The library was built in 1965.', 'Weekend hours will be reduced to zero.', 'Several residents complained about the new café.'], 'Câu trước nói sẽ tuyển 4 trợ lý → câu chèn nói các vị trí sẽ được đăng tuyển ("The positions" nối với "assistants"). Các phương án khác lạc chủ đề hoặc mâu thuẫn.'),
            pi(P6Q3, 'Blank (4)', ['accessible', 'access', 'accessibly', 'accessibility'], 'Sau "to be" cần tính từ → accessible to everyone.'),
          ],
        },
      ],
    },
    // ===================== CHƯƠNG 6 =====================
    {
      title: 'Part 7 – Đoạn kép, đoạn ba & quản lý thời gian',
      lessons: [
        {
          title: 'Part 7: Đoạn kép – câu hỏi đối chiếu thông tin hai văn bản',
          type: 'READING',
          skill: 'READING',
          durationMin: 25,
          summary:
            'Mỗi bộ đoạn kép có ít nhất một câu cần ghép thông tin từ hai văn bản (giá + giảm giá, lịch + ngày gửi thư). Học cách nhận diện câu hỏi đối chiếu và tìm "cầu nối" giữa hai văn bản.',
          contentMd:
            '## Quy trình đoạn kép\n\n1. Đọc tiêu đề, người gửi – người nhận, ngày của cả hai văn bản (10 giây).\n2. Đọc câu hỏi, đoán câu nào chỉ cần một văn bản, câu nào cần đối chiếu.\n3. Với câu đối chiếu: tìm chi tiết ở văn bản 2 (Lab 1, member) rồi tra sang văn bản 1 (giá, giảm giá).',
          knowledge: L(
            '# Kỹ năng',
            'Nhận diện câu hỏi đối chiếu | Câu có "most likely", "how much will... pay", tên riêng xuất hiện ở cả hai văn bản thường cần ghép thông tin. Trong 5 câu của một bộ đoạn kép, thường có 1–2 câu như vậy. | Đánh dấu câu đối chiếu để làm sau cùng. | How much will Ms. Sato most likely pay? → Lab 1 ($120) + member (20% off) = $96',
            'Tìm cầu nối giữa hai văn bản | Văn bản 2 thường không nhắc lại tên đầy đủ mà dùng chi tiết gián tiếp (the session in Lab 1, that week). Hãy tra ngược sang văn bản 1 để biết đó là gì. | Cầu nối hay là phòng, ngày, mã sản phẩm. | the session in Computer Lab 1 → Advanced Spreadsheets',
            'Câu từ đồng nghĩa | Đọc cả câu chứa từ, thay từng phương án vào và chọn phương án giữ nguyên nghĩa câu. Không chọn nghĩa phổ biến nhất của từ. | Nghĩa trong ngữ cảnh mới là đáp án. | switched to a new system → changed',
            '# Từ vựng',
            'pivot table | /ˈpɪvət ˈteɪbl/ | n | bảng tổng hợp (Excel) | She built a pivot table to summarize sales.',
            'assume | /əˈsjuːm/ | v | cho rằng | I assume the discount applies to members.',
            'switch | /swɪtʃ/ | v | chuyển sang | The company switched to a new supplier.',
            'apply | /əˈplaɪ/ | v | được áp dụng | The discount applies to all sessions.',
            'flat fee | /flæt fiː/ | n | phí cố định | Next-day delivery costs a flat fee of $15.',
            'adjust | /əˈdʒʌst/ | v | điều chỉnh | Please adjust the invoice accordingly.'
          ),
          prompt: P7,
          itemType: 'reading',
          items: [
            pi(P7A, 'What is the main purpose of the e-mail?', ['To sign up for one session and ask about another', 'To cancel a registration', 'To request a refund', 'To complain about a fee'], 'Cô đăng ký buổi ở Computer Lab 1 và hỏi buổi Public Speaking có mở lại vào mùa hè không.'),
            pi(P7A, 'How much will Ms. Sato most likely pay for the session she registers for?', ['$96', '$120', '$90', '$72'], 'Câu đối chiếu: Lab 1 là Advanced Spreadsheets ($120, văn bản 1); cô là hội viên → giảm 20% → $96. $72 là bẫy tính giảm từ $90.'),
            pi(P7A, 'Why will Ms. Sato miss the Public Speaking session?', ['She will be on a business trip', 'The session is already full', 'She is not a member of the association', 'Registration for it has closed'], '"I will be in Osaka for a client meeting that week" → đi công tác.'),
            pi(P7A, 'What is suggested about Ms. Sato\'s company?', ['It has recently changed its accounting software', 'It is located in Osaka', 'It sponsors the business center', 'It is hiring new staff'], '"My company recently switched to a new accounting system". Osaka chỉ là nơi gặp khách hàng.'),
            pi(P7A, 'In the e-mail, the word "switched" in paragraph 1 is closest in meaning to', ['changed', 'turned', 'traded', 'pressed'], '"switched to a new accounting system" = chuyển sang hệ thống mới → changed. "turned / pressed" là nghĩa bật công tắc; "traded" là trao đổi hàng hoá.'),
          ],
          bank: [{ source: 'P7', passages: 1, kind: 'business' }],
        },
        {
          title: 'Part 7: Đoạn ba – sơ đồ tìm thông tin xuyên ba văn bản',
          type: 'READING',
          skill: 'READING',
          durationMin: 25,
          summary:
            'Bộ đoạn ba (quảng cáo – đơn hàng – e-mail) có 5 câu, trong đó 1–2 câu cần ghép ba văn bản. Học cách lập sơ đồ nhanh: ai, ngày nào, số tiền bao nhiêu, điều kiện gì.',
          contentMd:
            '## Sơ đồ đoạn ba\n\n- Văn bản 1 thường là quy định / quảng cáo (điều kiện, giá).\n- Văn bản 2 là dữ liệu cụ thể (đơn hàng, lịch).\n- Văn bản 3 là phản hồi (thắc mắc, khiếu nại).\n\nCâu hỏi về văn bản 3 thường cần quay lại điều kiện ở văn bản 1.',
          knowledge: L(
            '# Kỹ năng',
            'Xác định văn bản theo câu hỏi | Câu hỏi có "According to the e-mail / advertisement" → chỉ đọc văn bản đó. Câu không ghi nguồn hoặc có "most likely" → có thể cần ghép. Phân loại trước khi đọc giúp tiết kiệm 30–40 giây mỗi bộ. | Câu 1 thường hỏi văn bản 1, câu cuối thường hỏi văn bản 3. | What problem does Mr. Brooks mention? → chỉ đọc e-mail.',
            'Ghép điều kiện với dữ liệu | Viết nháp điều kiện ở văn bản 1 (đơn trên $200 miễn phí giao, giảm 10% mực in trước 31/3) rồi kiểm tra từng điều kiện với đơn hàng ở văn bản 2. | Khiếu nại ở văn bản 3 hầu như luôn liên quan tới một điều kiện bị bỏ sót. | 10% x $160 = $16 phải được trừ',
            'Suy ra ngày tháng | Ngày đặt + loại giao hàng → ngày nhận. Ngày gửi thư + "this morning" → xác nhận. | Câu hỏi ngày tháng thường là câu ghép ba văn bản. | order March 28 + next-day → arrived March 29',
            '# Từ vựng',
            'toner | /ˈtəʊnə/ | n | mực in (dạng bột) | We need two toner cartridges.',
            'subtotal | /ˈsʌbtəʊtl/ | n | tổng phụ (chưa gồm phí) | The subtotal does not include delivery.',
            'exchange | /ɪksˈtʃeɪndʒ/ | v | đổi (hàng) | Could you exchange the wrong cartridge?',
            'invoice | /ˈɪnvɔɪs/ | n | hoá đơn | Please send a corrected invoice.',
            'account holder | /əˈkaʊnt ˌhəʊldə/ | n | chủ tài khoản | Business account holders get faster delivery.'
          ),
          prompt: P7,
          itemType: 'reading',
          items: [
            pi(P7B, 'What is indicated about Northline Office Supply?', ['It offers faster delivery to business customers', 'It sells only to businesses', 'It has stores in several cities', 'It will close at the end of March'], '"Business account holders can also request next-day delivery" → giao nhanh cho khách doanh nghiệp. Ngày 31/3 chỉ là hạn khuyến mãi.'),
            pi(P7B, 'Why was Delgado Architecture charged a delivery fee even though its subtotal was over $200?', ['It chose next-day delivery', 'It ordered after the sale ended', 'Its order included furniture', 'It does not have a business account'], 'Đơn $208 đủ điều kiện miễn phí giao thường, nhưng công ty chọn giao hàng hôm sau (phí cố định $15). Đơn đặt ngày 28/3, trước khi hết khuyến mãi.'),
            pi(P7B, 'What problem does Mr. Brooks mention?', ['An incorrect item was delivered', 'The order arrived late', 'A package was damaged', 'The desk organizers were missing'], '"one of the two toner cartridges is model TX-30, which does not fit our printers" → giao nhầm mẫu. Hàng tới "as requested", không trễ.'),
            pi(P7B, 'By how much should the invoice most likely be reduced?', ['$16', '$15', '$22.30', '$14'], 'Giảm 10% cho mực in khi đặt trước 31/3: 10% x $160 = $16 (ghép văn bản 1 và 2). $15 là phí giao hàng – bẫy.'),
            pi(P7B, 'When did the order most likely arrive?', ['March 29', 'March 28', 'March 31', 'April 1'], 'Đặt ngày 28/3, chọn giao hôm sau; e-mail ngày 29/3 viết "arrived this morning" → 29/3.'),
          ],
          bank: [{ source: 'P7', passages: 1, kind: 'business' }],
        },
        {
          title: 'Part 7: Câu hỏi NOT/True, chèn câu và từ đồng nghĩa',
          type: 'READING',
          skill: 'READING',
          durationMin: 22,
          summary:
            'Ba dạng câu tốn thời gian nhất Part 7. Học cách dò NOT bằng loại trừ, đặt câu chèn vào vị trí [1]–[4] dựa vào từ nối và chọn từ đồng nghĩa theo ngữ cảnh.',
          contentMd:
            '## Mẹo nhanh\n\n- NOT/True: tìm và gạch 3 phương án có trong bài; phương án còn lại là đáp án.\n- Chèn câu: tìm đại từ / từ chỉ định (these, this, such) trong câu cần chèn rồi tìm danh từ nó thay thế.\n- Từ đồng nghĩa: thay thử vào câu gốc.',
          knowledge: L(
            '# Kỹ năng',
            'NOT/True bằng loại trừ | Với câu "What is NOT mentioned / NOT true", đối chiếu từng phương án với bài và gạch phương án có thông tin. Phương án còn lại là đáp án. | Dạng này tốn thời gian; nếu quá 90 giây thì đoán và đánh dấu. | unlock with the app, available next month, members pay less → có; reserve a week ahead → NOT',
            'Chèn câu nhờ từ chỉ định | Câu cần chèn thường có these, this, such, also, however. Tìm danh từ mà từ chỉ định thay thế; câu chèn đặt ngay sau câu chứa danh từ đó. | Đọc lại 3 câu (trước – chèn – sau) để kiểm tra mạch. | "Most of these requests..." → sau câu nói về demand.',
            'Cụm "a plus" và "preferred" | Trong tin tuyển dụng, "is a plus / is preferred / is an advantage" = mong muốn nhưng không bắt buộc; "required / must" = bắt buộc. | Câu hỏi về "desirable but not required" rất phổ biến. | Knowledge of Spanish is a plus.',
            '# Từ vựng',
            'fleet | /fliːt/ | n | đội xe | The company will add 150 bikes to its fleet.',
            'triple | /ˈtrɪpl/ | v | tăng gấp ba | Demand has tripled since last year.',
            'refer | /rɪˈfɜː/ | v | giới thiệu (người khác) | Refer a friend and get a free month.',
            'archive | /ˈɑːkaɪv/ | n | kho lưu trữ | She organizes the video archive.',
            'tight deadline | /taɪt ˈdedlaɪn/ | n | hạn chót gấp | Editors often work under tight deadlines.',
            'native language | /ˈneɪtɪv ˈlæŋɡwɪdʒ/ | n | tiếng mẹ đẻ | Spanish is his native language.'
          ),
          prompt: P7,
          itemType: 'reading',
          items: [
            pi(P7C, 'In which of the positions marked [1], [2], [3], and [4] in the article does the following sentence best belong? "Most of these requests, she added, come from commuters who do not want to arrive at work tired."', ['[2]', '[1]', '[3]', '[4]'], '"these requests" thay cho "demand for electric models" ở câu ngay trước [2], và "she" là Greta Lindqvist. Đặt ở [1] thì "she" và "these requests" chưa có danh từ được thay thế.'),
            pi(P7C, 'What is NOT mentioned about the electric bikes?', ['They can be reserved a week in advance', 'They can be unlocked with an app', 'They will be available from June 1', 'Members can rent them at a lower rate'], 'Bài có nhắc mở khoá bằng app, có từ 1/6, hội viên trả $3/giờ. Không có thông tin đặt trước một tuần.'),
            pi(P7C, 'In the article, the word "fleet" in line 1 is closest in meaning to', ['group of vehicles', 'navy', 'speed', 'rental station'], '"add 150 electric bikes to its fleet" → đội xe của công ty. "navy" là nghĩa hạm đội trong quân sự – bẫy nghĩa phổ biến.'),
            pi(P7C, 'How much will a monthly member pay to rent an electric bike for two hours?', ['$6', '$8', '$4', '$3'], 'Hội viên trả $3/giờ (e-mail) → 2 giờ = $6. $8 là giá thường ($4/giờ trong bài báo).'),
            pi(P7D, 'What is NOT listed as a responsibility of the position?', ['Writing scripts for advertisements', 'Adding subtitles to videos', 'Editing promotional videos', 'Organizing stored video files'], 'Trách nhiệm gồm: dựng video quảng bá, thêm phụ đề, quản lý kho video (organize and maintain the archive). Viết kịch bản không được nhắc.'),
            pi(P7D, 'What qualification does Mr. Ortega have that is described as desirable but not required?', ['He speaks Spanish', 'He has three years of editing experience', 'He works at a design studio', 'He has an online portfolio'], '"Knowledge of Spanish is a plus" = điểm cộng, không bắt buộc; Mr. Ortega nói tiếng Tây Ban Nha là tiếng mẹ đẻ. Kinh nghiệm 2 năm là yêu cầu bắt buộc.'),
            pi(P7D, 'What can be inferred about Mr. Ortega?', ['He could work some weekends if needed', 'He missed the application deadline', 'He wants a full-time position', 'He has never worked with subtitles'], 'Công việc cần làm cuối tuần dịp ra mắt sản phẩm; anh rảnh "in the afternoons and on weekends" → đáp ứng được. Gửi ngày 12/5, trước hạn 15/5.'),
          ],
        },
        {
          title: 'Part 7: Quản lý thời gian – 54 câu trong khoảng 55 phút',
          type: 'VIDEO',
          skill: 'READING',
          durationMin: 20,
          summary:
            'Phân bổ thời gian cho Part 5–6 (khoảng 20 phút) và Part 7 (khoảng 55 phút), thứ tự làm đoạn đơn – đoạn kép – đoạn ba, và khi nào nên đoán để không bỏ trống câu cuối.',
          knowledge: L(
            '# Kỹ năng',
            'Ngân sách thời gian cả phần Đọc | Part 5: 10–11 phút (khoảng 20 giây/câu); Part 6: 8 phút; Part 7: còn lại khoảng 55 phút, tương đương 1 phút/câu. Ghi mốc giờ cần xong từng phần lên giấy nháp ngay khi bắt đầu. | Người 750+ thường thiếu thời gian ở bộ đoạn ba cuối cùng. | Bắt đầu 9:00 → xong Part 5 lúc 9:11, Part 6 lúc 9:19',
            'Quy tắc 90 giây | Câu nào quá 90 giây chưa ra đáp án: chọn phương án khả dĩ nhất, đánh dấu và đi tiếp. Không bao giờ để trống vì TOEIC không trừ điểm câu sai. | Câu NOT/True và câu chèn câu là nơi hay "kẹt". | Bộ đoạn ba 5 câu → tối đa 5–6 phút',
            'Đọc câu hỏi trước, đọc bài có mục tiêu | Với mỗi bộ, đọc lướt câu hỏi trước để biết cần tìm gì, sau đó scan bài tìm từ khoá (tên, số, ngày). Chỉ đọc kỹ đoạn chứa từ khoá. | Không đọc toàn bộ văn bản từ đầu đến cuối như đọc sách. | "Which room will Ms. Nair book?" → tìm số người (45) và quy định (trên 30 người → Main Hall)',
            '# Từ vựng',
            'deposit | /dɪˈpɒzɪt/ | n | tiền đặt cọc | A refundable deposit of $50 is required.',
            'refundable | /rɪˈfʌndəbl/ | adj | có thể hoàn lại | The deposit is fully refundable.',
            'forfeit | /ˈfɔːfɪt/ | v | bị mất (do vi phạm điều kiện) | Late cancellations forfeit the deposit.',
            'in advance | /ɪn ədˈvɑːns/ | adv | trước | Rooms can be booked 60 days in advance.',
            'availability | /əˌveɪləˈbɪləti/ | n | sự có mặt, khả năng tham gia | The speaker has not confirmed her availability.'
          ),
          prompt: P7,
          itemType: 'reading',
          items: [
            pi(P7E, 'Which room will Ms. Nair most likely book?', ['The Main Hall', 'The Oak Room', 'The Garden Room'], 'Khoảng 45 người, quy định nhóm trên 30 người phải dùng Main Hall; Main Hall cũng có máy chiếu.'),
            pi(P7E, 'How much will the room cost for the meeting, not including the deposit?', ['$240', '$105', '$80', '$290'], 'Main Hall $80/giờ x 3 giờ (6–9 P.M.) = $240. $290 là bẫy cộng thêm tiền cọc $50; $105 là giá Oak Room 3 giờ.'),
            pi(P7E, 'What will most likely happen to the deposit if Ms. Nair cancels on June 15?', ['It will be returned to her', 'She will lose it', 'It will be doubled', 'It will be used for a later booking'], 'Ngày 15/6 cách sự kiện 20/6 năm ngày, nhiều hơn 48 giờ → không bị mất cọc, được hoàn lại (refundable).'),
            pi(P7E, 'What is the purpose of the event Ms. Nair is organizing?', ['A yearly meeting of a residents\' group', 'A company training session', 'A wedding reception', 'A fundraising concert'], '"our neighborhood association\'s annual meeting" → cuộc họp thường niên của hội cư dân (paraphrase annual = yearly).'),
            pi(P7E, 'In the notice, the word "forfeit" is closest in meaning to', ['lose', 'pay', 'earn', 'delay'], '"Cancellations made less than 48 hours before an event will forfeit the deposit" → bị mất tiền cọc.'),
            {
              text: 'Bạn còn 15 phút cho 3 bộ đoạn ba cuối cùng (15 câu). Cách xử lý nào hợp lý nhất?',
              options: ['Làm mỗi bộ khoảng 5 phút; câu nào kẹt quá 90 giây thì chọn đáp án khả dĩ nhất và đi tiếp', 'Đọc kỹ toàn bộ văn bản của từng bộ rồi mới đọc câu hỏi', 'Bỏ hẳn bộ cuối để quay lại kiểm tra Part 5', 'Chỉ làm các câu từ đồng nghĩa và để trống các câu còn lại'],
              explain: 'TOEIC không trừ điểm câu sai nên không bao giờ để trống. Chia đều thời gian và dùng quy tắc 90 giây giúp làm hết 15 câu. Đọc kỹ toàn bộ văn bản tốn quá nhiều thời gian; bỏ bộ cuối mất trắng 5 câu.',
              type: 'vocab-context',
              prompt: VC,
            },
            {
              text: 'Trong bộ đoạn ba (thông báo, bảng giá, e-mail), câu hỏi bắt đầu bằng "According to the e-mail, ...". Bạn nên tìm thông tin ở đâu trước?',
              options: ['Văn bản thứ ba (e-mail), dò từ khoá của câu hỏi', 'Văn bản thứ nhất, đọc từ đầu đến cuối', 'Bảng giá ở văn bản thứ hai', 'Đọc lần lượt cả ba văn bản'],
              explain: 'Câu hỏi đã chỉ rõ nguồn ("According to the e-mail") nên chỉ cần scan e-mail tìm từ khoá. Đọc các văn bản khác là lãng phí thời gian.',
              type: 'vocab-context',
              prompt: VC,
            },
          ],
        },
        {
          title: 'Kiểm tra chương 6: Part 7 đoạn kép và đoạn ba',
          type: 'QUIZ',
          skill: 'READING',
          durationMin: 25,
          summary: 'Ba bộ đoạn soạn riêng (hoá đơn – e-mail, đoạn ba hội nghị, thông báo – e-mail) và một bộ đoạn TOEIC thật, gồm câu đối chiếu, NOT, suy luận và mục đích.',
          prompt: P7,
          itemType: 'reading',
          items: [
            pi(P7Q1, 'Why did Ms. Park write the e-mail?', ['To request a correction to a bill', 'To cancel an upcoming event', 'To complain about the food', 'To ask for a new menu'], '"I believe there is an error on the invoice... Could you please send a corrected invoice?" Cô khen đồ ăn nên không phải phàn nàn.'),
            pi(P7Q1, 'By how much should the buffet charge be reduced before the service charge is recalculated?', ['$110', '$22', '$120', '$116'], 'Số khách giảm từ 40 xuống 35 → bớt 5 suất x $22 = $110 (ghép hoá đơn và e-mail). $120 là đĩa tráng miệng; $116 là phí dịch vụ.'),
            pi(P7Q1, 'What is indicated about Atlas Consulting?', ['Some of its employees were away at a conference', 'It recently hired 40 new staff', 'Its director organized the lunch', 'It paid the invoice in advance'], '"several team members were attending a conference in Toronto that week".'),
            pi(P7Q1, 'What will Crestview Catering most likely be asked to do in December?', ['Cater another event', 'Attend a conference', 'Issue a full refund', 'Deliver desserts only'], '"our director would like to discuss booking your services again for our year-end party in December".'),
            pi(P7Q2, 'Why did Mr. Weber pay $450?', ['He registered after the early registration deadline', 'He registered for two people', 'He added the site visits to his registration', 'He booked a hotel room through the summit'], 'Thanh toán ngày 4/9, sau hạn đăng ký sớm 31/8 → giá Standard $450 (ghép web page và xác nhận).'),
            pi(P7Q2, 'On which day will Mr. Weber attend the sessions he is most interested in?', ['October 7', 'October 6', 'October 8', 'October 5'], 'Anh quan tâm nhất "energy-efficient design" → theo web page diễn ra ngày 7/10. Ngày 5/10 là ngày gửi e-mail.'),
            pi(P7Q2, 'Why does Mr. Weber plan to go to the registration desk as soon as it opens?', ['To sign up for an activity with limited places', 'To pay his registration fee', 'To show a student ID', 'To meet Ms. Lund'], 'Tham quan công trình giới hạn 60 người, đăng ký tại bàn đăng ký ngày 6/10 → phải đến sớm.'),
            pi(P7Q2, 'What is suggested about Weber & Lund Architects?', ['It is working on more than one project', 'It designed the Halden Convention Center', 'It is sponsoring the summit', 'It has an office in Halden'], 'E-mail nhắc dự án trường học đang dự thầu và dự án cải tạo bệnh viện → công ty có nhiều dự án.'),
            pi(P7Q3, 'What is the purpose of the memo?', ['To announce a temporary parking arrangement', 'To introduce a new shuttle company', 'To raise parking fees', 'To close the west entrance'], 'Bãi phía đông đóng khoảng 3 tuần, nhân viên đỗ tại garage Lindell miễn phí → sắp xếp đỗ xe tạm thời.'),
            pi(P7Q3, 'What is NOT mentioned in the memo?', ['The usual cost of parking in the east lot', 'How often the shuttle will run', 'How long the closure will last', 'Where employees with permits can park'], 'Memo nêu tần suất xe (15 phút), thời gian đóng (3 tuần), chỗ cho người có giấy phép (lối vào phía tây). Không nói phí đỗ xe thường ngày ở bãi phía đông.'),
            pi(P7Q3, 'Why is Mr. Ferreira concerned?', ['The shuttle schedule does not match his working hours', 'The garage charges a high fee', 'He has lost his parking permit', 'The garage closes early in the evening'], 'Ca làm 11:00–20:00, trong khi xe chỉ chạy 7–10 giờ và 16–19 giờ → không có xe lúc anh đến và về.'),
            pi(P7Q3, 'What does Mr. Ferreira suggest?', ['Running the shuttle later in the evening', 'Reopening the east lot early', 'Moving his team to another building', 'Giving permits to his colleagues'], '"extend the evening shuttle service until at least 8:30 P.M."'),
          ],
          bank: [{ source: 'P7', passages: 1, kind: 'business' }],
        },
        {
          title: 'Bài kiểm tra cuối khoá',
          type: 'CHECKPOINT',
          durationMin: 45,
          passScorePct: 70,
          summary: 'Bài kiểm tra tổng hợp 7 Part theo chuẩn 750+: tranh Part 1, Part 2 gián tiếp, hội thoại ba người, thông báo dài, Part 5 nâng cao, câu chèn Part 6 và đoạn kép Part 7.',
          prompt: P2,
          itemType: 'toeic-p2',
          items: [
            {
              speak: 'Why is the elevator in the main lobby blocked off?',
              options: ['They\'re replacing the cables this week.', 'It\'s on the twelfth floor.', 'Yes, I\'ll take the stairs.'],
              explain: 'Why hỏi lý do → đang thay cáp thang máy. "on the twelfth floor" trả lời Where; "Yes" không dùng cho câu hỏi Wh-.',
            },
            {
              speak: 'Wouldn\'t it be cheaper to rent the equipment instead of buying it?',
              options: ['Not if we use it every month.', 'The rent is due on Friday.', 'I bought it at the mall.'],
              explain: 'Câu hỏi phủ định đưa đề xuất → phản hồi có điều kiện: thuê không rẻ hơn nếu dùng hằng tháng. "rent / bought" là bẫy lặp từ.',
            },
            {
              speak: 'The client wants the design changes by tomorrow morning.',
              options: ['Then we\'d better stay late tonight.', 'The morning flight was full.', 'I need some change for the parking meter.'],
              explain: 'Câu trần thuật báo hạn gấp → phản hồi đưa giải pháp. "morning" và "change" (tiền lẻ) là bẫy lặp từ, đồng âm khác nghĩa.',
            },
            { ...lq(CK3, 'What are the speakers mainly discussing?', ['Choosing a supplier for new equipment', 'Repairing a delivery truck', 'Hiring a finance director', 'Redesigning product packaging'], 'Cả nhóm so sánh hồ sơ thầu Kessler và Arden cho máy đóng gói mới. "packaging" là bẫy lặp từ (máy đóng gói chứ không thiết kế bao bì).'), type: 'listening', prompt: P3 },
            { ...lq(CK3, 'Why does the second man say, "Our current machine probably won\'t last that long"?', ['To express concern about a long delivery time', 'To request a repair budget', 'To suggest buying a used machine', 'To complain about a coworker'], 'Ngay sau khi nghe Kessler giao hàng mất 12 tuần, anh nói máy hiện tại khó trụ được lâu như vậy (đã hỏng 2 lần) → lo về thời gian giao hàng dài.'), type: 'listening', prompt: P3 },
            { ...lq(CK3, 'What does the woman ask Jun to do?', ['Prepare a cost comparison', 'Contact the supplier', 'Repair the current machine', 'Lead Monday\'s meeting'], '"Jun, could you put together a cost comparison for the finance director?" Người phụ nữ mới là người trình bày ở cuộc họp thứ Hai.'), type: 'listening', prompt: P3 },
            { ...lq(CK4, 'Why has the flight been delayed?', ['An aircraft has a mechanical problem', 'The weather is bad', 'There are not enough crew members', 'A runway is being repaired'], '"Due to a mechanical issue with our original aircraft".'), type: 'listening', prompt: P4 },
            { ...lq(CK4, 'According to the speaker, where should passengers with connecting flights go?', ['To a service desk near Gate 15', 'To Gate 12', 'To Gate 17', 'To a restaurant in the terminal'], '"please speak with an agent at the service desk near Gate 15". Gate 17 là cổng lên máy bay mới; Gate 12 là cổng cũ.'), type: 'listening', prompt: P4 },
            { ...lq(CK4, 'What will all passengers receive?', ['A voucher for food', 'A seat upgrade', 'A discount on a future flight', 'Access to an airport lounge'], '"all passengers will receive a meal voucher worth fifteen dollars".'), type: 'listening', prompt: P4 },
            {
              text: 'The proposal will be approved _____ the budget committee raises any further objections.',
              options: ['unless', 'although', 'because', 'so that'],
              explain: 'Đề xuất sẽ được duyệt trừ khi ủy ban phản đối → unless. Các liên từ còn lại không hợp nghĩa điều kiện.',
              type: 'grammar-gap',
              prompt: P5,
            },
            {
              text: 'Mr. Ito has worked at the firm _____ than any other current employee.',
              options: ['longer', 'longest', 'more long', 'the longer'],
              explain: 'Có "than" → so sánh hơn; "long" là tính từ một âm tiết → longer. "more long" sai dạng; "longest" là so sánh nhất.',
              type: 'grammar-gap',
              prompt: P5,
            },
            {
              text: 'Customers _____ orders exceed $500 are eligible for free installation.',
              options: ['whose', 'who', 'which', 'whom'],
              explain: 'Sau chỗ trống là danh từ "orders" thuộc về "customers" → whose (sở hữu).',
              type: 'grammar-gap',
              prompt: P5,
            },
            {
              text: 'The spring marketing campaign proved highly _____, increasing online sales by 40 percent.',
              options: ['effective', 'effectively', 'effect', 'effectiveness'],
              explain: '"prove" là động từ nối, sau "highly" (trạng từ) cần tính từ → effective.',
              type: 'grammar-gap',
              prompt: P5,
            },
            { ...pi(CK6, 'Blank (1)', ['close', 'closed', 'closing', 'closure'], 'Sau động từ khuyết thiếu "will" cần động từ nguyên mẫu → close.'), type: 'toeic-p6', prompt: P6 },
            { ...pi(CK6, 'Blank (2)', ['Most transactions are now completed through our mobile app.', 'We are hiring tellers for the Mill Road branch.', 'The branch will reopen next month.', 'Interest rates will rise in April.'], 'Câu trước nói khách chuyển sang giao dịch trực tuyến → câu chèn bổ sung: hầu hết giao dịch qua app. "hiring tellers" và "reopen" mâu thuẫn với việc đóng cửa chi nhánh.'), type: 'toeic-p6', prompt: P6 },
            { ...pi(CK6, 'Blank (3)', ['In other words', 'On the other hand', 'As a result of', 'Even if'], 'Câu sau diễn giải lại "tài khoản không bị ảnh hưởng" bằng chi tiết cụ thể → In other words. "As a result of" cần danh từ phía sau.'), type: 'toeic-p6', prompt: P6 },
            { ...pi(CK6, 'Blank (4)', ['extended', 'extensive', 'extending', 'extension'], '"extended opening hours" = giờ mở cửa kéo dài. "extensive" (rộng lớn) không đi với hours.'), type: 'toeic-p6', prompt: P6 },
            { ...pi(CK7, 'Why is the time of the Tuesday yoga class being changed?', ['To make space for a new class', 'Because the instructor is leaving', 'Because few members attend it', 'To reduce operating costs'], '"to make room for a new indoor cycling class" → nhường chỗ cho lớp mới.'), type: 'reading', prompt: P7 },
            { ...pi(CK7, 'What is suggested about Mr. Price?', ['He cannot attend either of the evening yoga classes', 'He teaches a cycling class', 'He became a member six months ago', 'He prefers a different instructor'], 'Tối thứ Năm anh huấn luyện bóng đá, giờ mới tối thứ Ba (7:30) quá muộn → không đi được cả hai lớp buổi tối (ghép thông báo và e-mail). Anh đã tập 2 năm và muốn học tiếp cô Lin.'), type: 'reading', prompt: P7 },
            { ...pi(CK7, 'In the e-mail, the word "consider" in the last sentence is closest in meaning to', ['think about', 'look at', 'respect', 'calculate'], '"consider canceling my membership" = cân nhắc việc huỷ thẻ hội viên → think about.'), type: 'reading', prompt: P7 },
          ],
          bank: [
            { source: 'P1', count: 1 },
            { source: 'P5', tags: ['toeic-p5', 'grammar-subject-and-verb-agreement'], count: 2 },
          ],
        },
      ],
    },
  ],
};
