import type { NcCourse } from './types';

/** VSTEP B1 – Chuyên sâu 4 kỹ năng (bậc 3): Nghe, Đọc, Viết, Nói ngang nhau + ngữ pháp/từ vựng phục vụ 4 kỹ năng */

const LP = 'Nghe đoạn thông báo / hội thoại / bài nói và chọn đáp án đúng.';
const RP = 'Đọc đoạn văn và chọn đáp án đúng.';
const WP = 'Chọn phương án tốt nhất cho bài viết.';
const SP = 'Chọn câu trả lời phù hợp và tự nhiên nhất.';
const GP = 'Chọn đáp án đúng để hoàn thành câu.';
const VP = 'Chọn từ phù hợp nhất với ngữ cảnh.';

// ---------- đoạn nghe dùng chung ----------
const CONV_STUDY = `W: Hi Minh, are you coming to the study group tonight?
M: I'd like to, but I have to work at the coffee shop until eight.
W: That's a pity. We're going to review the grammar for Friday's test.
M: Could we meet tomorrow afternoon instead? I'm free after two.
W: Tomorrow I have a biology lab until three. How about three thirty in the library?
M: Perfect. I'll book a study room on the second floor.
W: Great. And can you bring your notes from last week? I missed that class because I was sick.
M: Sure, no problem.`;

const CONV_BIKE = `M: Excuse me, I'd like to rent a bike for the weekend. How much is it?
W: It's fifty thousand dong per day, or ninety thousand for two days.
M: I'll take it for two days, then. Do I need to leave anything?
W: Yes, we need your ID card or a deposit of five hundred thousand.
M: I'll leave my student card. Is that OK?
W: I'm afraid we only accept ID cards or passports.
M: Oh, then I'll pay the deposit. What time do I have to bring the bike back?
W: Before six p.m. on Sunday. If you are late, there's an extra charge.`;

const TALK_SLEEP = `W: Good morning, everyone. Today we'll talk about sleep and learning. Many students stay up late before an exam, but research shows this is not a good idea. While we sleep, our brain organises the information we learned during the day. Students who sleep seven to eight hours usually remember more than those who study all night. So what should you do? First, try to go to bed at the same time every day. Second, stop using your phone at least thirty minutes before bed. Finally, if you feel tired in the afternoon, a short nap of about twenty minutes can help.`;

const TALK_RECYCLE = `M: Hello, I'm from the Green Campus Club, and I'd like to tell you about our new recycling project. Starting next month, there will be three different bins in every building: blue for paper, yellow for plastic and green for food waste. Last year, our university produced about two tons of rubbish every week, and most of it could have been recycled. Our goal is to reduce this amount by half before the end of the year. We also need volunteers to help students use the bins correctly. If you are interested, please sign up at our stand in front of the canteen.`;

const CONV_JOB = `M: Hi Thu, have you found a part-time job yet?
W: Not yet. I applied to a bookshop, but they wanted someone who could work every morning, and I have classes then.
M: My cousin's language centre needs a teaching assistant for weekend classes. The pay is sixty thousand an hour.
W: That sounds great. I'm free on weekends. What do I need to do?
M: Send your CV to the centre by Thursday. They'll interview people next Monday.
W: Should I write it in English?
M: Yes, because the job is to help children practise English.
W: OK, I'll do it tonight. Thanks!`;

const TALK_PORTAL = `W: Welcome to our first-year orientation. I'd like to explain how to use the student portal. On the portal, you can see your timetable, check your exam results and register for courses. Course registration opens on August twentieth and closes one week later, on the twenty-seventh. Popular courses fill up quickly, so register early. If you forget your password, don't come to the office. Just click Forgot Password and a new one will be sent to your university email. Any other problems can be reported through the Help section.`;

const CONV_BUS = `M: Excuse me, does this bus go to the National Library?
W: No, this is the number twelve. You need the number thirty-two.
M: Where can I catch it?
W: At the stop across the road, in front of the post office. It comes every twenty minutes.
M: Thanks. Is it far from the stop to the library?
W: Not really. Get off at the third stop and walk for about five minutes.
M: Great. And how much is the ticket?
W: Seven thousand dong. You can pay the driver.`;

const ANN_FAIR = `Good evening. This is a reminder that the Faculty of Foreign Languages will hold its career fair this Saturday from nine a.m. to three p.m. in Hall A. More than thirty companies will be there, so please bring copies of your CV.`;

const TALK_SPORTS = `M: Good afternoon. I'm the manager of the university sports centre, and I'd like to introduce our new opening hours. From next Monday, the centre will open at six in the morning instead of seven, so you can exercise before your classes. The swimming pool will stay open until nine p.m. on weekdays. We are also starting free yoga classes every Wednesday evening, but places are limited to twenty people, so please book at the reception desk. Finally, remember to bring your student card, because without it you cannot enter the building.`;

// ---------- đoạn đọc dùng chung ----------
const P_VOLUNTEER = {
  title: 'Learning Beyond the Classroom',
  content: `Every summer, hundreds of Vietnamese university students join volunteer programmes in rural areas. Most people think these students go there only to help local children with their homework. In fact, many volunteers say that they learn as much as they teach.

Thanh, a second-year student from Hue, spent four weeks in a mountain village in Ha Giang last July. She taught English to primary school pupils in the morning and helped farmers in the afternoon. "At first, I was worried because I had never lived without the internet," she said. "But after a few days, I stopped checking my phone and started talking to people more." She also learned some words of the local language, which made the children laugh.

Programme organisers say that volunteering helps students develop skills that are difficult to learn in a classroom, such as teamwork, problem-solving and communication. Some employers agree. A manager at a tourism company in Da Nang explained that she prefers candidates with volunteer experience because they are usually more flexible and confident.

However, volunteering is not always easy. Volunteers often have to sleep in simple houses, walk long distances and eat unfamiliar food. Organisers advise students to prepare carefully, bring basic medicine and be open-minded. As Thanh put it, "The village did not change for me. I had to change for the village, and that was the best lesson."`,
};

const P_DORM = {
  title: 'Notice: New Rules for the Student Dormitory',
  content: `From 1 September, the following changes will apply to all residents of Dormitory A and B.

Opening hours: The main gate will close at 11 p.m. instead of midnight. Students who need to return later because of part-time work must register with the dormitory office and show a letter from their employer.

Visitors: Friends and family members may visit between 8 a.m. and 9 p.m. All visitors must leave their ID cards at the reception desk and collect them when they leave. Visitors are not allowed to stay overnight.

Cooking: Cooking is no longer allowed in bedrooms for safety reasons. Each floor now has a shared kitchen with two electric cookers, a fridge and a microwave. Residents are responsible for cleaning the kitchen after use.

Laundry: The laundry room on the ground floor now has six new washing machines. Each wash costs 10,000 dong and can be paid with a student card.

Electricity: Each room will receive 50 free units of electricity per month. Any extra units will be added to the monthly bill.

If you have any questions about these changes, please contact the dormitory office in Room 101 or send an email to the dormitory office address.`,
};

const P_FORGET = {
  title: 'Why Do We Forget New Words?',
  content: `Many learners of English complain that they study a list of new words in the evening and forget most of them by the next week. This is completely normal. In the nineteenth century, a German scientist named Hermann Ebbinghaus tested his own memory and found that people forget about half of new information within a day if they do not review it. He called this the "forgetting curve".

The good news is that the curve can be changed. Each time we review a word, we forget it more slowly. That is why many teachers recommend "spaced repetition": reviewing new words after one day, then after three days, then after a week and so on. Today, many mobile apps use this method automatically, so learners only see a word again when they are about to forget it.

Another useful technique is to learn words in context rather than in isolation. A word like "deadline" is easier to remember in a sentence such as "The deadline for the essay is Friday" than on its own. Learners can also connect new words to their own lives, for example by writing a short diary entry with five new words every day.

Finally, it is important to use the words actively. Reading and listening help us recognise vocabulary, but speaking and writing help us retrieve it quickly when we need it. In short, remembering words is not about studying harder but about studying smarter.`,
};

const P_COOKING = {
  title: 'Email: Feedback on the Weekend Cooking Course',
  content: `Dear Ms Hanh,

I am writing to give you some feedback on the Vietnamese cooking course I attended at your centre last weekend.

First of all, I would like to thank Chef Tuan. He explained every step clearly and was very patient with beginners like me. I especially enjoyed learning how to make spring rolls, and my family loved the ones I made at home on Sunday evening.

However, there were a few problems. The course advertisement said that there would be a maximum of ten students, but there were eighteen people in the class. As a result, we had to share cooking stations, and I did not have much chance to practise. In addition, the room was very hot because the air conditioner was broken, and nobody told us in advance.

I understand that unexpected problems can happen. Still, I think the centre should inform students when the class size changes, and perhaps offer a smaller group as an option. I am planning to take the advanced course next month, so I hope these issues will be solved by then.

Yours sincerely,
David Brown`,
};

const P_CYCLING = {
  title: 'Cycling Back to Campus',
  content: `Twenty years ago, bicycles filled the streets around Vietnamese universities. Then, as incomes rose, most students switched to motorbikes. Recently, however, bicycles have started to return, and the reasons are not only about money.

A survey of 600 students in Ho Chi Minh City last year found that 18 percent now cycle to class at least twice a week, compared with just 5 percent in 2019. The most common reason given was health: many students said cycling was an easy way to exercise without paying for a gym. Others mentioned the environment, saying they wanted to reduce air pollution in the city.

Some universities are encouraging this trend. One university in Thu Duc has built covered bicycle parking areas and offers free bike repairs every Friday. It also runs a bike-sharing scheme, which allows students to borrow a bicycle for up to four hours using their student card.

Not everyone is convinced, though. Critics point out that the weather can be extremely hot, and that heavy traffic makes cycling dangerous on some roads. A student named Quang said he would love to cycle but lives fifteen kilometres from campus. "If there were safe bike lanes, I would try it," he said.

Experts believe that cities must build proper cycle lanes if they want the number of cyclists to keep growing.`,
};

const P_SUMMER = {
  title: 'Notice: Summer Short Courses at the Language Centre',
  content: `The Language Centre is pleased to announce its summer short courses, which run from 1 July to 15 August.

English Conversation (Level B1): Classes meet on Monday and Wednesday evenings from 6 to 8 p.m. The course focuses on everyday speaking situations such as travelling, shopping and making friends. Fee: 1,800,000 dong.

Academic Writing: This course is for students who need to write essays and reports at university. Classes are held on Saturday mornings. Students must take a short placement test before registering. Fee: 2,200,000 dong.

Korean for Beginners: No previous knowledge is required. Classes are on Tuesday and Thursday afternoons. All books are included in the fee of 2,000,000 dong.

Students of our university receive a 15 percent discount on all courses. Students who register before 10 June will also get a free online dictionary account for one year.

Places are limited to 20 students per class. To register, visit Room 204 or complete the form on our website. Please note that fees cannot be refunded after the first week of classes.`,
};

const P_BOOKS = {
  title: 'Notice: Campus Book Exchange',
  content: `Do you have textbooks that you no longer need? Bring them to the Campus Book Exchange, which takes place on the first Friday of every month in the hall of Building C, from 10 a.m. to 4 p.m.

How does it work? For every book you bring, you will receive one exchange ticket. You can then use your ticket to choose any other book on the tables. Books must be in good condition, with no missing pages. Old exam papers and photocopied books are not accepted.

If you cannot find the book you want, write the title in our request notebook. Volunteers will contact you by email if someone brings it to a future exchange.

Books that are not exchanged after three months will be donated to libraries in rural schools. Last year, more than 1,200 books were sent to schools in Lao Cai and Yen Bai.

The Book Exchange is run entirely by student volunteers. If you would like to help, please talk to any volunteer at the event.`,
};

const P_NOSOCIAL = {
  title: 'A Week Without Social Media',
  content: `Last month, a university in Can Tho asked 50 volunteers to stop using social media for one week. The organisers wanted to find out how this would affect students' sleep, mood and study habits.

At the start, many volunteers found the challenge harder than they had expected. "On the first day, I picked up my phone more than forty times without thinking," said Hieu, a third-year engineering student. Some volunteers were worried that they might miss important news from their classes, so the organisers allowed them to use email and phone calls.

By the end of the week, however, most participants reported positive changes. Seventy percent said they slept better, and more than half said they had finished their assignments earlier than usual. Several students also said they spent more time talking with their families during meals.

Not all the results were positive. A few volunteers said they felt lonely because their friends continued to chat online without them. Others complained that they did not know about events on campus, since most clubs only advertised on social media.

The organisers do not suggest that students should give up social media completely. Instead, they recommend setting clear limits, such as turning off notifications while studying.`,
};

// ---------- đề bài viết / nói dùng chung ----------
const W_HOMESTAY = {
  title: 'Writing Task 1',
  content: `You recently stayed at a homestay in Da Lat. Write an email to the owner, Mrs Mai. In your email, you should:
- thank her for her hospitality;
- describe what you enjoyed most during your stay;
- tell her that you left something in your room and ask her to send it to you.
Write at least 120 words.`,
};
const W_FRIEND = {
  title: 'Writing Task 1',
  content: `Your friend from Australia, Jack, is coming to Vietnam next month and wants to visit your hometown. Write an email to Jack. In your email, you should:
- suggest the best time to visit;
- recommend some places to go;
- offer to help with something during the visit.
Write at least 120 words.`,
};
const W_PARTTIME = {
  title: 'Writing Task 2',
  content: `Some people think that university students should have a part-time job while studying. Others believe students should focus only on their studies. Discuss both views and give your own opinion.
Write at least 250 words.`,
};
const W_FLAT = {
  title: 'Writing Task 1',
  content: `You have just moved into a new flat. Write an email to your English friend, Tom. In your email, you should:
- describe your new flat;
- explain why you moved;
- invite him to visit.
Write at least 120 words.`,
};
const W_SHOPPING = {
  title: 'Writing Task 2',
  content: `Nowadays, many people choose to shop online rather than in traditional shops. What are the advantages and disadvantages of online shopping?
Write at least 250 words.`,
};
const W_CAMERA = {
  title: 'Writing Task 1',
  content: `You borrowed a camera from your friend, Nam, and accidentally damaged it. Write an email to Nam. In your email, you should:
- apologise and explain what happened;
- offer to repair or replace it;
- suggest a time to meet.
Write at least 120 words.`,
};
const S_WEEKOFF = {
  title: 'Speaking Part 2 – Solution discussion',
  content: `Situation: You are going to have a week off from university. There are three options:
(1) working part-time to earn money;
(2) travelling to the beach with friends;
(3) staying at home to prepare for exams.
Which option do you think is the best?`,
};
const S_PARTY = {
  title: 'Speaking Part 2 – Solution discussion',
  content: `Situation: Your class wants to celebrate the end of the term. There are three options:
(1) a picnic in the park;
(2) a party at a restaurant;
(3) a karaoke evening.
Which option do you think is the best?`,
};
const S_ENGLISH = {
  title: 'Speaking Part 3 – Topic development',
  content: `Topic: Learning English brings many benefits.
Mind map: better job opportunities / travelling more easily / accessing information online / (your own idea)`,
};
const S_SPEAKCLUB = {
  title: 'Speaking Part 2 – Solution discussion',
  content: `Situation: A friend wants to improve her English speaking skills. There are three options:
(1) joining an English club;
(2) finding a foreign pen pal online;
(3) taking a private class.
Which option do you think is the best?`,
};
const S_CITY = {
  title: 'Speaking Part 3 – Topic development',
  content: `Topic: Living in a big city has many disadvantages.
Mind map: traffic jams / pollution / high cost of living / (your own idea)`,
};
const S_BUDGET = {
  title: 'Speaking Part 2 – Solution discussion',
  content: `Situation: Your university has a small budget to improve student life. There are three options:
(1) a new study room;
(2) more trees and benches on campus;
(3) a free shuttle bus.
Which option do you think is the best?`,
};
const S_READING = {
  title: 'Speaking Part 3 – Topic development',
  content: `Topic: Reading books is still important in the digital age.
Mind map: improves vocabulary / reduces stress / develops imagination / (your own idea)`,
};

