/**
 * TOEIC 550+ Nghe – Đọc chuyên sâu (B1) — dữ liệu soạn tay, seed: prisma/seed/new-courses.ts
 * Đối tượng: học viên ~350–450 điểm, mục tiêu 550+; đủ 7 Part, trọng tâm Listening (Part 1–4) và Reading (Part 5–7).
 */
import type { NcCourse } from './types';

const P1_PROMPT = "Đọc mô tả bức ảnh và chọn câu tiếng Anh mô tả đúng nhất (như Part 1).";
const STRAT_PROMPT = "Chọn đáp án đúng về cách làm bài TOEIC.";
const P2_PROMPT = "Listen to the question or statement and choose the best response.";
const P3_PROMPT = "Listen to the conversation and answer the question.";
const P4_PROMPT = "Listen to the talk and answer the question.";
const P5_PROMPT = "Choose the word or phrase that best completes the sentence.";
const P6_PROMPT = "Read the text and choose the best answer for each blank.";
const P7_PROMPT = "Read the text and answer the question.";

// ===== Part 3 – hội thoại =====
const C3_1A = "W: Hi, I'm calling about the printer on the third floor. It keeps jamming every time someone prints more than ten pages.\nM: I'm sorry about that. Our technician is fixing a copier in another building right now, but he can come to your office after lunch.\nW: That's fine. We have a big report to print by four o'clock, though.\nM: In that case, you can use the printer in the meeting room on the second floor until he gets there.";
const C3_1B = "M: Excuse me, I bought this jacket here last week, but it's too small. Can I exchange it for a larger size?\nW: Of course. Do you have your receipt?\nM: Yes, here it is.\nW: Thank you. Unfortunately, we don't have the large size in blue right now. We have it in black or gray.\nM: Hmm, I really wanted blue.\nW: I can order one for you. It should arrive in about three days, and we'll call you when it's here.";
const C3_2A = "M: Good morning. I'd like to book a table for a company dinner next Friday.\nW: Certainly. How many people will be in your group?\nM: There will be fourteen of us. Do you have a private room?\nW: Yes, our private room holds up to sixteen guests. It costs an extra fifty dollars, though.\nM: That's fine. We'd like to arrive at seven thirty.\nW: Great. Could I have a phone number in case we need to contact you?";
const C3_2B = "W: Tom, have you seen the schedule for the training workshop?\nM: Yes, it was moved from Tuesday to Thursday because the trainer's flight was delayed.\nW: Thursday? I have a client meeting that morning.\nM: Don't worry. The workshop doesn't start until one o'clock, and it ends at five.\nW: Oh, good. Is it still in Room 204?\nM: No, they changed it to the larger room on the fifth floor, since twenty-five people signed up.";
const C3_3A = "M: Linda, the new brochures just arrived from the printer, but there's a problem. The phone number on the back is wrong.\nW: Oh no. We're handing them out at the trade fair on Monday.\nM: I know. Should I ask the printer to reprint them?\nW: There isn't enough time for that. Let's print some small stickers with the correct number and put them over the old one.\nM: Good idea. I'll make the stickers this afternoon.";
const C3_3B = "W: Welcome to Greenfield Bank. How can I help you today?\nM: Hi. I just moved to this city, and I'd like to open a checking account.\nW: Sure. I'll need a photo ID and something that shows your new address, like a utility bill or a rental agreement.\nM: I have my ID, but I left my rental agreement at home.\nW: That's OK. You can fill out the application form now and bring the document back tomorrow.\nM: Great. I'll come back in the morning.";
const C3_4A = "W: Hi, Kevin. Did you get a chance to look at the budget for the office move?\nM: I did. The moving company's price is higher than we expected.\nW: Really? Is there any way to reduce it?\nM: Well, they charge less on weekends, and they offered a discount if we pack the boxes ourselves.\nW: Packing everything ourselves would take a lot of time.\nM: True, but the whole team could help on Friday afternoon.\nW: I'll mention it at the manager's meeting tomorrow.";
const C3_4B = "M1: Hi, Sarah. This is Daniel. He's joining our sales team today.\nW: Nice to meet you, Daniel. Welcome to the company.\nM2: Thank you. I'm excited to be here.\nM1: Sarah, could you show Daniel how to use our customer database this morning?\nW: I'd be happy to, but I have a conference call at ten.\nM1: That's no problem. You can start after the call.\nM2: That works for me. I need to pick up my ID badge from the security office first anyway.";
const Q3_A = "M: Hello, I'm checking in. My name is James Wilson.\nW: Welcome, Mr. Wilson. I see you booked a single room for three nights.\nM: Actually, I'll need to stay one more night, because my meeting with a client was extended.\nW: No problem. I can add Thursday night to your reservation. Breakfast is included, and it's served from six thirty to ten in the restaurant on the first floor.\nM: Great. And is there a gym in the hotel?\nW: Yes, it's on the top floor, and it's open twenty-four hours.";
const Q3_B = "W: Hi, Ben. Have the new laptops for the marketing team arrived yet?\nM: Not yet. The supplier called this morning and said the delivery will be two days late.\nW: That's a problem. Our new designers start on Monday.\nM: I know. I was thinking they could use the laptops from the training room until the new ones arrive.\nW: That should work. Can you make sure the design software is installed on them?\nM: Sure. I'll ask someone from IT to do it tomorrow.";
const Q3_C = "M: Excuse me, does this bus go to the city art museum?\nW: It does, but it takes almost an hour because it stops everywhere.\nM: An hour? The museum closes at five.\nW: Well, the subway station is just across the street. The green line will get you there in fifteen minutes.\nM: Oh, that's much better. Do I need to buy a ticket at the station?\nW: Yes, there's a machine near the entrance. It accepts cards and cash.";
const Q3_D = "W1: Hi, Peter. Hi, Lisa. Thanks for meeting with me. Our customers keep saying that the waiting time at lunch is too long.\nM: That's true. We get really busy between twelve and one.\nW2: What if we let customers order online before they arrive? Then their food could be ready when they get here.\nW1: I like that idea. Peter, how long would it take to add online ordering to our website?\nM: Probably about two weeks.\nW1: OK. Let's plan to start it at the beginning of next month.";
// ===== Part 4 – bài nói =====
const T4_1A = "W: Attention, shoppers. Thank you for shopping at Bright Mart. Today only, all fresh fruit and vegetables are twenty percent off. You'll find the special prices marked with green signs throughout the produce section. Also, our bakery has just taken fresh bread out of the oven, so stop by aisle three for a free sample. Please remember that the store will close early today, at seven p.m., because of the holiday. Thank you, and enjoy your shopping.";
const T4_1B = "M: Hello, this message is for Ms. Ramirez. This is Paul from Clearview Dental Clinic. I'm calling to remind you about your appointment tomorrow at two thirty with Dr. Lee. Please arrive about ten minutes early, because we need you to fill out a short health form. If you need to change the time, please call us back at 555-0182 before five o'clock today. Thank you, and we'll see you tomorrow.";
const T4_2A = "W: Good morning, everyone, and welcome to the Riverside History Museum. My name is Anna, and I'll be your guide today. Our tour will last about one hour. We'll start on the first floor with the exhibit on the city's early farms, and then we'll go upstairs to see old photographs of the harbor. Please don't take photos inside the special exhibition room. At the end of the tour, you're welcome to visit our gift shop near the main entrance.";
const T4_2B = "M: Good evening. This is Mark Chen with your local traffic and weather report. Traffic on Highway 9 is moving slowly this evening because of road repairs near the airport exit. Drivers should take Bay Road instead. As for the weather, expect heavy rain tonight, but it will clear up by tomorrow morning. Tomorrow afternoon will be sunny and warm, with a high of twenty-six degrees. Stay tuned for the evening news after this short break.";
const T4_3A = "M: Before we finish today's staff meeting, I have an announcement. Starting next Monday, we'll be using a new online system to record working hours. You won't need to fill out paper timesheets anymore. To help you get used to it, Julia from the IT department will hold a short training session this Thursday at three o'clock in the meeting room. If you can't attend, please e-mail Julia, and she'll send you a video guide.";
const T4_3B = "W: Hi, Mr. Patel. This is Grace from Lakeside Furniture. I'm calling about the dining table you ordered last week. Unfortunately, the table in the oak color is out of stock until the end of the month. We do have the same table in a dark walnut color, and we could deliver it this Saturday. If you'd like to switch, please call me back. Otherwise, we'll deliver the oak table as soon as it arrives.";
const T4_4A = "M: Thank you all for coming to our annual awards dinner. Before we begin, I'd like to say a few words about this year. Our company opened two new stores and served more customers than ever before. Of course, that didn't happen by accident. Tonight's first award goes to someone who trained every new employee at both stores. She worked many weekends to make sure everything was ready. Please join me in congratulating Maria Gonzalez.";
const T4_4B = "W: Welcome back to Business Today. My guest this afternoon is Robert Kim, the owner of Sunrise Café. Robert opened his first café just five years ago, and now he runs eight locations across the region. What makes his cafés special is that all the coffee beans come from small local farms. Robert is here to talk about how he grew his business, and later he'll answer questions from our listeners. You can call in at any time during the show.";
const Q4_A = "W: Attention, passengers on Sky Air flight 208 to Chicago. Because of a technical problem with the aircraft, this flight will now depart from gate fifteen instead of gate nine. The new departure time is eleven forty-five, about an hour later than scheduled. We're sorry for the delay. As a thank-you for your patience, passengers can pick up a meal voucher at the service desk next to gate fifteen. Thank you.";
const Q4_B = "M: Hi, Rachel, it's Tom from accounting. I'm looking at the travel expense form you sent for your trip to Denver. Everything looks fine, but you didn't attach the hotel receipt, and I can't send the form to the finance manager without it. Could you scan the receipt and e-mail it to me by Wednesday? Then you'll get your money back with next month's paycheck. Thanks.";
const Q4_C = "W: Is your old sofa looking tired? Come to Comfort Home this weekend for our biggest sale of the year. All sofas and armchairs are thirty percent off, and every purchase over five hundred dollars comes with free delivery. Our stores are open from nine a.m. to nine p.m. on Saturday and Sunday. And don't forget to bring this week's newspaper coupon for an extra ten percent off any lamp.";
const Q4_D = "M: OK, everyone, let's look at last month's sales numbers. As you can see, sales of our new energy drink went up by fifteen percent, which is great news. However, sales in our northern stores were lower than expected. I spoke with the store managers there, and they told me that many customers didn't know about the product. Well, we only put up posters in the city center. So next month, we'll start an advertising campaign on local radio in the north.";
// ===== Bài kiểm tra cuối khoá – nghe =====
const CP_3 = "W: Hi, Jason. Are you going to the job fair at the convention center on Saturday?\nM: I'd like to, but my car is being repaired. It won't be ready until Monday.\nW: I'm driving there, so I can give you a ride. I'll leave around nine.\nM: That would be great. Should I meet you at your apartment?\nW: Actually, I'll pick you up. Your place is on my way.\nM: Thanks a lot. I'll print some copies of my resume tonight.";
const CP_4 = "M: Good morning, and welcome to your first day at Norton Electronics. I'm Steve Walker, the production manager. This morning, you'll watch a short safety video and then get your uniforms and ID cards from the main office. After lunch, which will be served in the cafeteria at twelve thirty, you'll go to the factory floor and meet the team leaders you'll be working with. Please remember that safety glasses must be worn at all times in the factory.";

// ===== Part 6 – đoạn văn (dùng chung cho 4 câu) =====
const P6_CP = {
  title: "E-mail: Your order",
  content:
    "To: Grace Lim, Office Manager\nFrom: Ryan Scott, Office Supply Direct\nSubject: Your order\nDate: October 14\n\nDear Ms. Lim,\n\nThank you for your order of 20 boxes of printer paper and 10 ink cartridges. The paper will be (1) _____ on Thursday, October 17. (2) _____, the ink cartridges are currently not available. We expect to receive them next week.\n\nWe will send the cartridges to your office as soon as they arrive. You will not be charged any extra (3) _____ for the second delivery. (4) _____.\n\nSincerely,\nRyan Scott",
};

// ===== Part 7 – đoạn đọc =====
const R7_1A = {
  title: "E-mail: Your order #48213",
  content:
    "From: Customer Service <service@homeplus.com>\nTo: Laura Bennett\nSubject: Your order #48213\nDate: April 8\n\nDear Ms. Bennett,\n\nThank you for your recent order from HomePlus. We are writing to let you know that one item in your order, the Lakeview desk lamp, is currently out of stock. The other items, a bookshelf and two cushions, were shipped this morning and should arrive by April 11.\n\nWe expect to receive more desk lamps on April 20. If you would like to wait, we will send the lamp as soon as it arrives, at no extra shipping cost. If you would prefer to cancel this item, please reply to this e-mail, and we will refund the full amount to your credit card within five business days.\n\nWe apologize for the inconvenience.\n\nSincerely,\nMegan Cole\nHomePlus Customer Service",
};
const R7_1B = {
  title: "E-mail: Interview invitation",
  content:
    "To: Daniel Park\nFrom: Hannah Reed, Human Resources, Westbrook Hotel\nSubject: Interview invitation\nDate: May 2\n\nDear Mr. Park,\n\nThank you for applying for the position of front desk assistant at Westbrook Hotel. We were impressed by your experience in customer service, and we would like to invite you to an interview.\n\nThe interview will take place on Thursday, May 9, at 10:00 a.m. in our main office on the second floor. It will last about 45 minutes. Please bring a copy of your resume and a list of two references.\n\nPlease let me know by Monday, May 6, whether this time is convenient for you. If it is not, we can arrange another time later that week.\n\nBest regards,\nHannah Reed",
};
const R7_2A = {
  title: "Notice: Riverside Fitness Center",
  content:
    "Riverside Fitness Center – Summer Notice\n\nFrom July 1 to August 31, Riverside Fitness Center will open at 6:00 a.m. on weekdays, one hour earlier than usual. Weekend hours will not change.\n\nDuring the summer, the outdoor swimming pool will be open to all members at no additional charge. Towels are available at the front desk, but members must bring their own locks for the lockers.\n\nWe are also happy to announce a new yoga class for beginners on Tuesday and Thursday evenings at 7:00 p.m. Each class is limited to 15 people, so please sign up at the front desk in advance.\n\nFor more information, call 555-0147 or visit our Web site.",
};
const R7_2B = {
  title: "Advertisement: QuickPrint Express",
  content:
    "QuickPrint Express – Now Open on Elm Street!\n\nDo you need business cards, posters, or brochures in a hurry? QuickPrint Express can help. We offer same-day printing for orders placed before noon, and our prices are among the lowest in the city.\n\nTo celebrate our opening, we are offering 20% off all orders until the end of this month. New customers who sign up for our e-mail newsletter will also receive 100 free business cards.\n\nVisit us at 215 Elm Street, Monday to Saturday, 8:00 a.m. to 7:00 p.m., or upload your files at www.quickprintexpress.com.",
};
const R7_3A = {
  title: "Text message chain",
  content:
    "Kevin Morris (9:12 A.M.): Hi Amy, I'm stuck in traffic on Route 5. There's been an accident. I don't think I'll make it to the 9:30 meeting with the Lane Foods team.\nAmy Tran (9:14 A.M.): Oh no. Do you have the presentation slides with you?\nKevin Morris (9:15 A.M.): I e-mailed them to you last night. They're in the attachment called \"Lane_Proposal.\"\nAmy Tran (9:16 A.M.): Got it. I'll start with the sales figures, then.\nKevin Morris (9:17 A.M.): Thanks. I should be there by 10:00 to talk about the budget.\nAmy Tran (9:18 A.M.): No problem. Drive safely.",
};
const R7_3B = {
  title: "Web page: Community Garden Volunteer Day",
  content:
    "Maple Street Community Garden – Volunteer Day\n\nJoin us on Saturday, October 12, from 9:00 a.m. to 1:00 p.m. to help prepare the garden for winter. Volunteers will remove dead plants, cover the vegetable beds, and repair the wooden fence along the north side.\n\nNo gardening experience is necessary. Gloves and tools will be provided, but please wear old clothes and comfortable shoes. A light lunch will be served at noon to thank everyone for their hard work.\n\nTo sign up, send an e-mail to Paula Diaz at pdiaz@maplegarden.org by October 8. Please include the number of people in your group.",
};
const R7_4A = {
  title: "Schedule and e-mail: Greenway Tours",
  content:
    "Greenway Tours – Day Trips from Portland\n\nCoastal Lighthouses: Mondays, departs 8:00 a.m., $45\nMountain Lakes: Wednesdays, departs 7:30 a.m., $60\nWine Country: Fridays, departs 9:00 a.m., $75\nCity Food Walk: Saturdays, departs 11:00 a.m., $40\n\nAll prices include lunch, except the City Food Walk, where food tastings are included instead. Groups of five or more receive 10% off.\n\n---\n\nTo: info@greenwaytours.com\nFrom: Rita Gomez\nSubject: Booking request\n\nHello,\n\nI would like to book a day trip for my family during our visit to Portland next month. There will be six of us. We are free only on Wednesday and Saturday, and my children love being near water, so the trip to the lakes sounds perfect. Could you tell me whether there are still seats available on June 12?\n\nThank you,\nRita Gomez",
};
const R7_QA = {
  title: "Article: Ellison Bakery",
  content:
    "Ellison Bakery to Open Second Location\n\n(April 15) Ellison Bakery, a family-owned business known for its fresh bread and fruit pies, will open a second location on Harbor Road next month. The original bakery on Pine Street opened twelve years ago and has become so popular that customers often wait in line for twenty minutes on weekends.\n\nThe new shop will be larger and will include a small café with seating for thirty people. Owner Martin Ellison says he plans to hire ten new employees, including two experienced bakers. Interested applicants can apply in person at the Pine Street shop or online at www.ellisonbakery.com.\n\nThe Harbor Road location is scheduled to open on May 20.",
};
const R7_QB = {
  title: "E-mail: Conference room booking",
  content:
    "To: Brian Foster\nFrom: Olivia Grant\nSubject: Conference room booking\nDate: September 3\n\nHi Brian,\n\nI'm writing to confirm that the Rosewood Room has been reserved for your team's training session on Tuesday, September 10, from 1:00 to 4:00 p.m. The room can hold up to 20 people and is equipped with a projector and a whiteboard.\n\nAs you requested, coffee and tea will be served at 2:30 p.m. Unfortunately, the catering company is not able to provide sandwiches that afternoon. If you would like snacks, I recommend ordering from Daisy's Deli, which is located on the first floor of our building.\n\nPlease note that the room must be cleared by 4:15 p.m., as another group has booked it for the evening.\n\nBest,\nOlivia Grant\nOffice Administrator",
};

export const COURSE: NcCourse = {
  slug: "toeic-550-nghe-doc",
  title: "TOEIC 550+ Nghe – Đọc chuyên sâu",
  description:
    "Khoá dành cho học viên đang ở mức 350–450 điểm muốn đạt 550+: đi qua đủ 7 Part, luyện sâu kỹ năng nghe bắt từ khoá ở Part 1–4 và cách đọc nhanh, chọn đáp án theo ngữ pháp ở Part 5–7.",
  track: "TOEIC",
  level: "B1",
  trackGroup: "Nghe – Đọc 550+",
  classPrefix: "P",
  coverUrl: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=1000&q=75&auto=format&fit=crop",
  sections: [
    // ================= CHƯƠNG 1 =================
    {
      title: "Chiến lược làm bài & Part 1 – Mô tả tranh",
      lessons: [
        {
          title: "Cấu trúc đề TOEIC Nghe – Đọc và lộ trình lên 550+",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 15,
          summary:
            "Nắm cấu trúc 7 Part, thời gian từng phần và số câu cần làm đúng để đạt 550+. Học cách đọc trước câu hỏi, phân bổ thời gian Reading và tô đáp án dự phòng khi hết giờ.",
          knowledge: `# Kỹ năng
Mục tiêu 550+ | Cần đúng khoảng 60–65/100 câu Nghe và 50–55/100 câu Đọc | Phần Nghe dễ lấy điểm hơn ở trình độ B1 nên ưu tiên luyện Part 1–2 thật chắc | Part 1 + Part 2 có 31 câu; đúng 25 câu là đã có nền tốt cho phần Nghe
Tận dụng thời gian đọc hướng dẫn | Khi máy đọc Directions của Part 1, 3, 4, hãy nhìn tranh hoặc đọc trước câu hỏi, gạch từ khoá | Không cần nghe lại hướng dẫn vì nội dung luôn giống nhau | Gạch "Why" và "the man" trong câu "Why is the man calling?"
Phân bổ thời gian Reading | Part 5 khoảng 10–12 phút, Part 6 khoảng 8 phút, còn lại khoảng 55 phút cho Part 7 | Câu nào quá 1 phút thì đánh dấu, đoán tạm rồi đi tiếp | Đeo đồng hồ, ghi mốc 12 phút và 20 phút lên giấy nháp trong đầu
Không bỏ trống đáp án | TOEIC không trừ điểm câu sai, nên phút cuối tô cùng một chữ cái cho các câu chưa làm | Tô thống nhất một chữ giúp xác suất đúng ổn định hơn tô ngẫu nhiên | Còn 1 phút, 8 câu chưa làm thì tô hết (B)
# Từ vựng
directions | /dəˈrekʃənz/ | n | hướng dẫn làm bài | Read the directions carefully before you begin.
answer sheet | /ˈænsər ʃiːt/ | n | phiếu trả lời | Mark your answers on the answer sheet.
section | /ˈsekʃən/ | n | phần (của bài thi) | The listening section takes about 45 minutes.
keyword | /ˈkiːwɜːrd/ | n | từ khoá | Underline the keywords in each question.
skip | /skɪp/ | v | bỏ qua | Skip the hard questions and come back later.
guess | /ɡes/ | v | đoán | If you don't know the answer, make a guess.`,
          items: [
            {
              type: "vocab-context",
              prompt: STRAT_PROMPT,
              text: "Đề TOEIC Listening & Reading có tổng cộng bao nhiêu câu và làm trong bao lâu?",
              options: ["200 câu trong khoảng 120 phút", "100 câu trong 60 phút", "200 câu trong 90 phút", "150 câu trong 120 phút"],
              explain: "Đề gồm 100 câu Nghe (khoảng 45 phút) và 100 câu Đọc (75 phút), tổng 200 câu trong khoảng 120 phút. Các phương án còn lại sai số câu hoặc sai thời gian.",
            },
            {
              type: "vocab-context",
              prompt: STRAT_PROMPT,
              text: "Trong lúc máy đọc hướng dẫn (Directions) của Part 3, việc nên làm nhất là gì?",
              options: ["Đọc trước câu hỏi và gạch từ khoá của nhóm câu đầu tiên", "Nghe thật kỹ hướng dẫn để không bỏ sót thông tin", "Quay lại sửa đáp án của Part 2", "Tô sẵn đáp án (C) cho cả Part 3"],
              explain: "Hướng dẫn luôn giống nhau, nên dùng thời gian này để đọc trước câu hỏi, biết cần nghe gì. Quay lại Part 2 vô ích vì không thể nghe lại; tô sẵn đáp án là bỏ phí câu hỏi.",
            },
            {
              type: "vocab-context",
              prompt: STRAT_PROMPT,
              text: "Còn 1 phút cuối giờ mà bạn còn 6 câu Part 7 chưa làm. Cách xử lý tốt nhất là gì?",
              options: ["Tô cùng một chữ cái cho cả 6 câu vì TOEIC không trừ điểm câu sai", "Để trống 6 câu để tránh bị trừ điểm", "Cố đọc hết đoạn văn của câu đầu tiên", "Tô ngẫu nhiên vài câu, bỏ trống các câu còn lại"],
              explain: "TOEIC không trừ điểm câu sai nên không bao giờ để trống. Đọc thêm đoạn văn trong 1 phút không kịp; bỏ trống là mất cơ hội có điểm.",
            },
            {
              text: "Ảnh: Một người phụ nữ đang đứng tưới cây trong vườn.",
              type: "vocab-context",
              prompt: P1_PROMPT,
              options: ["A woman is watering some plants.", "A woman is planting a tree.", "A woman is picking some flowers.", "Some plants are being sold in a garden."],
              explain: "“watering” = tưới nước, khớp hành động trong ảnh. “planting” (trồng) và “picking” (hái) là hành động khác; “being sold” (đang được bán) không có trong ảnh.",
            },
            {
              text: "Ảnh: Hai người đàn ông đang khiêng một chiếc hộp lớn lên cầu thang.",
              type: "vocab-context",
              prompt: P1_PROMPT,
              options: ["Two men are carrying a box up the stairs.", "Two men are opening a large box.", "Two men are sitting on the stairs.", "A box has been left at the top of the stairs."],
              explain: "“carrying … up the stairs” = khiêng lên cầu thang, đúng hành động. “opening” và “sitting” sai hành động; câu cuối mô tả hộp bị bỏ lại, trong khi hộp đang được khiêng.",
            },
            {
              text: "Ảnh: Một quầy cà phê trống, ghế được xếp chồng lên nhau sát tường, không có ai.",
              type: "vocab-context",
              prompt: P1_PROMPT,
              options: ["Some chairs have been stacked against the wall.", "Some people are drinking coffee at the counter.", "A waiter is cleaning the tables.", "Some chairs are being arranged around a table."],
              explain: "Ảnh không có người nên câu có hành động của người (drinking, cleaning) sai. “are being arranged” (đang được xếp) cần có người đang làm; “have been stacked” (đã được xếp chồng) mô tả trạng thái, đúng.",
            },
          ],
        },
        {
          title: "Part 1: Tranh một người – động từ hành động ở thì hiện tại tiếp diễn",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 14,
          summary:
            "Tranh có một người: tập trung vào hành động tay, tư thế và trang phục. Học cách nhìn tranh trong 5 giây, đoán trước động từ và loại nhanh câu sai động từ hoặc sai đồ vật.",
          knowledge: `# Kỹ năng
Đoán trước trước khi nghe | Nhìn tranh 5 giây, tự hỏi: người đó đang làm gì bằng tay, đang đứng hay ngồi, mặc gì, ở đâu | Nghĩ sẵn 2–3 động từ tiếng Anh giúp nghe ra đáp án nhanh hơn | Tranh người cầm điện thoại: đoán talking on the phone, holding a phone
Loại trừ bằng O và X | Nghe từng câu (A)–(D), câu nào sai ghi X, phân vân ghi dấu hỏi, chắc chắn đúng ghi O | Không chọn ngay câu đầu nghe có vẻ đúng; nghe hết cả 4 câu | (A) X – (B) ? – (C) O – (D) X thì chọn (C)
Bẫy động từ giống âm | Đề hay dùng động từ có âm gần giống hoặc cùng chủ đề nhưng khác hành động | Phân biệt wearing (đang mặc, trạng thái) với putting on (đang mặc vào, hành động) | She is wearing a hat khác She is putting on a hat
# Ngữ pháp
Hiện tại tiếp diễn | S + is/are + V-ing | Dùng mô tả hành động đang diễn ra trong tranh | A man is reading a newspaper.
# Từ vựng
lean against | /liːn əˈɡenst/ | v | dựa vào | He is leaning against the railing.
examine | /ɪɡˈzæmɪn/ | v | xem xét kỹ | She is examining a document.
reach for | /riːtʃ fɔːr/ | v | với tay lấy | The man is reaching for a book on the shelf.
type | /taɪp/ | v | đánh máy | A woman is typing on a keyboard.
wipe | /waɪp/ | v | lau, chùi | He is wiping the window.
pour | /pɔːr/ | v | rót, đổ | She is pouring water into a glass.`,
          prompt: P1_PROMPT,
          itemType: "vocab-context",
          items: [
            {
              text: "Ảnh: Một người đàn ông đang với tay lấy cuốn sách trên kệ cao trong thư viện.",
              options: ["A man is reaching for a book on a shelf.", "A man is reading a book at a desk.", "A man is putting a book in his bag.", "Some books are being printed."],
              explain: "“reaching for” = với tay lấy, đúng hành động. “reading at a desk” sai tư thế và địa điểm; “putting in his bag” sai hành động; “being printed” không liên quan.",
            },
            {
              text: "Ảnh: Một người phụ nữ đang rót nước từ bình vào ly trên bàn.",
              options: ["A woman is pouring water into a glass.", "A woman is washing some glasses.", "A woman is drinking from a bottle.", "A glass has fallen off the table."],
              explain: "“pouring … into a glass” khớp ảnh. “washing” (rửa) và “drinking” (uống) sai hành động; ly không bị rơi.",
            },
            {
              text: "Ảnh: Một người đàn ông đội mũ bảo hộ, đang đứng trên thang sơn tường.",
              options: ["A man is painting a wall.", "A man is putting on a helmet.", "A man is carrying a ladder.", "A man is repairing a window."],
              explain: "Người đó đang sơn tường (painting a wall). Mũ đã đội sẵn nên “putting on a helmet” (đang đội vào) là bẫy wearing/putting on; thang đang được đứng lên chứ không phải khiêng; không sửa cửa sổ.",
            },
            {
              text: "Ảnh: Một người phụ nữ ngồi trước máy tính, đang đánh máy, bên cạnh có cốc cà phê.",
              options: ["A woman is typing on a keyboard.", "A woman is pouring some coffee.", "A woman is turning off a computer.", "A woman is standing next to a printer."],
              explain: "“typing on a keyboard” đúng. Cốc cà phê chỉ là đồ vật xung quanh, không có hành động rót; không tắt máy; cô ấy đang ngồi, không đứng cạnh máy in.",
            },
          ],
          bank: [{ source: "P1", count: 3 }],
        },
        {
          title: "Part 1: Tranh nhiều người và tranh đồ vật – câu bị động",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 15,
          summary:
            "Tranh nhiều người: tìm hành động chung. Tranh chỉ có đồ vật: nhận diện vị trí và câu bị động is/are being V3 (có người đang làm) so với has/have been V3 (trạng thái).",
          knowledge: `# Kỹ năng
Tranh nhiều người | Tìm điểm chung của cả nhóm trước (cùng ngồi họp, cùng đi bộ), sau đó mới xem từng người | Câu có “They are all …” chỉ đúng khi mọi người cùng làm | They are all wearing helmets chỉ đúng khi ai cũng đội mũ
Tranh không có người | Loại ngay câu có chủ ngữ là người (A man, Some people) và câu “is being + V3” vì cần có người đang làm | Ưu tiên câu mô tả vị trí: next to, on, along, in a row | Some cars are parked along the street
Nghe giới từ vị trí | Đáp án sai thường đúng đồ vật nhưng sai vị trí | Ghi nhớ cặp: on/under, in front of/behind, next to/across from | The lamp is on the desk khác The lamp is under the desk
# Ngữ pháp
Bị động tiếp diễn | S + is/are being + V3 | Có người đang tác động lên vật trong tranh | A car is being washed.
Bị động hoàn thành | S + has/have been + V3 | Mô tả trạng thái đã xong, thường dùng cho tranh không người | The tables have been set for dinner.
Cấu trúc There is/are | There is/are + N + giới từ | Mô tả đồ vật và vị trí | There are some boxes on the floor.
# Từ vựng
stack | /stæk/ | v | xếp chồng | Boxes are stacked in the corner.
line up | /laɪn ʌp/ | v | xếp hàng | People are lined up at the counter.
park | /pɑːrk/ | v | đỗ xe | Cars are parked in a row.
hang | /hæŋ/ | v | treo | A painting is hanging on the wall.
display | /dɪˈspleɪ/ | v | trưng bày | Fruit is displayed at the market.
face | /feɪs/ | v | quay mặt về phía | The chairs are facing the stage.`,
          prompt: P1_PROMPT,
          itemType: "vocab-context",
          items: [
            {
              text: "Ảnh: Bãi đỗ xe vắng người, nhiều ô tô đỗ thành một hàng dọc theo vỉa hè.",
              options: ["Some cars are parked in a row.", "Some cars are being washed.", "A man is getting into a car.", "Cars are driving through an intersection."],
              explain: "Ảnh không có người nên “being washed” và “A man is getting into” sai. Xe đang đỗ, không chạy qua ngã tư. “parked in a row” mô tả đúng trạng thái.",
            },
            {
              text: "Ảnh: Bốn người ngồi quanh bàn họp, tất cả đang nhìn vào màn hình chiếu.",
              options: ["They are looking at a screen.", "They are standing around a table.", "One of the men is turning on a projector.", "They are leaving the meeting room."],
              explain: "Hành động chung là nhìn vào màn hình. Họ đang ngồi chứ không đứng; không ai bật máy chiếu; không ai rời phòng.",
            },
            {
              text: "Ảnh: Một bức tranh treo trên tường phía trên ghế sofa, không có người trong phòng.",
              options: ["A picture is hanging above a sofa.", "A picture is being hung on the wall.", "A sofa is being moved.", "Someone is sitting on the sofa."],
              explain: "“is hanging above a sofa” đúng vị trí và trạng thái. “is being hung” và “is being moved” cần có người đang làm; không có ai ngồi trên sofa.",
            },
            {
              text: "Ảnh: Ở chợ, nhiều loại trái cây được bày trong các thùng gỗ, khách đang xếp hàng trả tiền ở quầy.",
              options: ["Some fruit is displayed in boxes.", "Some customers are picking up boxes.", "The boxes are being loaded onto a truck.", "A woman is peeling an orange."],
              explain: "“displayed in boxes” khớp cảnh trái cây bày trong thùng. Khách đang xếp hàng, không bê thùng; không có xe tải; không ai gọt cam.",
            },
          ],
          bank: [{ source: "P1", count: 3 }],
        },
        {
          title: "Part 1: Bẫy thường gặp – từ đồng âm, đồ vật có trong tranh nhưng sai hành động",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 14,
          summary:
            "Nhận diện 4 bẫy hay gặp ở Part 1: từ gần âm, đồ vật xuất hiện nhưng sai hành động, sai vị trí và đoán quá mức điều không thấy trong tranh. Luyện quy tắc chỉ chọn điều nhìn thấy.",
          knowledge: `# Kỹ năng
Chỉ chọn điều nhìn thấy | Đáp án đúng chỉ mô tả điều chắc chắn có trong tranh; câu suy đoán (going to, waiting for, about to) thường sai | Không tự suy ra cảm xúc hay ý định của người trong tranh | A man is waiting for a bus thường sai nếu không thấy rõ xe buýt hay biển trạm
Bẫy từ gần âm | Đề cố ý dùng từ phát âm gần giống đồ vật trong tranh | Ghi nhớ các cặp: copy/coffee, walk/work, glass/grass, file/pile, lamp/lap | Tranh có máy photocopy nhưng câu nói coffee
Bẫy đồ vật đúng – hành động sai | Câu sai thường nhắc đúng tên đồ vật trong tranh để đánh lừa | Nghe cả cụm động từ + tân ngữ, không chỉ bắt tên đồ vật | Tranh có xe đạp dựng: He is riding a bicycle là sai
# Từ vựng
rest | /rest/ | v | đặt, tựa (đồ vật) lên | A bicycle is resting against a tree.
pile | /paɪl/ | n | chồng, đống | There is a pile of papers on the desk.
railing | /ˈreɪlɪŋ/ | n | lan can | Some people are leaning on a railing.
shade | /ʃeɪd/ | n | bóng râm | They are sitting in the shade.
board | /bɔːrd/ | v | lên (tàu, xe, máy bay) | Passengers are boarding a train.
unload | /ʌnˈloʊd/ | v | dỡ hàng | Workers are unloading a truck.`,
          prompt: P1_PROMPT,
          itemType: "vocab-context",
          items: [
            {
              text: "Ảnh: Một chiếc xe đạp dựng vào gốc cây trong công viên, không có người.",
              options: ["A bicycle is resting against a tree.", "A man is riding a bicycle.", "A tree is being cut down.", "A bicycle is being repaired."],
              explain: "“resting against a tree” mô tả đúng. Câu “riding a bicycle” nhắc đúng đồ vật nhưng sai hành động và không có người; hai câu bị động tiếp diễn cần có người đang làm.",
            },
            {
              text: "Ảnh: Một người đàn ông đứng cạnh máy photocopy, đang lấy giấy ra khỏi khay.",
              options: ["A man is removing some paper from a machine.", "A man is making some coffee.", "A man is filing some papers in a drawer.", "A man is walking out of an office."],
              explain: "“removing some paper from a machine” đúng. “coffee” là bẫy gần âm với copy; “filing … in a drawer” sai hành động; người đó đứng cạnh máy, không đi ra ngoài.",
            },
            {
              text: "Ảnh: Hành khách đang lần lượt bước lên một chuyến tàu đang dừng ở sân ga.",
              options: ["Passengers are boarding a train.", "A train is leaving the station.", "Passengers are buying tickets at a counter.", "The platform is completely empty."],
              explain: "“boarding a train” = lên tàu, đúng. Tàu đang dừng nên “leaving” sai; không có cảnh mua vé; sân ga có người nên “completely empty” sai.",
            },
            {
              text: "Ảnh: Hai nhân viên đang dỡ các thùng hàng từ phía sau một chiếc xe tải.",
              options: ["Some workers are unloading a truck.", "Some workers are driving a truck.", "Some boxes are being opened on the sidewalk.", "Some workers are painting a truck."],
              explain: "“unloading a truck” = dỡ hàng khỏi xe tải, đúng. Các câu còn lại nhắc đúng xe tải hoặc thùng hàng nhưng sai hành động (lái, mở thùng, sơn xe).",
            },
          ],
          bank: [{ source: "P1", count: 3 }],
        },
        {
          title: "Kiểm tra chương 1 – Chiến lược & Part 1",
          type: "QUIZ",
          skill: "LISTENING",
          durationMin: 15,
          summary: "Kiểm tra kiến thức chiến lược làm bài và kỹ năng mô tả tranh Part 1: hành động, trạng thái, vị trí và các bẫy thường gặp.",
          prompt: P1_PROMPT,
          itemType: "vocab-context",
          items: [
            {
              text: "Ảnh: Một người phụ nữ đang lau bàn trong quán ăn, ghế đã được úp lên bàn bên cạnh.",
              options: ["A woman is wiping a table.", "A woman is setting the table for dinner.", "A woman is sitting at a table.", "Some chairs are being carried outside."],
              explain: "“wiping a table” = lau bàn, đúng. Không phải dọn bàn cho bữa tối (setting the table); cô ấy không ngồi; ghế đã úp lên bàn chứ không bị khiêng ra ngoài.",
            },
            {
              text: "Ảnh: Một người đàn ông đang xem kỹ một tờ tài liệu, tay cầm bút.",
              options: ["A man is examining a document.", "A man is signing a contract at a bank.", "A man is throwing away some papers.", "A man is putting a pen in his pocket."],
              explain: "“examining a document” đúng hành động. Không có dấu hiệu ký hợp đồng ở ngân hàng (suy đoán quá mức); không vứt giấy; bút đang cầm trên tay, không cất vào túi.",
            },
            {
              text: "Ảnh: Một số người đang ngồi dưới bóng cây trong công viên.",
              options: ["Some people are sitting in the shade.", "Some people are planting trees.", "Some people are walking along a river.", "The park is closed to visitors."],
              explain: "“sitting in the shade” = ngồi dưới bóng râm, đúng. Không trồng cây, không đi dọc sông; có người trong công viên nên “closed” sai.",
            },
            {
              text: "Ảnh: Một chồng giấy lớn đặt trên bàn làm việc, bên cạnh là chiếc đèn bàn, không có người.",
              options: ["There is a pile of papers next to a lamp.", "A man is sorting some papers.", "A lamp is being turned on.", "Some papers are scattered on the floor."],
              explain: "Câu There is mô tả đúng đồ vật và vị trí. Không có người nên “A man is sorting” và “is being turned on” sai; giấy xếp thành chồng trên bàn, không rơi vãi dưới sàn.",
            },
            {
              text: "Ảnh: Một nhóm du khách đang đứng tựa lan can, ngắm thuyền trên sông.",
              options: ["Some people are leaning on a railing.", "Some people are getting off a boat.", "Some people are swimming in a river.", "A boat is being tied to a dock."],
              explain: "“leaning on a railing” đúng tư thế. Họ đang đứng ngắm thuyền chứ không xuống thuyền hay bơi; không thấy ai đang buộc thuyền.",
            },
            {
              type: "vocab-context",
              prompt: STRAT_PROMPT,
              text: "Ở Part 1, câu nào sau đây thường là đáp án SAI khi bức ảnh không có người?",
              options: ["Some boxes are being loaded onto a truck.", "Some boxes are stacked near a truck.", "There are some boxes beside a truck.", "Some boxes have been placed near a truck."],
              explain: "“are being loaded” là bị động tiếp diễn, cần có người đang bốc hàng, nên sai khi ảnh không có người. Ba câu còn lại mô tả trạng thái hoặc vị trí, có thể đúng với ảnh tĩnh.",
            },
            {
              type: "vocab-context",
              prompt: STRAT_PROMPT,
              text: "Bạn nghe câu (A) và thấy khá đúng. Cách làm tốt nhất ở Part 1 là gì?",
              options: ["Ghi tạm dấu O cho (A) nhưng vẫn nghe hết (B), (C), (D) rồi mới chọn", "Tô ngay (A) và chuyển sang đọc câu tiếp theo", "Bỏ qua (B), (C), (D) để nghỉ ngơi", "Chọn câu dài nhất trong bốn câu"],
              explain: "Câu nghe có vẻ đúng đầu tiên có thể chỉ đúng một phần; phải nghe hết để so sánh và loại trừ. Chọn câu dài nhất không phải là chiến lược có cơ sở.",
            },
            // ngân hàng Part 1 (ảnh + audio) đã dùng hết ở các bài trong chương → câu mô tả tranh soạn riêng
            {
              text: "Ảnh: Một đầu bếp đang thái rau trên thớt trong bếp nhà hàng.",
              options: ["A cook is cutting some vegetables.", "A cook is washing some dishes.", "Some vegetables are being sold at a market.", "A cook is serving food to customers."],
              explain: "“cutting some vegetables” đúng hành động. Không rửa bát, không phục vụ khách; cảnh trong bếp chứ không phải ở chợ nên “being sold at a market” sai.",
            },
            {
              text: "Ảnh: Một hàng xe đạp được dựng sát nhau trước cửa toà nhà, không có người.",
              options: ["Some bicycles are parked in a row.", "A woman is riding a bicycle.", "Some bicycles are being repaired.", "A bicycle is leaning against a tree."],
              explain: "“parked in a row” = dựng thành hàng, mô tả đúng trạng thái. Ảnh không có người nên “riding” và “being repaired” sai; xe dựng trước toà nhà chứ không tựa vào cây.",
            },
            {
              text: "Ảnh: Một người phụ nữ đang với tay lấy hộp trên kệ cao trong kho.",
              options: ["A woman is reaching for a box on a shelf.", "A woman is closing a cabinet door.", "A woman is stacking boxes on the floor.", "A woman is climbing a ladder outside."],
              explain: "“reaching for a box on a shelf” = với tay lấy hộp trên kệ, đúng. Không đóng tủ, không xếp hộp dưới sàn; cảnh trong kho, không trèo thang ngoài trời.",
            },
          ],
        },
      ],
    },
    // ================= CHƯƠNG 2 =================
    {
      title: "Part 2 – Hỏi đáp",
      lessons: [
        {
          title: "Part 2: Câu hỏi Who / When / Where – nghe từ để hỏi",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 15,
          summary:
            "Từ để hỏi ở đầu câu quyết định loại đáp án: Who cần người, When cần thời gian, Where cần nơi chốn. Luyện bắt 3 từ đầu tiên và loại nhanh đáp án Yes/No, đáp án lặp từ.",
          knowledge: `# Kỹ năng
Bắt 3 từ đầu câu | Part 2 không có gì in trong đề, nên dồn toàn bộ sự chú ý vào 3 từ đầu: từ để hỏi + động từ + chủ ngữ | Nhẩm lại ngay từ để hỏi trong đầu (“Who… Who…”) trong lúc nghe 3 đáp án | Who is in charge… → chờ tên người hoặc chức danh
Loại Yes/No với câu hỏi Wh- | Câu hỏi bắt đầu bằng Who/When/Where không bao giờ trả lời bằng Yes hoặc No | Đây là cách loại nhanh nhất, áp dụng được cho hầu hết câu Wh- | When does it start? – Yes, it does. → loại
Cẩn thận đáp án lặp từ | Đáp án nhắc lại đúng từ trong câu hỏi (hoặc từ gần âm) thường là bẫy | Nếu không chắc, ưu tiên đáp án không lặp từ của câu hỏi | Where did you park? – The park is large. → bẫy lặp từ park
Nhầm When và Where | Hai từ nghe khá giống khi nói nhanh; tập nghe âm /w/ + /e/ + /n/ (When) và /w/ + /e/ + /r/ (Where) | Nếu lỡ nghe không rõ, xem đáp án nào trả lời được câu hỏi về thời gian hoặc nơi chốn rồi chọn theo ngữ cảnh | When…? – In twenty minutes. / Where…? – By the door.
# Mẫu câu
Trả lời Who | Tên người, chức danh, phòng ban, hoặc “I think + tên” | Cũng có thể là I'm not sure, ask Ms. Kim. | Who's leading the session? – Mr. Davis from HR.
Trả lời When | In + khoảng thời gian, By + mốc, Not until + giờ, Sometime next week | Chú ý câu hỏi quá khứ thì đáp án dùng ago, last, yesterday | When is the report due? – By Friday.
Trả lời Where | Giới từ nơi chốn: in, on, at, next to, by, down the hall | Cũng có thể chỉ người giữ đồ: Ask the receptionist. | Where are the boxes? – In the storage room.
# Từ vựng
in charge of | /ɪn tʃɑːrdʒ əv/ | adj | phụ trách | Who is in charge of the budget?
due | /duː/ | adj | đến hạn | The report is due on Friday.
supplies | /səˈplaɪz/ | n | đồ dùng, vật tư | We need more office supplies.
lobby | /ˈlɑːbi/ | n | sảnh | Please wait in the lobby.
garage | /ɡəˈrɑːʒ/ | n | nhà để xe | I parked in the underground garage.
session | /ˈseʃən/ | n | buổi, phiên | The training session starts at nine.`,
          prompt: P2_PROMPT,
          itemType: "toeic-p2",
          items: [
            {
              speak: "Who's in charge of ordering office supplies?",
              options: ["Ms. Tanaka handles that.", "Yes, I ordered them yesterday.", "In the supply closet."],
              explain: "Who hỏi người → “Ms. Tanaka handles that” trả lời đúng. Câu hỏi Wh- không trả lời bằng Yes; “In the supply closet” trả lời Where và lặp âm supply.",
            },
            {
              speak: "When does the next train to Boston leave?",
              options: ["In about twenty minutes.", "From platform four.", "He trained new staff last week."],
              explain: "When hỏi thời gian → “In about twenty minutes”. “From platform four” trả lời Where; “trained” là bẫy gần âm với train.",
            },
            {
              speak: "Where should I put these boxes?",
              options: ["Just leave them by the door.", "Yes, I'll put on my coat.", "About ten boxes."],
              explain: "Where hỏi nơi chốn → “by the door”. Phương án Yes sai với câu Wh- và lặp từ put; “About ten boxes” trả lời How many.",
            },
            {
              speak: "Who will lead the training session tomorrow?",
              options: ["Mr. Davis from Human Resources.", "At nine o'clock.", "It was a long session."],
              explain: "Who → tên người kèm phòng ban. “At nine o'clock” trả lời When; “It was a long session” lặp từ session và sai thì (quá khứ).",
            },
            {
              speak: "When is the sales report due?",
              options: ["By the end of the week.", "Yes, it's in the report.", "To the sales manager."],
              explain: "When hỏi hạn nộp → “By the end of the week”. Phương án Yes sai dạng câu và lặp report; “To the sales manager” trả lời gửi cho ai.",
            },
            {
              speak: "Where did you park your car?",
              options: ["In the underground garage.", "Since last Monday.", "The park is very large."],
              explain: "Where → nơi chốn “In the underground garage”. “Since last Monday” trả lời thời gian; “The park is very large” là bẫy lặp từ park (park ở đây là danh từ công viên).",
            },
            {
              speak: "Who left this umbrella in the lobby?",
              options: ["I think it's Karen's.", "Near the front door of the lobby.", "No, I haven't left yet."],
              explain: "Who → “I think it's Karen's” (của Karen). Phương án thứ hai trả lời Where và lặp lobby; phương án No sai dạng câu và lặp left.",
            },
          ],
        },
        {
          title: "Part 2: Câu hỏi What / Why / How – nhận dạng cụm hỏi",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 15,
          summary:
            "What và How thường đi kèm một từ phía sau (What time, How long, How much), nên phải nghe cả cụm. Why cần lý do, có khi không có Because. Luyện phân biệt How long, How often và How far.",
          knowledge: `# Kỹ năng
Nghe cả cụm hỏi | What và How luôn cần từ đi kèm mới rõ nghĩa: What time, What kind, How long, How often, How much, How far | Ghi nhớ cụm, không chỉ nghe chữ What hay How | How long…? cần khoảng thời gian, How far…? cần khoảng cách
Why không cần Because | Đáp án đúng cho câu Why thường nêu lý do trực tiếp, không bắt đầu bằng Because | Đừng chọn ngay đáp án có Because; xem lý do có hợp lý không | Why was the meeting canceled? – The manager is out sick.
Phân biệt How hỏi cách thức | How did you get here? hỏi phương tiện; How was…? hỏi ý kiến | Đáp án sai thường trả lời How long hoặc How much | How did you get to the airport? – I took a taxi.
# Mẫu câu
How long / How often | For + khoảng thời gian / Once a week, every day, several times a day | How long hỏi bao lâu, How often hỏi bao lâu một lần | How often do you travel? – About twice a month.
How much / How many | Giá tiền / số lượng đếm được | How much đi với tiền và danh từ không đếm được | How much is the ticket? – Twelve dollars.
What do you think of…? | Đáp án là nhận xét, ý kiến | Bẫy thường lặp lại từ think | What did you think of the menu? – The desserts were excellent.
# Từ vựng
out of service | /aʊt əv ˈsɜːrvɪs/ | adj | ngừng hoạt động | The elevator is out of service.
ship | /ʃɪp/ | v | gửi hàng | How much does it cost to ship this?
cancel | /ˈkænsəl/ | v | huỷ | The flight was canceled because of the storm.
department | /dɪˈpɑːrtmənt/ | n | phòng ban | She works in the sales department.
menu | /ˈmenjuː/ | n | thực đơn | The restaurant has a new menu.
repair | /rɪˈper/ | v | sửa chữa | They are repairing the road.`,
          prompt: P2_PROMPT,
          itemType: "toeic-p2",
          items: [
            {
              speak: "Why was this morning's meeting canceled?",
              options: ["The manager is out sick today.", "In conference room B.", "I'll cancel my order, then."],
              explain: "Why hỏi lý do → quản lý bị ốm. Đáp án đúng không cần Because. “In conference room B” trả lời Where; “cancel my order” lặp âm cancel.",
            },
            {
              speak: "How did you get to the airport?",
              options: ["I took a taxi.", "It's about two hours away.", "At gate twelve."],
              explain: "How did you get… hỏi phương tiện → “I took a taxi”. “two hours away” trả lời How far/How long; “At gate twelve” trả lời Where.",
            },
            {
              speak: "What time does the store open on Sundays?",
              options: ["Not until ten o'clock.", "The store on Main Street.", "Yes, it's open now."],
              explain: "What time → giờ cụ thể; “Not until ten” = mãi đến 10 giờ mới mở. Phương án thứ hai lặp store và trả lời Which; phương án Yes sai dạng câu Wh-.",
            },
            {
              speak: "How long have you worked for this company?",
              options: ["For almost five years.", "About three kilometers.", "I work in the sales department."],
              explain: "How long → khoảng thời gian “For almost five years”. “three kilometers” là khoảng cách (How far); câu cuối lặp từ work nhưng trả lời làm ở đâu.",
            },
            {
              speak: "What did you think of the new lunch menu?",
              options: ["The desserts were excellent.", "I'll think about it.", "A table for two, please."],
              explain: "Câu hỏi xin ý kiến → nhận xét “The desserts were excellent”. “I'll think about it” lặp từ think; “A table for two” là câu đặt bàn, không trả lời ý kiến.",
            },
            {
              speak: "Why is the elevator out of service?",
              options: ["It's being repaired this morning.", "On the fifth floor.", "Thanks for the great service."],
              explain: "Why → lý do: thang máy đang được sửa. “On the fifth floor” trả lời Where; “great service” lặp từ service.",
            },
            {
              speak: "How much does it cost to ship this package?",
              options: ["About fifteen dollars.", "It'll arrive on Friday.", "The ship leaves at noon."],
              explain: "How much → giá tiền. “arrive on Friday” trả lời When; “The ship leaves” lặp từ ship nhưng mang nghĩa con tàu.",
            },
          ],
        },
        {
          title: "Part 2: Câu hỏi Yes/No, câu hỏi đuôi và câu hỏi lựa chọn",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 15,
          summary:
            "Câu hỏi Yes/No và câu hỏi đuôi thường có đáp án không dùng Yes/No mà trả lời gián tiếp. Câu hỏi lựa chọn A or B không trả lời Yes/No. Luyện nhận ra câu trả lời gián tiếp hợp lý.",
          knowledge: `# Kỹ năng
Đáp án gián tiếp là đáp án mạnh | Với câu hỏi Yes/No, đáp án đúng ở trình độ 550+ thường không có Yes/No mà đưa thông tin liên quan | Tự hỏi: câu này có làm cuộc hội thoại tiếp tục tự nhiên không? | Have you finished the report? – I'm still working on it.
Câu hỏi lựa chọn A or B | Không trả lời Yes/No; đáp án chọn A, chọn B, chọn cả hai, không chọn cái nào hoặc gợi ý lựa chọn khác | Khi nghe chữ “or” ở giữa câu, loại ngay đáp án Yes/No | Coffee or tea? – Tea, please.
Câu hỏi đuôi và phủ định | Xử lý như câu hỏi Yes/No thường, chỉ quan tâm nội dung chính | Không bị rối vì isn't it, didn't he; Yes = đúng là vậy, No = không phải vậy | You're coming, aren't you? – Yes, I'll be there at seven.
Kiểm tra thì của động từ | Đáp án sai hay dùng sai thì so với câu hỏi | Câu hỏi tương lai mà đáp án nói quá khứ thì thường loại | Are you coming tonight? – The dinner was delicious. → sai thì
# Ngữ pháp
Câu hỏi đuôi | Mệnh đề khẳng định + trợ động từ phủ định + đại từ? | Trả lời theo sự thật, không theo đuôi | The software is easy to use, isn't it?
Câu hỏi phủ định | Didn't / Isn't / Haven't + S + …? | Người hỏi muốn xác nhận điều họ nghĩ là đúng | Didn't Mr. Lee approve the budget?
# Từ vựng
approve | /əˈpruːv/ | v | phê duyệt | The manager approved the plan.
budget | /ˈbʌdʒɪt/ | n | ngân sách | We need to stay within the budget.
technician | /tekˈnɪʃən/ | n | kỹ thuật viên | A technician fixed the printer.
review | /rɪˈvjuː/ | v | xem xét, rà soát | She is reviewing the contract.
conference center | /ˈkɑːnfərəns ˈsentər/ | n | trung tâm hội nghị | The conference center is near the station.
software | /ˈsɔːftwer/ | n | phần mềm | We installed new software last week.`,
          prompt: P2_PROMPT,
          itemType: "toeic-p2",
          items: [
            {
              speak: "Have you finished the sales report?",
              options: ["I'm still working on it.", "Sales were higher this year.", "In the top drawer."],
              explain: "Câu Yes/No được trả lời gián tiếp: “vẫn đang làm” = chưa xong. “Sales were higher” lặp từ sales; “In the top drawer” trả lời Where.",
            },
            {
              speak: "You're coming to the dinner tonight, aren't you?",
              options: ["Yes, I'll be there at seven.", "The dinner was delicious.", "Tonight's forecast is clear."],
              explain: "Câu hỏi đuôi về kế hoạch tối nay → “Yes, I'll be there at seven”. “The dinner was delicious” sai thì quá khứ; câu dự báo thời tiết lặp tonight nhưng không trả lời.",
            },
            {
              speak: "Would you like coffee or tea?",
              options: ["Tea, please.", "Yes, I would.", "The coffee shop is closed."],
              explain: "Câu hỏi lựa chọn → chọn một: “Tea, please”. Không trả lời Yes với câu hỏi “or”; “The coffee shop is closed” lặp coffee nhưng không chọn đồ uống.",
            },
            {
              speak: "Is the printer working again?",
              options: ["Yes, a technician fixed it this morning.", "He's working from home today.", "Print two copies, please."],
              explain: "Hỏi máy in đã chạy lại chưa → Yes kèm lý do. “working from home” lặp working nhưng nói về người; “Print two copies” lặp âm print.",
            },
            {
              speak: "Should we take the bus or walk to the conference center?",
              options: ["It's close enough to walk.", "Yes, we should.", "The conference was very useful."],
              explain: "Câu hỏi lựa chọn bus hay đi bộ → “đủ gần để đi bộ” là chọn walk. “Yes, we should” sai với câu hỏi “or”; câu cuối lặp conference và sai thì.",
            },
            {
              speak: "Didn't Mr. Lee approve the budget yesterday?",
              options: ["No, he's still reviewing it.", "He's a very good manager.", "About two thousand dollars."],
              explain: "Câu hỏi phủ định → “No, he's still reviewing it” (chưa duyệt, vẫn đang xem). Nhận xét về quản lý không trả lời; “two thousand dollars” trả lời How much.",
            },
            {
              speak: "The new software is easy to use, isn't it?",
              options: ["Actually, I haven't tried it yet.", "Please use the front entrance.", "The software company is in Seoul."],
              explain: "Đáp án gián tiếp: “thật ra tôi chưa dùng thử” là phản hồi hợp lý. “use the front entrance” lặp use; câu cuối lặp software nhưng nói về địa điểm công ty.",
            },
          ],
        },
        {
          title: "Part 2: Câu đề nghị, yêu cầu và câu trần thuật – chọn phản hồi tự nhiên",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 16,
          summary:
            "Câu đề nghị (Why don't we, How about, Let's), yêu cầu (Could you, Would you mind) và câu trần thuật là dạng khó nhất Part 2. Học các mẫu đồng ý, từ chối lịch sự và phản hồi cho câu trần thuật.",
          knowledge: `# Kỹ năng
Nhận diện câu đề nghị trá hình | Why don't we / Why don't you … ? không hỏi lý do mà là lời rủ, gợi ý | Loại ngay đáp án bắt đầu bằng Because | Why don't we take a break? – Good idea.
Would you mind…? | Đồng ý thì trả lời Not at all, No problem, Of course not | Trả lời Yes với Would you mind nghĩa là phiền, không đồng ý | Would you mind closing the window? – Not at all.
Câu trần thuật | Không có câu hỏi nên đáp án là phản ứng tự nhiên: đưa giải pháp, hỏi lại, đồng tình | Tưởng tượng mình là người nghe trong văn phòng, mình sẽ nói gì tiếp | I can't find my badge. – Did you check your jacket?
Bẫy thì quá khứ trong lời rủ | Lời rủ nói về tương lai; đáp án ở quá khứ thường sai | Chú ý động từ trong đáp án: met, was, did | How about Thursday? – I met him on Thursday. → sai
# Mẫu câu
Đồng ý | Sure. / Good idea. / That sounds great. / I'd be happy to. | Dùng cho lời đề nghị và yêu cầu | Could you help me? – Sure, where do you want it?
Từ chối lịch sự | Sorry, I'm busy right now. / I'm afraid I can't. / Maybe next time. | Thường kèm lý do | Let's go out for lunch. – Sorry, I have a meeting.
Đề nghị giải pháp | I'll call… / Let me check… / You can use… | Phản hồi cho câu trần thuật nêu vấn đề | The projector isn't working. – I'll call maintenance.
# Từ vựng
maintenance | /ˈmeɪntənəns/ | n | bộ phận bảo trì | Please call maintenance about the light.
contract | /ˈkɑːntrækt/ | n | hợp đồng | We signed the contract yesterday.
projector | /prəˈdʒektər/ | n | máy chiếu | The projector needs a new bulb.
badge | /bædʒ/ | n | thẻ tên, thẻ nhân viên | Wear your badge at all times.
instead | /ɪnˈsted/ | adv | thay vào đó | Let's meet on Thursday instead.
mind | /maɪnd/ | v | phiền, ngại | Would you mind waiting a moment?`,
          prompt: P2_PROMPT,
          itemType: "toeic-p2",
          items: [
            {
              speak: "Could you help me move this desk?",
              options: ["Sure, where do you want it?", "It's a wooden desk.", "Yes, I moved here last year."],
              explain: "Lời nhờ giúp → đồng ý và hỏi lại vị trí. “It's a wooden desk” lặp desk; “I moved here last year” lặp move nhưng nói chuyện chuyển nhà.",
            },
            {
              speak: "Why don't we have lunch at the new Italian restaurant?",
              options: ["That sounds great.", "Because it's too expensive.", "The lunch menu was printed."],
              explain: "Why don't we là lời rủ → “That sounds great”. Đáp án Because là bẫy vì coi câu là hỏi lý do; câu cuối lặp lunch.",
            },
            {
              speak: "I can't find my ID badge anywhere.",
              options: ["Did you check your jacket pocket?", "The badges are blue this year.", "I can't find time to exercise."],
              explain: "Câu trần thuật nêu vấn đề → gợi ý nơi tìm. “The badges are blue” lặp badge; câu cuối lặp “can't find” nhưng không liên quan.",
            },
            {
              speak: "Let's review the contract before the meeting.",
              options: ["Good idea, I'll bring a copy.", "It's a three-year contract.", "He reviewed a new movie."],
              explain: "Let's → lời rủ, đáp án đồng ý và hành động tiếp. Hai phương án còn lại lặp contract và review nhưng không phản hồi lời rủ.",
            },
            {
              speak: "Would you mind closing the window?",
              options: ["Not at all.", "Yes, it's a window seat.", "It closes at six."],
              explain: "Would you mind… → “Not at all” = không phiền, tôi sẽ đóng. “Yes” ở đây lại mang nghĩa phiền và nói về ghế cạnh cửa sổ; “It closes at six” lặp âm close.",
            },
            {
              speak: "The projector in Room 3 isn't working.",
              options: ["I'll call the maintenance office.", "The project is due on Monday.", "Yes, it's in Room 3."],
              explain: "Câu trần thuật báo sự cố → đưa giải pháp gọi bảo trì. “project” là bẫy gần âm với projector; câu cuối lặp Room 3.",
            },
            {
              speak: "How about meeting on Thursday instead?",
              options: ["Thursday works for me.", "About an hour ago.", "I met him on Thursday."],
              explain: "How about là lời đề nghị → “Thursday works for me”. “About an hour ago” trả lời When (quá khứ); “I met him” sai thì và lặp Thursday.",
            },
          ],
        },
        {
          title: "Kiểm tra chương 2 – Part 2",
          type: "QUIZ",
          skill: "LISTENING",
          durationMin: 12,
          summary: "12 câu Part 2 tổng hợp: câu hỏi Wh-, Yes/No, lựa chọn, đề nghị và câu trần thuật.",
          prompt: P2_PROMPT,
          itemType: "toeic-p2",
          items: [
            {
              speak: "Where's the nearest post office?",
              options: ["Two blocks down this street.", "I'll post it online.", "Around five o'clock."],
              explain: "Where → chỉ đường “Two blocks down this street”. “post it online” lặp post; “Around five o'clock” trả lời When.",
            },
            {
              speak: "Who's going to pick up the clients from the airport?",
              options: ["Mark offered to do it.", "By taxi, I think.", "They picked the blue one."],
              explain: "Who → người: Mark đã nhận làm. “By taxi” trả lời How; “picked the blue one” lặp âm pick.",
            },
            {
              speak: "When will the new branch office open?",
              options: ["Sometime next month.", "On Lake Street.", "Please open the window."],
              explain: "When → “Sometime next month”. “On Lake Street” trả lời Where; “open the window” lặp open.",
            },
            {
              speak: "Why are you leaving so early today?",
              options: ["I have a doctor's appointment.", "At four thirty.", "The leaves are falling."],
              explain: "Why → lý do có hẹn bác sĩ. “At four thirty” trả lời When; “leaves” là bẫy gần âm với leaving.",
            },
            {
              speak: "How often do you check your e-mail?",
              options: ["Several times a day.", "On my laptop.", "Yes, I checked it."],
              explain: "How often → tần suất “Several times a day”. “On my laptop” trả lời bằng gì/ở đâu; phương án Yes sai với câu hỏi Wh-.",
            },
            {
              speak: "Did you send the invoice to the client?",
              options: ["Yes, this morning.", "It's a large invoice.", "Send it by express mail."],
              explain: "Câu Yes/No → “Yes, this morning”. Hai phương án còn lại lặp invoice và send nhưng không trả lời việc đã gửi chưa.",
            },
            {
              speak: "Is this seat taken?",
              options: ["No, go ahead.", "It took about two hours.", "I'd like to take a photo."],
              explain: "Hỏi ghế có người chưa → “No, go ahead” (chưa, bạn cứ ngồi). “took” và “take” là bẫy lặp dạng của động từ take.",
            },
            {
              speak: "Would you prefer a window or an aisle seat?",
              options: ["A window seat, please.", "Yes, I'd prefer that.", "The window is open."],
              explain: "Câu hỏi lựa chọn → chọn window seat. Không trả lời Yes với câu hỏi “or”; “The window is open” lặp window.",
            },
            {
              speak: "Can you send me the notes from the meeting?",
              options: ["Sure, I'll e-mail them now.", "The meeting was too long.", "I noticed that too."],
              explain: "Lời nhờ → đồng ý gửi qua e-mail. “The meeting was too long” lặp meeting; “noticed” là bẫy gần âm với notes.",
            },
            {
              speak: "You've met our new accountant, haven't you?",
              options: ["Not yet, but I'd like to.", "Please count the boxes.", "We'll meet at noon."],
              explain: "Câu hỏi đuôi → “Not yet, but I'd like to” (chưa gặp). “count” là bẫy gần âm với accountant; “We'll meet at noon” lặp meet.",
            },
            {
              speak: "Let's order more paper for the printer.",
              options: ["I already did that yesterday.", "The newspaper is on your desk.", "Print it in color."],
              explain: "Lời rủ đặt thêm giấy → “tôi đặt hôm qua rồi” là phản hồi hợp lý. “newspaper” lặp âm paper; “Print it” lặp âm printer.",
            },
            {
              speak: "What's the fastest way to get downtown?",
              options: ["Take the subway.", "It's a really fast car.", "Downtown is very busy."],
              explain: "Hỏi cách đi nhanh nhất → “Take the subway”. Hai phương án còn lại lặp fast và downtown nhưng không chỉ cách đi.",
            },
          ],
        },
      ],
    },
    // ================= CHƯƠNG 3 =================
    {
      title: "Part 3 – Hội thoại ngắn",
      lessons: [
        {
          title: "Part 3: Đọc trước câu hỏi, đoán chủ đề và nơi diễn ra hội thoại",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 16,
          summary:
            "Mỗi hội thoại Part 3 có 3 câu hỏi in sẵn. Học cách đọc trước câu hỏi trong lúc máy đọc đoạn trước, gạch từ khoá và nghe 2–3 câu đầu để trả lời câu hỏi chủ đề, nơi chốn, nghề nghiệp.",
          knowledge: `# Kỹ năng
Đọc trước 3 câu hỏi | Trong lúc máy đọc 3 câu hỏi của đoạn trước, mắt chuyển sang đọc nhóm câu hỏi kế tiếp, gạch từ để hỏi và người được hỏi (man/woman) | Chỉ đọc câu hỏi, chưa cần đọc kỹ 4 phương án | Gạch “problem” và “woman” trong “What problem does the woman mention?”
Câu hỏi chủ đề nằm ở đầu | Câu hỏi về chủ đề, mục đích cuộc gọi, nơi chốn thường có đáp án trong 1–2 lượt nói đầu tiên | Tập trung cao độ ngay câu đầu, đừng chờ hết bài mới chọn | I'm calling about the printer… → chủ đề là máy in
Nghe theo thứ tự câu hỏi | Thông tin cho câu 1, 2, 3 xuất hiện lần lượt theo thứ tự trong hội thoại | Chọn xong câu nào chuyển mắt ngay sang câu kế tiếp | Câu 3 thường nằm ở lượt nói cuối cùng
Đoán nơi chốn qua từ khoá | Mỗi địa điểm có cụm từ đặc trưng: receipt, size → cửa hàng; check in, reservation → khách sạn | Không cần nghe hiểu hết, chỉ cần 2 từ khoá trùng chủ đề | exchange, larger size, receipt → clothing store
# Mẫu câu
Mục đích cuộc gọi | I'm calling about… / I'm calling to… | Đáp án câu “Why is the man calling?” nằm ngay sau cụm này | I'm calling to ask about my order.
Nêu vấn đề | There's a problem with… / … keeps + V-ing / … isn't working | Đáp án câu “What problem…” | The printer keeps jamming.
# Từ vựng
jam | /dʒæm/ | v | (máy) kẹt giấy | The copier jams all the time.
exchange | /ɪksˈtʃeɪndʒ/ | v | đổi (hàng) | Can I exchange this shirt?
receipt | /rɪˈsiːt/ | n | hoá đơn, biên lai | Please keep your receipt.
in stock | /ɪn stɑːk/ | adj | còn hàng | This size is not in stock.
copier | /ˈkɑːpiər/ | n | máy photocopy | The copier is on the second floor.
technician | /tekˈnɪʃən/ | n | kỹ thuật viên | The technician will come after lunch.`,
          prompt: P3_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: C3_1A,
              text: "What problem does the woman mention?",
              options: ["A printer is not working properly.", "A copier has run out of paper.", "A report contains several errors.", "A meeting room is too small."],
              explain: "Người phụ nữ nói máy in tầng 3 “keeps jamming” (liên tục kẹt giấy) → máy in hoạt động không bình thường. Copier được nhắc nhưng là máy đang được sửa ở toà khác; báo cáo không có lỗi.",
            },
            {
              speak: C3_1A,
              text: "When will the technician come to the woman's office?",
              options: ["After lunch", "At four o'clock", "Right away", "Tomorrow morning"],
              explain: "“he can come to your office after lunch”. Bốn giờ là hạn in báo cáo, không phải giờ kỹ thuật viên đến; kỹ thuật viên đang bận nên không đến ngay.",
            },
            {
              speak: C3_1A,
              text: "What does the man suggest?",
              options: ["Using a printer on another floor", "Printing fewer pages at a time", "Buying a new printer", "Finishing the report later"],
              explain: "Người đàn ông gợi ý dùng máy in phòng họp tầng 2. “ten pages” chỉ mô tả lỗi, không phải lời khuyên in ít trang; không ai nói mua máy mới hay lùi hạn báo cáo.",
            },
            {
              speak: C3_1B,
              text: "Where most likely are the speakers?",
              options: ["In a clothing store", "In a bank", "In a post office", "In a dry cleaner's"],
              explain: "Từ khoá jacket, exchange, larger size, receipt cho thấy đây là cửa hàng quần áo. Tiệm giặt khô cũng liên quan đến áo nhưng không đổi size hay đặt hàng mới.",
            },
            {
              speak: C3_1B,
              text: "What does the man want to do?",
              options: ["Exchange an item for a larger size", "Get his money back", "Buy a jacket in black", "Have a jacket repaired"],
              explain: "“Can I exchange it for a larger size?” → đổi sang size lớn hơn. Anh ấy không đòi hoàn tiền; màu đen là lựa chọn cửa hàng đưa ra nhưng anh ấy muốn màu xanh.",
            },
            {
              speak: C3_1B,
              text: "What does the woman offer to do?",
              options: ["Order a jacket for the man", "Give the man a discount", "Refund the man's money", "Check another store's stock"],
              explain: "“I can order one for you… we'll call you when it's here” → đặt hàng giúp. Không có giảm giá, hoàn tiền hay kiểm tra cửa hàng khác.",
            },
          ],
        },
        {
          title: "Part 3: Câu hỏi chi tiết – thời gian, số lượng, địa điểm",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 16,
          summary:
            "Câu hỏi chi tiết hỏi con số, giờ giấc, ngày tháng, địa điểm. Hội thoại thường nhắc 2–3 con số để gây nhiễu. Luyện ghi nhanh con số và nghe từ thay đổi kế hoạch như moved, changed, instead.",
          knowledge: `# Kỹ năng
Đọc trước phương án có số | Khi 4 phương án đều là số hoặc giờ, đọc lướt trước để biết sẽ nghe những con số nào | Hội thoại thường nhắc nhiều số: số đúng và số gây nhiễu | fourteen people – room holds sixteen – fifty dollars
Bắt từ thay đổi kế hoạch | Sau moved, changed, instead, actually thường là thông tin mới, chính là đáp án | Thông tin trước các từ này là thông tin cũ, là bẫy | moved from Tuesday to Thursday → đáp án Thursday
Phân biệt số đuôi -teen và -ty | Fourteen nhấn âm sau (four-TEEN), forty nhấn âm đầu (FOR-ty) | Nghe trọng âm và âm /n/ ở cuối | fourteen people / forty people
Ghi nhanh bằng ký hiệu | Khi nghe số, ghi nhanh lên giấy nháp hoặc nhẩm theo dạng ngắn: 14p, 7:30, R204 | Không ghi cả câu, chỉ ghi số và 1 chữ gợi nhớ | 14p = fourteen people
# Mẫu câu
Đặt chỗ | I'd like to book / reserve a table for… | Câu hỏi thường hỏi số người, giờ đến | I'd like to book a table for six at eight.
Thay đổi lịch | It was moved / changed / pushed back to… | Đáp án là thời gian mới | The meeting was pushed back to Friday.
# Từ vựng
book | /bʊk/ | v | đặt (chỗ, phòng) | I booked a room for two nights.
private room | /ˈpraɪvət ruːm/ | n | phòng riêng | The restaurant has a private room.
workshop | /ˈwɜːrkʃɑːp/ | n | hội thảo, buổi tập huấn | The workshop starts at one.
sign up | /saɪn ʌp/ | v | đăng ký | Twenty people signed up for the class.
delay | /dɪˈleɪ/ | v | trì hoãn | The flight was delayed by two hours.
contact | /ˈkɑːntækt/ | v | liên lạc | We'll contact you if anything changes.`,
          prompt: P3_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: C3_2A,
              text: "Why is the man calling?",
              options: ["To reserve a table", "To cancel a reservation", "To order food for delivery", "To complain about a meal"],
              explain: "“I'd like to book a table for a company dinner” → đặt bàn. Không có chi tiết huỷ, giao đồ ăn hay phàn nàn.",
            },
            {
              speak: C3_2A,
              text: "How many people will attend the dinner?",
              options: ["14", "16", "50", "7"],
              explain: "“There will be fourteen of us” → 14 người. 16 là sức chứa phòng riêng, 50 là phụ phí (đô la), 7 là giờ đến (7:30).",
            },
            {
              speak: C3_2A,
              text: "What does the woman ask the man for?",
              options: ["A phone number", "A credit card number", "The company's address", "His menu choices"],
              explain: "Câu cuối: “Could I have a phone number…?”. Cô ấy không hỏi thẻ tín dụng, địa chỉ hay món ăn.",
            },
            {
              speak: C3_2B,
              text: "Why was the workshop rescheduled?",
              options: ["The trainer's flight was delayed.", "The original room was not available.", "Too many people signed up.", "The woman has a client meeting."],
              explain: "“moved … because the trainer's flight was delayed”. Số người đăng ký là lý do đổi phòng, không phải đổi ngày; cuộc họp khách hàng là lịch riêng của người phụ nữ.",
            },
            {
              speak: C3_2B,
              text: "What time does the workshop start?",
              options: ["At 1:00", "At 5:00", "At 10:00", "At 2:04"],
              explain: "“doesn't start until one o'clock, and it ends at five” → bắt đầu 1 giờ. 5 giờ là giờ kết thúc; 204 là số phòng cũ.",
            },
            {
              speak: C3_2B,
              text: "Where will the workshop be held?",
              options: ["In a room on the fifth floor", "In Room 204", "In a client's office", "At a nearby hotel"],
              explain: "“No, they changed it to the larger room on the fifth floor” → tầng 5. Room 204 là phòng cũ, bị phủ định bằng “No”.",
            },
          ],
        },
        {
          title: "Part 3: Câu hỏi về vấn đề, giải pháp và việc sẽ làm tiếp theo",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 16,
          summary:
            "Nhiều hội thoại đi theo khung: nêu vấn đề – bàn giải pháp – chốt hành động. Học các tín hiệu như Should I…, Let's…, I'll… để trả lời câu hỏi đề nghị và việc sẽ làm tiếp theo.",
          knowledge: `# Kỹ năng
Khung vấn đề – giải pháp – hành động | Phần lớn hội thoại công sở theo trình tự: có vấn đề → một người đề xuất → chốt ai làm gì | Câu 1 thường hỏi vấn đề, câu 2 hỏi đề xuất, câu 3 hỏi việc sẽ làm | brochure in sai số → dán nhãn → làm nhãn chiều nay
Câu hỏi “What will … do next?” | Đáp án nằm ở lượt nói cuối, sau I'll…, I'm going to…, Let me… | Chú ý ai là người sẽ làm: man hay woman | I'll make the stickers this afternoon.
Đáp án được diễn đạt lại | Phương án đúng thường dùng từ đồng nghĩa (paraphrase), không lặp nguyên văn | Phương án lặp đúng từ trong bài nhưng sai ý là bẫy phổ biến | come back in the morning → return tomorrow
Phân biệt đề xuất bị bác bỏ | Đề xuất đầu tiên có khi bị từ chối (There isn't enough time…) | Chỉ chọn giải pháp được chấp nhận cuối cùng | reprint → bị bác; stickers → được chọn
# Mẫu câu
Đề xuất | Should I…? / Why don't we…? / Let's… / How about…? | Đáp án câu “What does the woman suggest?” | Let's print some stickers.
Hành động tiếp theo | I'll… / I'm going to… / Let me… | Đáp án câu “What will the man do next?” | Let me check the schedule.
# Từ vựng
brochure | /broʊˈʃʊr/ | n | tờ quảng cáo, tờ gấp | We need new brochures for the fair.
trade fair | /treɪd fer/ | n | hội chợ thương mại | The trade fair is next Monday.
hand out | /hænd aʊt/ | v | phát | They handed out free samples.
reprint | /ˌriːˈprɪnt/ | v | in lại | We had to reprint the catalog.
utility bill | /juːˈtɪləti bɪl/ | n | hoá đơn điện, nước | Bring a recent utility bill.
application form | /ˌæplɪˈkeɪʃən fɔːrm/ | n | đơn đăng ký | Please fill out this application form.`,
          prompt: P3_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: C3_3A,
              text: "What problem does the man report?",
              options: ["Some brochures contain an error.", "Some brochures were not delivered.", "A trade fair has been canceled.", "A printing company charged too much."],
              explain: "“The phone number on the back is wrong” → tờ quảng cáo có lỗi. Tờ gấp đã giao tới (just arrived); hội chợ vẫn diễn ra; không nhắc giá in.",
            },
            {
              speak: C3_3A,
              text: "Why does the woman reject the idea of reprinting?",
              options: ["There is not enough time.", "It would cost too much.", "The printer is closed on weekends.", "The phone number may change again."],
              explain: "“There isn't enough time for that” vì hội chợ là thứ Hai. Chi phí và lịch nhà in không được nhắc.",
            },
            {
              speak: C3_3A,
              text: "What will the man do this afternoon?",
              options: ["Make some stickers", "Call the printing company", "Go to the trade fair", "Reprint the brochures"],
              explain: "“I'll make the stickers this afternoon”. Gọi nhà in và in lại là đề xuất bị bác; hội chợ diễn ra thứ Hai.",
            },
            {
              speak: C3_3B,
              text: "What does the man want to do?",
              options: ["Open a bank account", "Apply for a loan", "Pay a utility bill", "Rent an apartment"],
              explain: "“I'd like to open a checking account”. Utility bill chỉ là giấy tờ chứng minh địa chỉ; rental agreement không có nghĩa anh ấy muốn thuê nhà ở đây.",
            },
            {
              speak: C3_3B,
              text: "What document did the man leave at home?",
              options: ["A rental agreement", "A photo ID", "An application form", "A utility bill"],
              explain: "“I left my rental agreement at home”. Anh ấy có mang ID; đơn đăng ký sẽ điền tại ngân hàng; utility bill chỉ là ví dụ nhân viên đưa ra.",
            },
            {
              speak: C3_3B,
              text: "What will the man probably do tomorrow morning?",
              options: ["Return to the bank with a document", "Move into a new apartment", "Call the woman to ask a question", "Fill out an application form"],
              explain: "Nhân viên bảo mang giấy tờ quay lại ngày mai và anh ấy nói “I'll come back in the morning”. Đơn đăng ký anh ấy điền ngay bây giờ; anh ấy đã chuyển đến rồi.",
            },
          ],
        },
        {
          title: "Part 3: Câu hỏi hàm ý và hội thoại ba người",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 17,
          summary:
            "Câu hỏi hàm ý (What does the man mean when he says…) yêu cầu hiểu ý định sau câu nói. Hội thoại ba người có hai giọng cùng giới. Luyện dựa vào ngữ cảnh trước và sau câu trích dẫn để suy ra ý.",
          knowledge: `# Kỹ năng
Câu hỏi hàm ý: nghe câu trước và sau | Câu được trích trong đề chỉ có nghĩa khi đặt trong ngữ cảnh; nghe kỹ lượt nói ngay trước và phản ứng ngay sau | Đánh dấu câu trích dẫn trong đề để biết lúc nào nó xuất hiện | Packing would take a lot of time. – True, but the whole team could help. → ý: cả nhóm cùng đóng gói được
Loại phương án hiểu theo nghĩa đen | Phương án sai thường giải thích câu nói theo nghĩa đen hoặc lặp từ trong câu trích | Hỏi: người nói muốn đạt điều gì khi nói câu này? | the whole team could help on Friday ≠ the team has no work on Friday
Hội thoại ba người | Đề ghi “Question … refer to the following conversation with three speakers”; thường có 2 nam hoặc 2 nữ | Nghe tên gọi (Sarah, Daniel) để biết ai đang nói với ai | This is Daniel. He's joining our sales team.
Câu hỏi về danh tính | Who most likely is…? dựa vào lời giới thiệu và công việc được giao | Nghe các cụm joining, new, first day cho người mới | He's joining our sales team today → nhân viên mới
# Mẫu câu
Đồng ý có điều kiện | True, but… / That's a good point, but… | Câu sau but thường là ý chính của người nói | True, but the whole team could help.
Giới thiệu người mới | This is… He's/She's joining… / I'd like you to meet… | Câu hỏi danh tính lấy thông tin từ đây | I'd like you to meet our new designer.
# Từ vựng
reduce | /rɪˈduːs/ | v | giảm | We need to reduce our costs.
charge | /tʃɑːrdʒ/ | v | tính phí | They charge less on weekends.
discount | /ˈdɪskaʊnt/ | n | giảm giá | We got a ten percent discount.
database | /ˈdeɪtəbeɪs/ | n | cơ sở dữ liệu | All customer details are in the database.
conference call | /ˈkɑːnfərəns kɔːl/ | n | cuộc gọi hội nghị | I have a conference call at ten.
security office | /sɪˈkjʊrəti ˈɔːfɪs/ | n | phòng bảo vệ | Pick up your badge at the security office.`,
          prompt: P3_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: C3_4A,
              text: "What are the speakers mainly discussing?",
              options: ["The cost of moving the office", "Hiring a new manager", "Planning a weekend trip", "Buying new office furniture"],
              explain: "Câu đầu hỏi về “the budget for the office move”, sau đó bàn giá công ty chuyển nhà → chi phí chuyển văn phòng. Weekend chỉ là thời điểm rẻ hơn; manager's meeting là nơi báo cáo.",
            },
            {
              speak: C3_4A,
              text: "What does the man say about the moving company?",
              options: ["It offers a discount if customers pack their own boxes.", "It does not work on weekends.", "Its price is lower than expected.", "It can only move the office on Friday."],
              explain: "“offered a discount if we pack the boxes ourselves”. Công ty tính rẻ hơn vào cuối tuần (nghĩa là có làm cuối tuần); giá cao hơn dự kiến; thứ Sáu là lúc nhân viên có thể đóng gói.",
            },
            {
              speak: C3_4A,
              text: "What does the man imply when he says, \"the whole team could help on Friday afternoon\"?",
              options: ["The staff could do the packing together.", "The move should take place on Friday morning.", "He does not want to pack the boxes.", "The moving company needs more workers."],
              explain: "Người phụ nữ lo đóng gói mất nhiều thời gian; anh ấy đáp “True, but…” → cả nhóm cùng đóng gói thì vẫn làm được để lấy giảm giá. Các phương án khác hiểu sai ý hoặc trái ngược.",
            },
            {
              speak: C3_4B,
              text: "Who most likely is Daniel?",
              options: ["A new employee", "A customer", "A security guard", "A conference speaker"],
              explain: "“This is Daniel. He's joining our sales team today” → nhân viên mới. Security office chỉ là nơi anh ấy nhận thẻ; conference call là việc của Sarah.",
            },
            {
              speak: C3_4B,
              text: "Why can't Sarah begin the training right away?",
              options: ["She has a conference call.", "She is meeting a client.", "The database is not working.", "She needs to pick up a badge."],
              explain: "“I have a conference call at ten” nên phải bắt đầu sau cuộc gọi. Người cần nhận thẻ là Daniel, không phải Sarah; cơ sở dữ liệu không bị lỗi.",
            },
            {
              speak: C3_4B,
              text: "What will Daniel do first?",
              options: ["Pick up his ID badge", "Join a conference call", "Meet some customers", "Update the customer database"],
              explain: "Daniel nói “I need to pick up my ID badge from the security office first”. Cuộc gọi là của Sarah; cập nhật dữ liệu không được nhắc.",
            },
          ],
        },
        {
          title: "Kiểm tra chương 3 – Part 3",
          type: "QUIZ",
          skill: "LISTENING",
          durationMin: 15,
          summary: "4 đoạn hội thoại mới, 12 câu hỏi: chủ đề, chi tiết, đề xuất, hành động tiếp theo, hàm ý và hội thoại ba người.",
          prompt: P3_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: Q3_A,
              text: "Why does the man want to change his reservation?",
              options: ["His meeting was extended.", "His flight was canceled.", "He wants a larger room.", "He arrived a day early."],
              explain: "“I'll need to stay one more night, because my meeting with a client was extended”. Không nhắc chuyến bay huỷ, phòng lớn hơn hay đến sớm.",
            },
            {
              speak: Q3_A,
              text: "What does the woman say about breakfast?",
              options: ["It is included in the price.", "It is served in the guests' rooms.", "It starts at ten o'clock.", "It costs extra on Thursday."],
              explain: "“Breakfast is included”. Bữa sáng phục vụ ở nhà hàng tầng 1 từ 6:30 đến 10:00 (10 giờ là giờ kết thúc); không có phụ phí.",
            },
            {
              speak: Q3_A,
              text: "Where is the gym?",
              options: ["On the top floor", "On the first floor", "Next to the restaurant", "In a nearby building"],
              explain: "“it's on the top floor”. Tầng 1 là vị trí nhà hàng — bẫy chi tiết gần đó.",
            },
            {
              speak: Q3_B,
              text: "What are the speakers mainly discussing?",
              options: ["A late delivery of computers", "A training course for designers", "A new marketing campaign", "The price of design software"],
              explain: "Hội thoại xoay quanh việc laptop giao trễ hai ngày. Training room chỉ là nơi lấy máy tạm; marketing team là đội nhận máy.",
            },
            {
              speak: Q3_B,
              text: "What does the man suggest?",
              options: ["Using laptops from the training room", "Canceling the order", "Delaying the designers' start date", "Contacting a different supplier"],
              explain: "“they could use the laptops from the training room until the new ones arrive”. Không ai đề nghị huỷ đơn, lùi ngày làm hay đổi nhà cung cấp.",
            },
            {
              speak: Q3_B,
              text: "What will the man ask an IT staff member to do?",
              options: ["Install some software", "Repair the training room", "Order more laptops", "Train the new designers"],
              explain: "Người phụ nữ nhờ đảm bảo phần mềm thiết kế được cài, anh ấy nói sẽ nhờ IT làm → cài phần mềm.",
            },
            {
              speak: Q3_C,
              text: "Where does the man want to go?",
              options: ["To an art museum", "To the subway station", "To a ticket office", "To a bus terminal"],
              explain: "Câu đầu: “does this bus go to the city art museum?”. Ga tàu điện ngầm chỉ là cách đi được gợi ý, không phải điểm đến.",
            },
            {
              speak: Q3_C,
              text: "Why does the man say, \"The museum closes at five\"?",
              options: ["He is worried that he will arrive too late.", "He wants to visit another place first.", "He thinks the opening hours are wrong.", "He plans to go to the museum tomorrow."],
              explain: "Nghe xe buýt mất gần một giờ, anh ấy nhắc bảo tàng đóng cửa lúc 5 giờ → lo đến nơi quá muộn. Người phụ nữ liền gợi ý tàu điện ngầm nhanh hơn, khẳng định ý này.",
            },
            {
              speak: Q3_C,
              text: "What does the woman say about the ticket machine?",
              options: ["It accepts cards and cash.", "It is out of order.", "It is inside the museum.", "It only accepts cash."],
              explain: "“there's a machine near the entrance. It accepts cards and cash”. Máy ở lối vào ga, không ở bảo tàng; nhận cả thẻ lẫn tiền mặt.",
            },
            {
              speak: Q3_D,
              text: "What problem are the speakers discussing?",
              options: ["Customers wait too long at lunchtime.", "The restaurant website is not working.", "Food prices are too high.", "The restaurant closes too early."],
              explain: "“customers keep saying that the waiting time at lunch is too long”. Website được nhắc như giải pháp, không phải vấn đề.",
            },
            {
              speak: Q3_D,
              text: "What does one of the women suggest?",
              options: ["Letting customers order online", "Hiring more servers", "Opening the restaurant earlier", "Making the menu shorter"],
              explain: "Người phụ nữ thứ hai đề xuất “let customers order online before they arrive”. Các phương án khác không được nhắc.",
            },
            {
              speak: Q3_D,
              text: "According to the man, how long will the change take?",
              options: ["About two weeks", "About one hour", "About one month", "About two days"],
              explain: "Peter trả lời “Probably about two weeks”. “between twelve and one” là giờ cao điểm; “next month” là thời điểm bắt đầu.",
            },
          ],
        },
      ],
    },
    // ================= CHƯƠNG 4 =================
    {
      title: "Part 4 – Bài nói ngắn",
      lessons: [
        {
          title: "Part 4: Thông báo nơi công cộng và tin nhắn thoại – xác định mục đích",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 16,
          summary:
            "Part 4 chỉ có một người nói. Học cách nhận dạng loại bài nói từ câu đầu (Attention shoppers, This message is for…) để đoán trước nội dung và trả lời câu hỏi người nói, người nghe, mục đích.",
          knowledge: `# Kỹ năng
Nhận dạng loại bài nói | Câu mở đầu cho biết thể loại: Attention, shoppers → thông báo cửa hàng; Hello, this message is for… → tin nhắn thoại | Biết thể loại là đoán được 3 câu hỏi thường gặp | Tin nhắn thoại: ai gọi, gọi vì sao, người nghe cần làm gì
Câu hỏi người nói – người nghe | Who is the speaker? / Who are the listeners? dựa vào lời tự giới thiệu và cách xưng hô | Nghe This is… from… và các từ shoppers, passengers, everyone | This is Paul from Clearview Dental Clinic → nhân viên phòng khám
Câu hỏi yêu cầu nằm ở cuối | Lời yêu cầu, nhắc nhở thường xuất hiện ở cuối: Please…, Remember to…, Don't forget… | Giữ tập trung đến câu cuối cùng | Please call us back before five o'clock today.
Đọc trước tên riêng và con số | Câu hỏi có tên riêng hoặc số giúp định vị thông tin trong bài | Gạch tên riêng trong câu hỏi để nghe đúng chỗ | What is available in aisle three? → chờ nghe “aisle three”
# Mẫu câu
Thông báo cửa hàng | Attention, shoppers. / Today only, … is … percent off. | Hay hỏi về khuyến mãi, giờ đóng cửa | Today only, all fruit is twenty percent off.
Tin nhắn nhắc lịch hẹn | I'm calling to remind you about… / Please arrive … early. | Hay hỏi về thời gian và việc cần làm | I'm calling to remind you about your appointment.
# Từ vựng
produce | /ˈproʊduːs/ | n | rau củ quả tươi | The produce section is near the entrance.
aisle | /aɪl/ | n | lối đi giữa các kệ | Bread is in aisle three.
sample | /ˈsæmpəl/ | n | mẫu thử | Try a free sample of our cheese.
remind | /rɪˈmaɪnd/ | v | nhắc nhở | I'm calling to remind you about the meeting.
appointment | /əˈpɔɪntmənt/ | n | cuộc hẹn | I have a dental appointment at two.
fill out | /fɪl aʊt/ | v | điền (biểu mẫu) | Please fill out this form.`,
          prompt: P4_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: T4_1A,
              text: "Where is the announcement being made?",
              options: ["At a supermarket", "At a bakery", "At a farm", "At a restaurant"],
              explain: "“Attention, shoppers… Bright Mart”, có khu rau quả và tiệm bánh trong cửa hàng → siêu thị. Bakery chỉ là một quầy trong siêu thị.",
            },
            {
              speak: T4_1A,
              text: "What is available in aisle three?",
              options: ["Free samples of bread", "Discounted vegetables", "Holiday decorations", "Green shopping bags"],
              explain: "“stop by aisle three for a free sample” của bánh mì vừa ra lò. Rau giảm giá nằm ở khu produce; “green signs” là biển giá, không phải túi xanh.",
            },
            {
              speak: T4_1A,
              text: "Why will the store close early today?",
              options: ["Because of a holiday", "Because of a staff meeting", "Because of bad weather", "Because of repair work"],
              explain: "“the store will close early today, at seven p.m., because of the holiday”. Các lý do khác không được nhắc.",
            },
            {
              speak: T4_1B,
              text: "Who most likely is the speaker?",
              options: ["A clinic receptionist", "A dentist", "A pharmacist", "A patient"],
              explain: "Paul gọi từ phòng khám để nhắc lịch hẹn với Dr. Lee → nhân viên lễ tân. Dr. Lee mới là nha sĩ; Ms. Ramirez là bệnh nhân.",
            },
            {
              speak: T4_1B,
              text: "What is the listener asked to do?",
              options: ["Arrive early to complete a form", "Bring an insurance card", "Pay a bill online", "Call Dr. Lee at home"],
              explain: "“Please arrive about ten minutes early, because we need you to fill out a short health form”. Không nhắc thẻ bảo hiểm hay thanh toán.",
            },
            {
              speak: T4_1B,
              text: "By when should the listener call to change the time?",
              options: ["Before five o'clock today", "Before two thirty tomorrow", "Within ten minutes", "By the end of the week"],
              explain: "“please call us back … before five o'clock today”. 2:30 là giờ hẹn, 10 phút là thời gian đến sớm.",
            },
          ],
        },
        {
          title: "Part 4: Hướng dẫn tham quan và bản tin giao thông – thời tiết",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 16,
          summary:
            "Bài hướng dẫn tham quan đi theo trình tự lịch trình; bản tin giao thông – thời tiết có nguyên nhân, lời khuyên và dự báo. Luyện nghe từ chỉ trình tự và phân biệt thời điểm (tonight, tomorrow afternoon).",
          knowledge: `# Kỹ năng
Nghe theo từ chỉ trình tự | Bài hướng dẫn dùng first, then, after that, at the end để chia lịch trình | Ghi nhanh: tầng 1 – xem gì, tầng 2 – xem gì | We'll start on the first floor, and then we'll go upstairs…
Phân biệt mốc thời gian trong dự báo | Bản tin thời tiết thường nói nhiều mốc: tonight, tomorrow morning, tomorrow afternoon | Đọc kỹ mốc thời gian trong câu hỏi trước khi nghe | heavy rain tonight ≠ sunny tomorrow afternoon
Nguyên nhân – lời khuyên trong bản tin giao thông | Bản tin thường có: tuyến đường + nguyên nhân (because of…) + lời khuyên (should take… instead) | Câu hỏi nguyên nhân và lời khuyên đi liền nhau | slow because of road repairs → take Bay Road instead
Câu cấm và lưu ý | Please don't…, … is not allowed là đáp án cho câu hỏi “What are listeners asked not to do?” | Nghe kỹ động từ sau don't | Please don't take photos inside the special exhibition room.
# Mẫu câu
Mở đầu tham quan | Welcome to… My name is…, and I'll be your guide today. | Câu hỏi người nói là ai | I'll be your guide today.
Lời khuyên giao thông | Drivers should… / … instead. / Expect delays on… | Câu hỏi khuyến nghị | Drivers should use Bay Road instead.
# Từ vựng
exhibit | /ɪɡˈzɪbɪt/ | n | cuộc trưng bày, hiện vật | The exhibit shows old farm tools.
harbor | /ˈhɑːrbər/ | n | bến cảng | The hotel has a view of the harbor.
gift shop | /ɡɪft ʃɑːp/ | n | cửa hàng quà lưu niệm | The gift shop is near the exit.
road repairs | /roʊd rɪˈperz/ | n | việc sửa đường | Road repairs are causing delays.
exit | /ˈeksɪt/ | n | lối ra (đường cao tốc) | Take the next exit.
clear up | /klɪr ʌp/ | v | (trời) quang đãng | The sky will clear up by noon.`,
          prompt: P4_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: T4_2A,
              text: "Who is the speaker?",
              options: ["A tour guide", "A photographer", "A gift shop clerk", "A history teacher"],
              explain: "“My name is Anna, and I'll be your guide today” → hướng dẫn viên. Ảnh và cửa hàng quà chỉ là nội dung trong bài.",
            },
            {
              speak: T4_2A,
              text: "What will the listeners see upstairs?",
              options: ["Old photographs of the harbor", "An exhibit about early farms", "Paintings by local artists", "Items in the gift shop"],
              explain: "“then we'll go upstairs to see old photographs of the harbor”. Triển lãm nông trại ở tầng 1; cửa hàng quà ở gần lối vào chính.",
            },
            {
              speak: T4_2A,
              text: "What are the listeners asked not to do?",
              options: ["Take photos in a special room", "Touch the exhibits", "Eat inside the museum", "Leave the tour early"],
              explain: "“Please don't take photos inside the special exhibition room”. Các hành động khác không được nhắc.",
            },
            {
              speak: T4_2B,
              text: "What is causing slow traffic on Highway 9?",
              options: ["Road repairs", "A car accident", "Heavy rain", "A sports event"],
              explain: "“because of road repairs near the airport exit”. Mưa lớn là dự báo thời tiết tối nay, không phải nguyên nhân kẹt xe.",
            },
            {
              speak: T4_2B,
              text: "What does the speaker recommend?",
              options: ["Taking Bay Road", "Leaving for the airport early", "Using public transportation", "Staying home tonight"],
              explain: "“Drivers should take Bay Road instead”. Sân bay chỉ là địa danh gần chỗ sửa đường.",
            },
            {
              speak: T4_2B,
              text: "What will the weather be like tomorrow afternoon?",
              options: ["Sunny and warm", "Rainy", "Cloudy and cool", "Windy and cold"],
              explain: "“Tomorrow afternoon will be sunny and warm”. Mưa lớn là tối nay — bẫy nhầm mốc thời gian.",
            },
          ],
        },
        {
          title: "Part 4: Thông báo nội bộ và tin nhắn công việc – yêu cầu và thay đổi",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 16,
          summary:
            "Thông báo trong công ty thường giới thiệu thay đổi mới, thời điểm áp dụng và việc nhân viên cần làm. Tin nhắn công việc báo vấn đề và đưa lựa chọn. Luyện nghe Starting…, If you…, Otherwise…",
          knowledge: `# Kỹ năng
Thông báo thay đổi | Cấu trúc thường gặp: thay đổi gì → bắt đầu khi nào (Starting next Monday) → hỗ trợ ra sao → nếu không tham gia được thì làm gì | Mỗi phần thường ứng với một câu hỏi | Starting next Monday, we'll use a new online system.
Nghe câu điều kiện If / Otherwise | Câu If you can't…, please… cho biết phương án dự phòng; Otherwise… cho biết điều xảy ra nếu không phản hồi | Câu hỏi “What should … do if…?” lấy đáp án từ đây | Otherwise, we'll deliver the oak table when it arrives.
Phân biệt ngày nói đến | Một bài có thể có 2–3 mốc: ngày áp dụng, ngày tập huấn, hạn phản hồi | Gắn mỗi mốc với một sự kiện khi nghe | Monday = hệ thống mới; Thursday = buổi tập huấn
# Mẫu câu
Thông báo áp dụng | Starting / Beginning + thời gian, we'll… | Đáp án câu “What will happen next week?” | Beginning next month, the office will open at eight.
Báo hết hàng | Unfortunately, … is out of stock until… | Thường kèm lời đề nghị thay thế | Unfortunately, that model is out of stock.
Đưa lựa chọn | If you'd like to…, please… Otherwise, … | Câu hỏi về điều kiện | If you'd like to switch, please call me back.
# Từ vựng
timesheet | /ˈtaɪmʃiːt/ | n | bảng chấm công | Submit your timesheet every Friday.
record | /rɪˈkɔːrd/ | v | ghi lại | The system records your working hours.
out of stock | /aʊt əv stɑːk/ | adj | hết hàng | The blue model is out of stock.
switch | /swɪtʃ/ | v | đổi, chuyển | Would you like to switch to a different color?
deliver | /dɪˈlɪvər/ | v | giao hàng | We can deliver it on Saturday.
attend | /əˈtend/ | v | tham dự | All staff should attend the training.`,
          prompt: P4_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: T4_3A,
              text: "What is the announcement mainly about?",
              options: ["A new system for recording working hours", "A change in office opening hours", "The arrival of a new IT manager", "A staff party next Monday"],
              explain: "Thông báo nói về hệ thống trực tuyến mới để ghi giờ làm, thay cho bảng chấm công giấy. Julia là nhân viên IT tổ chức tập huấn, không phải quản lý mới.",
            },
            {
              speak: T4_3A,
              text: "What will happen on Thursday?",
              options: ["A training session will be held.", "Paper timesheets will be collected.", "The new system will start.", "Julia will join the IT department."],
              explain: "“Julia… will hold a short training session this Thursday at three o'clock”. Hệ thống mới bắt đầu thứ Hai tuần sau.",
            },
            {
              speak: T4_3A,
              text: "What should employees do if they cannot attend?",
              options: ["Send an e-mail to Julia", "Watch a video in the meeting room", "Keep using paper timesheets", "Call the IT help desk"],
              explain: "“If you can't attend, please e-mail Julia, and she'll send you a video guide”. Video được gửi qua e-mail chứ không xem ở phòng họp; không còn dùng giấy.",
            },
            {
              speak: T4_3B,
              text: "Why is the speaker calling?",
              options: ["To report that an item is out of stock", "To confirm a delivery address", "To ask for a late payment", "To offer a discount on chairs"],
              explain: "“the table in the oak color is out of stock until the end of the month” → báo hết hàng. Không nhắc địa chỉ, thanh toán hay giảm giá.",
            },
            {
              speak: T4_3B,
              text: "What does the speaker offer?",
              options: ["The same table in a different color", "A free set of chairs", "A full refund", "Delivery at the end of the month"],
              explain: "Cô ấy đề nghị cùng mẫu bàn màu walnut, giao thứ Bảy. Cuối tháng là lúc bàn màu sồi có lại, không phải lời đề nghị.",
            },
            {
              speak: T4_3B,
              text: "What will happen if Mr. Patel does not call back?",
              options: ["The oak table will be delivered when it arrives.", "His order will be canceled.", "The walnut table will be delivered on Saturday.", "He will receive his money back."],
              explain: "“Otherwise, we'll deliver the oak table as soon as it arrives”. Giao thứ Bảy chỉ áp dụng khi anh ấy gọi lại để đổi màu.",
            },
          ],
        },
        {
          title: "Part 4: Bài phát biểu, giới thiệu khách mời và câu hỏi hàm ý",
          type: "VIDEO",
          skill: "LISTENING",
          durationMin: 17,
          summary:
            "Bài phát biểu ở buổi lễ và phần giới thiệu khách mời trên radio có bố cục cố định. Luyện câu hỏi về sự kiện, thành tích được nêu và câu hỏi hàm ý dựa vào lý do người nói dùng một câu cụ thể.",
          knowledge: `# Kỹ năng
Bố cục bài phát biểu | Cảm ơn khán giả → nhắc thành tích chung → giới thiệu người nhận giải hoặc khách mời | Tên người thường xuất hiện ở cuối; thành tích của họ được kể ngay trước đó | Tonight's first award goes to someone who trained every new employee…
Câu hỏi hàm ý ở Part 4 | Hỏi “Why does the speaker say…?” → tìm mục đích của câu: giải thích, nhấn mạnh, khen, xin lỗi | Câu trích thường nối với câu trước bằng quan hệ nguyên nhân – kết quả | Sales were low… Well, we only put up posters in the city center. → giải thích nguyên nhân
Giới thiệu khách mời radio | My guest today is… + thông tin nổi bật + khán giả có thể làm gì | Câu hỏi thường hỏi điều đặc biệt về khách mời và hoạt động sau đó | Later he'll answer questions from our listeners.
# Mẫu câu
Trao giải | Please join me in congratulating… / This award goes to… | Câu hỏi về người nhận giải | Please join me in congratulating Maria.
Giới thiệu khách mời | My guest this afternoon is… / What makes … special is… | Câu hỏi “What is special about…?” | What makes his cafés special is the local coffee.
# Từ vựng
annual | /ˈænjuəl/ | adj | hằng năm | The annual meeting is in May.
award | /əˈwɔːrd/ | n | giải thưởng | She won an award for her work.
congratulate | /kənˈɡrætʃəleɪt/ | v | chúc mừng | We congratulated him on his promotion.
location | /loʊˈkeɪʃən/ | n | chi nhánh, địa điểm | The company has eight locations.
region | /ˈriːdʒən/ | n | khu vực | It is the largest store in the region.
call in | /kɔːl ɪn/ | v | gọi điện vào (chương trình) | Listeners can call in with questions.`,
          prompt: P4_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: T4_4A,
              text: "Where is the talk most likely taking place?",
              options: ["At an awards dinner", "At a store opening", "At a training session", "At a job interview"],
              explain: "“Thank you all for coming to our annual awards dinner”. Cửa hàng mới và đào tạo là nội dung được nhắc trong bài, không phải sự kiện đang diễn ra.",
            },
            {
              speak: T4_4A,
              text: "What does the speaker say about the company this year?",
              options: ["It opened two new stores.", "It hired a new president.", "It moved to a new city.", "It lowered its prices."],
              explain: "“Our company opened two new stores and served more customers than ever before”. Các phương án còn lại không được nhắc.",
            },
            {
              speak: T4_4A,
              text: "What did Maria Gonzalez do?",
              options: ["She trained new employees.", "She designed the new stores.", "She organized the dinner.", "She managed the company's budget."],
              explain: "Người nhận giải là người “trained every new employee at both stores”, sau đó tên Maria Gonzalez được xướng lên.",
            },
            {
              speak: T4_4B,
              text: "What is the main purpose of the talk?",
              options: ["To introduce a guest on a radio show", "To advertise a coffee sale", "To describe a farm tour", "To announce a café closing"],
              explain: "“My guest this afternoon is Robert Kim” trong chương trình Business Today → giới thiệu khách mời. Không có khuyến mãi hay đóng cửa.",
            },
            {
              speak: T4_4B,
              text: "What is special about Sunrise Café?",
              options: ["Its coffee beans come from local farms.", "It is open twenty-four hours a day.", "It has been open for twenty years.", "It serves only tea."],
              explain: "“What makes his cafés special is that all the coffee beans come from small local farms”. Quán mở được 5 năm, không phải 20.",
            },
            {
              speak: T4_4B,
              text: "What can listeners do during the show?",
              options: ["Call in with questions", "Win free coffee", "Visit a café in the studio", "Vote for the best café"],
              explain: "“he'll answer questions from our listeners. You can call in at any time during the show”. Không có quà tặng hay bình chọn.",
            },
          ],
        },
        {
          title: "Kiểm tra chương 4 – Part 4",
          type: "QUIZ",
          skill: "LISTENING",
          durationMin: 15,
          summary: "4 bài nói mới, 12 câu hỏi: thông báo sân bay, tin nhắn thoại, quảng cáo và trích đoạn cuộc họp có câu hỏi hàm ý.",
          prompt: P4_PROMPT,
          itemType: "listening",
          items: [
            {
              speak: Q4_A,
              text: "Why has the flight been delayed?",
              options: ["There is a technical problem.", "The weather is bad.", "Some crew members are late.", "The airport is too busy."],
              explain: "“Because of a technical problem with the aircraft”. Các nguyên nhân khác không được nhắc.",
            },
            {
              speak: Q4_A,
              text: "What is the new departure time?",
              options: ["11:45", "10:45", "11:15", "9:15"],
              explain: "“The new departure time is eleven forty-five”. 10:45 là giờ dự kiến ban đầu (muộn khoảng một tiếng); 15 và 9 là số cổng.",
            },
            {
              speak: Q4_A,
              text: "What can passengers get at the service desk?",
              options: ["A meal voucher", "A seat upgrade", "A refund", "A new boarding pass"],
              explain: "“passengers can pick up a meal voucher at the service desk next to gate fifteen”. Không nhắc nâng hạng ghế hay hoàn tiền.",
            },
            {
              speak: Q4_B,
              text: "What department does the speaker work in?",
              options: ["Accounting", "Human Resources", "Sales", "Customer Service"],
              explain: "“it's Tom from accounting”. Finance manager là người sẽ nhận đơn, không phải phòng của Tom.",
            },
            {
              speak: Q4_B,
              text: "What is missing from the listener's form?",
              options: ["A hotel receipt", "A signature", "A flight number", "The manager's approval"],
              explain: "“you didn't attach the hotel receipt”. Các phương án khác không được nhắc.",
            },
            {
              speak: Q4_B,
              text: "What does the speaker ask the listener to do?",
              options: ["E-mail a document", "Call the finance manager", "Book a hotel room", "Fill out a new form"],
              explain: "“Could you scan the receipt and e-mail it to me by Wednesday?” → gửi tài liệu qua e-mail.",
            },
            {
              speak: Q4_C,
              text: "What is being advertised?",
              options: ["A furniture sale", "A newspaper subscription", "A delivery company", "A home cleaning service"],
              explain: "Quảng cáo đợt giảm giá sofa và ghế bành của Comfort Home → đồ nội thất. Newspaper chỉ là nơi có phiếu giảm giá; delivery là ưu đãi đi kèm.",
            },
            {
              speak: Q4_C,
              text: "How can customers get free delivery?",
              options: ["By spending more than $500", "By shopping on Saturday morning", "By bringing a newspaper coupon", "By buying a lamp"],
              explain: "“every purchase over five hundred dollars comes with free delivery”. Phiếu báo dùng để giảm thêm cho đèn.",
            },
            {
              speak: Q4_C,
              text: "What does the newspaper coupon offer?",
              options: ["An extra discount on lamps", "Free delivery", "Thirty percent off sofas", "A free armchair"],
              explain: "“bring this week's newspaper coupon for an extra ten percent off any lamp”. 30% là mức giảm cho sofa và ghế bành, không cần phiếu.",
            },
            {
              speak: Q4_D,
              text: "What product is the speaker discussing?",
              options: ["An energy drink", "A radio", "A poster printer", "A snack bar"],
              explain: "“sales of our new energy drink went up by fifteen percent”. Radio và poster là kênh quảng cáo.",
            },
            {
              speak: Q4_D,
              text: "Why does the speaker say, \"we only put up posters in the city center\"?",
              options: ["To explain why some customers did not know about the product", "To complain about the cost of posters", "To suggest closing the northern stores", "To praise the store managers"],
              explain: "Ngay trước đó người nói cho biết nhiều khách ở phía bắc không biết sản phẩm; câu này giải thích nguyên nhân: chỉ dán poster ở trung tâm. Sau đó công ty quyết định quảng cáo trên radio ở phía bắc.",
            },
            {
              speak: Q4_D,
              text: "What will the company do next month?",
              options: ["Advertise on local radio", "Lower the price of the product", "Open new stores in the north", "Hire more store managers"],
              explain: "“next month, we'll start an advertising campaign on local radio in the north”. Không nhắc giảm giá hay mở cửa hàng.",
            },
          ],
        },
      ],
    },
    // ================= CHƯƠNG 5 =================
    {
      title: "Part 5–6 – Ngữ pháp & Hoàn thành đoạn văn",
      lessons: [
        {
          title: "Part 5: Câu hỏi từ loại – xác định vị trí danh từ, tính từ, trạng từ",
          type: "VIDEO",
          skill: "GRAMMAR",
          durationMin: 18,
          summary:
            "Câu từ loại chiếm khoảng 1/3 Part 5 và làm được trong 10 giây mà không cần dịch cả câu. Học cách nhìn từ đứng trước và sau chỗ trống, kết hợp đuôi từ để chọn đúng loại từ.",
          knowledge: `# Kỹ năng
Nhận diện câu từ loại | 4 phương án cùng gốc từ, khác đuôi (impress, impressive, impression, impressively) → câu từ loại | Không cần dịch cả câu, chỉ nhìn 1–2 từ quanh chỗ trống | Làm trong 10–15 giây để dành thời gian cho Part 7
Nhìn trước – sau chỗ trống | Sau mạo từ/tính từ sở hữu và trước danh từ → tính từ; sau mạo từ/sở hữu, trước giới từ hoặc động từ → danh từ; bổ nghĩa động từ → trạng từ | Vẽ nhanh trong đầu: a/the/her + ___ + N → adj | her ___ to the company → contribution (danh từ)
Nhớ đuôi từ | Danh từ: -tion, -ment, -ness, -ity, -ance; tính từ: -ive, -ful, -able, -ous, -al; trạng từ: -ly | Cẩn thận: friendly, costly là tính từ dù có -ly | efficient (adj) – efficiently (adv) – efficiency (n)
# Ngữ pháp
Tính từ trước danh từ | a/an/the + (adv) + adj + N | Trạng từ có thể đứng trước tính từ để bổ nghĩa | a very impressive presentation
Danh từ sau từ hạn định | my/her/the/this + N (+ of/to…) | Sau giới từ cũng thường là danh từ | her contribution to the project
Trạng từ bổ nghĩa động từ | V + (O) + adv / adv + V | Trạng từ không đứng giữa mạo từ và danh từ | Please read the instructions carefully.
# Từ vựng
contribution | /ˌkɑːntrɪˈbjuːʃən/ | n | sự đóng góp | Thank you for your contribution.
impressive | /ɪmˈpresɪv/ | adj | ấn tượng | The results were impressive.
efficiently | /ɪˈfɪʃəntli/ | adv | một cách hiệu quả | The team worked efficiently.
instruction | /ɪnˈstrʌkʃən/ | n | hướng dẫn | Follow the instructions on the box.
client | /ˈklaɪənt/ | n | khách hàng | We met our client in Seoul.
presentation | /ˌpriːzənˈteɪʃən/ | n | bài thuyết trình | Her presentation was very clear.`,
          prompt: P5_PROMPT,
          itemType: "grammar-gap",
          items: [
            {
              text: "The marketing team gave a very _____ presentation to the new clients.",
              options: ["impressive", "impress", "impression", "impressively"],
              explain: "Giữa “a very” và danh từ “presentation” cần tính từ → impressive. impress là động từ, impression là danh từ, impressively là trạng từ không bổ nghĩa cho danh từ.",
            },
            {
              text: "Please read the safety instructions _____ before using the machine.",
              options: ["carefully", "careful", "care", "carefulness"],
              explain: "Bổ nghĩa cho động từ “read” (đọc như thế nào) cần trạng từ → carefully. careful là tính từ; care và carefulness là danh từ.",
            },
            {
              text: "Ms. Chen received an award for her _____ to the company's success.",
              options: ["contribution", "contribute", "contributed", "contributive"],
              explain: "Sau tính từ sở hữu “her” và trước giới từ “to” cần danh từ → contribution. Các phương án còn lại là động từ và tính từ.",
            },
            {
              text: "The new software will help employees work more _____.",
              options: ["efficiently", "efficient", "efficiency", "efficiencies"],
              explain: "“work more ___” bổ nghĩa cho động từ work → trạng từ efficiently. efficient là tính từ, efficiency/efficiencies là danh từ.",
            },
          ],
          bank: [{ source: "P5", tags: ["grammar-tu-loai-word-form", "grammar-tu-loai-trong-toeic-parts-of-speech"], count: 3 }],
        },
        {
          title: "Part 5: Thì, dạng bị động và hoà hợp chủ ngữ – động từ",
          type: "VIDEO",
          skill: "GRAMMAR",
          durationMin: 18,
          summary:
            "Câu hỏi động từ kiểm tra 3 thứ: thì (dựa vào dấu hiệu thời gian), chủ động hay bị động (có tân ngữ không) và số ít hay số nhiều. Học quy trình 3 bước loại phương án nhanh.",
          knowledge: `# Kỹ năng
Quy trình 3 bước | Bước 1: chủ ngữ số ít hay nhiều → loại sai số; bước 2: sau chỗ trống có tân ngữ không → chủ động hay bị động; bước 3: dấu hiệu thời gian → chọn thì | Thường chỉ cần 1–2 bước là còn lại một đáp án | Each of the employees ___ a laptop → số ít → receives
Dấu hiệu thời gian | yesterday, last, ago → quá khứ đơn; since, for, recently, already → hiện tại hoàn thành; next, tomorrow, soon → tương lai | Gạch chân dấu hiệu trước khi đọc phương án | since 2019 → has worked
Chủ động hay bị động | Chủ ngữ là vật chịu tác động và sau chỗ trống không có tân ngữ → bị động (be + V3) | Câu có by + người làm thường là bị động | The report ___ to all managers → was sent
# Ngữ pháp
Hiện tại hoàn thành | S + have/has + V3 (since/for…) | Hành động bắt đầu ở quá khứ và còn tiếp tục | She has worked here since 2019.
Bị động quá khứ | S + was/were + V3 | Nhấn mạnh việc được làm, không phải người làm | The invoice was sent yesterday.
Hoà hợp chủ ngữ | Each / Every / One of + N số nhiều → động từ số ít | Chủ ngữ thật nằm trước of | One of the printers is broken.
# Từ vựng
quarterly | /ˈkwɔːrtərli/ | adj | hằng quý | The quarterly report is due next week.
board | /bɔːrd/ | n | hội đồng quản trị | The board approved the plan.
proposal | /prəˈpoʊzəl/ | n | đề xuất | They discussed the new proposal.
logistics | /ləˈdʒɪstɪks/ | n | hậu cần, vận chuyển | He works for a logistics company.
receive | /rɪˈsiːv/ | v | nhận | Did you receive my e-mail?
discuss | /dɪˈskʌs/ | v | thảo luận | We will discuss the budget tomorrow.`,
          prompt: P5_PROMPT,
          itemType: "grammar-gap",
          items: [
            {
              text: "The quarterly report _____ to all department managers yesterday afternoon.",
              options: ["was sent", "sent", "is sending", "has sent"],
              explain: "Báo cáo không tự gửi, sau chỗ trống không có tân ngữ → bị động; “yesterday afternoon” → quá khứ → was sent. sent và has sent là chủ động; is sending sai thì.",
            },
            {
              text: "Mr. Okada _____ at Brightway Logistics since 2019.",
              options: ["has worked", "works", "is working", "worked"],
              explain: "“since 2019” là dấu hiệu hiện tại hoàn thành → has worked. Quá khứ đơn worked không đi với since; works và is working không diễn tả khoảng thời gian kéo dài từ quá khứ.",
            },
            {
              text: "Each of the new employees _____ a laptop on the first day.",
              options: ["receives", "receive", "are receiving", "have received"],
              explain: "Chủ ngữ “Each of + danh từ số nhiều” dùng động từ số ít → receives. Ba phương án còn lại đều chia số nhiều.",
            },
            {
              text: "The board members _____ the proposal at next Tuesday's meeting.",
              options: ["will discuss", "discussed", "have discussed", "were discussed"],
              explain: "“next Tuesday” → tương lai → will discuss. discussed và have discussed sai thì; were discussed là bị động trong khi có tân ngữ “the proposal”.",
            },
          ],
          bank: [{ source: "P5", tags: ["grammar-dong-tu-verbs", "grammar-thi-hien-tai-hoan-thanh-present-perfect", "grammar-thi-qua-khu-don-past-simple", "grammar-subject-and-verb-agreement"], count: 3 }],
        },
        {
          title: "Part 5: Giới từ, liên từ và đại từ quan hệ",
          type: "VIDEO",
          skill: "GRAMMAR",
          durationMin: 18,
          summary:
            "Phân biệt giới từ (đi với danh từ) và liên từ (đi với mệnh đề) như despite/although, during/while; chọn đại từ quan hệ who, which, whose dựa vào danh từ đứng trước và từ đứng sau chỗ trống.",
          knowledge: `# Kỹ năng
Giới từ hay liên từ | Sau chỗ trống là cụm danh từ → giới từ (despite, during, because of); là mệnh đề có S + V → liên từ (although, while, because, until) | Chỉ cần kiểm tra có động từ chia sau chỗ trống hay không | Despite the heavy rain, … / Although it rained heavily, …
Chọn đại từ quan hệ | Danh từ trước là người → who; vật → which; sau chỗ trống là danh từ sở hữu → whose | Sau chỗ trống là động từ → who/which làm chủ ngữ | Customers ___ order more than $100 → who
Giới từ chỉ nơi chốn – thời gian | on + tầng, ngày; in + tháng, năm, thành phố; at + giờ, địa chỉ cụ thể | Học theo cụm cố định thay vì học từng giới từ riêng lẻ | on the second floor, in May, at 9 a.m.
# Ngữ pháp
Despite / In spite of | Despite + N / V-ing | Không dùng despite + mệnh đề | Despite the delay, the meeting started on time.
Although / Even though | Although + S + V | Không dùng although + danh từ | Although the train was late, we arrived on time.
Mệnh đề quan hệ who | N (người) + who + V | Có thể thay bằng that trong mệnh đề xác định | Employees who live nearby can walk to work.
Until | until + mốc thời gian / mệnh đề | Hành động kéo dài đến thời điểm đó | The shop is closed until the work is finished.
# Từ vựng
renovation | /ˌrenəˈveɪʃən/ | n | việc sửa sang, cải tạo | The renovation will take a month.
free shipping | /friː ˈʃɪpɪŋ/ | n | miễn phí vận chuyển | Orders over $50 get free shipping.
outdoor | /ˈaʊtdɔːr/ | adj | ngoài trời | The outdoor concert starts at six.
as planned | /æz plænd/ | adv | như kế hoạch | The event was held as planned.
locate | /ˈloʊkeɪt/ | v | đặt ở vị trí | The office is located downtown.
heavy rain | /ˈhevi reɪn/ | n | mưa lớn | Heavy rain caused flight delays.`,
          prompt: P5_PROMPT,
          itemType: "grammar-gap",
          items: [
            {
              text: "The museum will be closed _____ the renovation work is finished.",
              options: ["until", "during", "by", "because of"],
              explain: "Sau chỗ trống là mệnh đề “the renovation work is finished” → cần liên từ; until (cho đến khi) hợp nghĩa. during, by, because of là giới từ, chỉ đi với danh từ.",
            },
            {
              text: "Customers _____ order more than $100 will receive free shipping.",
              options: ["who", "which", "whose", "whom"],
              explain: "Danh từ trước là người (Customers) và sau chỗ trống là động từ “order” → đại từ quan hệ làm chủ ngữ who. which dùng cho vật; whose cần danh từ theo sau; whom làm tân ngữ.",
            },
            {
              text: "The conference room is located _____ the second floor.",
              options: ["on", "in", "at", "to"],
              explain: "Với tầng nhà dùng giới từ on (on the second floor). in, at, to không đi với floor trong nghĩa này.",
            },
            {
              text: "_____ the heavy rain, the outdoor concert was held as planned.",
              options: ["Despite", "Although", "Because", "However"],
              explain: "Sau chỗ trống là cụm danh từ “the heavy rain” và hai vế trái ngược → Despite. Although và Because cần mệnh đề; However là trạng từ nối câu, không đứng trước danh từ như vậy.",
            },
          ],
          bank: [{ source: "P5", tags: ["grammar-gioi-tu-prepositions", "grammar-menh-de-quan-he", "grammar-relative-pronoun"], count: 2 }],
        },
        {
          title: "Part 6: Hoàn thành đoạn văn – đọc ngữ cảnh và chọn câu chèn",
          type: "READING",
          skill: "READING",
          durationMin: 20,
          summary:
            "Part 6 có 4 đoạn văn, mỗi đoạn 4 câu hỏi, trong đó có 1 câu chọn câu phù hợp để chèn. Học cách đọc cả câu trước và sau chỗ trống, nhận ra thì của cả đoạn và từ nối giữa các ý.",
          contentMd:
            "## Cách làm Part 6\n\n1. Đọc lướt tiêu đề và dòng đầu để biết loại văn bản (e-mail, thông báo, quảng cáo).\n2. Với câu từ loại hoặc giới từ: làm như Part 5.\n3. Với câu thì động từ: xem thì của các câu xung quanh, vì một chỗ trống có thể đúng ngữ pháp nhưng sai thời gian so với cả đoạn.\n4. Với câu chèn câu: đọc câu ngay trước và ngay sau chỗ trống, chọn câu nối được cả hai.",
          knowledge: `# Kỹ năng
Đọc cả đoạn, không chỉ câu chứa chỗ trống | Part 6 khác Part 5 ở chỗ đáp án có thể phụ thuộc câu trước hoặc sau | Đọc từ đầu đoạn theo thứ tự, gặp chỗ trống nào làm chỗ đó | Thì của cả đoạn quyết định chọn will be hay was
Câu chèn câu | Câu đúng phải nối được ý với câu ngay trước và mở ra câu ngay sau; loại câu nói sai chủ đề hoặc mâu thuẫn chi tiết (ngày, số) | Phương án sai thường có từ khoá giống đoạn văn nhưng nói chuyện khác | The work will take two weeks. → We hope to finish by June 14.
Từ vựng theo ngữ cảnh | Khi 4 phương án là 4 từ khác nghĩa, đọc thêm câu sau để biết nghĩa cần chọn | Không chọn từ chỉ vì quen mặt | Thank you for your patience (sự kiên nhẫn), không phải patients (bệnh nhân)
# Mẫu câu
Thông báo tạm đóng cửa | … will be closed from … to … while … | Hay xuất hiện trong memo, thông báo | The lot will be closed from May 2 to May 6.
Lời xin lỗi cuối thư | We apologize for any inconvenience. / Thank you for your patience. | Chỗ trống cuối đoạn thường là danh từ trong các cụm này | Thank you for your understanding.
# Từ vựng
inconvenience | /ˌɪnkənˈviːniəns/ | n | sự bất tiện | We apologize for the inconvenience.
patience | /ˈpeɪʃəns/ | n | sự kiên nhẫn | Thank you for your patience.
label | /ˈleɪbəl/ | v | dán nhãn | Label each box with your name.
register | /ˈredʒɪstər/ | v | đăng ký | Please register at the front desk.
in response to | /ɪn rɪˈspɑːns tuː/ | prep | để đáp lại | We changed the hours in response to requests.
previous | /ˈpriːviəs/ | adj | trước đó | No previous experience is needed.`,
          prompt: P6_PROMPT,
          itemType: "toeic-p6",
          items: [
            {
              text: "Question 1",
              passage: {
                title: "E-mail: Office renovation",
                content:
                  "To: All Staff\nFrom: Karen Mills, Office Manager\nSubject: Office renovation\n\nDear all,\n\nStarting on Monday, June 3, the second floor of our building will be (1) _____. New carpets will be installed, and all the walls will be painted. The work is expected to take about two weeks. (2) _____.\n\nDuring this time, employees on the second floor will work in the large meeting room on the fourth floor. Please pack your personal items in the boxes provided and label them (3) _____ your name and department.\n\nWe understand that this may cause some inconvenience. Thank you for your (4) _____.\n\nKaren Mills",
              },
              options: ["renovated", "renovating", "renovation", "renovate"],
              explain: "“will be + V3” là bị động tương lai: tầng 2 sẽ được cải tạo → renovated. renovating nghĩa chủ động (tầng nhà tự cải tạo), renovation là danh từ, renovate không đứng sau be.",
            },
            {
              text: "Question 2",
              passage: {
                title: "E-mail: Office renovation",
                content:
                  "To: All Staff\nFrom: Karen Mills, Office Manager\nSubject: Office renovation\n\nDear all,\n\nStarting on Monday, June 3, the second floor of our building will be (1) _____. New carpets will be installed, and all the walls will be painted. The work is expected to take about two weeks. (2) _____.\n\nDuring this time, employees on the second floor will work in the large meeting room on the fourth floor. Please pack your personal items in the boxes provided and label them (3) _____ your name and department.\n\nWe understand that this may cause some inconvenience. Thank you for your (4) _____.\n\nKaren Mills",
              },
              options: ["We hope to finish by Friday, June 14.", "The new carpets were very expensive last year.", "Please send your monthly report to the manager.", "The meeting room on the first floor is now closed."],
              explain: "Câu trước nói công việc mất khoảng hai tuần từ 3/6 → “hoàn thành trước thứ Sáu 14/6” nối tiếp hợp lý. Câu về giá thảm sai thì và lạc ý; câu báo cáo tháng lạc chủ đề; phòng họp tầng 1 không liên quan (nhân viên chuyển lên tầng 4).",
            },
            {
              text: "Question 3",
              passage: {
                title: "E-mail: Office renovation",
                content:
                  "To: All Staff\nFrom: Karen Mills, Office Manager\nSubject: Office renovation\n\nDear all,\n\nStarting on Monday, June 3, the second floor of our building will be (1) _____. New carpets will be installed, and all the walls will be painted. The work is expected to take about two weeks. (2) _____.\n\nDuring this time, employees on the second floor will work in the large meeting room on the fourth floor. Please pack your personal items in the boxes provided and label them (3) _____ your name and department.\n\nWe understand that this may cause some inconvenience. Thank you for your (4) _____.\n\nKaren Mills",
              },
              options: ["with", "by", "for", "from"],
              explain: "Cụm cố định “label something with + thông tin” = dán nhãn ghi tên. by, for, from không đi với label theo nghĩa này.",
            },
            {
              text: "Question 4",
              passage: {
                title: "E-mail: Office renovation",
                content:
                  "To: All Staff\nFrom: Karen Mills, Office Manager\nSubject: Office renovation\n\nDear all,\n\nStarting on Monday, June 3, the second floor of our building will be (1) _____. New carpets will be installed, and all the walls will be painted. The work is expected to take about two weeks. (2) _____.\n\nDuring this time, employees on the second floor will work in the large meeting room on the fourth floor. Please pack your personal items in the boxes provided and label them (3) _____ your name and department.\n\nWe understand that this may cause some inconvenience. Thank you for your (4) _____.\n\nKaren Mills",
              },
              options: ["patience", "patient", "patiently", "patients"],
              explain: "Sau “your” cần danh từ; “Thank you for your patience” = cảm ơn sự kiên nhẫn. patients cũng là danh từ nhưng nghĩa là bệnh nhân — bẫy gần âm; patient (adj) và patiently (adv) sai từ loại.",
            },
            {
              text: "Question 1",
              passage: {
                title: "Notice: New library hours",
                content:
                  "Greenville Public Library is pleased to announce new opening hours. (1) _____ July 1, the library will open at 8:00 a.m. instead of 9:00 a.m. on weekdays. This change was made in response to requests from local workers who want to visit the library (2) _____ their jobs.\n\nIn addition, the library will offer free computer classes every Saturday morning. The classes are designed for adults who want to improve their basic computer skills. (3) _____.\n\nSpace is limited, so please register at the front desk (4) _____ three days before the class you wish to attend.",
              },
              options: ["Beginning", "Begin", "Began", "Beginner"],
              explain: "“Beginning + mốc thời gian” = bắt đầu từ ngày… đứng đầu câu. Begin và Began là động từ chia, không đứng đầu câu như vậy; Beginner là danh từ chỉ người mới học.",
            },
            {
              text: "Question 2",
              passage: {
                title: "Notice: New library hours",
                content:
                  "Greenville Public Library is pleased to announce new opening hours. (1) _____ July 1, the library will open at 8:00 a.m. instead of 9:00 a.m. on weekdays. This change was made in response to requests from local workers who want to visit the library (2) _____ their jobs.\n\nIn addition, the library will offer free computer classes every Saturday morning. The classes are designed for adults who want to improve their basic computer skills. (3) _____.\n\nSpace is limited, so please register at the front desk (4) _____ three days before the class you wish to attend.",
              },
              options: ["before going to", "after go to", "while", "despite"],
              explain: "Thư viện mở sớm hơn để người đi làm ghé trước giờ làm → before going to (before + V-ing). “after go to” sai ngữ pháp; while cần mệnh đề; despite mang nghĩa trái ngược, không hợp.",
            },
            {
              text: "Question 3",
              passage: {
                title: "Notice: New library hours",
                content:
                  "Greenville Public Library is pleased to announce new opening hours. (1) _____ July 1, the library will open at 8:00 a.m. instead of 9:00 a.m. on weekdays. This change was made in response to requests from local workers who want to visit the library (2) _____ their jobs.\n\nIn addition, the library will offer free computer classes every Saturday morning. The classes are designed for adults who want to improve their basic computer skills. (3) _____.\n\nSpace is limited, so please register at the front desk (4) _____ three days before the class you wish to attend.",
              },
              options: ["No previous experience is required.", "The library was built in 1965.", "Computers are very expensive to repair.", "Children's books are on the first floor."],
              explain: "Câu trước nói lớp dành cho người lớn muốn cải thiện kỹ năng máy tính cơ bản → “không cần kinh nghiệm trước” nối ý tự nhiên. Các câu khác nói về lịch sử thư viện, chi phí sửa máy, sách thiếu nhi — lạc chủ đề lớp học.",
            },
            {
              text: "Question 4",
              passage: {
                title: "Notice: New library hours",
                content:
                  "Greenville Public Library is pleased to announce new opening hours. (1) _____ July 1, the library will open at 8:00 a.m. instead of 9:00 a.m. on weekdays. This change was made in response to requests from local workers who want to visit the library (2) _____ their jobs.\n\nIn addition, the library will offer free computer classes every Saturday morning. The classes are designed for adults who want to improve their basic computer skills. (3) _____.\n\nSpace is limited, so please register at the front desk (4) _____ three days before the class you wish to attend.",
              },
              options: ["at least", "at last", "at once", "at all"],
              explain: "“at least three days before” = ít nhất ba ngày trước buổi học, hợp với ý chỗ có hạn. at last (cuối cùng), at once (ngay lập tức), at all (chút nào) không hợp nghĩa.",
            },
          ],
        },
        {
          title: "Kiểm tra chương 5 – Part 5–6",
          type: "QUIZ",
          skill: "GRAMMAR",
          durationMin: 15,
          summary: "Kiểm tra từ loại, động từ, giới từ – liên từ, so sánh và một đoạn văn Part 6 có câu chèn.",
          prompt: P5_PROMPT,
          itemType: "grammar-gap",
          items: [
            {
              text: "The hotel offers a free shuttle bus to the airport for all _____ guests.",
              options: ["registered", "register", "registration", "registers"],
              explain: "Giữa “all” và danh từ “guests” cần tính từ; phân từ registered (đã đăng ký) đóng vai trò tính từ. register/registers là động từ, registration là danh từ.",
            },
            {
              text: "Ms. Patel asked her assistant to _____ the meeting to Thursday morning.",
              options: ["move", "moving", "moved", "moves"],
              explain: "Cấu trúc “ask somebody to + V nguyên mẫu” → move. Các dạng V-ing, V3, V-s không đứng sau to trong cấu trúc này.",
            },
            {
              text: "The new printer is _____ faster than the old one.",
              options: ["much", "very", "more", "most"],
              explain: "Trước so sánh hơn (faster than) dùng much để nhấn mạnh. very không bổ nghĩa cho so sánh hơn; more và most thừa vì faster đã là dạng so sánh.",
            },
            {
              text: "All applications must be submitted _____ May 31 at the latest.",
              options: ["by", "until", "within", "since"],
              explain: "Hạn chót “chậm nhất là ngày 31/5” dùng by. until chỉ hành động kéo dài đến mốc đó; within cần một khoảng thời gian; since dùng với thì hoàn thành.",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 1",
              passage: {
                title: "Memo: North parking lot",
                content:
                  "To: All employees\nFrom: Facilities Department\nDate: March 10\n\nPlease note that the north parking lot will be closed (1) _____ March 17 to March 21 while the surface is repaired. During this period, employees may park in the visitor lot behind the main building. (2) _____.\n\nEmployees who usually ride bicycles to work can still use the bicycle racks near the north entrance, as they will not be (3) _____ by the repairs.\n\nIf you have any questions, please contact Tim Hall at extension 4127. We apologize for any (4) _____ this may cause.",
              },
              options: ["from", "between", "since", "until"],
              explain: "Cặp cố định “from … to …” chỉ khoảng thời gian. between đi với and; since và until không đi với to trong cấu trúc này.",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 2",
              passage: {
                title: "Memo: North parking lot",
                content:
                  "To: All employees\nFrom: Facilities Department\nDate: March 10\n\nPlease note that the north parking lot will be closed (1) _____ March 17 to March 21 while the surface is repaired. During this period, employees may park in the visitor lot behind the main building. (2) _____.\n\nEmployees who usually ride bicycles to work can still use the bicycle racks near the north entrance, as they will not be (3) _____ by the repairs.\n\nIf you have any questions, please contact Tim Hall at extension 4127. We apologize for any (4) _____ this may cause.",
              },
              options: ["Please leave the spaces closest to the entrance for visitors.", "The repairs were finished last week.", "Our company was founded in 1998.", "The cafeteria will serve a new menu next month."],
              explain: "Câu trước cho nhân viên đỗ ở bãi khách → nhắc chừa chỗ gần lối vào cho khách là hợp lý. “repairs were finished last week” mâu thuẫn (việc sửa diễn ra 17–21/3); hai câu còn lại lạc chủ đề.",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 3",
              passage: {
                title: "Memo: North parking lot",
                content:
                  "To: All employees\nFrom: Facilities Department\nDate: March 10\n\nPlease note that the north parking lot will be closed (1) _____ March 17 to March 21 while the surface is repaired. During this period, employees may park in the visitor lot behind the main building. (2) _____.\n\nEmployees who usually ride bicycles to work can still use the bicycle racks near the north entrance, as they will not be (3) _____ by the repairs.\n\nIf you have any questions, please contact Tim Hall at extension 4127. We apologize for any (4) _____ this may cause.",
              },
              options: ["affected", "affecting", "affect", "affection"],
              explain: "“will not be + V3 + by…” là bị động: giá xe đạp không bị ảnh hưởng bởi việc sửa → affected. affecting là chủ động, affect không đứng sau be, affection là danh từ (tình cảm).",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 4",
              passage: {
                title: "Memo: North parking lot",
                content:
                  "To: All employees\nFrom: Facilities Department\nDate: March 10\n\nPlease note that the north parking lot will be closed (1) _____ March 17 to March 21 while the surface is repaired. During this period, employees may park in the visitor lot behind the main building. (2) _____.\n\nEmployees who usually ride bicycles to work can still use the bicycle racks near the north entrance, as they will not be (3) _____ by the repairs.\n\nIf you have any questions, please contact Tim Hall at extension 4127. We apologize for any (4) _____ this may cause.",
              },
              options: ["inconvenience", "inconvenient", "inconveniently", "convenient"],
              explain: "Sau “any” cần danh từ: “We apologize for any inconvenience” = xin lỗi vì mọi sự bất tiện. Ba phương án còn lại là tính từ hoặc trạng từ.",
            },
          ],
          bank: [{ source: "P5", tags: ["toeic-p5", "vocab-toeic"], count: 2 }],
        },
      ],
    },
    // ================= CHƯƠNG 6 =================
    {
      title: "Part 7 – Đọc hiểu",
      lessons: [
        {
          title: "Part 7: E-mail và thư – tìm mục đích và thông tin chi tiết",
          type: "READING",
          skill: "READING",
          durationMin: 20,
          summary:
            "E-mail là dạng văn bản gặp nhiều nhất ở Part 7. Học cách đọc phần đầu thư (người gửi, người nhận, tiêu đề) để trả lời câu hỏi mục đích, rồi dò từ khoá trong câu hỏi để tìm chi tiết.",
          contentMd:
            "## Đọc e-mail trong Part 7\n\n- **Phần đầu thư** (From, To, Subject, Date) cho biết ai viết cho ai và về việc gì.\n- **Đoạn đầu** thường chứa mục đích: *We are writing to…*, *Thank you for…*, *I would like to…*\n- **Đoạn cuối** thường chứa yêu cầu: *Please…*, *If you would like…*",
          knowledge: `# Kỹ năng
Đọc câu hỏi trước, đoạn văn sau | Đọc nhanh tất cả câu hỏi của đoạn, gạch từ khoá (tên riêng, ngày, số), sau đó mới đọc văn bản | Biết cần tìm gì giúp đọc nhanh hơn và không phải đọc lại | When will the bookshelf arrive? → dò “bookshelf” và ngày
Câu hỏi mục đích ở đoạn đầu | Why was the e-mail sent? / What is the purpose…? → đọc Subject và 2–3 câu đầu | Các cụm báo mục đích: We are writing to…, I'd like to invite you…, This is to confirm… | We are writing to let you know that one item is out of stock.
Dò từ khoá và chú ý paraphrase | Tìm từ khoá của câu hỏi trong đoạn văn, đọc kỹ câu chứa từ đó; đáp án thường diễn đạt lại bằng từ khác | Không chọn phương án chỉ vì có từ giống đoạn văn | reply to this e-mail → respond by e-mail
Câu hỏi suy luận | What is indicated / suggested about…? → kiểm tra từng phương án với đoạn văn, loại phương án sai chi tiết | Mất thời gian hơn, nên làm sau các câu chi tiết | we can arrange another time → the time can be changed
# Mẫu câu
Báo vấn đề | We are writing to let you know that… / Unfortunately, … | Thường là đáp án câu hỏi mục đích | Unfortunately, the item is out of stock.
Đưa lựa chọn | If you would like to…, … / If you would prefer…, please… | Câu hỏi “What should … do if…?” | If you would prefer to cancel, please reply.
# Từ vựng
refund | /rɪˈfʌnd/ | v | hoàn tiền | We will refund the full amount.
ship | /ʃɪp/ | v | gửi hàng | Your order was shipped this morning.
position | /pəˈzɪʃən/ | n | vị trí công việc | She applied for the manager position.
reference | /ˈrefərəns/ | n | người giới thiệu, thư giới thiệu | Please provide two references.
convenient | /kənˈviːniənt/ | adj | thuận tiện | Is ten o'clock convenient for you?
arrange | /əˈreɪndʒ/ | v | sắp xếp | We can arrange another meeting.`,
          prompt: P7_PROMPT,
          itemType: "reading",
          items: [
            {
              passage: R7_1A,
              text: "Why was the e-mail sent?",
              options: ["To explain a problem with an order", "To advertise some new products", "To confirm a change of address", "To request a late payment"],
              explain: "Đoạn đầu: “one item in your order … is currently out of stock” → thông báo vấn đề với đơn hàng. Không có quảng cáo, đổi địa chỉ hay đòi thanh toán.",
            },
            {
              passage: R7_1A,
              text: "When will the bookshelf most likely arrive?",
              options: ["By April 11", "On April 8", "On April 20", "Within five business days"],
              explain: "Giá sách và gối “were shipped this morning and should arrive by April 11”. 8/4 là ngày gửi e-mail; 20/4 là ngày đèn về kho; 5 ngày làm việc là thời gian hoàn tiền.",
            },
            {
              passage: R7_1A,
              text: "What should Ms. Bennett do if she wants a refund for the lamp?",
              options: ["Reply to the e-mail", "Call the customer service center", "Return the bookshelf", "Visit a HomePlus store"],
              explain: "“If you would prefer to cancel this item, please reply to this e-mail, and we will refund…”. Các cách khác không được nhắc.",
            },
            {
              passage: R7_1B,
              text: "What position did Mr. Park apply for?",
              options: ["Front desk assistant", "Human resources manager", "Hotel housekeeper", "Customer service trainer"],
              explain: "“applying for the position of front desk assistant”. Human Resources là phòng của người viết; customer service là kinh nghiệm của Mr. Park.",
            },
            {
              passage: R7_1B,
              text: "What is Mr. Park asked to bring to the interview?",
              options: ["A list of references", "A photo ID", "A letter from his manager", "His university diploma"],
              explain: "“Please bring a copy of your resume and a list of two references”. Các giấy tờ khác không được yêu cầu.",
            },
            {
              passage: R7_1B,
              text: "What is indicated about the interview?",
              options: ["Its time can be changed if necessary.", "It will last about two hours.", "It will be held on Monday.", "It will take place at a different hotel."],
              explain: "“If it is not [convenient], we can arrange another time later that week” → có thể đổi giờ. Phỏng vấn kéo dài 45 phút, vào thứ Năm (thứ Hai là hạn trả lời), tại văn phòng chính của khách sạn.",
            },
          ],
        },
        {
          title: "Part 7: Thông báo, quảng cáo và câu hỏi NOT / True",
          type: "READING",
          skill: "READING",
          durationMin: 20,
          summary:
            "Thông báo và quảng cáo có nhiều chi tiết ngắn: giờ mở cửa, ưu đãi, điều kiện. Học cách làm câu hỏi NOT mentioned và What is true bằng cách đối chiếu từng phương án và đánh dấu loại trừ.",
          knowledge: `# Kỹ năng
Câu hỏi NOT | What is NOT mentioned / NOT true…? → 3 phương án có trong bài, 1 phương án không có hoặc sai | Đối chiếu từng phương án, tìm thấy trong bài thì gạch đi; phương án còn lại là đáp án | Earlier hours (có) – free pool (có) – yoga class (có) – discount (không) → chọn discount
Câu hỏi True / indicated | What is true about…? → chỉ 1 phương án khớp đoạn văn | Cẩn thận phương án đúng một nửa: đúng chủ đề nhưng sai số, sai ngày | It is closed on Saturdays → sai vì mở Monday to Saturday
Đọc quảng cáo theo khối | Quảng cáo thường có: sản phẩm/dịch vụ → ưu điểm → ưu đãi có điều kiện → địa chỉ, giờ mở cửa | Mỗi khối thường ứng với một câu hỏi | To celebrate our opening, we are offering 20% off…
Chú ý điều kiện đi kèm ưu đãi | Ưu đãi thường kèm điều kiện: for orders placed before…, for new customers who…, over $… | Câu hỏi “How can customers get…?” lấy đáp án từ điều kiện | same-day printing for orders placed before noon
# Mẫu câu
Ưu đãi | … % off … until … / … at no additional charge | Câu hỏi về khuyến mãi | The pool is open at no additional charge.
Giới hạn số lượng | Each class is limited to … / Space is limited, so… | Thường đi kèm yêu cầu đăng ký trước | Space is limited, so please register early.
# Từ vựng
in advance | /ɪn ədˈvæns/ | adv | trước (thời hạn) | Please book in advance.
additional | /əˈdɪʃənəl/ | adj | thêm, bổ sung | There is no additional fee.
in a hurry | /ɪn ə ˈhɜːri/ | adv | gấp, vội | I need these copies in a hurry.
newsletter | /ˈnuːzletər/ | n | bản tin | Sign up for our monthly newsletter.
celebrate | /ˈselɪbreɪt/ | v | kỷ niệm, ăn mừng | We're celebrating our tenth year.
locker | /ˈlɑːkər/ | n | tủ có khoá | Leave your bag in a locker.`,
          prompt: P7_PROMPT,
          itemType: "reading",
          items: [
            {
              passage: R7_2A,
              text: "What is the purpose of the notice?",
              options: ["To announce summer changes at a fitness center", "To advertise a newly built swimming pool", "To ask members to renew their memberships", "To introduce a new yoga instructor"],
              explain: "Thông báo mùa hè gồm giờ mở cửa sớm hơn, hồ bơi miễn phí và lớp yoga mới. Hồ bơi đã có sẵn (không phải mới xây); không nhắc gia hạn thẻ hay giáo viên mới.",
            },
            {
              passage: R7_2A,
              text: "What is NOT mentioned in the notice?",
              options: ["A discount on membership fees", "Earlier opening hours on weekdays", "Free use of the outdoor pool", "A new class for beginners"],
              explain: "Giờ mở sớm, hồ bơi không thu thêm phí và lớp yoga cho người mới đều có trong bài. Giảm phí hội viên không được nhắc.",
            },
            {
              passage: R7_2A,
              text: "What should members do to join the yoga class?",
              options: ["Sign up at the front desk", "Call the yoga instructor", "Bring their own towels", "Pay an extra fee online"],
              explain: "“please sign up at the front desk in advance”. Khăn có sẵn ở quầy (hội viên chỉ cần mang khoá); không có phí thêm.",
            },
            {
              passage: R7_2B,
              text: "What is being advertised?",
              options: ["A printing business", "A graphic design school", "A business card holder", "A delivery service"],
              explain: "QuickPrint Express in danh thiếp, áp phích, tờ gấp → dịch vụ in ấn. Danh thiếp là sản phẩm in, không phải hộp đựng danh thiếp.",
            },
            {
              passage: R7_2B,
              text: "How can customers get same-day printing?",
              options: ["By placing an order before noon", "By signing up for the newsletter", "By visiting the shop on Saturday", "By paying an extra fee"],
              explain: "“same-day printing for orders placed before noon”. Đăng ký bản tin để nhận 100 danh thiếp miễn phí — ưu đãi khác.",
            },
            {
              passage: R7_2B,
              text: "What is true about QuickPrint Express?",
              options: ["It opened recently.", "It is closed on Saturdays.", "It offers free delivery.", "It only accepts online orders."],
              explain: "Tiêu đề “Now Open” và “To celebrate our opening” → mới khai trương. Cửa hàng mở thứ Hai đến thứ Bảy; không nhắc giao hàng miễn phí; nhận cả khách đến tiệm lẫn tải file online.",
            },
          ],
        },
        {
          title: "Part 7: Chuỗi tin nhắn, trang web – ý định người viết và từ đồng nghĩa",
          type: "READING",
          skill: "READING",
          durationMin: 20,
          summary:
            "Chuỗi tin nhắn có câu hỏi ý định (At 9:16, what does … mean when she writes…). Trang web, tờ thông tin có câu hỏi từ gần nghĩa nhất. Luyện đọc tin nhắn ngay trước câu trích và thay từ vào câu để kiểm tra.",
          knowledge: `# Kỹ năng
Câu hỏi ý định trong tin nhắn | Đọc tin nhắn ngay trước câu được trích, vì câu trích là phản hồi cho tin nhắn đó | Câu ngắn như Got it, Sure thing, That works có nghĩa tuỳ ngữ cảnh | They're in the attachment. – Got it. → đã tìm thấy file
Theo dõi người viết và thời gian | Tin nhắn có tên người và giờ gửi; câu hỏi thường nhắc giờ để định vị | Gạch tên và giờ trong câu hỏi trước khi đọc | At 9:16 A.M. → tìm dòng Amy Tran (9:16 A.M.)
Câu hỏi từ đồng nghĩa | The word “…” in paragraph …, line … is closest in meaning to → không chọn nghĩa phổ biến nhất mà chọn nghĩa hợp câu | Thay từng phương án vào câu gốc, phương án nào giữ nguyên nghĩa câu thì chọn | cover the vegetable beds → protect (che phủ để bảo vệ), không phải include
# Mẫu câu
Báo đến muộn | I'm stuck in traffic. / I don't think I'll make it to… | Câu hỏi “Why did … write…?” | I'm running late, I won't make it to the meeting.
Xác nhận đã nhận | Got it. / I've got it. / Received, thanks. | Thường đáp lại tin nhắn gửi file hoặc thông tin | I sent you the file. – Got it.
# Từ vựng
stuck in traffic | /stʌk ɪn ˈtræfɪk/ | adj | kẹt xe | Sorry, I'm stuck in traffic.
make it | /meɪk ɪt/ | v | đến kịp | I can't make it to the meeting.
attachment | /əˈtætʃmənt/ | n | tệp đính kèm | Please open the attachment.
figures | /ˈfɪɡjərz/ | n | số liệu | The sales figures look good.
volunteer | /ˌvɑːlənˈtɪr/ | n | tình nguyện viên | We need ten volunteers.
provide | /prəˈvaɪd/ | v | cung cấp | Tools will be provided.`,
          prompt: P7_PROMPT,
          itemType: "reading",
          items: [
            {
              passage: R7_3A,
              text: "Why did Mr. Morris write to Ms. Tran?",
              options: ["To tell her he will be late for a meeting", "To ask her to cancel a meeting", "To ask for directions to an office", "To say that he caused an accident"],
              explain: "“I'm stuck in traffic… I don't think I'll make it to the 9:30 meeting” → báo đến muộn. Anh ấy kẹt xe vì có tai nạn, không phải gây tai nạn; không yêu cầu huỷ họp.",
            },
            {
              passage: R7_3A,
              text: "At 9:16 A.M., what does Ms. Tran most likely mean when she writes, \"Got it\"?",
              options: ["She has found the file.", "She agrees to cancel the meeting.", "She has received a phone call.", "She knows where the accident is."],
              explain: "Tin nhắn ngay trước: slide nằm trong tệp đính kèm “Lane_Proposal” → “Got it” = đã thấy file. Sau đó cô ấy nói sẽ bắt đầu trình bày, nên không huỷ họp.",
            },
            {
              passage: R7_3A,
              text: "What will Mr. Morris discuss at the meeting?",
              options: ["The budget", "The sales figures", "The traffic on Route 5", "A new food product"],
              explain: "“I should be there by 10:00 to talk about the budget”. Số liệu bán hàng là phần Ms. Tran trình bày.",
            },
            {
              passage: R7_3B,
              text: "What is the purpose of the volunteer day?",
              options: ["To prepare a garden for winter", "To sell fresh vegetables", "To teach basic gardening skills", "To build a new community center"],
              explain: "“help prepare the garden for winter”. Sửa hàng rào là một phần công việc; không có bán rau hay dạy làm vườn (không cần kinh nghiệm).",
            },
            {
              passage: R7_3B,
              text: "The word \"cover\" in paragraph 1, line 2, is closest in meaning to",
              options: ["protect", "report", "pay for", "include"],
              explain: "“cover the vegetable beds” trước mùa đông = che phủ luống rau để bảo vệ → protect. report (đưa tin), pay for (chi trả), include (bao gồm) là các nghĩa khác của cover nhưng không hợp câu.",
            },
            {
              passage: R7_3B,
              text: "What are volunteers asked to do?",
              options: ["Wear old clothes", "Bring their own gloves", "Arrive before 9:00 a.m.", "Prepare lunch for the group"],
              explain: "“please wear old clothes and comfortable shoes”. Găng tay được cung cấp; bữa trưa do ban tổ chức phục vụ.",
            },
          ],
        },
        {
          title: "Part 7: Đoạn kép và đoạn ba – liên kết thông tin giữa các văn bản",
          type: "READING",
          skill: "READING",
          durationMin: 22,
          summary:
            "Đoạn kép, đoạn ba có câu hỏi buộc kết hợp hai văn bản, ví dụ e-mail nêu yêu cầu và lịch trình chứa thông tin. Học cách xác định câu hỏi nào cần một văn bản, câu nào cần nối hai văn bản.",
          knowledge: `# Kỹ năng
Xác định văn bản cần đọc | Câu hỏi có tên người viết e-mail → đọc e-mail; câu hỏi có giờ, giá → xem bảng, lịch | Câu hỏi suy luận thường cần cả hai văn bản | What time will the trip leave? → biết chuyến nào (e-mail) rồi tra giờ (lịch)
Nối thông tin hai bước | Bước 1: lấy điều kiện từ văn bản A (ngày rảnh, sở thích, số người); bước 2: dò văn bản B để tìm mục khớp | Ghi chú nhanh điều kiện ra nháp: Wed/Sat + water + 6 người | Wed + lakes → Mountain Lakes, 7:30 a.m.
Đọc chú thích nhỏ dưới bảng | Dòng chú thích (except…, Groups of five or more…) thường chứa đáp án câu suy luận | Đừng bỏ qua chữ nhỏ sau bảng | 6 người → được giảm 10%
Phân bổ thời gian | Mỗi đoạn kép khoảng 5 câu, dành tối đa 5–6 phút | Làm câu chi tiết trước, câu nối hai văn bản sau | Câu 1–2 thường chỉ cần văn bản đầu
# Mẫu câu
Nêu yêu cầu đặt chỗ | I would like to book… / There will be … of us. / We are free only on… | Chứa điều kiện để đối chiếu với lịch | There will be six of us.
Điều kiện giảm giá | Groups of … or more receive … off. | Câu hỏi suy luận về giá | Groups of ten or more receive 15% off.
# Từ vựng
day trip | /deɪ trɪp/ | n | chuyến đi trong ngày | We took a day trip to the coast.
depart | /dɪˈpɑːrt/ | v | khởi hành | The bus departs at 7:30.
except | /ɪkˈsept/ | prep | ngoại trừ | All tours include lunch except one.
tasting | /ˈteɪstɪŋ/ | n | buổi nếm thử | The tour includes a cheese tasting.
available | /əˈveɪləbəl/ | adj | còn trống, có sẵn | Are there any seats available?
booking | /ˈbʊkɪŋ/ | n | việc đặt chỗ | I'd like to make a booking.`,
          prompt: P7_PROMPT,
          itemType: "reading",
          items: [
            {
              passage: R7_4A,
              text: "Which trip does Ms. Gomez most likely want to take?",
              options: ["Mountain Lakes", "Coastal Lighthouses", "Wine Country", "City Food Walk"],
              explain: "Cô ấy chỉ rảnh thứ Tư và thứ Bảy, con thích gần nước và nhắc “the trip to the lakes” → Mountain Lakes (thứ Tư). Coastal Lighthouses gần nước nhưng vào thứ Hai; City Food Walk thứ Bảy nhưng không liên quan đến nước.",
            },
            {
              passage: R7_4A,
              text: "What time does the trip Ms. Gomez wants depart?",
              options: ["At 7:30 a.m.", "At 8:00 a.m.", "At 9:00 a.m.", "At 11:00 a.m."],
              explain: "Cần nối hai văn bản: chuyến cô ấy muốn là Mountain Lakes (e-mail), theo lịch khởi hành 7:30 a.m. Các giờ còn lại thuộc chuyến khác.",
            },
            {
              passage: R7_4A,
              text: "What is suggested about Ms. Gomez's group?",
              options: ["It will receive a discount.", "It will need to bring its own lunch.", "It has visited Portland many times.", "It will travel on a Monday."],
              explain: "Nhóm có 6 người, lịch ghi “Groups of five or more receive 10% off” → được giảm giá. Chuyến Mountain Lakes đã gồm bữa trưa; e-mail nói đây là chuyến thăm sắp tới, không nói đã đến nhiều lần; nhóm đi thứ Tư.",
            },
          ],
          bank: [{ source: "P7", passages: 1, kind: "business" }],
        },
        {
          title: "Kiểm tra chương 6 – Part 7",
          type: "QUIZ",
          skill: "READING",
          durationMin: 20,
          summary: "Kiểm tra đọc hiểu Part 7: bài báo ngắn, e-mail có câu hỏi từ đồng nghĩa và một đoạn văn TOEIC nhiều văn bản.",
          prompt: P7_PROMPT,
          itemType: "reading",
          items: [
            {
              passage: R7_QA,
              text: "What is the article mainly about?",
              options: ["A bakery opening a new shop", "A new café menu", "A baking competition", "A change in bakery ownership"],
              explain: "Tiêu đề và câu đầu: Ellison Bakery “will open a second location on Harbor Road”. Quán café chỉ là một phần của cửa hàng mới; chủ tiệm không đổi.",
            },
            {
              passage: R7_QA,
              text: "What is mentioned about the Pine Street shop?",
              options: ["It often has long lines on weekends.", "It will close next month.", "It has a café with thirty seats.", "It opened two years ago."],
              explain: "“customers often wait in line for twenty minutes on weekends”. Café 30 chỗ thuộc cửa hàng mới; tiệm Pine Street mở 12 năm trước và không đóng cửa.",
            },
            {
              passage: R7_QA,
              text: "How can people apply for a job at the bakery?",
              options: ["By visiting the Pine Street shop", "By calling Mr. Ellison", "By going to Harbor Road on May 20", "By mailing a letter"],
              explain: "“Interested applicants can apply in person at the Pine Street shop or online”. 20/5 là ngày khai trương cửa hàng Harbor Road.",
            },
            {
              passage: R7_QB,
              text: "What is the purpose of the e-mail?",
              options: ["To confirm a room reservation", "To invite Brian to a training session", "To order sandwiches for a meeting", "To announce the purchase of a projector"],
              explain: "“I'm writing to confirm that the Rosewood Room has been reserved” → xác nhận đặt phòng. Buổi tập huấn là của nhóm Brian; bánh mì kẹp không đặt được.",
            },
            {
              passage: R7_QB,
              text: "What will be served at 2:30 p.m.?",
              options: ["Hot drinks", "Sandwiches", "A full lunch", "Snacks from Daisy's Deli"],
              explain: "“coffee and tea will be served at 2:30 p.m.” → đồ uống nóng. Bánh mì kẹp không cung cấp được; đồ ăn nhẹ từ Daisy's Deli chỉ là gợi ý nếu Brian tự đặt.",
            },
            {
              passage: R7_QB,
              text: "The word \"cleared\" in paragraph 3, line 1, is closest in meaning to",
              options: ["emptied", "explained", "approved", "brightened"],
              explain: "“the room must be cleared by 4:15 p.m.” vì nhóm khác dùng phòng buổi tối → phòng phải được trả lại, không còn người và đồ → emptied. explained, approved, brightened là các nghĩa không hợp câu.",
            },
            {
              passage: R7_QB,
              text: "What is indicated about the Rosewood Room?",
              options: ["Another group will use it in the evening.", "It can hold more than 30 people.", "It is located on the first floor.", "It does not have a projector."],
              explain: "“another group has booked it for the evening”. Phòng chứa tối đa 20 người, có máy chiếu; tầng 1 là vị trí của Daisy's Deli.",
            },
          ],
          bank: [{ source: "P7", passages: 1, kind: "business" }],
        },
        {
          title: "Bài kiểm tra cuối khoá",
          type: "CHECKPOINT",
          skill: "READING",
          durationMin: 35,
          summary: "Bài kiểm tra tổng hợp đủ 7 Part theo định dạng TOEIC Nghe – Đọc, đánh giá mức sẵn sàng cho mục tiêu 550+.",
          passScorePct: 70,
          items: [
            {
              type: "vocab-context",
              prompt: P1_PROMPT,
              text: "Ảnh: Một người đàn ông đang cắt cỏ bằng máy cắt cỏ trước một ngôi nhà.",
              options: ["A man is mowing the lawn.", "A man is cutting some vegetables.", "A man is painting a house.", "Some grass is being watered."],
              explain: "“mowing the lawn” = cắt cỏ. “cutting” đi với vegetables là bẫy cùng động từ cắt; người đàn ông không sơn nhà và không có ai tưới cỏ.",
            },
            {
              type: "toeic-p2",
              prompt: P2_PROMPT,
              speak: "Where can I get a copy of the new schedule?",
              options: ["It's posted on the bulletin board.", "At three o'clock on Friday.", "Yes, I made a copy."],
              explain: "Where → nơi lấy lịch: được dán trên bảng tin. “At three o'clock” trả lời When; phương án Yes sai với câu Wh- và lặp copy.",
            },
            {
              type: "toeic-p2",
              prompt: P2_PROMPT,
              speak: "Why don't you take the afternoon off?",
              options: ["Thanks, I think I will.", "Because I was tired.", "The plane took off on time."],
              explain: "Why don't you là lời gợi ý → nhận lời “Thanks, I think I will”. Đáp án Because hiểu nhầm là hỏi lý do; “took off” lặp cụm take off với nghĩa máy bay cất cánh.",
            },
            {
              type: "listening",
              prompt: P3_PROMPT,
              speak: CP_3,
              text: "What event are the speakers discussing?",
              options: ["A job fair", "A car show", "A business conference", "An apartment sale"],
              explain: "Câu đầu: “the job fair at the convention center on Saturday”. Xe hơi và căn hộ chỉ là chi tiết phụ.",
            },
            {
              type: "listening",
              prompt: P3_PROMPT,
              speak: CP_3,
              text: "What problem does the man mention?",
              options: ["His car is being repaired.", "He has to work on Saturday.", "He has lost his resume.", "The event has been canceled."],
              explain: "“my car is being repaired. It won't be ready until Monday”. Anh ấy sẽ in thêm sơ yếu lý lịch, không phải bị mất.",
            },
            {
              type: "listening",
              prompt: P3_PROMPT,
              speak: CP_3,
              text: "What will the man do tonight?",
              options: ["Print some documents", "Pick up his car", "Call the convention center", "Go to the woman's apartment"],
              explain: "“I'll print some copies of my resume tonight”. Xe sửa xong thứ Hai; người phụ nữ sẽ đến đón anh ấy nên anh không cần đến căn hộ của cô.",
            },
            {
              type: "listening",
              prompt: P4_PROMPT,
              speak: CP_4,
              text: "Who most likely are the listeners?",
              options: ["New employees", "Factory visitors", "Team leaders", "Store customers"],
              explain: "“welcome to your first day at Norton Electronics”, sẽ nhận đồng phục và thẻ nhân viên → nhân viên mới. Team leaders là những người họ sẽ gặp.",
            },
            {
              type: "listening",
              prompt: P4_PROMPT,
              speak: CP_4,
              text: "What will the listeners do first?",
              options: ["Watch a video", "Eat lunch", "Meet their team leaders", "Visit the factory floor"],
              explain: "“This morning, you'll watch a short safety video and then get your uniforms…”. Ăn trưa, xuống xưởng và gặp trưởng nhóm diễn ra sau.",
            },
            {
              type: "listening",
              prompt: P4_PROMPT,
              speak: CP_4,
              text: "What does the speaker remind the listeners to do?",
              options: ["Wear safety glasses", "Bring their ID cards", "Arrive early tomorrow", "Turn off their phones"],
              explain: "“safety glasses must be worn at all times in the factory”. Thẻ nhân viên sẽ được phát, không phải mang theo.",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 1",
              passage: P6_CP,
              options: ["delivered", "delivering", "delivery", "deliver"],
              explain: "“will be + V3” là bị động: giấy sẽ được giao vào thứ Năm → delivered. delivering mang nghĩa chủ động, delivery là danh từ, deliver không đứng sau be.",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 2",
              passage: P6_CP,
              options: ["However", "Therefore", "For example", "In addition"],
              explain: "Câu trước báo tin tốt (giấy giao thứ Năm), câu sau báo mực chưa có → quan hệ đối lập → However. Therefore (vì vậy), For example (ví dụ), In addition (thêm vào đó) không hợp logic.",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 3",
              passage: P6_CP,
              options: ["fees", "costly", "pays", "receipts"],
              explain: "“be charged extra fees” = bị tính thêm phí. costly là tính từ, pays là động từ, receipts (hoá đơn) không đi với charged.",
            },
            {
              type: "toeic-p6",
              prompt: P6_PROMPT,
              text: "Question 4",
              passage: P6_CP,
              options: ["Please contact me if you have any questions.", "Your order was delivered last month.", "We have recently hired a new office manager.", "Our ink cartridges are sold in many colors."],
              explain: "Câu kết thư hợp lý là mời liên hệ nếu có thắc mắc. “delivered last month” mâu thuẫn với lịch giao sắp tới; tuyển quản lý mới và màu mực không liên quan.",
            },
          ],
          bank: [
            { source: "P5", tags: ["toeic-p5", "grammar-modal-verbs", "grammar-cau-truc-cau-so-sanh-comparison"], count: 2 },
            { source: "P7", passages: 1, kind: "business" },
          ],
        },
      ],
    },
  ],
};