export const COURSE: NcCourse = {
  slug: 'vstep-b1-4-ky-nang',
  title: 'VSTEP B1 – Chuyên sâu 4 kỹ năng',
  description: 'Khoá luyện thi VSTEP bậc 3 dành cho sinh viên, rèn đều cả Nghe, Đọc, Viết, Nói theo đúng cấu trúc đề thi kèm ngữ pháp và từ vựng phục vụ từng kỹ năng. Mỗi bài có phương pháp làm bài của giáo viên và bài tập luyện ngay.',
  track: 'VSTEP',
  level: 'B1',
  trackGroup: '4 kỹ năng B1',
  classPrefix: 'S',
  coverUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=1000&q=75&auto=format&fit=crop',
  sections: [
    // ===================== 1. NGHE =====================
    {
      title: 'Nghe – Listening Part 1–3',
      lessons: [
        {
          title: 'Listening Part 1: thông báo và hướng dẫn ngắn',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 18,
          summary: 'Làm quen Part 1 của đề VSTEP: 8 thông báo, hướng dẫn, tin nhắn ngắn. Học cách đọc trước câu hỏi, gạch từ khoá và bắt thông tin bị thay đổi (instead of, not… but…).',
          knowledge: `# Kỹ năng
Đọc trước câu hỏi | Trong lúc chờ băng, đọc câu hỏi và 4 phương án, gạch từ hỏi (Why, Where, When) và danh từ chính | Mỗi câu chỉ có vài giây, đừng đọc lướt tất cả rồi quên | Why will the library close early? → chờ nghe “because of…”
Bắt thông tin thay đổi | Thông báo hay đổi giờ, địa điểm: nghe kỹ sau instead of, not… but, has been moved to | Phương án sai thường là thông tin cũ | Platform four instead of platform two → đáp án platform 4
Đoán ngữ cảnh từ câu đầu | Câu mở đầu cho biết ai nói, ở đâu: Attention passengers (nhà ga), Welcome to the museum (bảo tàng) | Biết ngữ cảnh giúp loại phương án vô lý | Good morning, passengers → nhà ga hoặc sân bay
# Từ vựng
announcement | /əˈnaʊnsmənt/ | n | thông báo | Please listen to the following announcement.
maintenance | /ˈmeɪntənəns/ | n | bảo trì, sửa chữa định kỳ | The lift is closed for maintenance.
platform | /ˈplætfɔːm/ | n | sân ga | The train leaves from platform four.
inconvenience | /ˌɪnkənˈviːniəns/ | n | sự bất tiện | We apologise for any inconvenience.
appointment | /əˈpɔɪntmənt/ | n | cuộc hẹn | My appointment has been moved to Thursday.
as usual | /æz ˈjuːʒuəl/ | adv | như thường lệ | The gym will be open as usual.
# Mẫu câu
Báo thay đổi | has been moved to / will take place … instead of … | Thông tin sau instead of là thông tin mới | The meeting has been moved to Room 5 instead of Room 3.
Đưa ra hướng dẫn | Before you…, make sure… / When you finish, … | Câu hỏi thường hỏi bước đầu tiên hoặc cuối cùng | When you finish, hand in your paper at the front.`,
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: 'Attention, please. The university library will close at six p.m. this Friday because of maintenance work on the heating system. Students who need to return books can use the drop box next to the main entrance.',
              text: 'Why will the library close early on Friday?',
              options: ['Because of maintenance work', 'Because of a public holiday', 'Because of a staff meeting', 'Because of a book sale'],
              explain: 'Người nói nêu rõ “because of maintenance work on the heating system” (bảo trì hệ thống sưởi). Các lý do khác (ngày lễ, họp, bán sách) không được nhắc đến.',
            },
            {
              speak: 'Good morning, passengers. The eight fifteen train to Hai Phong will leave from platform four instead of platform two. We apologise for any inconvenience. Please listen for further announcements.',
              text: 'Which platform will the train leave from?',
              options: ['Platform 4', 'Platform 2', 'Platform 8', 'Platform 15'],
              explain: '“platform four instead of platform two”: thông tin sau instead of (2) là thông tin cũ. Số 8 và 15 là giờ tàu (eight fifteen) – bẫy số.',
            },
            {
              speak: 'Before you start the experiment, put on your safety glasses and gloves. Do not touch any of the bottles on the back table. When you finish, wash your hands and write your results on the white sheet.',
              text: 'What should students do after finishing the experiment?',
              options: ['Wash their hands and record the results', 'Put on safety glasses', 'Move the bottles to the back table', 'Hand in their gloves'],
              explain: '“When you finish, wash your hands and write your results” = rửa tay và ghi kết quả. Đeo kính là việc làm trước khi bắt đầu; các chai trên bàn sau thì không được chạm vào.',
            },
            {
              speak: 'Hello, this is a message for Lan Nguyen from City Dental Clinic. Your appointment on Tuesday has been moved to Thursday at the same time, ten thirty. If this is not convenient, please call us back.',
              text: 'When is the new appointment?',
              options: ['Thursday at 10:30', 'Tuesday at 10:30', 'Thursday at 10:13', 'Tuesday at 3:10'],
              explain: '“has been moved to Thursday at the same time, ten thirty” → thứ Năm lúc 10:30. Tuesday là lịch cũ; 10:13 và 3:10 là bẫy nghe nhầm số.',
            },
            {
              speak: 'Welcome to the City Museum. Photos are allowed in all rooms except the gold collection on the second floor. The café on the ground floor is open until four, and free guided tours start every hour.',
              text: 'Where are visitors NOT allowed to take photos?',
              options: ['In the gold collection room', 'In the café', 'On the ground floor', 'On the guided tour'],
              explain: '“Photos are allowed in all rooms except the gold collection” – except (ngoại trừ) báo hiệu nơi không được chụp ảnh. Chú ý chữ NOT trong câu hỏi.',
            },
            {
              speak: 'Dear members, the swimming pool will be closed next Monday for cleaning. The gym and tennis courts will be open as usual. Members can also use the pool at our Nguyen Trai branch for free that day.',
              text: 'What can members do next Monday?',
              options: ['Swim at another branch for free', 'Use the pool after cleaning', 'Get a free tennis lesson', 'Join a cleaning session'],
              explain: '“Members can also use the pool at our Nguyen Trai branch for free” = bơi miễn phí ở chi nhánh khác. Hồ bơi chính đóng cả ngày; “tennis” chỉ mở như thường lệ, không có lớp miễn phí.',
            },
          ],
        },
        {
          title: 'Nghe số, giờ, giá và địa điểm trong thông báo',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 16,
          summary: 'Luyện nghe chính xác con số – lỗi mất điểm nhiều nhất ở Part 1: phân biệt -teen/-ty qua trọng âm, đọc số phòng, ngày tháng, giá tiền và vị trí tầng.',
          knowledge: `# Kỹ năng
Phân biệt -teen và -ty | -teen nhấn âm cuối (thir-TEEN), -ty nhấn âm đầu (THIR-ty) và âm t thường nhẹ | Nghe trọng âm, không chỉ nghe âm cuối | thirty minutes khác thirteen minutes
Ghi số ngay khi nghe | Vừa nghe vừa ghi nhanh con số ra nháp rồi mới so phương án | Đừng chờ hết bài mới nhớ lại | three-oh-six → ghi 306
Để ý từ báo hiệu loại số | percent, off (giảm giá), each (mỗi cái), every (bao lâu một lần), floor (tầng) | Một thông báo có thể có 3–4 con số, câu hỏi chỉ hỏi một | 20 percent off nhưng notebook 15,000 each
# Phát âm
Đọc số phòng | Đọc từng chữ số, số 0 đọc là oh | Phổ biến trong thông báo trường học | three-oh-six = 306
Đọc ngày | the + số thứ tự + of + tháng | Câu hỏi hay đổi giữa 13th và 30th | the thirtieth of May = 30/5
# Từ vựng
extend | /ɪkˈstend/ | v | gia hạn, kéo dài | The deadline has been extended.
deadline | /ˈdedlaɪn/ | n | hạn chót | The deadline is the thirtieth of May.
submit | /səbˈmɪt/ | v | nộp | Submit your form at the Student Office.
discount | /ˈdɪskaʊnt/ | n | sự giảm giá | Students get a twenty percent discount.
admission | /ədˈmɪʃn/ | n | việc vào cửa, vé vào | Admission is free for children under six.
ground floor | /ˌɡraʊnd ˈflɔː/ | n | tầng trệt | The café is on the ground floor.`,
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: 'The bookshop on campus is having a sale this week. All dictionaries are twenty percent off, and notebooks are only fifteen thousand dong each. The sale ends on Saturday at five o\'clock.',
              text: 'How much is a notebook during the sale?',
              options: ['15,000 dong', '50,000 dong', '20,000 dong', '5,000 dong'],
              explain: '“notebooks are only fifteen thousand dong each” → 15.000 đồng. 20 là phần trăm giảm của từ điển, 5 là giờ kết thúc – bẫy số khác trong bài.',
            },
            {
              speak: 'Students who want to join the English Speaking Club should come to room three-oh-six in Building B at seven o\'clock on Wednesday evening. Please bring your student card.',
              text: 'Where will the club meet?',
              options: ['Room 306, Building B', 'Room 360, Building B', 'Room 306, Building D', 'Room 603, Building B'],
              explain: '“three-oh-six” = 306 (oh là số 0), “Building B”. Chú ý B và D dễ nghe nhầm; 360 và 603 là bẫy đảo số.',
            },
            {
              speak: 'The bus to the airport now leaves every forty minutes, not every thirty minutes as before. The first bus leaves at five forty-five in the morning and the last one at nine p.m.',
              text: 'How often does the airport bus leave now?',
              options: ['Every 40 minutes', 'Every 30 minutes', 'Every 45 minutes', 'Every 14 minutes'],
              explain: '“now leaves every forty minutes, not every thirty minutes as before” – 30 là thông tin cũ. 45 lấy từ giờ xe đầu (five forty-five); 14 là bẫy -teen/-ty.',
            },
            {
              speak: 'The deadline for the scholarship application has been extended. You can now submit your form until the thirtieth of May instead of the thirteenth. Forms must be handed in at the Student Office.',
              text: 'What is the new deadline?',
              options: ['May 30th', 'May 13th', 'March 30th', 'May 3rd'],
              explain: '“until the thirtieth of May instead of the thirteenth” → hạn mới 30/5; 13/5 là hạn cũ. Thirtieth nhấn âm đầu, thirteenth nhấn âm sau.',
            },
            {
              speak: 'Tickets for the school concert cost eighty thousand dong for students and one hundred and twenty thousand for other guests. Children under six can come in free.',
              text: 'How much does a student ticket cost?',
              options: ['80,000 dong', '18,000 dong', '120,000 dong', 'Free'],
              explain: '“eighty thousand dong for students” → 80.000. 120.000 là giá cho khách khác; miễn phí dành cho trẻ dưới 6 tuổi; 18 là bẫy eighteen/eighty.',
            },
            {
              speak: 'Please note that the computer lab on the third floor is closed today. Students can use the computers in the library on the first floor, which is open from eight a.m. to ten p.m.',
              text: 'Where can students use computers today?',
              options: ['In the library on the first floor', 'In the lab on the third floor', 'In the lab on the first floor', 'In the library on the third floor'],
              explain: 'Phòng máy tầng 3 đóng cửa; sinh viên dùng máy ở “the library on the first floor”. Hai phương án ghép sai tầng là bẫy trộn thông tin.',
            },
          ],
        },
        {
          title: 'Listening Part 2: hội thoại về đời sống sinh viên',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 20,
          summary: 'Part 2 gồm 3 hội thoại, mỗi bài 4 câu hỏi. Học cách xác định ai nói gì, nghe ý định – lời từ chối – đề nghị thay thế, và bám thứ tự câu hỏi theo diễn biến hội thoại.',
          knowledge: `# Kỹ năng
Câu hỏi theo thứ tự hội thoại | Đáp án câu 1 thường ở đầu bài, câu cuối ở cuối bài; nghe xong ý nào chọn ngay ý đó | Bỏ lỡ một câu thì chuyển sang câu tiếp, đừng níu lại | Câu 1 hỏi lý do từ chối → nghe ngay sau I'd like to, but…
Phân biệt người nói | Gạch the man / the woman trong câu hỏi; ghi M, W bên cạnh ý nghe được | Bẫy phổ biến: gán việc của người này cho người kia | Woman has a biology lab, man works at the coffee shop
Nghe lời từ chối và đề nghị mới | Sau but, I'm afraid, How about, Could we… instead? là thông tin quyết định | Kế hoạch đầu tiên thường bị huỷ | How about three thirty in the library? → kế hoạch cuối cùng
# Mẫu câu
Từ chối lịch sự | I'd like to, but… / I'm afraid I can't… | Lý do đứng sau but | I'd like to, but I have to work until eight.
Đề nghị thay thế | Could we… instead? / How about…? / Why don't we…? | Đáp án câu hỏi “When will they meet?” | How about three thirty instead?
# Từ vựng
review | /rɪˈvjuː/ | v | ôn lại | We're going to review the grammar.
book | /bʊk/ | v | đặt trước | I'll book a study room.
rent | /rent/ | v | thuê | I'd like to rent a bike for the weekend.
deposit | /dɪˈpɒzɪt/ | n | tiền đặt cọc | You need to pay a deposit.
extra charge | /ˈekstrə tʃɑːdʒ/ | n | phụ phí | There's an extra charge if you are late.
accept | /əkˈsept/ | v | chấp nhận | We only accept ID cards or passports.`,
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: CONV_STUDY,
              text: 'Why can\'t the man join the study group tonight?',
              options: ['He has to work until eight', 'He is sick', 'He has a biology lab', 'He has a test tonight'],
              explain: 'Người nam nói “I have to work at the coffee shop until eight”. “Sick” là lý do người nữ nghỉ học tuần trước; “biology lab” là lịch của người nữ – bẫy gán nhầm người.',
            },
            {
              speak: CONV_STUDY,
              text: 'When will they meet?',
              options: ['Tomorrow at 3:30', 'Tonight at 8:00', 'Tomorrow at 2:00', 'Friday at 3:00'],
              explain: 'Người nam rảnh sau 2 giờ nhưng người nữ có lab đến 3 giờ, nên chốt “three thirty in the library” và người nam đồng ý “Perfect”. Friday là ngày kiểm tra.',
            },
            {
              speak: CONV_STUDY,
              text: 'What does the woman ask the man to bring?',
              options: ['His notes from last week', 'A grammar book', 'A biology report', 'The room key'],
              explain: '“Can you bring your notes from last week? I missed that class” → mang vở ghi tuần trước. Các phương án khác chỉ mượn từ trong bài (grammar, biology, room).',
            },
            {
              speak: CONV_BIKE,
              text: 'How much will the man pay for the rental?',
              options: ['90,000 dong', '50,000 dong', '100,000 dong', '500,000 dong'],
              explain: 'Thuê 2 ngày giá “ninety thousand for two days” và người nam chọn “I’ll take it for two days”. 100.000 là bẫy tính 50 x 2; 500.000 là tiền cọc, không phải tiền thuê.',
            },
            {
              speak: CONV_BIKE,
              text: 'Why does the man pay a deposit?',
              options: ['His student card is not accepted', 'He forgot his passport', 'He wants a better bike', 'He will return the bike late'],
              explain: 'Cửa hàng “only accept ID cards or passports”, không nhận thẻ sinh viên → anh phải đặt cọc. Bài không nói anh quên hộ chiếu.',
            },
            {
              speak: CONV_BIKE,
              text: 'When must the bike be returned?',
              options: ['Before 6 p.m. on Sunday', 'Before 6 p.m. on Saturday', 'On Monday morning', 'Before 9 a.m. on Sunday'],
              explain: '“Before six p.m. on Sunday” – thuê cả cuối tuần nên trả vào chủ nhật. Các phương án khác đổi ngày hoặc giờ.',
            },
          ],
        },
        {
          title: 'Listening Part 3: bài giảng ngắn và ghi chú ý chính',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 20,
          summary: 'Part 3 là 3 bài nói dài (bài giảng, giới thiệu, thuyết trình). Học cách nghe câu chủ đề để trả lời câu hỏi ý chính, ghi chú theo từ chỉ thứ tự First – Second – Finally.',
          knowledge: `# Kỹ năng
Câu hỏi ý chính nằm ở đầu bài | Câu “Today we'll talk about…” hoặc “I'd like to tell you about…” nêu chủ đề | Phương án quá hẹp (chỉ một chi tiết) hoặc quá rộng đều sai | Today we'll talk about sleep and learning → bài nói về giấc ngủ và việc học
Ghi chú bằng từ chỉ thứ tự | Nghe First, Second, Finally, Also để chia ý; ghi mỗi ý 2–3 từ khoá | Không chép cả câu, chỉ ghi danh từ, con số | 1. same bedtime 2. no phone 30 min 3. nap 20 min
Nhận ra paraphrase | Đáp án thường diễn đạt lại: reduce by half = cut by 50 percent; organise information = sort what we learned | Phương án lặp nguyên văn từ trong bài nhiều khi là bẫy | reduce this amount by half → cut the amount of rubbish by half
# Từ vựng
research | /rɪˈsɜːtʃ/ | n | nghiên cứu | Research shows that sleep helps memory.
organise | /ˈɔːɡənaɪz/ | v | sắp xếp, tổ chức | The brain organises new information.
nap | /næp/ | n | giấc ngủ ngắn | A short nap can help.
recycle | /ˌriːˈsaɪkl/ | v | tái chế | Most of the rubbish could be recycled.
volunteer | /ˌvɒlənˈtɪə/ | n | tình nguyện viên | We need volunteers to help.
reduce | /rɪˈdjuːs/ | v | giảm | Our goal is to reduce waste by half.
sign up | /saɪn ʌp/ | v | đăng ký | Please sign up at our stand.`,
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: TALK_SLEEP,
              text: 'What is the talk mainly about?',
              options: ['How sleep helps learning', 'How to make a study timetable', 'Why phones are bad for the eyes', 'How to pass exams without studying'],
              explain: 'Câu mở đầu “Today we’ll talk about sleep and learning” nêu chủ đề. Điện thoại chỉ là một lời khuyên nhỏ (chi tiết), không phải ý chính.',
            },
            {
              speak: TALK_SLEEP,
              text: 'According to the speaker, what happens while we sleep?',
              options: ['The brain organises new information', 'The brain stops working completely', 'We forget most of what we learned', 'We learn new words automatically'],
              explain: '“While we sleep, our brain organises the information we learned during the day.” Các phương án khác trái với bài hoặc không được nhắc đến.',
            },
            {
              speak: TALK_SLEEP,
              text: 'How long should a short afternoon nap be?',
              options: ['About 20 minutes', 'About 30 minutes', 'Seven to eight hours', 'About one hour'],
              explain: '“a short nap of about twenty minutes”. 30 phút là thời gian ngừng dùng điện thoại trước khi ngủ; 7–8 tiếng là giấc ngủ đêm.',
            },
            {
              speak: TALK_RECYCLE,
              text: 'What is the yellow bin for?',
              options: ['Plastic', 'Paper', 'Food waste', 'Glass'],
              explain: '“blue for paper, yellow for plastic and green for food waste”. Khi nghe liệt kê, ghi màu – loại rác thành cặp để không nhầm.',
            },
            {
              speak: TALK_RECYCLE,
              text: 'What is the club\'s goal?',
              options: ['To cut the amount of rubbish by half', 'To recycle two tons of paper every week', 'To build new bins in the canteen', 'To find a job for every volunteer'],
              explain: '“reduce this amount by half” được diễn đạt lại thành “cut … by half”. “Two tons” là lượng rác mỗi tuần năm ngoái, không phải mục tiêu.',
            },
            {
              speak: TALK_RECYCLE,
              text: 'How can students become volunteers?',
              options: ['By signing up at a stand in front of the canteen', 'By sending an email to the club', 'By visiting the club office', 'By calling the university'],
              explain: '“please sign up at our stand in front of the canteen”. Email, văn phòng, điện thoại không được nhắc đến.',
            },
          ],
        },
        {
          title: 'Kiểm tra chương 1: Nghe',
          type: 'QUIZ',
          skill: 'LISTENING',
          durationMin: 20,
          summary: 'Bài kiểm tra Nghe mô phỏng đủ 3 phần của đề VSTEP: thông báo ngắn, hội thoại và bài nói. Đạt 70% để hoàn thành chương.',
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: 'Attention, students. Because of the heavy rain, all outdoor sports activities this afternoon are cancelled. The basketball match will take place in the indoor sports hall at four o\'clock instead.',
              text: 'Where will the basketball match be held?',
              options: ['In the indoor sports hall', 'On the outdoor court', 'In the canteen', 'Nowhere, because it is cancelled'],
              explain: 'Hoạt động ngoài trời bị huỷ nhưng trận bóng rổ “will take place in the indoor sports hall … instead”. Bẫy: nghĩ trận đấu cũng bị huỷ.',
            },
            {
              speak: 'To print documents in the library, first log in with your student number. Then choose the printer called Library Two and press print. Finally, pay at the front desk. Each page costs five hundred dong.',
              text: 'What is the final step to print a document?',
              options: ['Pay at the front desk', 'Log in with your student number', 'Choose the printer', 'Press print'],
              explain: 'Từ “Finally” báo hiệu bước cuối: “pay at the front desk”. Log in là bước đầu (first), chọn máy in và bấm in là bước giữa (then).',
            },
            {
              speak: 'Good afternoon, shoppers. Our supermarket will close in fifteen minutes. Please bring your items to the checkout. Checkouts three and four are open for customers with fewer than five items.',
              text: 'Who can use checkouts three and four?',
              options: ['Customers with fewer than five items', 'Customers who pay by card', 'Staff only', 'Customers with large trolleys'],
              explain: '“Checkouts three and four are open for customers with fewer than five items.” Các đối tượng khác không được nhắc đến.',
            },
            {
              speak: 'Hi Nam, it\'s Hoa. I\'m sorry, but I can\'t meet you for lunch at twelve today. My English class finishes late. Can we meet at one fifteen at the same restaurant? Text me back.',
              text: 'Why does Hoa want to change the lunch time?',
              options: ['Her class finishes late', 'The restaurant is closed', 'She has to work', 'She is ill'],
              explain: 'Lý do nằm ngay sau lời xin lỗi: “My English class finishes late.” Hoa vẫn muốn gặp ở cùng nhà hàng nên nhà hàng không đóng cửa.',
            },
            {
              speak: CONV_JOB,
              text: 'Why didn\'t the woman take the bookshop job?',
              options: ['She has classes in the mornings', 'The pay was too low', 'The shop was too far away', 'She does not like books'],
              explain: 'Hiệu sách cần người “work every morning, and I have classes then” – cô bận học buổi sáng. Lương thấp hay khoảng cách không được nhắc đến.',
            },
            {
              speak: CONV_JOB,
              text: 'When will the interviews take place?',
              options: ['Next Monday', 'On Thursday', 'This weekend', 'Tonight'],
              explain: '“They’ll interview people next Monday.” Thursday là hạn gửi CV, tonight là lúc cô định viết CV – bẫy mốc thời gian.',
            },
            {
              speak: CONV_JOB,
              text: 'Why should the CV be written in English?',
              options: ['The job involves helping children practise English', 'The manager does not speak Vietnamese', 'All CVs must be in English by law', 'The woman wants to practise writing'],
              explain: '“because the job is to help children practise English”. Câu hỏi Why → nghe ngay sau because.',
            },
            {
              speak: TALK_PORTAL,
              text: 'What is the main purpose of the talk?',
              options: ['To explain how to use the student portal', 'To introduce new teachers', 'To describe the exam rules', 'To advertise popular courses'],
              explain: 'Câu đầu “I’d like to explain how to use the student portal” nêu mục đích. Popular courses chỉ là một chi tiết.',
            },
            {
              speak: TALK_PORTAL,
              text: 'When does course registration close?',
              options: ['August 27th', 'August 20th', 'August 21st', 'September 20th'],
              explain: 'Mở ngày 20/8 và “closes one week later, on the twenty-seventh” → 27/8. 20/8 là ngày mở đăng ký.',
            },
            {
              speak: TALK_PORTAL,
              text: 'What should students do if they forget their password?',
              options: ['Click Forgot Password on the portal', 'Go to the student office', 'Email their teacher', 'Phone the Help section'],
              explain: '“don’t come to the office. Just click Forgot Password” – phương án đến văn phòng bị phủ định rõ. Help section dùng cho các vấn đề khác.',
            },
          ],
        },
      ],
    },
    // ===================== 2. ĐỌC =====================
    {
      title: 'Đọc – Reading',
      lessons: [
        {
          title: 'Đọc lướt tìm ý chính và chọn tiêu đề',
          type: 'READING',
          skill: 'READING',
          durationMin: 20,
          summary: 'Đề Đọc VSTEP có 4 bài, mỗi bài 10 câu trong 60 phút. Bài này luyện skimming: đọc câu đầu mỗi đoạn để nắm ý chính, chọn tiêu đề và loại phương án quá hẹp hoặc quá rộng.',
          contentMd: `## Đọc lướt (skimming) trong 2 phút
1. Đọc tiêu đề và câu đầu của từng đoạn.
2. Hỏi: cả bài nói về **ai / cái gì** và **ý tác giả muốn nói gì** về điều đó?
3. Với câu hỏi ý chính, loại phương án chỉ đúng với một đoạn (quá hẹp) hoặc nói chung chung vượt ra ngoài bài (quá rộng).`,
          knowledge: `# Kỹ năng
Đọc câu chủ đề | Đọc câu đầu (đôi khi câu cuối) của mỗi đoạn, ghi 2–3 từ khoá bên lề | Không dịch từng từ khi đang tìm ý chính | Đoạn 3: skills, employers → kỹ năng và nhà tuyển dụng
Loại phương án quá hẹp, quá rộng | Đáp án ý chính phải bao được mọi đoạn; phương án chỉ nhắc một chi tiết là quá hẹp | Câu hỏi tiêu đề cũng làm như vậy | How to teach English to pupils → chỉ là chi tiết ở đoạn 2
Để ý từ đảo ý | However, In fact, but thường mở ra quan điểm chính của tác giả | Câu ngay sau In fact hay là thông điệp chính | In fact, many volunteers say they learn as much as they teach.
# Từ vựng
volunteer | /ˌvɒlənˈtɪə/ | v, n | tình nguyện; tình nguyện viên | She volunteered in a mountain village.
rural | /ˈrʊərəl/ | adj | thuộc nông thôn | Many volunteers work in rural areas.
develop | /dɪˈveləp/ | v | phát triển | Volunteering helps students develop teamwork skills.
candidate | /ˈkændɪdət/ | n | ứng viên | Employers prefer confident candidates.
flexible | /ˈfleksəbl/ | adj | linh hoạt | Volunteers are usually more flexible.
open-minded | /ˌəʊpən ˈmaɪndɪd/ | adj | cởi mở | Be open-minded about new food.`,
          prompt: RP,
          itemType: 'reading',
          items: [
            {
              passage: P_VOLUNTEER,
              text: 'What is the passage mainly about?',
              options: ['What students gain from volunteering in rural areas', 'How to teach English to primary pupils', 'Why tourism companies need more staff', 'The problems of living without the internet'],
              explain: 'Câu “In fact, many volunteers say that they learn as much as they teach” và các đoạn sau (kỹ năng, nhà tuyển dụng, bài học của Thanh) đều nói về lợi ích sinh viên nhận được. Các phương án khác chỉ là chi tiết nhỏ.',
            },
            {
              passage: P_VOLUNTEER,
              text: 'What worried Thanh at first?',
              options: ['Living without the internet', 'Teaching English to children', 'Working with farmers', 'Learning the local language'],
              explain: 'Đoạn 2: “At first, I was worried because I had never lived without the internet.” Dạy tiếng Anh và giúp nông dân là việc cô làm, không phải nỗi lo.',
            },
            {
              passage: P_VOLUNTEER,
              text: 'Why does the manager prefer candidates with volunteer experience?',
              options: ['They are usually more flexible and confident', 'They can speak several local languages', 'They have studied tourism at university', 'They are used to sleeping in simple houses'],
              explain: 'Đoạn 3: “she prefers candidates with volunteer experience because they are usually more flexible and confident”. “Simple houses” xuất hiện ở đoạn 4, nói về khó khăn, không phải lý do tuyển dụng.',
            },
            {
              passage: P_VOLUNTEER,
              text: 'Which title best fits the passage?',
              options: ['Volunteering: Lessons Beyond the Classroom', 'A Travel Guide to Ha Giang', 'How to Find a Job in Tourism', 'The Problems of Rural Schools'],
              explain: 'Tiêu đề phải bao cả bài: tình nguyện giúp sinh viên học được những điều ngoài lớp học. Ha Giang và ngành du lịch chỉ là chi tiết; bài không bàn về vấn đề của trường nông thôn.',
            },
          ],
          bank: [{ source: 'P7', passages: 2, kind: 'b1' }],
        },
        {
          title: 'Đọc tìm chi tiết (scanning) và câu hỏi NOT TRUE',
          type: 'READING',
          skill: 'READING',
          durationMin: 20,
          summary: 'Luyện scanning: gạch từ khoá trong câu hỏi, tìm nhanh tên riêng, con số, mốc giờ trong thông báo và quy định. Cách làm câu NOT TRUE bằng loại trừ từng phương án.',
          contentMd: `## Quy trình scanning
- Gạch **từ khoá không đổi được** trong câu hỏi: tên riêng, con số, ngày giờ, danh từ đặc biệt.
- Lướt mắt tìm đúng từ đó (hoặc từ đồng nghĩa), đọc kỹ 1–2 câu xung quanh.
- Câu **NOT TRUE / NOT mentioned**: kiểm tra từng phương án; phương án nào tìm thấy trong bài thì gạch đi.`,
          knowledge: `# Kỹ năng
Scanning theo từ khoá | Gạch từ khoá trong câu hỏi (laundry, visitors, 11 p.m.), lướt tìm đúng đoạn có tiêu đề hoặc từ đó rồi đọc kỹ | Văn bản thông báo thường chia mục rõ, dùng tiêu đề mục để định vị | How can residents pay for the laundry? → mục Laundry
Câu NOT TRUE làm bằng loại trừ | Đánh dấu T bên cạnh mỗi phương án tìm thấy trong bài; phương án còn lại là đáp án | Cẩn thận phương án chứa từ trong bài nhưng đổi nghĩa (allowed thành not allowed) | Visitors are not allowed to stay overnight → “can stay overnight” là sai
Chú ý từ hạn định | only, all, no longer, instead of, must thường làm thay đổi đáp án | Đọc chậm lại khi gặp các từ này | Cooking is no longer allowed in bedrooms.
# Từ vựng
resident | /ˈrezɪdənt/ | n | người cư trú | All residents must follow the new rules.
register | /ˈredʒɪstə/ | v | đăng ký | Students must register with the office.
employer | /ɪmˈplɔɪə/ | n | chủ lao động | Show a letter from your employer.
overnight | /ˌəʊvəˈnaɪt/ | adv | qua đêm | Visitors cannot stay overnight.
responsible for | /rɪˈspɒnsəbl fə/ | adj | chịu trách nhiệm về | Residents are responsible for cleaning the kitchen.
bill | /bɪl/ | n | hoá đơn | Extra units will be added to the monthly bill.`,
          prompt: RP,
          itemType: 'reading',
          items: [
            {
              passage: P_DORM,
              text: 'What must students who work late do?',
              options: ['Register with the office and show a letter from their employer', 'Ask the guard to open the gate after midnight', 'Pay an extra fee every month', 'Move to a different dormitory'],
              explain: 'Mục Opening hours: sinh viên về muộn vì làm thêm “must register with the dormitory office and show a letter from their employer”. Các phương án khác không có trong bài.',
            },
            {
              passage: P_DORM,
              text: 'Which of the following is NOT true about visitors?',
              options: ['They can stay overnight at weekends', 'They must leave an ID card at reception', 'They can visit until 9 p.m.', 'Family members are allowed to visit'],
              explain: 'Bài viết “Visitors are not allowed to stay overnight” (không có ngoại lệ cuối tuần) → phương án đầu sai với bài, là đáp án. Ba phương án còn lại đều tìm thấy trong mục Visitors.',
            },
            {
              passage: P_DORM,
              text: 'How can residents pay for the laundry?',
              options: ['With a student card', 'In cash at reception', 'By bank transfer', 'With their electricity bill'],
              explain: 'Mục Laundry: “can be paid with a student card”. “Monthly bill” thuộc mục Electricity – bẫy lấy từ của mục khác.',
            },
          ],
          bank: [{ source: 'P7', passages: 2, kind: 'b1' }],
        },
        {
          title: 'Đoán nghĩa từ trong ngữ cảnh và từ quy chiếu',
          type: 'READING',
          skill: 'READING',
          durationMin: 20,
          summary: 'Mỗi bài đọc VSTEP thường có 1–2 câu hỏi từ vựng và 1 câu hỏi quy chiếu (it, they, this). Học cách dùng câu xung quanh, từ trái nghĩa và phép thay thế để đoán nghĩa mà không cần tra từ điển.',
          contentMd: `## Đoán nghĩa từ mới
- Đọc **câu chứa từ + câu trước và sau**.
- Tìm manh mối: định nghĩa sau dấu hai chấm, ví dụ (such as, for example), từ đối lập (but, rather than).
- Thay từng phương án vào chỗ từ đó: phương án nào giữ nguyên nghĩa câu là đáp án.

## Từ quy chiếu
Đi ngược lên trước, tìm danh từ **cùng số (ít / nhiều)** và hợp nghĩa khi thay vào.`,
          knowledge: `# Kỹ năng
Thay thế phương án | Đặt từng phương án vào vị trí từ được hỏi, đọc lại cả câu; nghĩa câu không đổi là đáp án | Đừng chọn nghĩa phổ biến nhất của từ, chọn nghĩa hợp ngữ cảnh | retrieve vocabulary when we need it → bring back
Dùng manh mối đối lập | rather than, but, while, instead of đặt hai ý ngược nhau; biết một vế sẽ đoán được vế kia | Manh mối thường nằm ngay trong câu | learn words in context rather than in isolation → in isolation = đứng một mình
Tìm từ quy chiếu | it/they/this thay cho danh từ đứng trước; kiểm tra số ít/nhiều và thử thay vào | Danh từ gần nhất chưa chắc đúng | forget half of new information if they do not review it → it = new information
# Từ vựng
review | /rɪˈvjuː/ | v | ôn lại | Review new words after one day.
repetition | /ˌrepəˈtɪʃn/ | n | sự lặp lại | Spaced repetition helps memory.
context | /ˈkɒntekst/ | n | ngữ cảnh | Learn words in context.
technique | /tekˈniːk/ | n | kỹ thuật, phương pháp | This is a useful technique.
recognise | /ˈrekəɡnaɪz/ | v | nhận ra | I can recognise the word but cannot use it.
retrieve | /rɪˈtriːv/ | v | lấy lại, gợi lại | Speaking helps us retrieve words quickly.
# Mệnh đề
Mệnh đề quan hệ chỉ vật | which, that | Đại từ quan hệ cũng là một dạng quy chiếu | Many apps use a method which shows words again at the right time.`,
          prompt: RP,
          itemType: 'reading',
          items: [
            {
              passage: P_FORGET,
              text: "The word \"it\" in paragraph 1 (\"if they do not review it\") refers to ______.",
              options: ['new information', 'a day', 'memory', 'the forgetting curve'],
              explain: 'Thay vào câu: “people forget about half of new information within a day if they do not review new information” – hợp nghĩa. Không ai “ôn lại một ngày”; “memory” và “forgetting curve” không phải thứ được ôn.',
            },
            {
              passage: P_FORGET,
              text: "The word \"retrieve\" in paragraph 4 is closest in meaning to ______.",
              options: ['bring back', 'throw away', 'write down', 'translate'],
              explain: 'Câu đối lập: đọc, nghe giúp “recognise”, còn nói, viết giúp “retrieve it quickly when we need it” = lấy lại, gợi lại khi cần → bring back. “Throw away” ngược nghĩa.',
            },
            {
              passage: P_FORGET,
              text: 'According to the passage, what does spaced repetition involve?',
              options: ['Reviewing words at increasing intervals', 'Learning one hundred words a day', 'Studying only before an exam', 'Repeating a word ten times in one evening'],
              explain: 'Đoạn 2 giải thích ngay sau dấu hai chấm: ôn sau 1 ngày, rồi 3 ngày, rồi 1 tuần – khoảng cách tăng dần (increasing intervals). Đây là kiểu định nghĩa sau dấu hai chấm.',
            },
            {
              passage: P_FORGET,
              text: "The phrase \"in isolation\" in paragraph 3 means ______.",
              options: ['on its own, without other words', 'in a quiet room', 'with a group of friends', 'in a foreign country'],
              explain: '“in context rather than in isolation” – rather than đặt hai ý đối lập; ví dụ sau đó so sánh từ “deadline” trong câu với “on its own”. Vậy in isolation = đứng riêng lẻ. “Quiet room” là nghĩa đen dễ gây nhầm.',
            },
          ],
          bank: [{ source: 'P7', passages: 2, kind: 'b1' }],
        },
        {
          title: 'Câu hỏi suy luận, mục đích và thái độ tác giả',
          type: 'READING',
          skill: 'READING',
          durationMin: 20,
          summary: 'Câu hỏi suy luận (infer, imply, suggest) và mục đích (purpose) là dạng khó nhất ở bậc 3. Học cách tìm bằng chứng trong bài, tránh suy diễn quá xa và nhận ra thái độ qua từ ngữ của người viết.',
          contentMd: `## Ba bước làm câu suy luận
1. Xác định đoạn liên quan qua từ khoá.
2. Tìm **bằng chứng** trong bài cho từng phương án.
3. Chọn phương án **chắc chắn đúng** dựa trên bằng chứng; loại phương án “có thể đúng” nhưng bài không nói.

Mục đích của thư / email thường nằm ở câu **I am writing to…**.`,
          knowledge: `# Kỹ năng
Suy luận có bằng chứng | Mỗi đáp án suy luận phải chỉ ra được câu chứng minh trong bài; phương án nghe hợp lý nhưng không có bằng chứng là sai | Tránh dùng hiểu biết cá nhân thay cho bài đọc | He was very patient with beginners like me → hài lòng với giáo viên
Mục đích văn bản | Đọc câu đầu và câu cuối; thư thường ghi rõ I am writing to… | Ý phụ (khen, chê) không phải mục đích chính | I am writing to give you some feedback → mục đích: góp ý
Thái độ qua từ ngữ | Từ tích cực (enjoyed, loved, patient) và tiêu cực (problems, broken) cho biết người viết nghĩ gì về từng mặt | Thái độ có thể trộn: hài lòng phần này, phàn nàn phần khác | However, there were a few problems.
# Từ vựng
feedback | /ˈfiːdbæk/ | n | ý kiến phản hồi | Thank you for your feedback.
patient | /ˈpeɪʃnt/ | adj | kiên nhẫn | The chef was patient with beginners.
advertisement | /ədˈvɜːtɪsmənt/ | n | quảng cáo | The advertisement said ten students.
in advance | /ɪn ədˈvɑːns/ | adv | trước | Nobody told us in advance.
inform | /ɪnˈfɔːm/ | v | thông báo | Please inform students of any changes.
unexpected | /ˌʌnɪkˈspektɪd/ | adj | bất ngờ | Unexpected problems can happen.`,
          prompt: RP,
          itemType: 'reading',
          items: [
            {
              passage: P_COOKING,
              text: 'What is the main purpose of the email?',
              options: ['To give feedback on a course', 'To book an advanced course', 'To ask for a full refund', 'To apply for a job as a chef'],
              explain: 'Câu đầu: “I am writing to give you some feedback on the Vietnamese cooking course”. Khoá nâng cao chỉ được nhắc ở cuối như dự định; thư không đòi hoàn tiền.',
            },
            {
              passage: P_COOKING,
              text: 'What can be inferred about David?',
              options: ['He was generally satisfied with the teacher', 'He is a professional cook', 'He will not return to the centre', 'He taught the class on Sunday'],
              explain: 'Bằng chứng: cảm ơn Chef Tuan, khen giải thích rõ và kiên nhẫn. Anh tự nhận là “beginner” nên không phải đầu bếp chuyên nghiệp, và anh định học tiếp khoá nâng cao nên vẫn quay lại.',
            },
            {
              passage: P_COOKING,
              text: 'Which problem does David mention?',
              options: ['The class was larger than advertised', 'The chef arrived late', 'The ingredients were not fresh', 'The course was too expensive'],
              explain: 'Quảng cáo ghi tối đa 10 học viên nhưng lớp có 18 người → lớp đông hơn quảng cáo. Ngoài ra chỉ có lỗi điều hoà; các phương án khác không có trong thư.',
            },
          ],
          bank: [{ source: 'P7', passages: 2, kind: 'b1' }],
        },
        {
          title: 'Kiểm tra chương 2: Đọc',
          type: 'QUIZ',
          skill: 'READING',
          durationMin: 25,
          summary: 'Bài kiểm tra Đọc gồm bài báo, thông báo và bài đọc ngân hàng đề với đủ dạng câu: ý chính, chi tiết, từ vựng, suy luận, NOT TRUE. Đạt 70% để hoàn thành chương.',
          prompt: RP,
          itemType: 'reading',
          items: [
            {
              passage: P_CYCLING,
              text: 'What is the passage mainly about?',
              options: ['The return of cycling among university students', 'The history of motorbikes in Vietnam', 'How to repair a bicycle', 'Air pollution in Ho Chi Minh City'],
              explain: 'Câu cuối đoạn 1 “bicycles have started to return” là ý chính; các đoạn sau nói lý do, hỗ trợ của trường, ý kiến phản đối. Xe máy và ô nhiễm chỉ là chi tiết.',
            },
            {
              passage: P_CYCLING,
              text: 'What percentage of students cycled to class at least twice a week in 2019?',
              options: ['5 percent', '18 percent', '15 percent', '60 percent'],
              explain: '“18 percent now … compared with just 5 percent in 2019”. 18% là hiện nay; 15 là số km của Quang; 600 là số sinh viên được khảo sát.',
            },
            {
              passage: P_CYCLING,
              text: "The word \"scheme\" in paragraph 3 is closest in meaning to ______.",
              options: ['programme', 'problem', 'competition', 'building'],
              explain: '“a bike-sharing scheme, which allows students to borrow a bicycle” – một chương trình/kế hoạch cho mượn xe → programme. Thay “problem” vào câu sẽ vô nghĩa.',
            },
            {
              passage: P_CYCLING,
              text: 'Why doesn\'t Quang cycle to campus?',
              options: ['He lives far away and there are no safe bike lanes', 'He cannot afford a bicycle', 'He prefers going to the gym', 'His university has no bicycle parking'],
              explain: 'Quang “lives fifteen kilometres from campus” và nói “If there were safe bike lanes, I would try it” → ở xa và thiếu làn xe đạp an toàn. Câu điều kiện loại 2 cho thấy hiện tại chưa có.',
            },
            {
              passage: P_CYCLING,
              text: 'What can be inferred from the last paragraph?',
              options: ['A lack of bike lanes may stop cycling from growing', 'Most experts dislike cycling', 'Cities have already built enough cycle lanes', 'Cycling will soon replace motorbikes completely'],
              explain: 'Chuyên gia nói thành phố “must build proper cycle lanes if they want the number of cyclists to keep growing” → nếu không có làn đường, xu hướng có thể dừng lại. Phương án “đã đủ làn” trái với bài; “thay thế hoàn toàn” là suy diễn quá xa.',
            },
            {
              passage: P_SUMMER,
              text: 'Which course requires a test before registration?',
              options: ['Academic Writing', 'English Conversation', 'Korean for Beginners', 'Business English'],
              explain: 'Mục Academic Writing: “Students must take a short placement test before registering.” Korean không yêu cầu kiến thức trước; Business English không có trong thông báo.',
            },
            {
              passage: P_SUMMER,
              text: 'When do English Conversation classes take place?',
              options: ['On Monday and Wednesday evenings', 'On Saturday mornings', 'On Tuesday and Thursday afternoons', 'Every evening from 6 to 8 p.m.'],
              explain: '“Classes meet on Monday and Wednesday evenings from 6 to 8 p.m.” Saturday là lớp Viết học thuật, Tuesday–Thursday là lớp tiếng Hàn.',
            },
            {
              passage: P_SUMMER,
              text: 'What is included in the fee for Korean for Beginners?',
              options: ['All books', 'A placement test', 'A dictionary account', 'A free trial week'],
              explain: '“All books are included in the fee of 2,000,000 dong.” Tài khoản từ điển là quà cho người đăng ký sớm, không gắn với học phí lớp tiếng Hàn.',
            },
            {
              passage: P_SUMMER,
              text: 'How can students get a free online dictionary account?',
              options: ['By registering before 10 June', 'By taking two courses', 'By being a student of the university', 'By visiting Room 204'],
              explain: '“Students who register before 10 June will also get a free online dictionary account.” Là sinh viên của trường được giảm 15%, không phải được tài khoản từ điển.',
            },
            {
              passage: P_SUMMER,
              text: 'Which of the following is NOT stated in the notice?',
              options: ['Students can get a refund at any time', 'Each class has a maximum of 20 students', 'Students can register online', 'Students of the university get a discount'],
              explain: 'Thông báo ghi “fees cannot be refunded after the first week” → không thể hoàn tiền bất cứ lúc nào. Ba phương án còn lại đều có trong bài (20 học viên, form trên website, giảm 15%).',
            },
          ],
          bank: [{ source: 'P7', passages: 2, kind: 'b1' }],
        },
      ],
    },
    // ===================== 3. VIẾT =====================
    {
      title: 'Viết – Task 1 thư & Task 2 bài luận',
      lessons: [
        {
          title: 'Task 1: phân tích đề thư và trả lời đủ 3 gạch đầu dòng',
          type: 'VIDEO',
          skill: 'WRITING',
          durationMin: 20,
          summary: 'Task 1 yêu cầu viết thư/email ít nhất 120 từ trong 20 phút. Học cách xác định người nhận, mục đích, giọng văn và biến 3 gạch đầu dòng thành 3 đoạn thân bài – tiêu chí Task fulfilment.',
          knowledge: `# Kỹ năng
Phân tích đề trong 2 phút | Trả lời 3 câu: Viết cho ai? Vì sao viết? Cần nói những ý nào? Gạch chân động từ ở mỗi gạch đầu dòng (thank, describe, ask) | Thiếu một gạch đầu dòng sẽ bị trừ điểm nặng ở Task fulfilment | thank – describe – ask → 3 đoạn thân bài
Dàn bài 5 phần | Lời chào → câu mở nêu lý do viết → 3 đoạn cho 3 ý → câu kết → lời chào cuối và tên | Mỗi đoạn thân bài 2–3 câu: ý chính + chi tiết | Dear Mrs Mai, / I am writing to thank you… / … / Best wishes, Lan
Phân bổ thời gian | 3 phút đọc đề và lập ý, 14 phút viết khoảng 130–150 từ, 3 phút soát lỗi | Viết quá dài làm mất thời gian Task 2 (chiếm gấp đôi điểm) | Đặt mốc 20 phút trên đồng hồ
# Mẫu câu
Mở thư nêu lý do | I am writing to + V… | Dùng được cho thư trang trọng và bán trang trọng | I am writing to thank you for your hospitality.
Nhờ vả lịch sự | I wonder if you could… / Would you mind + V-ing…? | Dùng khi nhờ gửi đồ, hỏi thông tin | I wonder if you could post it to me.
Đề nghị giúp đỡ | If you like, I can… / I'd be happy to… | Dùng cho thư cho bạn bè | If you like, I can pick you up at the airport.
# Từ vựng
hospitality | /ˌhɒspɪˈtæləti/ | n | lòng hiếu khách | Thank you for your warm hospitality.
recommend | /ˌrekəˈmend/ | v | giới thiệu, gợi ý | I recommend visiting the night market.
postage | /ˈpəʊstɪdʒ/ | n | cước bưu điện | I will pay for the postage.
charger | /ˈtʃɑːdʒə/ | n | bộ sạc | I left my charger in the room.
show someone around | /ʃəʊ ˈsʌmwʌn əˈraʊnd/ | v | dẫn ai đi tham quan | I can show you around the old town.`,
          prompt: WP,
          itemType: 'writing',
          items: [
            {
              passage: W_HOMESTAY,
              text: 'What tone is most suitable for this email?',
              options: ['Polite and friendly (semi-formal)', 'Very informal, with slang', 'Extremely formal, like a legal letter', 'Short and direct, like a text message'],
              explain: 'Mrs Mai là chủ homestay – không phải bạn thân nhưng đã có quan hệ thân thiện → bán trang trọng: lịch sự, ấm áp. Tiếng lóng hoặc văn phong pháp lý đều không phù hợp người nhận.',
            },
            {
              passage: W_HOMESTAY,
              text: 'Which sentence best answers the third bullet point?',
              options: ['I think I left my black charger on the desk in my room, so I wonder if you could post it to me. I will, of course, pay for the postage.', 'I enjoyed your breakfasts very much, especially the strawberry jam.', 'Thank you so much for letting me stay in your lovely house.', 'I lost something. Please send.'],
              explain: 'Gạch đầu dòng 3 gồm 2 việc: nói để quên đồ VÀ nhờ gửi lại. Câu đầu làm đủ cả hai, lại lịch sự (I wonder if you could…). Câu 2, 3 trả lời ý 2 và ý 1; câu cuối cụt, thiếu lịch sự.',
            },
            {
              passage: W_HOMESTAY,
              text: 'Which opening sentence is best?',
              options: ['I am writing to thank you for the wonderful time I had at your homestay last week.', 'Hey Mai, what\'s up?', 'I am writing to complain about my stay at your homestay.', 'My name is Lan, I am 20 years old and I am a student.'],
              explain: 'Câu mở cần nêu lý do viết và phù hợp giọng văn. “Hey… what’s up” quá suồng sã; “complain” sai mục đích; giới thiệu tuổi tác không liên quan và chủ nhà đã biết người viết.',
            },
            {
              passage: W_FRIEND,
              text: 'Which plan covers all three bullet points?',
              options: ['Best time: December (cool, dry) – Places: the old market, the beach – Offer: pick Jack up at the airport', 'Best time: December – Places: the old market, the beach – My studies at university', 'Places: the old market, the beach – Offer: pick Jack up – The weather in Australia', 'Best time: December – Offer: pick Jack up – My favourite films'],
              explain: 'Dàn ý đúng phải có đủ: thời điểm (best time), địa điểm (places), lời đề nghị giúp (offer). Các dàn ý khác thiếu một ý và thêm ý lạc đề (việc học, thời tiết Úc, phim).',
            },
            {
              passage: W_FRIEND,
              text: 'Which sentence is the best way to offer help?',
              options: ['If you like, I can pick you up at the airport and show you around for the first two days.', 'You must pick me up at the airport.', 'Can you help me with my English homework?', 'I offer you the help in the airport.'],
              explain: '“If you like, I can…” là mẫu đề nghị giúp tự nhiên, kèm chi tiết cụ thể. Câu 2 đảo vai và mang tính ra lệnh; câu 3 là nhờ vả chứ không phải đề nghị; câu 4 sai ngữ pháp và không tự nhiên.',
            },
            {
              text: 'What is the best plan for VSTEP Writing Task 1?',
              options: ['Write about 130–150 words in 20 minutes and leave 2–3 minutes to check', 'Write exactly 120 words in 40 minutes', 'Write at least 250 words in 20 minutes', 'Write about 80 words in 10 minutes'],
              explain: 'Task 1 yêu cầu tối thiểu 120 từ, gợi ý 20 phút. Viết 130–150 từ cho an toàn và dành thời gian soát lỗi. 250 từ/40 phút là yêu cầu của Task 2.',
            },
          ],
        },
        {
          title: 'Task 1: thư trang trọng và thân mật – mở thư, kết thư, giọng văn',
          type: 'VIDEO',
          skill: 'WRITING',
          durationMin: 18,
          summary: 'Phân biệt thư trang trọng (gửi cơ quan, người lạ) và thân mật (gửi bạn bè, người thân): lời chào, câu mở, cách yêu cầu, câu kết và lời chào cuối – chọn sai giọng văn là lỗi trừ điểm phổ biến.',
          knowledge: `# Kỹ năng
Chọn giọng văn theo người nhận | Cơ quan, người lạ, cấp trên → trang trọng; bạn bè, người thân → thân mật; người quen không thân → bán trang trọng | Giữ một giọng văn xuyên suốt, không trộn | Dear Sir or Madam đi với I would be grateful if…
Ghép cặp chào – kết | Dear Sir or Madam → Yours faithfully; Dear Mr/Ms + họ → Yours sincerely; Dear/Hi + tên → Best wishes, Take care | Thói quen của giám khảo: nhìn ngay mở và kết thư | Dear Ms Hanh … Yours sincerely, David Brown
Tránh viết tắt trong thư trang trọng | Thư trang trọng viết đầy đủ I am, I would; thư thân mật dùng I'm, I'd | Không dùng tiếng lóng (wanna, gonna) ở bất kỳ loại thư nào trong bài thi | I am writing to complain about…
# Mẫu câu
Mở thư trang trọng | I am writing to enquire about / complain about / apply for… | Nêu mục đích ngay câu đầu | I am writing to enquire about your summer courses.
Mở thư thân mật | Thanks for your email. / Sorry I haven't written for ages. | Có thể hỏi thăm ngắn | It was great to hear from you.
Yêu cầu trang trọng | I would be grateful if you could… / Could you please…? | Lịch sự hơn I want… | I would be grateful if you could send me a brochure.
Kết thư trang trọng | I look forward to hearing from you. | Đặt ngay trước Yours sincerely/faithfully | I look forward to hearing from you.
# Từ vựng
enquire | /ɪnˈkwaɪə/ | v | hỏi thông tin | I am writing to enquire about the course.
complain | /kəmˈpleɪn/ | v | phàn nàn | I would like to complain about the service.
grateful | /ˈɡreɪtfl/ | adj | biết ơn | I would be grateful for your help.
apologise | /əˈpɒlədʒaɪz/ | v | xin lỗi | I apologise for the late reply.
brochure | /ˈbrəʊʃə/ | n | tờ giới thiệu | Please send me a brochure.`,
          prompt: WP,
          itemType: 'writing',
          items: [
            {
              text: 'Which greeting is correct for a formal letter to someone whose name you do not know?',
              options: ['Dear Sir or Madam,', 'Hi there,', 'Dear friend,', 'Hello Sir or Madam!'],
              explain: 'Không biết tên người nhận trong thư trang trọng → “Dear Sir or Madam,”. “Hi there” và “Dear friend” thân mật; “Hello… !” sai quy ước thư.',
            },
            {
              text: "If you begin a letter with \"Dear Sir or Madam,\", which closing is correct?",
              options: ['Yours faithfully,', 'Yours sincerely,', 'Love,', 'See you soon,'],
              explain: 'Theo quy ước Anh – Anh: Dear Sir or Madam → Yours faithfully; Dear Mr/Ms + tên → Yours sincerely. “Love” và “See you soon” chỉ dùng cho người thân.',
            },
            {
              text: 'Which closing is most appropriate for an email to a close friend?',
              options: ['Take care and write soon,', 'Yours faithfully,', 'I look forward to hearing from you at your earliest convenience.', 'Respectfully yours,'],
              explain: '“Take care and write soon” thân mật, tự nhiên với bạn thân. Ba phương án còn lại quá trang trọng, nghe xa cách với bạn bè.',
            },
            {
              text: 'Choose the most formal way to make a request.',
              options: ['I would be grateful if you could send me more information about the course.', 'Send me more info about the course.', 'Can you tell me more about the course, mate?', 'I want more information about the course now.'],
              explain: '“I would be grateful if you could…” là mẫu yêu cầu trang trọng chuẩn. Câu mệnh lệnh, “info”, “mate” và “I want… now” đều suồng sã hoặc thiếu lịch sự.',
            },
            {
              text: 'Choose the best opening line for an email to a close friend you have not written to for a while.',
              options: ['Sorry I haven\'t written for ages – I\'ve been really busy with exams.', 'I am writing to inform you that I have been busy.', 'With reference to your last letter, I apologise for the delay.', 'Dear Sir, I hope this letter finds you well.'],
              explain: 'Câu đầu thân mật, có viết tắt và giải thích tự nhiên. “I am writing to inform you”, “With reference to” là văn phong công việc; “Dear Sir” sai người nhận.',
            },
            {
              text: 'Which sentence states the purpose of a complaint letter most appropriately?',
              options: ['I am writing to complain about the poor service I received at your restaurant on 12 March.', 'Your restaurant is the worst in the city and I hate it.', 'I want to say something about your restaurant.', 'Hi, I had a bad dinner at your place.'],
              explain: 'Thư phàn nàn cần lịch sự, rõ mục đích và có chi tiết (thời gian, vấn đề). Câu 2 thô lỗ, câu 3 mơ hồ, câu 4 quá thân mật.',
            },
            {
              text: 'Choose the most appropriate final sentence for a formal letter.',
              options: ['I look forward to hearing from you.', 'Write back soon, OK?', 'Bye for now!', 'That\'s all, thanks.'],
              explain: '“I look forward to hearing from you.” là câu kết chuẩn của thư trang trọng (look forward to + V-ing). Các câu khác thân mật hoặc cộc lốc.',
            },
          ],
        },
        {
          title: 'Task 2: dàn ý bài luận 4–5 đoạn và câu chủ đề',
          type: 'VIDEO',
          skill: 'WRITING',
          durationMin: 22,
          summary: 'Task 2 là bài luận ít nhất 250 từ trong 40 phút. Học cách nhận dạng đề (thảo luận hai mặt, ưu – nhược, đồng ý – phản đối), viết mở bài bằng cách diễn đạt lại đề, câu luận điểm và câu chủ đề cho từng đoạn thân bài.',
          knowledge: `# Kỹ năng
Nhận dạng đề | Discuss both views → 2 đoạn cho 2 quan điểm + ý kiến riêng; advantages and disadvantages → 1 đoạn ưu, 1 đoạn nhược; agree or disagree → các đoạn ủng hộ lập trường | Đọc câu hỏi cuối đề để biết dạng | Discuss both views and give your own opinion
Mở bài 2 câu | Câu 1 diễn đạt lại đề bằng từ của mình; câu 2 là luận điểm (thesis) nêu rõ hướng bài | Không chép nguyên văn đề – giám khảo không tính từ chép | There is a debate about whether… In my opinion…
Câu chủ đề – giải thích – ví dụ | Mỗi đoạn thân bài: 1 câu chủ đề nêu ý chính, 2 câu giải thích, 1 ví dụ cụ thể | Ví dụ từ đời sống sinh viên Việt Nam rất có sức thuyết phục | One main advantage of part-time work is that…
# Mẫu câu
Diễn đạt lại đề | There is a debate about whether… / Many people believe that…, while others argue that… | Thay từ đồng nghĩa: focus on = concentrate on | Many people believe students should work, while others argue they should concentrate on studying.
Nêu ý kiến | In my opinion, … / I believe that… | Đặt cuối mở bài và nhắc lại ở kết bài | I believe a part-time job is useful if it is not too demanding.
Kết bài | To sum up, … / In conclusion, … | Không đưa ý mới vào kết bài | To sum up, although study should come first, …
# Từ vựng
debate | /dɪˈbeɪt/ | n | cuộc tranh luận | There is a debate about part-time jobs.
concentrate on | /ˈkɒnsntreɪt ɒn/ | v | tập trung vào | Students should concentrate on their studies.
advantage | /ədˈvɑːntɪdʒ/ | n | lợi thế, ưu điểm | One advantage is practical experience.
budget | /ˈbʌdʒɪt/ | n | ngân sách, kế hoạch chi tiêu | Students learn to plan a monthly budget.
valuable | /ˈvæljuəbl/ | adj | quý giá | Work gives students valuable experience.`,
          prompt: WP,
          itemType: 'writing',
          items: [
            {
              passage: W_PARTTIME,
              text: 'Which is the best paraphrase of the topic for the introduction?',
              options: ['There is a debate about whether students should work part-time or concentrate fully on their studies.', 'Some people think that university students should have a part-time job while studying.', 'Part-time jobs are bad for everyone.', 'I will write about jobs and money in this essay.'],
              explain: 'Câu đầu diễn đạt lại cả hai quan điểm bằng từ khác (debate, concentrate fully). Câu 2 chép nguyên văn đề; câu 3 phiến diện; câu 4 mơ hồ, không bám đề.',
            },
            {
              passage: W_PARTTIME,
              text: 'Which thesis statement is the clearest?',
              options: ['In my opinion, a part-time job can be useful if students work no more than 15 hours a week.', 'There are many opinions about this topic.', 'Students and jobs are very interesting.', 'I don\'t know which opinion is right.'],
              explain: 'Đề yêu cầu “give your own opinion” → thesis phải nêu rõ quan điểm và giới hạn. Ba câu còn lại không có lập trường.',
            },
            {
              passage: W_PARTTIME,
              text: 'Which is the best topic sentence for a body paragraph supporting part-time jobs?',
              options: ['One main advantage of part-time work is that it helps students develop practical skills.', 'My cousin works at a coffee shop.', 'There are many coffee shops in Ha Noi.', 'In conclusion, part-time jobs are good.'],
              explain: 'Câu chủ đề phải nêu một ý chính khái quát cho cả đoạn. Chuyện người anh họ là ví dụ (đặt sau); “In conclusion” dùng cho kết bài.',
            },
            {
              passage: W_PARTTIME,
              text: 'Which structure is the most logical for this essay?',
              options: ['Introduction – View 1 – View 2 – Conclusion with own opinion', 'Conclusion – Introduction – View 1 – View 2', 'View 1 – View 2 – Introduction', 'Introduction – many short examples without paragraphs'],
              explain: 'Đề “Discuss both views and give your own opinion” → mở bài, mỗi quan điểm một đoạn, kết bài nhắc lại ý kiến. Viết không chia đoạn bị trừ điểm Organisation.',
            },
            {
              text: "Topic sentence: \"Working part-time can teach students to manage money.\" Which sentence supports it best?",
              options: ['For example, students who earn their own money often learn to plan a monthly budget.', 'Money is made of paper and plastic.', 'Many students like shopping online.', 'Some jobs are very boring.'],
              explain: 'Câu hỗ trợ phải chứng minh ý “học quản lý tiền” – lập ngân sách hàng tháng là ví dụ trực tiếp. Các câu khác không liên quan hoặc lạc ý.',
            },
            {
              passage: W_PARTTIME,
              text: 'Which sentence is the best conclusion for the essay?',
              options: ['To sum up, although studying should come first, a suitable part-time job can bring students valuable experience.', 'Finally, another reason is that students can meet new friends.', 'In conclusion, I will discuss the advantages next.', 'That is all I want to say, thank you.'],
              explain: 'Kết bài tóm lại hai mặt và nhắc lại quan điểm. Câu 2 đưa thêm ý mới; câu 3 mâu thuẫn (kết bài nhưng định bàn tiếp); câu 4 giống văn nói.',
            },
          ],
        },
        {
          title: 'Task 2: phát triển ý, từ nối và sửa lỗi câu',
          type: 'VIDEO',
          skill: 'WRITING',
          durationMin: 22,
          summary: 'Nâng điểm Organisation và Grammar: dùng từ nối đúng quan hệ ý (tương phản, kết quả, ví dụ, bổ sung), sửa câu chạy dài (run-on), sắp xếp ý mạch lạc và thay từ đơn giản bằng từ học thuật vừa sức B1.',
          knowledge: `# Kỹ năng
Chọn từ nối theo quan hệ ý | Tương phản: However, Although; kết quả: As a result, Therefore; ví dụ: For example; bổ sung: In addition, Moreover | Đọc cả hai câu, xác định quan hệ rồi mới chọn | Online classes save time. However, they can make students feel lonely.
Sửa câu run-on | Hai mệnh đề độc lập không được nối bằng dấu phẩy hay viết liền; dùng dấu chấm, liên từ (but, so) hoặc Although/Because | Lỗi phổ biến nhất của bài viết B1 | Public transport is cheap, but many people still prefer motorbikes.
Phát triển ý theo chuỗi | Ý chính → giải thích vì sao → ví dụ → kết quả; mỗi câu nối với câu trước | Câu sau phải có từ chỉ lại câu trước (this, these, such) | Cities have many companies, so graduates have more choices.
# Ngữ pháp
Hoà hợp chủ ngữ – động từ | One of + N số nhiều + V số ít | Chủ ngữ là One, không phải danh từ số nhiều phía sau | One of the biggest problems is traffic jams.
Although và but | Although + mệnh đề, mệnh đề (không dùng thêm but) | Chỉ chọn một liên từ | Although it was late, we kept working.
# Từ vựng
however | /haʊˈevə/ | adv | tuy nhiên | However, there are some drawbacks.
as a result | /æz ə rɪˈzʌlt/ | phr | kết quả là | As a result, they spend less time outdoors.
positive | /ˈpɒzətɪv/ | adj | tích cực | Reading has a positive effect on children.
opportunity | /ˌɒpəˈtjuːnəti/ | n | cơ hội | Cities offer more job opportunities.
flexibility | /ˌfleksəˈbɪləti/ | n | sự linh hoạt | Online learning offers flexibility.`,
          prompt: WP,
          itemType: 'writing',
          items: [
            {
              text: "Choose the best connector: \"Online classes save travel time. _____, they can make students feel lonely.\"",
              options: ['However', 'Therefore', 'For example', 'In addition'],
              explain: 'Câu 1 nêu ưu điểm, câu 2 nêu nhược điểm → quan hệ tương phản → However. Therefore chỉ kết quả, In addition chỉ bổ sung cùng chiều.',
            },
            {
              text: "Choose the best connector: \"Many young people use social media for hours every day. _____, they may spend less time talking face to face.\"",
              options: ['As a result', 'On the other hand', 'In contrast', 'For instance'],
              explain: 'Dùng mạng xã hội nhiều → hệ quả là ít trò chuyện trực tiếp → As a result. On the other hand / In contrast dùng cho hai ý đối lập.',
            },
            {
              text: "Which is the correct way to fix this run-on sentence? \"Public transport is cheap many people still prefer motorbikes.\"",
              options: ['Although public transport is cheap, many people still prefer motorbikes.', 'Public transport is cheap, many people still prefer motorbikes.', 'Public transport is cheap because many people still prefer motorbikes.', 'Public transport cheap, and many people still prefer motorbikes.'],
              explain: 'Although nối hai mệnh đề và thể hiện đúng quan hệ tương phản. Câu 2 vẫn là lỗi comma splice; câu 3 sai quan hệ nhân quả; câu 4 thiếu động từ “is”.',
            },
            {
              passage: {
                title: 'Draft sentences',
                content: `(1) For instance, a student who misses a class can watch the recorded lecture at home.
(2) Online learning offers great flexibility.
(3) This means that he or she does not fall behind the rest of the class.`,
              },
              text: 'Which is the most logical order for these sentences?',
              options: ['2 – 1 – 3', '1 – 3 – 2', '3 – 2 – 1', '2 – 3 – 1'],
              explain: '(2) là câu chủ đề, (1) bắt đầu bằng For instance đưa ví dụ, (3) dùng “he or she” chỉ lại “a student” ở câu (1) nên phải đứng sau (1).',
            },
            {
              text: "Which sentence best develops the idea \"Living in a city offers more job opportunities\"?",
              options: ['Large cities have many companies and factories, so graduates can choose from a wider range of jobs.', 'Cities are very noisy and crowded.', 'I love living in the city.', 'Many people live in Ho Chi Minh City.'],
              explain: 'Câu đầu giải thích vì sao có nhiều việc làm và nêu kết quả. Câu 2 nói nhược điểm (lạc ý); câu 3, 4 không chứng minh được ý về việc làm.',
            },
            {
              text: "Which word can replace \"good\" to make this sentence more academic? \"Reading books has a good effect on children's imagination.\"",
              options: ['positive', 'nice', 'okay', 'cool'],
              explain: 'Collocation học thuật: “have a positive effect on”. “Nice”, “okay”, “cool” mang tính văn nói, không hợp bài luận.',
            },
            {
              text: 'Choose the grammatically correct sentence.',
              options: ['One of the biggest problems in big cities is traffic jams.', 'One of the biggest problem in big cities are traffic jams.', 'One of the bigger problems in big cities are traffic jam.', 'One of biggest problems in big cities is traffic jam.'],
              explain: 'Cấu trúc: One of + the + so sánh nhất + danh từ số nhiều + động từ số ít (is). Các câu khác sai danh từ số ít, sai động từ “are” hoặc thiếu “the”.',
            },
          ],
        },
        {
          title: 'Kiểm tra chương 3: Viết',
          type: 'QUIZ',
          skill: 'WRITING',
          durationMin: 20,
          summary: 'Bài kiểm tra kỹ năng Viết: chọn giọng văn, lời chào, ý trả lời đủ đề thư; dàn ý, câu chủ đề, từ nối và sửa lỗi câu cho bài luận. Đạt 70% để hoàn thành chương.',
          prompt: WP,
          itemType: 'writing',
          items: [
            {
              passage: W_FLAT,
              text: 'Which sentence is NOT needed for this email?',
              options: ['My university has five faculties and over twenty thousand students.', 'The flat is small but bright, with a balcony facing the river.', 'I moved because my old place was too far from my new part-time job.', 'Why don\'t you come and stay with me during the summer holiday?'],
              explain: 'Ba câu sau lần lượt trả lời 3 ý (mô tả căn hộ, lý do chuyển, lời mời). Thông tin về số khoa của trường không liên quan đề bài.',
            },
            {
              passage: W_FLAT,
              text: 'Which greeting is suitable for this email?',
              options: ['Dear Tom,', 'Dear Sir or Madam,', 'To whom it may concern,', 'Dear Mr Smith, Manager,'],
              explain: 'Tom là bạn → dùng tên riêng “Dear Tom,” (hoặc Hi Tom,). Các lời chào còn lại dùng cho thư trang trọng gửi người lạ/cơ quan.',
            },
            {
              text: "Choose the best connector: \"The flat is quite expensive. _____, it is very close to the city centre.\"",
              options: ['Nevertheless', 'Because', 'So that', 'Moreover'],
              explain: 'Đắt (nhược điểm) – gần trung tâm (ưu điểm) → tương phản → Nevertheless (tuy vậy). Moreover chỉ bổ sung cùng chiều; Because, So that không đứng đầu câu kiểu này.',
            },
            {
              text: "Choose the most formal equivalent of \"I want to know about your English courses.\"",
              options: ['I would like to enquire about your English courses.', 'Tell me about your English courses.', 'What\'s up with your English courses?', 'I wanna know about your English courses.'],
              explain: '“I would like to enquire about…” là cách hỏi thông tin trang trọng. Câu mệnh lệnh, “What’s up”, “wanna” quá suồng sã.',
            },
            {
              passage: W_SHOPPING,
              text: 'Which outline best fits this essay?',
              options: ['Introduction – Advantages (convenience, lower prices) – Disadvantages (cannot try products, delivery problems) – Conclusion', 'Introduction – History of the internet – My favourite shop – Conclusion', 'Introduction – Advantages of traditional shops only – Conclusion', 'Advantages – Disadvantages (no introduction or conclusion)'],
              explain: 'Đề hỏi ưu và nhược của mua sắm online → một đoạn ưu, một đoạn nhược, có mở và kết bài. Các dàn ý khác lạc đề, thiếu một mặt hoặc thiếu bố cục.',
            },
            {
              passage: W_SHOPPING,
              text: 'Which topic sentence best introduces the paragraph about disadvantages?',
              options: ['On the other hand, online shopping also has several drawbacks.', 'Online shopping is very popular in Vietnam.', 'I bought a pair of shoes online last week.', 'Firstly, online shopping is convenient.'],
              explain: '“On the other hand” chuyển sang mặt đối lập và “drawbacks” báo trước nội dung đoạn. Câu 3 là ví dụ cá nhân; câu 4 nói về ưu điểm.',
            },
            {
              text: "Choose the best correction: \"I wanted to buy the book it was sold out.\"",
              options: ['I wanted to buy the book, but it was sold out.', 'I wanted to buy the book, it was sold out.', 'I wanted to buy the book so it was sold out.', 'I wanted buying the book but it sold out.'],
              explain: 'Hai mệnh đề tương phản → nối bằng “, but”. Câu 2 vẫn là comma splice; “so” sai quan hệ; câu 4 sai “want + V-ing” và đổi nghĩa.',
            },
            {
              text: 'Choose the sentence with the most appropriate style for an essay.',
              options: ['Many people believe that technology has improved our quality of life.', 'Lots of folks think tech is super great.', 'Tech makes life awesome, I guess.', 'Everybody knows technology is the best thing ever!!!'],
              explain: 'Văn phong bài luận cần trung tính, đầy đủ từ. “folks”, “tech”, “awesome”, “I guess”, dấu chấm than liên tiếp đều là văn nói.',
            },
            {
              text: "Opinion: \"Students should learn a foreign language at primary school.\" Choose the best supporting reason.",
              options: ['Young children can usually learn pronunciation more naturally than adults.', 'Primary schools have many classrooms.', 'Some teachers are very kind.', 'Foreign languages are spoken in other countries.'],
              explain: 'Lý do phải giải thích vì sao nên học SỚM: trẻ nhỏ học phát âm tự nhiên hơn. Các câu khác đúng nhưng không chứng minh được quan điểm.',
            },
            {
              text: "Which sentence keeps the meaning of \"Air pollution is getting worse in many big cities\"?",
              options: ['The air in many large cities is becoming more polluted.', 'Big cities no longer have air pollution.', 'Air pollution was only a problem in the past.', 'Many people move to big cities for clean air.'],
              explain: 'Paraphrase đúng: getting worse = becoming more polluted, big = large. Các câu còn lại đổi hoặc đảo ngược nghĩa.',
            },
          ],
        },
      ],
    },
    // ===================== 4. NÓI =====================
    {
      title: 'Nói – Part 1–3',
      lessons: [
        {
          title: 'Speaking Part 1: tương tác xã hội – trả lời đủ ý',
          type: 'VIDEO',
          skill: 'SPEAKING',
          durationMin: 18,
          summary: 'Part 1 (khoảng 3 phút): giám khảo hỏi 3–6 câu về 2 chủ đề quen thuộc như sở thích, quê hương, việc học. Luyện công thức trả lời 2–3 câu: trả lời thẳng + lý do + ví dụ, tránh trả lời một từ.',
          knowledge: `# Kỹ năng
Công thức A – R – E | Answer (trả lời thẳng) → Reason (vì sao) → Example (ví dụ/chi tiết), mỗi câu trả lời khoảng 15–20 giây | Trả lời một từ hoặc học thuộc bài dài đều bị đánh giá thấp | Yes, I do. I read novels before bed because they help me relax.
Dùng lại từ của câu hỏi nhưng đổi cấu trúc | Câu hỏi Do you like…? → Yes, I do / I'm really into…; How often…? → trạng từ tần suất | Giúp câu trả lời đúng trọng tâm và đúng thì | How do you usually travel to school? → I usually go by motorbike.
Mở rộng bằng but, although, especially | Thêm ngoại lệ hoặc chi tiết để kéo dài tự nhiên | Không cần nói quá 3 câu cho mỗi câu hỏi Part 1 | I usually go by motorbike, but when it rains I take the bus.
# Mẫu câu
Nói sở thích | I'm really into… / I enjoy + V-ing… / I'm keen on… | Tránh lặp lại “I like” nhiều lần | I'm really into playing badminton.
Nói thói quen | I usually… / Most of the time, I… / Once in a while, I… | Dùng thì hiện tại đơn | Most of the time, I cook at home.
So sánh lựa chọn | I prefer A to B because… / I'd rather… | Câu hỏi Do you prefer…? cần chọn rõ | I prefer cooking at home because it's healthier.
# Từ vựng
hometown | /ˈhəʊmtaʊn/ | n | quê nhà | My hometown is famous for its noodle soup.
relax | /rɪˈlæks/ | v | thư giãn | Reading helps me relax.
keep fit | /kiːp fɪt/ | v | giữ dáng, giữ sức khoẻ | Badminton keeps me fit.
eat out | /iːt aʊt/ | v | ăn ngoài | We eat out at weekends.
be famous for | /bi ˈfeɪməs fɔː/ | v | nổi tiếng về | Nam Dinh is famous for its old churches.`,
          prompt: SP,
          itemType: 'speaking',
          items: [
            {
              text: "Examiner: \"Do you like reading books?\" Choose the most complete answer.",
              options: ['Yes, I do. I usually read novels before bed because they help me relax after a long day at university.', 'Yes.', 'Books are made of paper.', 'I like. Reading book is good.'],
              explain: 'Câu đầu theo A – R – E: trả lời (Yes, I do) + thói quen + lý do. “Yes.” quá ngắn; câu 3 lạc đề; câu 4 sai ngữ pháp (thiếu tân ngữ, “book” phải số nhiều).',
            },
            {
              text: "Examiner: \"How do you usually travel to school?\"",
              options: ['I usually go by motorbike because it\'s quick, but when it rains, I sometimes take the bus.', 'Motorbike.', 'I travel to school by usually motorbike.', 'School is far.'],
              explain: 'Câu đầu trả lời thẳng, có lý do và ngoại lệ (but when it rains). Câu 3 sai vị trí trạng từ (usually đứng trước động từ thường); câu 4 không trả lời câu hỏi.',
            },
            {
              text: "Examiner: \"What do you like doing in your free time?\"",
              options: ['I enjoy playing badminton with my friends. It keeps me fit, and it\'s a good way to relax.', 'I like do many thing.', 'Free time is the time when you are free.', 'Nothing special. Next question, please.'],
              explain: 'Câu đầu nêu hoạt động cụ thể và hai lợi ích. Câu 2 sai “like do”, “many thing”; câu 3 định nghĩa lại từ; câu 4 thiếu hợp tác với giám khảo.',
            },
            {
              text: 'Which is the best structure for a Part 1 answer?',
              options: ['Direct answer + reason + short example', 'Only one word to save time', 'A memorised speech on a different topic', 'Asking the examiner the same question'],
              explain: 'Trả lời thẳng + lý do + ví dụ ngắn giúp đủ ý mà không quá dài. Câu học thuộc lạc chủ đề và hỏi ngược giám khảo đều bị đánh giá thấp.',
            },
            {
              text: "Examiner: \"Do you prefer cooking at home or eating out?\"",
              options: ['I prefer cooking at home. It\'s cheaper and healthier, although I eat out with friends at weekends.', 'Yes, I prefer.', 'Both are good. I don\'t know.', 'A restaurant is a place to eat.'],
              explain: 'Câu hỏi lựa chọn cần chọn rõ một bên và giải thích. “Yes, I prefer” không hợp với câu hỏi “or”; “I don’t know” không có nội dung; câu 4 lạc đề.',
            },
            {
              text: "Examiner: \"Tell me about your hometown.\"",
              options: ['I come from Nam Dinh, a small city in the north. It\'s quiet and famous for its old churches and delicious beef noodle soup.', 'My hometown is my hometown.', 'I come from Nam Dinh. That\'s all.', 'Hometown is the town where you was born.'],
              explain: 'Câu đầu có vị trí, đặc điểm và điều nổi tiếng. Câu 2 lặp vô nghĩa; câu 3 quá ngắn; câu 4 định nghĩa và sai ngữ pháp (you was).',
            },
          ],
        },
        {
          title: 'Speaking Part 2: thảo luận giải pháp – chọn và bảo vệ phương án',
          type: 'VIDEO',
          skill: 'SPEAKING',
          durationMin: 20,
          summary: 'Part 2 (khoảng 4 phút, 1 phút chuẩn bị): chọn 1 trong 3 giải pháp cho một tình huống. Học khung trả lời: nêu lựa chọn – 2 lý do có ví dụ – vì sao không chọn 2 phương án còn lại – kết luận.',
          knowledge: `# Kỹ năng
Khung 4 bước | Nêu lựa chọn → lý do 1 + ví dụ → lý do 2 + ví dụ → giải thích ngắn vì sao không chọn 2 phương án kia → kết luận | Chọn phương án dễ nói nhất với bạn, không cần “đúng nhất” | In this situation, I think staying at home is the best choice.
Bác bỏ khéo các phương án khác | Công nhận ưu điểm rồi chỉ ra hạn chế: A sounds fun, but… / Although B is…, it… | Thể hiện khả năng so sánh – tiêu chí ăn điểm | Travelling sounds fun, but it would cost a lot.
Dùng 1 phút chuẩn bị | Ghi phương án chọn, 2 lý do (từ khoá), 1 hạn chế cho mỗi phương án còn lại | Không viết câu hoàn chỉnh | Exams: 2 weeks left – review all; Beach: costly, tired; Work: little money
# Mẫu câu
Nêu lựa chọn | If I were in this situation, I would choose… / I think … is the best option. | Câu điều kiện loại 2 tự nhiên trong Part 2 | If I were in this situation, I would choose the picnic.
So sánh | A is cheaper / more convenient than B, and… | Dùng so sánh hơn để làm rõ lựa chọn | A picnic is cheaper than a restaurant party.
Kết luận | So, for these reasons, I believe… is the most suitable option. | Nhắc lại lựa chọn ở câu cuối | For these reasons, I believe a picnic is the best way to celebrate.
# Từ vựng
option | /ˈɒpʃn/ | n | phương án, lựa chọn | There are three options.
suitable | /ˈsuːtəbl/ | adj | phù hợp | It is the most suitable option for me.
celebrate | /ˈselɪbreɪt/ | v | ăn mừng | Let's celebrate the end of the term.
afford | /əˈfɔːd/ | v | có đủ tiền | Many students cannot afford it.
convenient | /kənˈviːniənt/ | adj | thuận tiện | A picnic is convenient for everyone.`,
          prompt: SP,
          itemType: 'speaking',
          items: [
            {
              passage: S_WEEKOFF,
              text: 'Which is the best way to start your answer?',
              options: ['In this situation, I think staying at home to prepare for exams is the best choice for me.', 'There are three options. Option one, option two, option three.', 'I don\'t like any of them.', 'Can you repeat the options in Vietnamese?'],
              explain: 'Mở đầu nêu ngay lựa chọn rõ ràng. Đọc lại 3 phương án tốn thời gian; từ chối chọn hoặc xin dịch là không hoàn thành nhiệm vụ.',
            },
            {
              passage: S_WEEKOFF,
              text: 'Which reason best supports choosing to prepare for exams?',
              options: ['My final exams are only two weeks away, so this week gives me enough time to review all my subjects.', 'Exams are difficult.', 'I like my house.', 'Beaches are crowded in summer, I think.'],
              explain: 'Lý do tốt có tình huống cụ thể (2 tuần nữa thi) và kết quả (đủ thời gian ôn). Câu 2, 3 quá chung chung; câu 4 nói về phương án khác.',
            },
            {
              passage: S_WEEKOFF,
              text: 'Which sentence best explains why you reject another option?',
              options: ['Travelling to the beach sounds fun, but it would cost a lot, and I might feel too tired to study afterwards.', 'The beach is bad.', 'I never travel because I hate travelling.', 'Option two is not good. Finish.'],
              explain: 'Công nhận ưu điểm (sounds fun) rồi nêu 2 hạn chế cụ thể – cách bác bỏ thuyết phục. Các câu còn lại cảm tính, cộc lốc, không có lý do.',
            },
            {
              passage: S_PARTY,
              text: 'Which sentence compares the options best?',
              options: ['A picnic is cheaper than a restaurant party, and everyone can join in outdoor games.', 'A picnic is a picnic.', 'Restaurant and karaoke and picnic are all options.', 'I want picnic because picnic.'],
              explain: 'Câu đầu dùng so sánh hơn (cheaper than) và thêm lợi ích. Các câu khác lặp từ, không so sánh và sai ngữ pháp.',
            },
            {
              text: 'Which phrase is most suitable to express your choice in Part 2?',
              options: ['If I were in this situation, I would choose…', 'I am choosing to choose…', 'The best option is all of them…', 'Choose option one!'],
              explain: '“If I were…, I would choose…” là câu điều kiện loại 2 tự nhiên cho tình huống giả định. Chọn cả ba là không làm đúng yêu cầu; câu mệnh lệnh không phù hợp.',
            },
            {
              passage: S_PARTY,
              text: 'Which is the best way to finish your Part 2 answer?',
              options: ['So, for these reasons, I believe a picnic in the park is the most suitable way to celebrate.', 'That\'s it.', 'Okay, finished. Is it correct?', 'I\'m not sure. Maybe karaoke, maybe a picnic.'],
              explain: 'Câu kết tóm lại và nhắc lại lựa chọn. “That’s it”, hỏi giám khảo đúng chưa hay lưỡng lự cuối bài đều làm giảm điểm mạch lạc.',
            },
          ],
        },
        {
          title: 'Speaking Part 3: phát triển chủ đề theo sơ đồ ý',
          type: 'VIDEO',
          skill: 'SPEAKING',
          durationMin: 20,
          summary: 'Part 3 (khoảng 5 phút): nói về một chủ đề có sơ đồ ý gợi sẵn 3 nhánh và 1 nhánh tự chọn, sau đó trả lời câu hỏi mở rộng. Luyện cách mở bài, triển khai từng nhánh bằng giải thích + ví dụ và thêm ý riêng.',
          knowledge: `# Kỹ năng
Mở – thân – kết rõ ràng | Mở: giới thiệu chủ đề và số ý; thân: lần lượt từng nhánh; kết: tóm lại 1 câu | Giám khảo chấm cả tổ chức ý, không chỉ ngữ pháp | I'm going to talk about… There are three main benefits I'd like to mention.
Mỗi nhánh 3 câu | Nêu ý → giải thích (because, so) → ví dụ thực tế (For example, in Vietnam…) | Không đọc trơn tên nhánh rồi chuyển ý | Many companies require English, so good English helps graduates get better jobs.
Thêm ý riêng phù hợp | Nhánh trống cần một ý cùng hướng với chủ đề; chuẩn bị sẵn vài ý dùng được cho nhiều chủ đề (friends, health, money, time) | Ý riêng lạc hướng làm mất điểm nội dung | Learning English helps you make friends from other countries.
# Mẫu câu
Chuyển ý | First of all, … / Another benefit is that… / Last but not least, … | Dùng đa dạng, không lặp “and then” | Another benefit is that you can travel more easily.
Đưa ví dụ | For example, … / Take … as an example. | Ví dụ từ bản thân hoặc Việt Nam | Take my cousin as an example.
Tóm lại | All in all, … / In short, … | Một câu ngắn trước khi giám khảo hỏi tiếp | All in all, English opens many doors for young people.
# Từ vựng
benefit | /ˈbenɪfɪt/ | n | lợi ích | Learning English brings many benefits.
require | /rɪˈkwaɪə/ | v | yêu cầu | Many jobs require good English.
access | /ˈækses/ | v | truy cập, tiếp cận | We can access information online.
graduate | /ˈɡrædʒuət/ | n | người tốt nghiệp | Graduates with English earn more.
pick up | /pɪk ʌp/ | v | học được một cách tự nhiên | Children pick up pronunciation easily.`,
          prompt: SP,
          itemType: 'speaking',
          items: [
            {
              passage: S_ENGLISH,
              text: "Which sentence expands the idea \"better job opportunities\" best?",
              options: ['Many international companies in Vietnam require English, so good English skills can help graduates get better-paid jobs.', 'Jobs are important.', 'Better job opportunities.', 'I want a job in the future, yes.'],
              explain: 'Câu đầu có giải thích (công ty yêu cầu tiếng Anh) và kết quả (việc lương cao hơn). Các câu còn lại chỉ nhắc lại nhánh hoặc không phát triển ý.',
            },
            {
              passage: S_ENGLISH,
              text: 'Which is a suitable idea to add as "your own idea"?',
              options: ['Making friends from other countries', 'Learning to drive a car', 'Eating healthy food', 'Saving electricity at home'],
              explain: 'Ý riêng phải là một lợi ích của việc học tiếng Anh: kết bạn với người nước ngoài. Ba ý còn lại không liên quan chủ đề.',
            },
            {
              passage: S_ENGLISH,
              text: 'Which phrase best introduces your second idea?',
              options: ['Another benefit is that…', 'Finally, to conclude…', 'First of all…', 'In contrast to the topic…'],
              explain: '“Another benefit is that…” chuyển sang ý tiếp theo cùng hướng. “First of all” dùng cho ý đầu; “Finally, to conclude” dùng ở cuối; “In contrast” đi ngược chủ đề.',
            },
            {
              passage: S_ENGLISH,
              text: "Follow-up question: \"Do you think children should start learning English at kindergarten?\"",
              options: ['Yes, I think so, because young children can pick up pronunciation easily, but the lessons should be fun, not stressful.', 'Kindergarten.', 'Children are children.', 'No idea.'],
              explain: 'Câu hỏi mở rộng cần ý kiến + lý do, có thể thêm điều kiện. Ba câu còn lại không có quan điểm hay lý do.',
            },
            {
              passage: S_ENGLISH,
              text: 'Which is the best way to begin your Part 3 talk?',
              options: ['I\'m going to talk about the benefits of learning English. There are three main benefits I\'d like to mention.', 'English. Benefits. Jobs. Travel.', 'I don\'t like English very much.', 'Let me tell you about my weekend.'],
              explain: 'Câu mở giới thiệu chủ đề và báo trước số ý – giúp bài nói mạch lạc. Liệt kê từ đơn lẻ, nói ngược chủ đề hoặc lạc đề đều mất điểm.',
            },
            {
              text: "Follow-up question: \"What is the most difficult part of learning English for you?\"",
              options: ['For me, speaking is the hardest because I don\'t have many chances to practise, so I\'ve joined an English club.', 'English is difficult.', 'Speaking.', 'The difficult part is difficult.'],
              explain: 'Câu đầu trả lời cụ thể, có lý do và hành động khắc phục. Các câu khác quá ngắn hoặc lặp lại câu hỏi.',
            },
          ],
        },
        {
          title: 'Câu hỏi mở rộng, từ đệm và nối ý khi nói',
          type: 'VIDEO',
          skill: 'SPEAKING',
          durationMin: 16,
          summary: 'Giữ độ trôi chảy (fluency) khi bí ý: dùng từ đệm tự nhiên để câu giờ, xin nhắc lại câu hỏi, tự sửa lỗi và nối ý bằng linker – kỹ năng dùng được ở cả 3 phần thi Nói.',
          knowledge: `# Kỹ năng
Câu giờ tự nhiên | Dùng cụm câu giờ 2–3 giây thay vì im lặng hoặc “ừm” kéo dài | Không lạm dụng: mỗi câu trả lời tối đa một lần | That's an interesting question. Let me think for a second…
Tự sửa lỗi ngay | Khi nhận ra sai, nói Sorry, I mean… rồi nói lại câu đúng | Tự sửa cho thấy kiểm soát ngôn ngữ, không bị trừ điểm | I go… sorry, I mean I went to Da Nang last summer.
Không nghe rõ thì hỏi lại | Xin nhắc lại câu hỏi một cách lịch sự, không đoán bừa rồi trả lời lạc đề | Trả lời sai câu hỏi mất điểm nhiều hơn hỏi lại | Sorry, could you repeat the question, please?
# Mẫu câu
Câu giờ | Well, I've never really thought about that, but… / Let me see… | Nói chậm, giọng tự nhiên | Well, let me see…
Nêu ý kiến | From my point of view, … / Personally, I think… | Thay cho I think lặp lại | Personally, I think it's a good idea.
Đưa ví dụ, kết quả | For instance, … / As a result, … | Nối ý giúp bài nói mạch lạc | As a result, I have more free time.
# Từ vựng
actually | /ˈæktʃuəli/ | adv | thật ra | Actually, the main reason is the cost.
personally | /ˈpɜːsənəli/ | adv | cá nhân tôi | Personally, I prefer the countryside.
repeat | /rɪˈpiːt/ | v | nhắc lại | Could you repeat that, please?
point of view | /pɔɪnt əv vjuː/ | n | quan điểm | From my point of view, it is useful.
mean | /miːn/ | v | ý là | Sorry, I mean last summer.`,
          prompt: SP,
          itemType: 'speaking',
          items: [
            {
              text: 'You need a moment to think. What is the most natural thing to say?',
              options: ['That\'s an interesting question. Let me think for a second…', 'Ummmm… (silence for ten seconds)', 'I don\'t know. Next.', 'Please give me a different question.'],
              explain: 'Cụm câu giờ tự nhiên giữ mạch nói. Im lặng lâu, bỏ qua câu hỏi hay xin đổi câu đều bị trừ điểm trôi chảy.',
            },
            {
              text: 'You did not hear the examiner\'s question clearly. What should you say?',
              options: ['Sorry, could you repeat the question, please?', 'What? Speak louder!', 'Eh?', 'I will answer another question.'],
              explain: 'Xin nhắc lại lịch sự với Sorry, could you… please. “What? Speak louder!” bất lịch sự; “Eh?” không phù hợp phòng thi.',
            },
            {
              text: 'Which linker is best to add an example?',
              options: ['For instance,', 'However,', 'In conclusion,', 'Although'],
              explain: '“For instance” = For example, dùng để đưa ví dụ. However chỉ tương phản, In conclusion dùng để kết, Although nối mệnh đề nhượng bộ.',
            },
            {
              text: 'Which phrase is best to give a personal opinion?',
              options: ['From my point of view,', 'It is a fact for everyone that,', 'As you can see in the picture,', 'According to the book,'],
              explain: '“From my point of view” giới thiệu ý kiến cá nhân. Các phương án khác nêu sự thật, mô tả tranh hoặc trích nguồn – không phải ý kiến của mình.',
            },
            {
              text: "You said \"I go to Da Nang last summer.\" Which self-correction is most natural?",
              options: ['Sorry, I mean I went to Da Nang last summer.', 'Wrong, wrong, wrong. Again.', 'Da Nang. Summer. Go.', 'I go… no… I goed to Da Nang.'],
              explain: '“Sorry, I mean…” + câu đúng (went – quá khứ của go). Câu cuối sửa sai thành “goed” – không tồn tại.',
            },
            {
              text: 'Which phrase sounds most natural when you extend an answer?',
              options: ['Actually, the main reason is that…', 'Furthermore, moreover, in addition…', 'To sum up firstly,', 'In conclusion, first of all,'],
              explain: '“Actually, the main reason is that…” nối tự nhiên để mở rộng. Ghép nhiều linker cùng lúc hoặc ghép từ kết luận với từ mở đầu là dùng sai.',
            },
          ],
        },
        {
          title: 'Kiểm tra chương 4: Nói',
          type: 'QUIZ',
          skill: 'SPEAKING',
          durationMin: 20,
          summary: 'Bài kiểm tra kỹ năng Nói: chọn câu trả lời Part 1 đủ ý, lập luận cho giải pháp Part 2, phát triển sơ đồ ý Part 3 và dùng từ nối, câu giờ tự nhiên. Đạt 70% để hoàn thành chương.',
          prompt: SP,
          itemType: 'speaking',
          items: [
            {
              text: "Examiner: \"What kind of music do you like?\"",
              options: ['I\'m really into pop music, especially Vietnamese ballads, because the lyrics are meaningful.', 'Music is sounds.', 'I like music very.', 'Pop.'],
              explain: 'Câu đầu cụ thể (pop, ballad) và có lý do. “I like music very” sai (thiếu much); “Pop.” quá ngắn.',
            },
            {
              text: "Examiner: \"Do you often use public transport?\"",
              options: ['Not very often. I usually ride my motorbike, but I take the bus when I go to the city centre.', 'Public transport is buses.', 'No.', 'Yes, I often use public transport often.'],
              explain: 'Câu đầu trả lời mức độ, nêu thói quen và ngoại lệ. Câu cuối lặp “often” hai lần; “No.” không phát triển.',
            },
            {
              passage: S_SPEAKCLUB,
              text: 'Which justification best supports option 1?',
              options: ['An English club lets her practise with many people every week, and it is usually free or cheap.', 'Clubs are fun places.', 'I joined a football club once.', 'Option one is first, so it is the best.'],
              explain: 'Lý do gắn với mục tiêu (luyện nói) và chi phí. Câu 2 chung chung; câu 3 lạc đề (câu lạc bộ bóng đá); câu 4 phi logic.',
            },
            {
              passage: S_SPEAKCLUB,
              text: 'Which sentence best rejects option 3?',
              options: ['A private class could be effective, but it is quite expensive for a student.', 'Private classes are terrible.', 'Teachers are boring.', 'I don\'t know anything about private classes.'],
              explain: 'Công nhận ưu điểm (effective) rồi nêu hạn chế (đắt) – cách bác bỏ có cân nhắc. Các câu khác cảm tính hoặc không có lý do.',
            },
            {
              passage: S_CITY,
              text: "Which sentence expands \"high cost of living\" best?",
              options: ['Rent in big cities is very expensive, so many young workers have to share small rooms to save money.', 'The cost of living is high.', 'Living is costly in cities, cost.', 'I like shopping in the city.'],
              explain: 'Câu đầu có ví dụ cụ thể (tiền thuê nhà) và hệ quả (ở ghép). Câu 2 chỉ nhắc lại nhánh; câu 4 lạc ý.',
            },
            {
              passage: S_CITY,
              text: 'Which is a suitable idea to add to the mind map?',
              options: ['A stressful, fast-paced lifestyle', 'Fresh air and quiet streets', 'More job opportunities', 'Large green farms'],
              explain: 'Chủ đề là NHƯỢC ĐIỂM của thành phố → nhịp sống căng thẳng. “More job opportunities” là ưu điểm; không khí trong lành, nông trại là đặc điểm nông thôn.',
            },
            {
              passage: S_CITY,
              text: "Follow-up question: \"Would you prefer to live in the city or the countryside in the future?\"",
              options: ['I\'d prefer the countryside when I\'m older because it\'s peaceful, but for now the city is better for my career.', 'The countryside is a place.', 'City.', 'I will live in the future.'],
              explain: 'Câu đầu chọn rõ, có lý do và so sánh hai giai đoạn. Các câu khác không trả lời hoặc quá ngắn.',
            },
            {
              text: 'Which phrase is best to buy time naturally?',
              options: ['Well, I\'ve never really thought about that, but…', 'Uh… uh… uh…', 'This question is stupid.', 'Skip, please.'],
              explain: 'Cụm câu giờ lịch sự, tự nhiên. Ậm ừ kéo dài, chê câu hỏi hoặc xin bỏ qua đều mất điểm.',
            },
            {
              text: 'Which linker shows a result?',
              options: ['As a result,', 'For example,', 'On the other hand,', 'Despite'],
              explain: '“As a result” = kết quả là. For example: ví dụ; On the other hand: mặt khác; Despite: mặc dù (+ danh từ).',
            },
            {
              text: 'In Part 3, how should you use the one minute of preparation?',
              options: ['Note key words for each branch of the mind map and one example for each', 'Write full sentences for everything you will say', 'Sit silently and wait', 'Translate the topic into Vietnamese'],
              explain: 'Ghi từ khoá + ví dụ cho từng nhánh giúp nói trôi chảy mà không đọc. Viết câu hoàn chỉnh không kịp và dễ dẫn đến đọc thuộc.',
            },
          ],
        },
      ],
    },
    // ===================== 5. NGỮ PHÁP & TỪ VỰNG =====================
    {
      title: 'Ngữ pháp & từ vựng cho 4 kỹ năng',
      lessons: [
        {
          title: 'Thì động từ dùng trong thư, bài luận và bài nói',
          type: 'VIDEO',
          skill: 'GRAMMAR',
          durationMin: 18,
          summary: 'Ôn 5 thì dùng nhiều nhất ở bậc 3 theo mục đích giao tiếp: hiện tại đơn cho thói quen và sự thật, hiện tại hoàn thành cho trải nghiệm, quá khứ đơn cho câu chuyện, tương lai cho dự định và dự đoán.',
          knowledge: `# Ngữ pháp
Hiện tại đơn | S + V(s/es) | Thói quen, sự thật chung – dùng nhiều trong Part 1 Nói và bài luận | Nowadays, more and more people shop online.
Hiện tại hoàn thành | S + have/has + V3 | Trải nghiệm hoặc việc kéo dài đến nay; đi với for, since, ever, already | I have studied English for six years.
Quá khứ đơn | S + V2/V-ed | Việc đã xong ở thời điểm xác định: last summer, two years ago – dùng khi kể chuyện trong thư | Last summer, I had a part-time job at a bookshop.
Tương lai đơn và be going to | will + V (dự đoán, quyết định tức thì); be going to + V (dự định có kế hoạch) | Bài luận dự đoán xu hướng thường dùng will | In the future, robots will do many simple jobs.
# Kỹ năng
Gắn thì với dấu hiệu thời gian | Gạch dấu hiệu (for, since, last, ago, nowadays, in the future) trước khi chọn thì | Câu điền chỗ trống thường có sẵn dấu hiệu | for six years → hiện tại hoàn thành
Giữ thống nhất thì trong đoạn | Thư kể chuyện dùng quá khứ; bài luận nói chung dùng hiện tại; chỉ đổi thì khi có lý do | Đổi thì lung tung bị trừ điểm Grammar | I stayed… The room was… I enjoyed…
# Từ vựng
nowadays | /ˈnaʊədeɪz/ | adv | ngày nay | Nowadays, many people work from home.
recently | /ˈriːsntli/ | adv | gần đây | I have recently moved to a new flat.
in the future | /ɪn ðə ˈfjuːtʃə/ | phr | trong tương lai | In the future, cars will drive themselves.
ago | /əˈɡəʊ/ | adv | cách đây | I started university two years ago.`,
          prompt: GP,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'I _____ English for six years, but I still find speaking difficult.',
              options: ['have studied', 'study', 'studied', 'am studying'],
              explain: '“for six years” + việc kéo dài đến hiện tại (vẫn thấy khó) → hiện tại hoàn thành. Quá khứ đơn ngụ ý đã thôi học.',
            },
            {
              text: 'Last summer, I _____ a part-time job at a bookshop.',
              options: ['had', 'have had', 'have', 'was having'],
              explain: '“Last summer” là mốc quá khứ xác định → quá khứ đơn “had”. Hiện tại hoàn thành không đi với mốc thời gian quá khứ cụ thể.',
            },
            {
              text: 'Nowadays, more and more people _____ online instead of going to shops.',
              options: ['shop', 'shopped', 'had shopped', 'were shopping'],
              explain: '“Nowadays” chỉ xu hướng hiện tại → hiện tại đơn, chủ ngữ số nhiều “people” → shop.',
            },
            {
              text: 'In the future, I think robots _____ many simple jobs.',
              options: ['will do', 'did', 'have done', 'were doing'],
              explain: '“In the future” + “I think” → dự đoán → will + V. Các thì quá khứ và hiện tại hoàn thành không hợp nghĩa.',
            },
          ],
          bank: [{ source: 'P5', tags: ['grammar-thi-hien-tai-don', 'grammar-thi-hien-tai-hoan-thanh-present-perfect', 'grammar-thi-qua-khu-don-past-simple', 'grammar-thi-tuong-lai-don-future-simple'], count: 4 }],
        },
        {
          title: 'So sánh và mệnh đề quan hệ để viết câu phức',
          type: 'VIDEO',
          skill: 'GRAMMAR',
          durationMin: 18,
          summary: 'Câu phức giúp tăng điểm Grammar ở Viết và Nói. Ôn so sánh hơn, so sánh nhất, cấu trúc “the more…, the more…” và mệnh đề quan hệ who, which, that, where, whose để nối hai ý thành một câu.',
          knowledge: `# Ngữ pháp
So sánh hơn | adj ngắn + -er than; more + adj dài + than | Không dùng more với tính từ đã thêm -er | Living in the countryside is more peaceful than living in the city.
So sánh nhất | the + adj-est; the most + adj dài | Hay đi với one of the… và mệnh đề I have ever + V3 | Ha Long Bay is one of the most beautiful places I have ever visited.
So sánh kép | The + so sánh hơn + S + V, the + so sánh hơn + S + V | Dùng trong bài luận để nêu quan hệ nhân quả | The more you practise, the more confident you become.
# Mệnh đề
Mệnh đề quan hệ chỉ người | who, that | who làm chủ ngữ cho động từ phía sau | The teacher who taught us last year has moved to Da Nang.
Mệnh đề quan hệ chỉ vật | which, that | that không dùng sau dấu phẩy | The course which I took was very useful.
Mệnh đề quan hệ chỉ nơi chốn và sở hữu | where, whose | where = in/at which; whose + danh từ | This is the café where we often study.
# Kỹ năng
Gộp hai câu đơn | Tìm danh từ lặp lại ở hai câu, thay câu sau bằng mệnh đề quan hệ đặt ngay sau danh từ đó | Mỗi đoạn văn nên có ít nhất một câu phức | I met a girl. She speaks Korean. → I met a girl who speaks Korean.
Chọn đại từ quan hệ | Xem danh từ đứng trước (người/vật/nơi) và vai trò trong mệnh đề (chủ ngữ, tân ngữ, trạng ngữ) | Sau chỗ trống có chủ ngữ + động từ đầy đủ mà thiếu giới từ → thường là where | the café _____ we often study → where
# Từ vựng
peaceful | /ˈpiːsfl/ | adj | yên bình | The village is very peaceful.
crowded | /ˈkraʊdɪd/ | adj | đông đúc | The city centre is crowded at weekends.
modern | /ˈmɒdn/ | adj | hiện đại | The new library is more modern.
convenient | /kənˈviːniənt/ | adj | thuận tiện | Living near school is more convenient.`,
          prompt: GP,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'Living in the countryside is _____ than living in the city.',
              options: ['more peaceful', 'peacefuller', 'most peaceful', 'more peacefuller'],
              explain: '“peaceful” là tính từ dài → more peaceful than. “more peacefuller” lặp hai dấu hiệu so sánh; “most” dùng cho so sánh nhất.',
            },
            {
              text: 'The teacher _____ taught us last year has moved to Da Nang.',
              options: ['who', 'which', 'whose', 'where'],
              explain: 'Danh từ chỉ người (teacher) làm chủ ngữ của “taught” → who. Which chỉ vật, whose cần danh từ theo sau, where chỉ nơi chốn.',
            },
            {
              text: 'Ha Long Bay is one of _____ places I have ever visited.',
              options: ['the most beautiful', 'more beautiful', 'the more beautiful', 'most beautiful'],
              explain: '“one of the + so sánh nhất + danh từ số nhiều” và “I have ever visited” → the most beautiful. Thiếu “the” là lỗi thường gặp.',
            },
            {
              text: 'This is the café _____ we often study together after class.',
              options: ['where', 'which', 'who', 'whose'],
              explain: 'Sau chỗ trống là mệnh đề đầy đủ (we often study), café là nơi chốn → where (= at which). “which” cần thêm giới từ: which we often study at.',
            },
          ],
          bank: [{ source: 'P5', tags: ['grammar-cau-truc-cau-so-sanh-comparison', 'grammar-menh-de-quan-he'], count: 3 }],
        },
        {
          title: 'Câu điều kiện và động từ khuyết thiếu khi khuyên, đề xuất',
          type: 'VIDEO',
          skill: 'GRAMMAR',
          durationMin: 18,
          summary: 'Câu điều kiện loại 1, 2 và should, must, have to, may dùng liên tục trong thư khuyên bạn, Part 2 Nói (If I were…) và bài luận đề xuất giải pháp. Kèm danh động từ sau giới từ và một số động từ thường gặp.',
          knowledge: `# Ngữ pháp
Điều kiện loại 1 | If + hiện tại đơn, will + V | Điều có thể xảy ra ở hiện tại/tương lai | If it rains tomorrow, we will cancel the picnic.
Điều kiện loại 2 | If + quá khứ đơn, would + V | Giả định không có thật ở hiện tại; dùng were cho mọi ngôi | If I had more free time, I would learn the guitar.
should / must / have to | should + V: lời khuyên; must + V: bắt buộc từ người nói hoặc quy định; mustn't: cấm; don't have to: không cần | mustn't khác hoàn toàn don't have to | Students mustn't use phones during the exam.
Danh động từ | giới từ + V-ing; enjoy, avoid, suggest + V-ing | look forward to + V-ing (to là giới từ) | I look forward to hearing from you.
# Mẫu câu
Khuyên bạn trong thư | If I were you, I would… / You should… / Why don't you…? | Dùng trong Task 1 khi đề yêu cầu “give advice” | If I were you, I would join an English club.
Đề xuất giải pháp trong bài luận | The government should… / Schools could… | could nhẹ nhàng hơn should | Schools could organise more outdoor activities.
# Kỹ năng
Nhận diện loại câu điều kiện | Nhìn thì của vế còn lại: will → loại 1; would → loại 2 | Không dùng will trong mệnh đề If | If I have time, I will call you.
Học modal theo cặp dễ nhầm | Học thành cặp đối lập: must – mustn't – don't have to; should – shouldn't | Ghi ví dụ của chính mình để nhớ | You don't have to come early, but you mustn't be late.
# Từ vựng
advice | /ədˈvaɪs/ | n | lời khuyên | Can you give me some advice?
suggest | /səˈdʒest/ | v | đề xuất | I suggest going by train.
avoid | /əˈvɔɪd/ | v | tránh | Avoid using your phone before bed.
rule | /ruːl/ | n | quy định | It is against the rules.`,
          prompt: GP,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'If I _____ more free time, I would learn to play the guitar.',
              options: ['had', 'have', 'will have', 'would have'],
              explain: 'Vế sau dùng “would learn” → điều kiện loại 2 → mệnh đề If dùng quá khứ đơn “had”. Không dùng will/would trong mệnh đề If.',
            },
            {
              text: 'You _____ see a doctor if your headache doesn\'t go away.',
              options: ['should', 'mustn\'t', 'needn\'t', 'can\'t'],
              explain: 'Đây là lời khuyên khi đau đầu không khỏi → should. mustn\’t/can\’t/needn\’t mang nghĩa cấm hoặc không cần, trái ngữ cảnh.',
            },
            {
              text: 'Students _____ use mobile phones during the exam. It is against the rules.',
              options: ['mustn\'t', 'don\'t have to', 'should', 'might'],
              explain: '“against the rules” = bị cấm → mustn\’t. “don\’t have to” chỉ là không bắt buộc – bẫy kinh điển.',
            },
            {
              text: 'If it rains tomorrow, we _____ the picnic.',
              options: ['will cancel', 'would cancel', 'cancelled', 'would have cancelled'],
              explain: 'Mệnh đề If ở hiện tại đơn (rains) + việc có thể xảy ra ngày mai → loại 1: will + V.',
            },
          ],
          bank: [{ source: 'P5', tags: ['grammar-modal-verbs', 'grammar-gerunds'], count: 3 }],
        },
        {
          title: 'Từ vựng chủ đề VSTEP: học tập, việc làm, môi trường, sức khoẻ',
          type: 'VIDEO',
          skill: 'VOCABULARY',
          durationMin: 18,
          summary: 'Bốn nhóm chủ đề xuất hiện nhiều nhất ở cả 4 kỹ năng của đề bậc 3. Học từ theo cụm (collocation) để dùng ngay khi viết và nói, phân biệt các cặp từ dễ nhầm như experience/experiment, spend on/invest in.',
          knowledge: `# Kỹ năng
Học từ theo cụm | Ghi cả cụm động từ + danh từ thay vì từ đơn: reduce the risk, gain experience, protect the environment | Giám khảo đánh giá cao collocation đúng hơn từ khó | gain practical experience
Sổ từ theo chủ đề | Mỗi chủ đề một trang, chia 3 cột: từ/cụm – ví dụ của bạn – dùng cho kỹ năng nào | Ôn lại sau 1 ngày, 3 ngày, 1 tuần | environment: protect the environment – Speaking Part 3
Phân biệt từ gần âm | Ghi các cặp dễ nhầm cạnh nhau với ví dụ: experience/experiment, environment/environmental | Câu điền từ hay bẫy đúng chỗ này | lack practical experience – do a science experiment
# Từ vựng
experience | /ɪkˈspɪəriəns/ | n | kinh nghiệm | Employers want candidates with experience.
apply for | /əˈplaɪ fɔː/ | v | nộp đơn xin | She applied for a scholarship.
environment | /ɪnˈvaɪrənmənt/ | n | môi trường | Plastic bags harm the environment.
reduce | /rɪˈdjuːs/ | v | giảm | Exercise helps to reduce stress.
invest in | /ɪnˈvest ɪn/ | v | đầu tư vào | The city should invest in public transport.
scholarship | /ˈskɒləʃɪp/ | n | học bổng | He won a scholarship to Japan.
convenient | /kənˈviːniənt/ | adj | tiện lợi | Online courses are convenient.
pollution | /pəˈluːʃn/ | n | sự ô nhiễm | Air pollution is a serious problem.`,
          prompt: VP,
          itemType: 'vocab-context',
          items: [
            {
              text: 'Doctors say that regular exercise helps to _____ the risk of heart disease.',
              options: ['reduce', 'rise', 'decline', 'fall'],
              explain: 'Cần ngoại động từ có tân ngữ “the risk” → reduce the risk (giảm nguy cơ). rise, decline, fall là nội động từ, không đi trực tiếp với tân ngữ.',
            },
            {
              text: 'Many graduates find it hard to get a job because they lack practical _____.',
              options: ['experience', 'experiment', 'expert', 'expense'],
              explain: '“practical experience” = kinh nghiệm thực tế. experiment (thí nghiệm), expert (chuyên gia), expense (chi phí) gần âm nhưng sai nghĩa.',
            },
            {
              text: 'Plastic bags are harmful to the _____ because they take hundreds of years to break down.',
              options: ['environment', 'environmental', 'government', 'equipment'],
              explain: 'Sau “the” cần danh từ, và nghĩa phù hợp là môi trường → environment. environmental là tính từ; government, equipment sai nghĩa.',
            },
            {
              text: 'She _____ for a scholarship to study in Australia.',
              options: ['applied', 'submitted', 'attended', 'achieved'],
              explain: 'Cụm cố định “apply for a scholarship” (nộp đơn xin học bổng). submit đi trực tiếp với tân ngữ (submit an application), không đi với “for”.',
            },
            {
              text: 'Online courses are _____ for people who work full-time, because they can study at any time.',
              options: ['convenient', 'comfortable', 'confident', 'considerate'],
              explain: '“có thể học bất cứ lúc nào” → tiện lợi = convenient. comfortable (dễ chịu về thể chất), confident (tự tin), considerate (chu đáo) không hợp nghĩa.',
            },
            {
              text: 'The government should _____ more money in public transport.',
              options: ['invest', 'spend', 'pay', 'cost'],
              explain: 'Giới từ “in” quyết định: invest money in (đầu tư vào). spend money ON, pay FOR – sai giới từ; cost không dùng với chủ ngữ người theo nghĩa này.',
            },
          ],
          bank: [{ source: 'P5', tags: ['vocab-basic'], count: 2 }],
        },
        {
          title: 'Kiểm tra chương 5: Ngữ pháp & từ vựng',
          type: 'QUIZ',
          skill: 'GRAMMAR',
          durationMin: 20,
          summary: 'Bài kiểm tra tổng hợp thì, câu bị động, câu gián tiếp, so sánh, mệnh đề quan hệ, danh động từ và collocation chủ đề – các điểm ngữ pháp, từ vựng phục vụ trực tiếp bài Viết và Nói.',
          prompt: GP,
          itemType: 'grammar-gap',
          items: [
            {
              text: 'By the time we arrived at the cinema, the film _____.',
              options: ['had already started', 'already starts', 'has already started', 'will start'],
              explain: '“By the time + quá khứ đơn” → hành động xảy ra trước đó dùng quá khứ hoàn thành: had already started.',
            },
            {
              text: 'She asked me where I _____.',
              options: ['lived', 'live', 'do I live', 'did I live'],
              explain: 'Câu hỏi gián tiếp: không đảo ngữ và lùi thì sau “asked” → where I lived.',
            },
            {
              text: 'The more you practise, _____ you will become.',
              options: ['the more confident', 'more confident', 'the most confident', 'most confident'],
              explain: 'So sánh kép: The + so sánh hơn…, the + so sánh hơn… → the more confident.',
            },
            {
              text: 'I\'m not used to _____ up so early.',
              options: ['getting', 'get', 'got', 'be getting'],
              explain: '“be used to” (quen với) + V-ing vì “to” là giới từ. Bẫy: nhầm với “used to + V” (đã từng).',
            },
            {
              text: 'The book _____ I borrowed from the library is very interesting.',
              options: ['that', 'who', 'where', 'what'],
              explain: '“book” chỉ vật, làm tân ngữ của “borrowed” → that/which. who chỉ người, where chỉ nơi chốn, what không dùng làm đại từ quan hệ sau danh từ.',
            },
            {
              text: 'A new library _____ on our campus next year.',
              options: ['will be built', 'will build', 'builds', 'is building'],
              explain: 'Thư viện không tự xây → bị động; “next year” → tương lai: will be built.',
            },
            {
              type: 'vocab-context',
              prompt: VP,
              text: 'Students should _____ advantage of the free English clubs on campus.',
              options: ['take', 'make', 'do', 'get'],
              explain: 'Collocation cố định: take advantage of (tận dụng). make/do/get không đi với advantage theo nghĩa này.',
            },
            {
              text: 'My parents let me _____ out late at weekends.',
              options: ['stay', 'to stay', 'staying', 'stayed'],
              explain: '“let + O + V nguyên mẫu không to” → let me stay.',
            },
            {
              text: 'Although he was tired, _____.',
              options: ['he finished his homework', 'but he finished his homework', 'so he finished his homework', 'however he finished his homework'],
              explain: 'Although đã là liên từ, không dùng thêm but/so/however ở vế sau – lỗi rất hay gặp của người Việt (“tuy… nhưng…”).',
            },
            {
              type: 'vocab-context',
              prompt: VP,
              text: 'It is important to _____ a balance between study and rest.',
              options: ['maintain', 'do', 'take', 'say'],
              explain: 'Collocation: maintain/keep a balance between A and B (giữ cân bằng). do, take, say không kết hợp với balance theo nghĩa này.',
            },
          ],
          bank: [{ source: 'P5', tags: ['grammar-total-english-grammar-pre-intermediate-level', 'grammar-total-english-grammar-intermediate-level', 'grammar-error-recognition-pre-intermediate-level', 'grammar-cau-truc-cau-gian-tiep-reported-speech', 'grammar-gioi-tu-prepositions'], count: 4 }],
        },
      ],
    },
    // ===================== 6. CHIẾN LƯỢC PHÒNG THI & TỔNG ÔN =====================
    {
      title: 'Chiến lược phòng thi & tổng ôn',
      lessons: [
        {
          title: 'Quản lý thời gian và quy trình làm bài Nghe – Đọc',
          type: 'VIDEO',
          skill: 'LISTENING',
          durationMin: 18,
          summary: 'Nghe 35 câu khoảng 40 phút, Đọc 40 câu trong 60 phút. Học cách tận dụng vài giây trước mỗi đoạn băng, chia 15 phút cho mỗi bài đọc, bỏ qua câu khó và quay lại, không để trống đáp án.',
          knowledge: `# Kỹ năng
Đọc trước – đoán trước khi nghe | Trong thời gian chờ, đọc câu hỏi và đoán loại thông tin (giờ, nơi chốn, lý do) | Băng chỉ phát một lần | Which bus…? → chờ nghe một con số
15 phút cho mỗi bài đọc | Đọc câu hỏi trước, lướt bài, làm câu dễ (chi tiết, từ vựng) trước, câu suy luận sau; hết 15 phút thì chuyển bài | Đánh dấu câu bỏ qua để quay lại | Bài 1: 9h00–9h15, bài 2: 9h15–9h30…
Không để trống đáp án | Đề VSTEP không trừ điểm câu sai; câu không chắc thì loại trừ rồi chọn phương án còn lại hợp lý nhất | Tô đáp án ngay, không dồn đến cuối giờ | Loại 2 phương án sai rõ → xác suất đúng 50%
# Từ vựng
predict | /prɪˈdɪkt/ | v | dự đoán | Predict the answer before listening.
skip | /skɪp/ | v | bỏ qua | Skip difficult questions and come back later.
scan | /skæn/ | v | đọc lướt tìm thông tin | Scan the passage for the key words.
eliminate | /ɪˈlɪmɪneɪt/ | v | loại trừ | Eliminate the options that are clearly wrong.
synonym | /ˈsɪnənɪm/ | n | từ đồng nghĩa | Look for synonyms of the key words.`,
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: 'Attention, students. The English mid-term test will be held on Thursday morning, not Tuesday as stated in the timetable. Please arrive fifteen minutes early and bring a pencil and an eraser.',
              text: 'When is the test?',
              options: ['On Thursday morning', 'On Tuesday morning', 'On Thursday afternoon', 'On Tuesday afternoon'],
              explain: '“on Thursday morning, not Tuesday as stated in the timetable” – Tuesday là thông tin trên thời khoá biểu cũ bị phủ định.',
            },
            {
              speak: CONV_BUS,
              text: 'Which bus should the man take?',
              options: ['Number 32', 'Number 12', 'Number 20', 'Number 3'],
              explain: '“This is the number twelve. You need the number thirty-two.” 12 là xe đang đứng; 20 là số phút giữa các chuyến; 3 là số bến cần xuống.',
            },
            {
              speak: CONV_BUS,
              text: 'Where is the bus stop?',
              options: ['In front of the post office', 'Next to the National Library', 'Behind the bus station', 'At the third stop'],
              explain: '“At the stop across the road, in front of the post office.” “Third stop” là bến xuống xe, không phải nơi đón xe.',
            },
            {
              type: 'reading',
              prompt: 'Chọn chiến lược làm bài đúng nhất.',
              text: 'In VSTEP Reading, you have 60 minutes for 4 passages. What is the most sensible plan?',
              options: ['Spend about 15 minutes on each passage, skip hard questions and come back later', 'Spend 30 minutes on the first passage to get it perfect', 'Read every word of all passages before looking at the questions', 'Answer only the main idea questions'],
              explain: '60 phút / 4 bài ≈ 15 phút mỗi bài. Sa đà vào bài đầu khiến không kịp bài sau; đọc kỹ cả 4 bài trước khi xem câu hỏi rất tốn thời gian.',
            },
            {
              type: 'reading',
              prompt: 'Chọn chiến lược làm bài đúng nhất.',
              text: 'When a question asks about a specific detail, what should you do first?',
              options: ['Underline the key words in the question and scan the passage for them or their synonyms', 'Read the whole passage slowly from the beginning', 'Choose the option that repeats the most words from the passage', 'Guess immediately without reading'],
              explain: 'Câu chi tiết làm bằng scanning theo từ khoá và từ đồng nghĩa. Phương án lặp nhiều chữ trong bài thường là bẫy.',
            },
            {
              type: 'reading',
              prompt: 'Chọn chiến lược làm bài đúng nhất.',
              text: 'In the Listening test, what should you do in the few seconds before each recording?',
              options: ['Read the questions and predict the type of information you need', 'Close your eyes and relax', 'Change your answers to the previous part', 'Read the instructions of the Reading test'],
              explain: 'Đọc trước câu hỏi và đoán loại thông tin giúp biết cần nghe gì. Quay lại sửa phần trước dễ làm lỡ đoạn băng mới.',
            },
          ],
        },
        {
          title: 'Quy trình 60 phút cho bài Viết: lập dàn ý, viết, soát lỗi',
          type: 'VIDEO',
          skill: 'WRITING',
          durationMin: 18,
          summary: 'Bài Viết 60 phút: Task 1 khoảng 20 phút, Task 2 khoảng 40 phút (điểm gấp đôi). Học quy trình phân tích đề – dàn ý – viết – soát lỗi, cách xử lý khi thiếu chữ và danh sách lỗi cần kiểm tra trong 3 phút cuối.',
          knowledge: `# Kỹ năng
Chia thời gian theo trọng số | Task 1: 20 phút (3 dàn ý, 14 viết, 3 soát); Task 2: 40 phút (5 dàn ý, 30 viết, 5 soát) | Task 2 chiếm gấp đôi điểm Task 1 – có thể làm Task 2 trước nếu hay hết giờ | Bắt đầu 8h00: Task 2 đến 8h40, Task 1 đến 9h00
Danh sách soát lỗi | Kiểm tra theo thứ tự: thì động từ → hoà hợp chủ ngữ – động từ → số ít/nhiều → chính tả → dấu câu | Mỗi người có 3–4 lỗi hay mắc, ghi ra và soát riêng | many student use → many students use
Thiếu chữ khi sắp hết giờ | Thêm một ví dụ cụ thể vào đoạn thân bài và viết kết bài ngắn; không bỏ kết bài | Bài thiếu kết bài bị trừ điểm Organisation | For example, my sister… / In conclusion, …
# Mẫu câu
Mở bài nhanh cho Task 2 | … has long been…, but I believe that… | Một câu nền + một câu luận điểm | Homework has long been part of school life, but I believe young pupils should have less of it.
# Từ vựng
outline | /ˈaʊtlaɪn/ | n | dàn ý | Spend five minutes on the outline.
proofread | /ˈpruːfriːd/ | v | soát lỗi | Proofread your essay before time is up.
paragraph | /ˈpærəɡrɑːf/ | n | đoạn văn | Each paragraph has one main idea.
word count | /wɜːd kaʊnt/ | n | số từ | Check your word count.
relevant | /ˈreləvənt/ | adj | liên quan, phù hợp | Add a relevant example.`,
          prompt: WP,
          itemType: 'writing',
          items: [
            {
              text: 'You have 60 minutes for the whole Writing test. What is the best time plan?',
              options: ['Task 1: about 20 minutes; Task 2: about 40 minutes', 'Task 1: 40 minutes; Task 2: 20 minutes', 'Task 1: 30 minutes; Task 2: 30 minutes', 'Task 2: 55 minutes; Task 1: 5 minutes'],
              explain: 'Task 2 dài hơn (250 từ) và nhiều điểm hơn → 40 phút; Task 1 (120 từ) → 20 phút. Chia đều hoặc dồn hết cho một task đều làm mất điểm.',
            },
            {
              text: 'What should you do first when you get the Task 2 prompt?',
              options: ['Underline the topic and the question type, then write a quick outline', 'Start writing the introduction immediately', 'Count how many words the prompt has', 'Copy the prompt as your introduction'],
              explain: 'Xác định chủ đề, dạng đề rồi lập dàn ý giúp bài không lạc đề và có bố cục. Chép đề làm mở bài không được tính điểm.',
            },
            {
              text: 'Which checklist item is MOST useful in the final 3 minutes?',
              options: ['Check verb tenses, subject–verb agreement and spelling', 'Rewrite the whole essay neatly', 'Add a new body paragraph', 'Change all simple words into difficult ones'],
              explain: '3 phút chỉ đủ soát lỗi nhanh. Viết lại toàn bài hay thêm đoạn mới không kịp; thay từ khó vội vàng dễ dùng sai.',
            },
            {
              passage: {
                title: 'Student draft',
                content: 'Nowadays, many student use smartphones in class. This can be distracting, it also helps them look up information quickly.',
              },
              text: 'Which revision corrects all the mistakes?',
              options: ['Nowadays, many students use smartphones in class. This can be distracting, but it also helps them look up information quickly.', 'Nowadays, many student uses smartphones in class. This can be distracting, it also helps them look up information quickly.', 'Nowadays, many students use smartphones in class, this can be distracting, it also helps them looking up information quickly.', 'Nowadays, much students use smartphones in class. This can be distracting but also it help them look up information quickly.'],
              explain: 'Hai lỗi: “many student” → many students; hai mệnh đề nối bằng dấu phẩy → thêm “but”. Các bản khác còn lỗi số ít, comma splice, “help… looking”, “much students”, “it help”.',
            },
            {
              text: 'Your Task 2 essay has only 200 words and 5 minutes remain. What is the best action?',
              options: ['Add one more relevant example to a body paragraph and write a short conclusion', 'Start a completely new essay', 'Leave out the conclusion', 'Copy sentences from the prompt to reach 250 words'],
              explain: 'Thêm ví dụ liên quan và hoàn thành kết bài vừa tăng số chữ vừa giữ bố cục. Câu chép từ đề không được tính.',
            },
            {
              text: "Which is the best introduction for the topic \"Should homework be banned at primary schools?\"",
              options: ['Homework has long been part of school life, but I believe young pupils should have less homework rather than none at all.', 'Homework. Is it good or bad? Let\'s see.', 'In this essay, I will write 250 words about homework.', 'Homework is homework, and children are children.'],
              explain: 'Câu đầu có câu dẫn và luận điểm rõ ràng. Câu 2 quá suồng sã; câu 3 nói về số chữ thay vì nội dung; câu 4 không có ý.',
            },
          ],
        },
        {
          title: 'Chiến lược phần Nói: 12 phút ghi điểm',
          type: 'VIDEO',
          skill: 'SPEAKING',
          durationMin: 16,
          summary: 'Tổng hợp chiến lược cho 3 phần thi Nói khoảng 12 phút và 4 tiêu chí chấm: độ trôi chảy, ngữ pháp, từ vựng, phát âm. Cách xử lý khi gặp chủ đề lạ, câu hỏi bất ngờ và cách giữ bình tĩnh trước giám khảo.',
          knowledge: `# Kỹ năng
Nắm cấu trúc 3 phần | Part 1 tương tác xã hội (khoảng 3 phút) → Part 2 thảo luận giải pháp (khoảng 4 phút) → Part 3 phát triển chủ đề (khoảng 5 phút) | Biết trước giúp chủ động thời gian và không bối rối | Part 2: chọn 1 trong 3 phương án
Chủ đề lạ vẫn có điểm | Trả lời thật lòng rồi nối sang trải nghiệm liên quan mà bạn nói được | Im lặng là mất điểm chắc chắn | I don't know much about golf, but I often play badminton…
Tiêu chí trôi chảy | Nói đều tốc độ, dùng linker giữa các ý, chấp nhận lỗi nhỏ thay vì dừng lại sửa quá nhiều | Giữ giao tiếp bằng mắt với giám khảo | Well, I think… Also… So…
# Mẫu câu
Nói về điều không quen | I'm not very familiar with…, but… | Chuyển sang ý gần | I'm not very familiar with jazz, but I like pop music.
Trả lời câu hỏi bất ngờ | That's a good question. I'd say… because… | Trả lời thẳng + lý do + ví dụ | I'd say yes, because…
# Từ vựng
fluency | /ˈfluːənsi/ | n | sự trôi chảy | Fluency is one of the marking criteria.
pronunciation | /prəˌnʌnsiˈeɪʃn/ | n | phát âm | Clear pronunciation helps the examiner.
familiar | /fəˈmɪliə/ | adj | quen thuộc | I'm not familiar with this topic.
confident | /ˈkɒnfɪdənt/ | adj | tự tin | Try to sound confident.
eye contact | /aɪ ˈkɒntækt/ | n | giao tiếp bằng mắt | Keep eye contact with the examiner.`,
          prompt: SP,
          itemType: 'speaking',
          items: [
            {
              text: 'Which description of the three parts of VSTEP Speaking is correct?',
              options: ['Part 1: social interaction; Part 2: solution discussion; Part 3: topic development', 'Part 1: topic development; Part 2: social interaction; Part 3: solution discussion', 'Part 1: reading aloud; Part 2: describing a picture; Part 3: role-play', 'Part 1: solution discussion; Part 2: topic development; Part 3: social interaction'],
              explain: 'Thứ tự đúng: tương tác xã hội → thảo luận giải pháp → phát triển chủ đề. Đọc to, tả tranh không có trong đề Nói VSTEP.',
            },
            {
              text: 'What should you do if you don\'t know much about a Part 1 topic?',
              options: ['Answer honestly and talk about a related experience', 'Stay silent until the examiner moves on', 'Say "I don\'t know" and stop', 'Change to a topic you have memorised'],
              explain: 'Thừa nhận ngắn rồi nối sang trải nghiệm liên quan vẫn thể hiện được ngôn ngữ. Im lặng hoặc đọc bài thuộc lạc đề đều bị trừ điểm.',
            },
            {
              text: 'In Part 2, how should you deal with the three options?',
              options: ['Choose one and give reasons, then briefly explain why the others are less suitable', 'Talk about all three equally without choosing', 'Choose two options at the same time', 'Only name your choice without giving reasons'],
              explain: 'Part 2 yêu cầu chọn MỘT phương án, bảo vệ nó và so sánh với hai phương án còn lại.',
            },
            {
              text: "Examiner: \"Why do you think people enjoy travelling?\" Which answer shows the best fluency?",
              options: ['Well, I think people travel mainly to relax and escape their daily routine. Also, it\'s a chance to try new food and meet new people.', 'Travel… people… relax… yes.', 'People enjoy travelling because travelling is enjoyable.', 'Because. Because they like.'],
              explain: 'Câu đầu có từ mở đầu tự nhiên (Well), hai lý do nối bằng “Also”. Các câu khác đứt quãng, lặp ý hoặc thiếu cấu trúc.',
            },
            {
              text: 'In Part 3, the examiner asks a follow-up question you did not expect. What is the best approach?',
              options: ['Give a direct answer, then one reason and an example', 'Repeat your mind-map talk again', 'Ask the examiner what the answer is', 'Answer in Vietnamese'],
              explain: 'Câu hỏi mở rộng vẫn áp dụng công thức trả lời – lý do – ví dụ. Lặp lại phần đã nói không trả lời câu hỏi mới.',
            },
            {
              text: 'Which habit helps you sound most confident when speaking?',
              options: ['Speaking at a steady pace, keeping eye contact and using linkers between ideas', 'Speaking as fast as possible', 'Reading from your notes word for word', 'Using very long words you are not sure about'],
              explain: 'Tốc độ đều, giao tiếp bằng mắt và từ nối thể hiện sự tự tin, mạch lạc. Nói quá nhanh dễ sai; đọc ghi chú làm mất tự nhiên.',
            },
          ],
        },
        {
          title: 'Tự chấm theo tiêu chí và sửa lỗi thường gặp',
          type: 'VIDEO',
          skill: 'WRITING',
          durationMin: 18,
          summary: 'Hiểu 4 tiêu chí chấm Viết (hoàn thành nhiệm vụ, tổ chức, từ vựng, ngữ pháp) để tự chấm bài. Sửa các lỗi người Việt hay mắc: since/for, danh từ không đếm được, trật tự trạng từ, giới từ đi kèm và câu lặp ý.',
          knowledge: `# Kỹ năng
Tự chấm theo 4 tiêu chí | Đọc lại bài 4 lần, mỗi lần một tiêu chí: đủ ý đề chưa? chia đoạn, từ nối? từ dùng đúng, đa dạng? câu đúng, có câu phức? | Ghi điểm 1–10 cho từng tiêu chí để thấy điểm yếu | Task fulfilment 6, Organisation 7, Vocabulary 5, Grammar 5
Sổ lỗi sai cá nhân | Sau mỗi bài, chép câu sai và câu sửa vào sổ; trước buổi thi đọc lại sổ | Lỗi lặp lại là lỗi dễ sửa nhất | since three years → for three years
Viết gọn, không lặp ý | Bỏ các cụm thừa: In my personal opinion, I think…; dùng một cụm nêu ý kiến là đủ | Câu gọn được đánh giá cao hơn câu dài lặp ý | In my opinion, online learning is useful.
# Ngữ pháp
since và for | since + mốc thời gian; for + khoảng thời gian; đi với hiện tại hoàn thành | Không dùng hiện tại đơn với since | She has lived in Hue since 2020.
Danh từ không đếm được | information, advice, equipment, homework: không thêm -s, dùng is, much, a lot of | Lỗi rất phổ biến trong bài viết | There is a lot of information on the website.
Vị trí trạng từ tần suất | always, often, usually đứng trước động từ thường, sau to be | Không đặt giữa động từ và tân ngữ | I often go jogging in the morning.
# Từ vựng
criterion | /kraɪˈtɪəriən/ | n | tiêu chí (số nhiều: criteria) | Grammar is one criterion.
accuracy | /ˈækjərəsi/ | n | độ chính xác | Check the accuracy of your grammar.
range | /reɪndʒ/ | n | sự đa dạng | Use a range of vocabulary.
mistake | /mɪˈsteɪk/ | n | lỗi sai | Write down your common mistakes.
concise | /kənˈsaɪs/ | adj | ngắn gọn | Keep your sentences concise.`,
          prompt: WP,
          itemType: 'writing',
          items: [
            {
              text: 'Choose the sentence with NO errors.',
              options: ['She has lived in Hue since 2020.', 'She has lived in Hue since three years.', 'She lives in Hue since 2020.', 'She is living in Hue for 2020.'],
              explain: 'since + mốc (2020) với hiện tại hoàn thành. “since three years” phải là “for three years”; hiện tại đơn/tiếp diễn không đi với since.',
            },
            {
              text: 'Which sentence has the correct word order?',
              options: ['I often go jogging in the park in the morning.', 'I go often jogging in the park in the morning.', 'Often I go jogging the morning in the park.', 'I go jogging often the park in the morning.'],
              explain: 'Trạng từ tần suất đứng trước động từ thường (often go); nơi chốn trước thời gian (in the park in the morning).',
            },
            {
              text: 'Choose the correct sentence.',
              options: ['There is a lot of information on the website.', 'There are a lot of informations on the website.', 'There are many information on the website.', 'There is many informations on the website.'],
              explain: '“information” là danh từ không đếm được: không thêm -s, đi với is và a lot of/much, không dùng many.',
            },
            {
              type: 'grammar-gap',
              prompt: GP,
              text: 'I\'m interested _____ joining the photography club.',
              options: ['in', 'on', 'at', 'about'],
              explain: 'Cụm cố định: be interested in + V-ing. Lỗi giới từ là lỗi Grammar hay bị trừ điểm.',
            },
            {
              text: 'Which sentence is the most concise?',
              options: ['In my opinion, online learning is useful.', 'In my personal opinion, I think that online learning is useful.', 'I think in my opinion online learning is useful for me, I think.', 'Personally, in my view, I believe online learning is useful.'],
              explain: 'Chỉ cần một cụm nêu ý kiến. Các câu khác ghép 2–3 cụm cùng nghĩa (in my opinion + I think + personally) gây lặp ý.',
            },
            {
              text: 'Which is NOT one of the four criteria used to mark VSTEP Writing?',
              options: ['Handwriting style', 'Task fulfilment', 'Organisation', 'Grammar'],
              explain: '4 tiêu chí: Task fulfilment, Organisation, Vocabulary, Grammar. Chữ viết đẹp không phải tiêu chí (nhưng cần đủ rõ để đọc).',
            },
          ],
        },
        {
          title: 'Kiểm tra chương 6: tổng ôn 4 kỹ năng',
          type: 'QUIZ',
          durationMin: 25,
          summary: 'Bài kiểm tra tổng ôn trộn đủ 4 kỹ năng: nghe thông báo và hội thoại, đọc thông báo, chọn câu cho thư và bài luận, chọn câu trả lời nói. Đạt 70% trước khi làm bài kiểm tra cuối khoá.',
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: ANN_FAIR,
              text: 'What should students bring to the career fair?',
              options: ['Copies of their CV', 'Their student card', 'A letter from their teacher', 'A photo'],
              explain: '“please bring copies of your CV” ở cuối thông báo. Thẻ sinh viên hay thư giới thiệu không được nhắc đến.',
            },
            {
              speak: ANN_FAIR,
              text: 'How many companies will attend the fair?',
              options: ['More than thirty', 'Thirteen', 'Exactly three', 'About nine'],
              explain: '“More than thirty companies will be there.” 3 và 9 lấy từ giờ (nine a.m. to three p.m.) – bẫy số.',
            },
            {
              speak: `W: Hi, I'd like to change my English class from evenings to mornings.
M: Let me check. The morning class on Monday and Wednesday is full, but there is a place in the Tuesday and Thursday class.
W: That's fine. Will the fee be the same?
M: Yes, but you need to pay a small fee of fifty thousand dong to change.
W: OK. Can I start next week?
M: Of course. Your first morning class will be next Tuesday at eight.`,
              text: 'When will the woman\'s first morning class be?',
              options: ['Next Tuesday at 8:00', 'Next Monday at 8:00', 'Next Wednesday at 8:00', 'Next Thursday at 8:00'],
              explain: 'Lớp thứ Hai – thứ Tư đã đầy nên cô vào lớp thứ Ba – thứ Năm; câu cuối chốt “next Tuesday at eight”.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_BOOKS,
              text: 'What do students receive for each book they bring?',
              options: ['One exchange ticket', 'A small payment', 'A free photocopy', 'A library card'],
              explain: '“For every book you bring, you will receive one exchange ticket.” Hoạt động là trao đổi, không trả tiền.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_BOOKS,
              text: 'Which items are NOT accepted at the exchange?',
              options: ['Photocopied books', 'Used textbooks', 'Books in good condition', 'Novels with all their pages'],
              explain: '“Old exam papers and photocopied books are not accepted.” Sách đã dùng, còn tốt, đủ trang đều được nhận.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_BOOKS,
              text: 'What happens to books that are not exchanged after three months?',
              options: ['They are given to libraries in rural schools', 'They are thrown away', 'They are sold to students', 'They are returned to their owners'],
              explain: '“will be donated to libraries in rural schools” – donate = tặng, cho (give).',
            },
            {
              type: 'writing',
              prompt: WP,
              text: 'Choose the best opening for a formal email to the university office asking about dormitory rooms.',
              options: ['I am writing to enquire about the availability of dormitory rooms for next semester.', 'Hi guys, any rooms left?', 'I\'m dropping you a line to ask about rooms, OK?', 'Rooms. Do you have any?'],
              explain: 'Thư gửi văn phòng trường → trang trọng: “I am writing to enquire about…”. Các câu khác suồng sã hoặc cộc lốc.',
            },
            {
              type: 'writing',
              prompt: WP,
              text: "Choose the best connector: \"Many students find it difficult to save money. _____ they spend a lot on eating out and entertainment.\"",
              options: ['This is because', 'In contrast,', 'Nevertheless,', 'As a result,'],
              explain: 'Câu 2 giải thích nguyên nhân của câu 1 → This is because. As a result chỉ kết quả (ngược chiều nhân quả); In contrast/Nevertheless chỉ tương phản.',
            },
            {
              type: 'writing',
              prompt: WP,
              text: 'Which is the best concluding sentence for an essay arguing that cities should have more parks?',
              options: ['In conclusion, building more parks would make cities healthier and more pleasant places to live.', 'Finally, parks have trees.', 'To begin with, I will explain why parks are important.', 'Parks, parks, parks are needed, that\'s all.'],
              explain: 'Kết bài nhắc lại quan điểm và lợi ích chính. “To begin with” dùng mở bài; các câu khác thiếu nội dung hoặc quá suồng sã.',
            },
            {
              type: 'speaking',
              prompt: SP,
              text: "Examiner: \"What do you usually do at weekends?\"",
              options: ['I usually visit my grandparents on Saturday, and then I go to the cinema with friends on Sunday evening.', 'The weekend is Saturday and Sunday.', 'I usually do usual things.', 'Sleep.'],
              explain: 'Câu đầu có hoạt động cụ thể, thời gian rõ, dùng hiện tại đơn cho thói quen. Các câu khác định nghĩa lại, mơ hồ hoặc quá ngắn.',
            },
            {
              type: 'speaking',
              prompt: SP,
              text: 'Situation: You want to keep fit. Options: going to the gym, jogging in the park or joining a dance class. Which sentence best supports jogging?',
              options: ['Jogging is free, and I can do it whenever I have time, so it suits my busy schedule.', 'Jogging is jogging.', 'The park has many trees.', 'I don\'t like gyms or dancing or jogging.'],
              explain: 'Lý do cụ thể (miễn phí, linh hoạt) gắn với hoàn cảnh bản thân. Câu cuối phủ định cả phương án mình đang chọn.',
            },
            {
              type: 'speaking',
              prompt: SP,
              text: 'Which phrase signals that you are moving to the conclusion in Part 3?',
              options: ['So, all in all,', 'First of all,', 'For example,', 'Let me start by saying'],
              explain: '“All in all” báo hiệu tóm tắt, kết luận. “First of all”, “Let me start by” dùng ở đầu; “For example” đưa ví dụ.',
            },
          ],
          bank: [{ source: 'P7', passages: 1, kind: 'b1' }],
        },
        {
          title: 'Bài kiểm tra cuối khoá',
          type: 'CHECKPOINT',
          durationMin: 60,
          passScorePct: 70,
          summary: 'Bài kiểm tra cuối khoá VSTEP B1 gồm 20 câu chia đều 4 kỹ năng Nghe, Đọc, Viết, Nói kèm một bài đọc ngân hàng đề. Đạt 70% để hoàn thành khoá học.',
          prompt: LP,
          itemType: 'listening',
          items: [
            {
              speak: 'Attention, all passengers on flight VN two-four-five to Singapore. The departure gate has changed from gate eleven to gate seventeen. Boarding will begin in twenty minutes.',
              text: 'Which gate will the flight leave from?',
              options: ['Gate 17', 'Gate 11', 'Gate 7', 'Gate 20'],
              explain: '“changed from gate eleven to gate seventeen” – thông tin sau “to” là cửa mới. 20 là số phút trước khi lên máy bay.',
            },
            {
              speak: 'Hi Linh, it\'s your neighbour, Mrs Hoa. A parcel arrived for you this morning, and I signed for it. I\'m going out at five, so please come and pick it up before then.',
              text: 'What does Mrs Hoa ask Linh to do?',
              options: ['Collect a parcel before five', 'Sign for a parcel tomorrow', 'Visit her after five', 'Send a parcel to the post office'],
              explain: '“please come and pick it up before then” (then = five) – pick up = collect. Bà Hoa đã ký nhận rồi; sau 5 giờ bà đi vắng.',
            },
            {
              speak: TALK_SPORTS,
              text: 'What time will the sports centre open from next Monday?',
              options: ['6 a.m.', '7 a.m.', '9 a.m.', '8 a.m.'],
              explain: '“will open at six in the morning instead of seven” – 7 giờ là giờ cũ; 9 p.m. là giờ hồ bơi đóng cửa.',
            },
            {
              speak: TALK_SPORTS,
              text: 'What is said about the yoga classes?',
              options: ['They are free, but places are limited', 'They take place every Monday morning', 'They cost twenty thousand dong', 'They are only for staff'],
              explain: '“free yoga classes every Wednesday evening, but places are limited to twenty people”. Con số 20 là số chỗ, không phải giá tiền.',
            },
            {
              speak: TALK_SPORTS,
              text: 'What must students bring to enter the building?',
              options: ['Their student card', 'A swimming cap', 'A booking receipt', 'A yoga mat'],
              explain: '“remember to bring your student card, because without it you cannot enter the building”.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_NOSOCIAL,
              text: 'What was the purpose of the experiment?',
              options: ['To find out how giving up social media affects students', 'To teach students how to use email', 'To advertise campus clubs', 'To test a new mobile phone'],
              explain: 'Đoạn 1: “wanted to find out how this would affect students’ sleep, mood and study habits”.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_NOSOCIAL,
              text: 'Why were volunteers allowed to use email and phone calls?',
              options: ['Some were worried about missing news from their classes', 'They had to contact the organisers every day', 'Social media was not working', 'Their families asked for it'],
              explain: 'Đoạn 2: “Some volunteers were worried that they might miss important news from their classes, so the organisers allowed them…”.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_NOSOCIAL,
              text: 'What proportion of participants said they slept better?',
              options: ['Seventy percent', 'More than half', 'Forty percent', 'Fifty percent'],
              explain: '“Seventy percent said they slept better”. “More than half” là tỉ lệ làm bài tập sớm hơn; 40 là số lần Hieu cầm điện thoại; 50 là số tình nguyện viên.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_NOSOCIAL,
              text: "The word \"they\" in the last paragraph (\"they recommend setting clear limits\") refers to ______.",
              options: ['the organisers', 'the volunteers', 'students\' families', 'campus clubs'],
              explain: 'Câu trước: “The organisers do not suggest…” → “Instead, they recommend…” – they thay cho the organisers.',
            },
            {
              type: 'reading',
              prompt: RP,
              passage: P_NOSOCIAL,
              text: 'What can be inferred from the passage?',
              options: ['Campus clubs depend heavily on social media to share information', 'Most volunteers want to quit social media forever', 'Hieu did not touch his phone during the week', 'The experiment lasted one month'],
              explain: '“most clubs only advertised on social media” → câu lạc bộ phụ thuộc vào mạng xã hội. Thí nghiệm kéo dài 1 tuần; Hieu cầm điện thoại hơn 40 lần ngày đầu.',
            },
            {
              type: 'writing',
              prompt: WP,
              passage: W_CAMERA,
              text: 'Which sentence best covers the first bullet point?',
              options: ['I\'m really sorry, but I dropped your camera while I was taking photos at the waterfall, and the lens cracked.', 'Thanks a lot for lending me your camera last week.', 'Shall we meet at the café on Saturday afternoon?', 'Cameras are very expensive these days.'],
              explain: 'Ý 1 gồm xin lỗi + kể chuyện gì đã xảy ra – câu đầu có đủ. Câu 3 trả lời ý 3; câu 2, 4 không trả lời ý nào trọn vẹn.',
            },
            {
              type: 'writing',
              prompt: WP,
              passage: W_CAMERA,
              text: 'Which closing is appropriate for this email?',
              options: ['Sorry again, and see you soon,', 'Yours faithfully,', 'I remain, Sir, your obedient servant,', 'Regards from the Customer Service Team,'],
              explain: 'Nam là bạn → kết thân mật, nhắc lại lời xin lỗi. Các phương án khác trang trọng hoặc sai vai người viết.',
            },
            {
              type: 'writing',
              prompt: WP,
              text: "Choose the best thesis statement for: \"Some people say that young people should live with their parents until they get married. Do you agree or disagree?\"",
              options: ['I partly agree, because living at home saves money, but young adults also need independence.', 'Young people and parents are a family.', 'There are many young people in Vietnam.', 'This essay is about parents.'],
              explain: 'Đề “agree or disagree” cần nêu rõ mức độ đồng ý và hướng lập luận. Các câu khác không có quan điểm.',
            },
            {
              type: 'writing',
              prompt: WP,
              text: "Choose the best connector: \"Fast food is cheap and quick. _____, it is often high in fat and salt.\"",
              options: ['However', 'Therefore', 'For example', 'Similarly'],
              explain: 'Ưu điểm (rẻ, nhanh) – nhược điểm (nhiều mỡ, muối) → tương phản → However.',
            },
            {
              type: 'writing',
              prompt: WP,
              text: 'Which sentence is grammatically correct and suitable for an essay?',
              options: ['If people recycled more, there would be less rubbish in our cities.', 'If people recycle more, there would be less rubbish in our cities.', 'If people recycled more, there will be less rubbish in our cities.', 'If people would recycle more, there is less rubbish in our cities.'],
              explain: 'Điều kiện loại 2: If + quá khứ đơn, would + V. Các câu khác trộn sai thì giữa hai vế.',
            },
            {
              type: 'speaking',
              prompt: SP,
              text: "Examiner: \"Do you like cooking?\"",
              options: ['Yes, quite a lot. I often cook simple dishes like fried rice for my roommates at the weekend.', 'Cooking is making food.', 'Yes, I like cooking very much cooking.', 'No. Why?'],
              explain: 'Câu đầu trả lời + chi tiết cụ thể (món, cho ai, khi nào). Câu 3 lặp từ sai; câu 4 hỏi ngược giám khảo.',
            },
            {
              type: 'speaking',
              prompt: SP,
              passage: S_BUDGET,
              text: 'Which justification best supports option 3?',
              options: ['Many students live far from campus, so a free shuttle bus would save them time and money every day.', 'Buses are big and yellow.', 'I like buses.', 'A shuttle bus is option three.'],
              explain: 'Lý do nêu nhu cầu thực tế và lợi ích hằng ngày cho nhiều sinh viên. Các câu khác mô tả bề ngoài hoặc cảm tính.',
            },
            {
              type: 'speaking',
              prompt: SP,
              passage: S_READING,
              text: "Which sentence expands \"improves vocabulary\" best?",
              options: ['When we read regularly, we see new words in context, so we remember them more easily and use them correctly.', 'Vocabulary is words.', 'Reading improves vocabulary, and vocabulary improves.', 'I have many books at home.'],
              explain: 'Câu đầu giải thích cơ chế (gặp từ trong ngữ cảnh) và kết quả. Các câu khác định nghĩa, lặp lại hoặc lạc ý.',
            },
            {
              type: 'speaking',
              prompt: SP,
              passage: S_READING,
              text: "Follow-up question: \"Do you think e-books will replace paper books?\"",
              options: ['Not completely. E-books are convenient, but many people still enjoy holding a real book, and it\'s easier on the eyes.', 'E-books.', 'Yes, no, maybe.', 'Paper books are made from trees.'],
              explain: 'Câu đầu có quan điểm rõ (Not completely), cân nhắc hai mặt và lý do. Các câu khác không trả lời hoặc lưỡng lự.',
            },
            {
              type: 'speaking',
              prompt: SP,
              text: 'Which phrase is most suitable to politely disagree with an idea?',
              options: ['I see your point, but I\'m not sure that\'s the best option because…', 'You are totally wrong.', 'No, no, no, that\'s stupid.', 'Whatever you say.'],
              explain: 'Công nhận ý người khác rồi nêu lý do không đồng ý – lịch sự và có lập luận. Các câu khác thô lỗ hoặc né tránh.',
            },
          ],
          bank: [{ source: 'P7', passages: 1, kind: 'b1' }],
        },
      ],
    },
  ],
};
