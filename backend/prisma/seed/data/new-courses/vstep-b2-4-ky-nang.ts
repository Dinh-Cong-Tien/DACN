/**
 * Khoá VSTEP B2 – Chuyên sâu 4 kỹ năng (bậc 4). Dữ liệu soạn tay — seed: prisma/seed/new-courses.ts
 */
import type { NcCourse, NcItem, NcSection } from './types';

const P_LISTEN = "Nghe thông báo / hội thoại / bài giảng và chọn đáp án đúng.";
const P_READ = "Đọc đoạn văn và chọn đáp án đúng.";
const P_WRITE = "Chọn phương án tốt nhất cho bài viết VSTEP B2.";
const P_SPEAK = "Chọn câu trả lời nói phù hợp, thuyết phục nhất.";
const P_GRAM = "Chọn đáp án đúng để hoàn thành câu.";
const P_VOCAB = "Chọn từ / cụm từ phù hợp nhất với ngữ cảnh.";

type Psg = { title?: string; content: string };
const L = (speak: string, text: string, options: string[], explain: string): NcItem => ({ type: "listening", prompt: P_LISTEN, speak, text, options, explain });
const R = (passage: Psg, text: string, options: string[], explain: string): NcItem => ({ type: "reading", prompt: P_READ, passage, text, options, explain });
const W = (text: string, options: string[], explain: string, passage?: Psg): NcItem => ({ type: "writing", prompt: P_WRITE, text, options, explain, ...(passage ? { passage } : {}) });
const S = (text: string, options: string[], explain: string, passage?: Psg): NcItem => ({ type: "speaking", prompt: P_SPEAK, text, options, explain, ...(passage ? { passage } : {}) });
const G = (text: string, options: string[], explain: string): NcItem => ({ type: "grammar-gap", prompt: P_GRAM, text, options, explain });
const V = (text: string, options: string[], explain: string): NcItem => ({ type: "vocab-context", prompt: P_VOCAB, text, options, explain });

// =====================================================================
// CHƯƠNG 1 — NGHE
// =====================================================================
const A_LIBRARY = `Attention, please. Because the heating system is being repaired, the main reading room on the second floor will be closed from Monday to Wednesday next week. Students needing quiet study space may use the seminar rooms on the ground floor, which will stay open until ten p.m. Reserved books can still be collected from the front desk.`;
const A_KEYNOTE = `Good morning, delegates. Please note a change to today's programme. Professor Lindqvist's keynote on climate migration, originally scheduled for nine thirty, has been moved to the afternoon session at two o'clock, as her flight was delayed. The panel discussion will now open the conference in the main hall. Lunch arrangements remain unchanged.`;
const A_TRANSPORT = `This is a message from City Transport. From the first of next month, single tickets will no longer be sold on board buses. Passengers are encouraged to buy tickets through the CityGo app or at any kiosk, where fares will be ten percent cheaper. Monthly pass holders will not be affected by this change.`;

const C_PLATFORM = `W: Have you heard that the school wants every teacher to set homework on the new online platform from next term?
M: I have. To be honest, I'm in two minds about it. It'll save me hours of marking, because the multiple-choice parts are graded automatically.
W: That's true, but I'm worried about students who don't have reliable internet at home. Last year, a few of mine could only get online at the library.
M: Fair point. Maybe we could keep a paper option for those students, at least for the first semester.
W: That sounds sensible. I'd also like some training before we start. The demo session lasted only twenty minutes, and I still don't know how to set up writing tasks.
M: Why don't we email the IT coordinator together and ask for a proper workshop?
W: Good idea. I'll draft the message tonight.`;
const C_THESIS = `M: So, have you settled on a topic for your thesis yet?
W: Almost. I was going to research social media use among teenagers, but my supervisor said it's been done to death.
M: She's got a point. There must be hundreds of studies on that.
W: Exactly. So now I'm leaning towards something narrower: how rural primary teachers use mobile phones to communicate with parents.
M: That's much more original. But won't it be hard to collect data? Those schools are quite far from the city.
W: That's my main worry. Still, my aunt works for the provincial education office, so she could put me in touch with a few head teachers.
M: That would make a huge difference. Just make sure you get ethical approval before contacting anyone.
W: Of course. I'm submitting the form on Friday.`;

const T_HEAT = `Lecturer: Today I'd like to look at a phenomenon called the urban heat island. Put simply, cities tend to be several degrees warmer than the surrounding countryside, especially at night. There are three main causes. First, materials such as concrete and asphalt absorb heat during the day and release it slowly after sunset. Second, cities have far fewer trees, so there is less shade and less cooling from evaporation. Third, cars, air conditioners and factories all produce waste heat. Now, why does this matter? Higher night-time temperatures increase energy demand and can be dangerous for elderly people during heatwaves. The good news is that solutions are relatively simple. Some cities have painted roofs white to reflect sunlight, while others have planted thousands of street trees. In our next session, we'll examine whether these measures are actually cost-effective.`;
const T_SPACING = `Lecturer: Good afternoon. Many students believe that the best way to prepare for an exam is to study intensively the night before. Research, however, suggests otherwise. In a well-known series of experiments, learners who spread their study over several short sessions remembered significantly more a month later than those who studied for the same total time in one block. This is known as the spacing effect. Why does it work? One explanation is that each time we return to material we have partly forgotten, the brain has to work harder to retrieve it, and this effort strengthens the memory. That said, spacing is not a magic solution. It requires planning, and students often feel they are learning less because the sessions seem harder. So the feeling of fluency during cramming can be misleading. My recommendation is simple: review new material after one day, then after a week, and again after a month.`;

const C_FOURDAY = `W: Our guest today is Daniel Moore, who runs a small software company that switched to a four-day week last year. Daniel, has it worked?
M: Broadly, yes. Productivity hasn't dropped at all, and staff turnover has fallen sharply. People simply don't want to leave.
W: Some critics say it only works for office jobs. What would you say to them?
M: I think they're partly right. In a hospital or a restaurant, you can't just close on Fridays. You'd need to hire extra staff, which costs money. So I wouldn't recommend it for every sector.
W: And what was the biggest challenge for you?
M: Meetings, honestly. We had to cut them down dramatically, otherwise there was no time left for real work. Now most meetings are limited to twenty-five minutes.
W: That's something many listeners will envy.`;
const T_TOURISM = `Lecturer: When we talk about tourism, we usually focus on the money it brings. And it's true that in many coastal towns, tourism provides more than half of all jobs. But I want to draw your attention to a less visible cost. In several popular destinations, the number of short-term holiday rentals has grown so quickly that local families can no longer afford to rent homes in the town centre. Schools close, shops start selling souvenirs instead of groceries, and the community gradually empties out. Ironically, the very authenticity that attracted visitors begins to disappear. Some cities have responded by limiting the number of nights a property can be rented to tourists each year. Whether such rules go far enough is, I think, still an open question, but doing nothing is clearly not an option.`;

const A_MUSEUM = `Visitors are reminded that the museum will close at four p.m. today instead of six, as the east wing is being prepared for tomorrow's opening of the new exhibition on Southeast Asian textiles. Tickets purchased for today can be used again free of charge at any time this week. We apologise for any inconvenience.`;
const A_EMAIL = `Attention all staff. The university's email system will be upgraded this Saturday between midnight and six a.m. During this period, you will not be able to send or receive messages. Any emails sent to you will be delivered once the upgrade is complete. If you experience problems after Saturday, please contact the IT help desk on extension 2045.`;
const C_GROUP = `M: Lan, can I have a word about our group presentation? Tuan still hasn't sent his section, and it's due on Thursday.
W: I know. I messaged him twice yesterday, but he hasn't replied. I'm starting to get annoyed, to be honest.
M: Me too. Should we just tell the lecturer?
W: I'd rather not go straight to her. It might look like we can't manage our own group. Maybe he's dealing with something personal.
M: You could be right. How about we call him this evening, and if we still hear nothing by tomorrow noon, we divide his part between us?
W: That's fair. And we should mention it in the peer evaluation form at the end, so the marks reflect who actually did the work.
M: Agreed. I'll call him after dinner.`;
const T_PLASTIC = `Lecturer: Most of us feel good when we drop a plastic bottle into a recycling bin. But how much plastic actually gets recycled? Globally, estimates suggest the figure is below ten percent. There are several reasons for this. Many types of plastic are mixed with other materials, which makes them extremely difficult to separate. In addition, recycled plastic is often more expensive to produce than new plastic, because oil prices are relatively low. And each time plastic is recycled, its quality declines, so it can only go through the process two or three times. I'm not saying recycling is pointless. However, it would be a mistake to see it as the main solution. Reducing the amount of plastic we use in the first place is far more effective.`;

const CH1: NcSection = {
  title: "Nghe – Bài giảng & hội thoại học thuật",
  lessons: [
    {
      title: "Nghe thông báo Part 1: bắt mục đích và thông tin bị thay đổi",
      type: "VIDEO",
      skill: "LISTENING",
      durationMin: 18,
      summary: "Part 1 gồm 8 thông báo ngắn, chỉ nghe một lần. Bài học hướng dẫn đọc trước câu hỏi, xác định mục đích ở câu mở đầu, nhận diện thông tin bị sửa (originally, has been moved, no longer) và nhận ra đáp án được diễn đạt lại.",
      knowledge: `# Kỹ năng
Đọc trước câu hỏi | Trong 5–10 giây trước khi nghe, gạch từ khoá câu hỏi (purpose, advised, change) và đoán loại thông tin cần nghe: lý do, thời gian, địa điểm | Part 1 chỉ nghe một lần nên phải biết trước mình đang chờ chi tiết nào | Q: What are students advised to do? → chờ cụm may use / should / are encouraged to
Bắt câu mở đầu để xác định mục đích | Mục đích thông báo thường nằm ở 1–2 câu đầu sau lời chào (Please note…, This is a message about…) | Câu hỏi purpose cần ý khái quát, không chọn một chi tiết nhỏ | Please note a change to today's programme → mục đích: thông báo thay đổi lịch
Cảnh giác thông tin bị sửa | Từ báo hiệu thay đổi: originally, has been moved, instead, no longer, will now | Phương án chứa thông tin cũ (trước khi đổi) là bẫy phổ biến nhất | originally at 9:30, moved to 2:00 → đáp án là 2:00
Nhận ra đáp án diễn đạt lại | Đáp án đúng hiếm khi lặp nguyên văn mà đổi sang từ đồng nghĩa (closed → temporary closure, flight delayed → arrived late) | Phương án lặp đúng từ trong bài nhưng sai ý thường là bẫy | the heating system is being repaired → maintenance work

# Từ vựng
postpone | /pəˈspəʊn/ | v | hoãn lại | The ceremony has been postponed until further notice.
relocate | /ˌriːləʊˈkeɪt/ | v | chuyển địa điểm | The workshop will be relocated to Room 204.
mandatory | /ˈmændətəri/ | adj | bắt buộc | Attendance at the safety briefing is mandatory.
venue | /ˈvenjuː/ | n | địa điểm tổ chức | The venue can accommodate 300 delegates.
delegate | /ˈdelɪɡət/ | n | đại biểu | All delegates should collect their badges at reception.
inconvenience | /ˌɪnkənˈviːniəns/ | n | sự bất tiện | We apologise for any inconvenience caused.

# Mẫu câu
Thông báo thay đổi | X has been moved / rescheduled to … | Nghe cụm này phải ghi cả thông tin cũ và mới | The meeting has been rescheduled to Friday.
Đưa lời khuyên | Passengers are encouraged / advised to … | Thường là đáp án của câu What are listeners advised to do? | Visitors are advised to arrive early.`,
      items: [
        L(A_LIBRARY, "What is the main purpose of the announcement?", ["To inform students about a temporary closure", "To announce new opening hours for the library", "To ask students to return reserved books", "To advertise seminar rooms for group events"], "Câu mở đầu nêu lý do (sửa hệ thống sưởi) và việc phòng đọc chính đóng cửa từ thứ Hai đến thứ Tư → thông báo đóng cửa tạm thời. Bẫy: “until ten p.m.” là giờ mở của phòng seminar, không phải giờ mở cửa mới của thư viện; sách đặt trước vẫn nhận bình thường chứ không phải trả lại."),
        L(A_LIBRARY, "What are students advised to do?", ["Use the rooms on the ground floor", "Study in the reading room until ten p.m.", "Collect their books before Monday", "Contact the front desk to book a room"], "“Students needing quiet study space may use the seminar rooms on the ground floor” → dùng phòng ở tầng trệt. Bẫy: phòng đọc chính đang đóng; quầy lễ tân chỉ để nhận sách đặt trước, không phải để đặt phòng."),
        L(A_KEYNOTE, "Why has the keynote been rescheduled?", ["The speaker's flight arrived late", "The main hall is unavailable", "The panel discussion ran over time", "The speaker is unwell"], "“as her flight was delayed” → chuyến bay của diễn giả đến muộn (diễn đạt lại delayed = arrived late). Hội trường chính vẫn dùng cho phiên thảo luận, nên phương án hội trường không dùng được là sai."),
        L(A_KEYNOTE, "What will open the conference this morning?", ["A panel discussion", "Professor Lindqvist's keynote", "A lunch reception", "A talk on climate migration"], "“The panel discussion will now open the conference” → phiên thảo luận mở màn. Bẫy: bài phát biểu chính về di cư khí hậu (climate migration) vốn lúc 9:30 nhưng đã dời sang 2 giờ chiều; “will now” báo hiệu thông tin mới."),
        L(A_TRANSPORT, "What change is being announced?", ["Single tickets will not be sold on buses", "Bus fares will rise by ten percent", "Monthly passes will be discontinued", "The CityGo app will stop working"], "“single tickets will no longer be sold on board buses” → không bán vé lượt trên xe nữa. Bẫy: “ten percent” là mức rẻ hơn khi mua qua app/ki-ốt, không phải tăng giá; vé tháng “will not be affected”."),
        L(A_TRANSPORT, "Who will NOT be affected by the change?", ["People who hold monthly passes", "Passengers who use the app", "Tourists who buy single tickets", "Drivers who sell tickets"], "Câu cuối: “Monthly pass holders will not be affected by this change.” Người mua vé lượt và tài xế (không còn bán vé) đều chịu ảnh hưởng trực tiếp."),
      ],
    },
    {
      title: "Hội thoại Part 2: ý kiến, thái độ và quyết định của người nói",
      type: "VIDEO",
      skill: "LISTENING",
      durationMin: 20,
      summary: "Part 2 là 3 hội thoại dài, câu hỏi tập trung vào quan điểm, thái độ và việc sẽ làm. Học cách ghi chú 2 cột theo người nói, nghe cụm đánh giá (in two minds, fair point) và bắt quyết định ở các lượt lời cuối.",
      knowledge: `# Kỹ năng
Nghe thái độ qua cụm đánh giá | Ghi lại tính từ / cụm biểu cảm: I'm in two minds, to be honest, fair point, I'm worried that | Câu hỏi attitude / opinion hỏi cảm nhận tổng thể, không hỏi một chi tiết | I'm in two minds about it → phân vân, thấy cả lợi và hại
Ghi chú hai cột theo người nói | Chia vở 2 cột W / M, mỗi cột ghi ý chính và quan điểm của từng người | Bẫy thường gán ý của người này cho người kia | W lo về internet; M đề xuất giữ bản giấy
Câu hỏi hành động tiếp theo | Đáp án thường nằm ở 2–3 lượt lời cuối: I'll…, Why don't we…, Let me… | Phân biệt người đề xuất với người thực hiện | M: Why don't we email…? W: I'll draft the message → người viết là W
Đồng ý có điều kiện | Fair point / You've got a point / That's true, but… báo hiệu đồng ý một phần | Không chọn phương án hoàn toàn đồng ý hoặc phản đối hoàn toàn | That's true, but I'm worried about… → đồng ý một phần

# Từ vựng
reluctant | /rɪˈlʌktənt/ | adj | miễn cưỡng | Some teachers are reluctant to change their methods.
sceptical | /ˈskeptɪkl/ | adj | hoài nghi | She remains sceptical about online exams.
supervisor | /ˈsuːpəvaɪzə(r)/ | n | người hướng dẫn (luận văn) | My supervisor approved the research proposal.
ethical approval | /ˈeθɪkl əˈpruːvl/ | n | phê duyệt đạo đức nghiên cứu | You need ethical approval before interviewing children.
original | /əˈrɪdʒənl/ | adj | mới mẻ, độc đáo | The study makes an original contribution to the field.
coordinator | /kəʊˈɔːdɪneɪtə(r)/ | n | người điều phối | The IT coordinator organises staff training.

# Mẫu câu
Phân vân | I'm in two minds about… / I can see both sides. | Thái độ trung lập, chưa quyết | I'm in two minds about the new policy.
Nghiêng về một lựa chọn | I'm leaning towards… | Chưa chốt hẳn nhưng đã có xu hướng | I'm leaning towards a narrower topic.`,
      items: [
        L(C_PLATFORM, "What is the man's attitude toward the online platform?", ["He sees both advantages and drawbacks", "He is strongly opposed to it", "He thinks it is a waste of money", "He is completely enthusiastic about it"], "“I'm in two minds about it” = phân vân; anh thấy lợi (tiết kiệm thời gian chấm) và cũng chấp nhận lo ngại của đồng nghiệp (“Fair point”). Không có chi tiết nào về tiền; cũng không hề phản đối hay hào hứng tuyệt đối."),
        L(C_PLATFORM, "What concern does the woman raise?", ["Some students lack reliable internet access", "Automatic marking is often inaccurate", "The platform is too expensive for the school", "Students prefer paper homework"], "“I'm worried about students who don't have reliable internet at home” → một số học sinh không có internet ổn định. Bẫy: chấm tự động là ưu điểm do người đàn ông nêu; bản giấy là giải pháp anh đề xuất, không phải mong muốn của học sinh."),
        L(C_PLATFORM, "What will the woman do next?", ["Write an email requesting training", "Attend another twenty-minute demo", "Set up writing tasks on the platform", "Visit students at the library"], "Người đàn ông gợi ý “email the IT coordinator… ask for a proper workshop”, người phụ nữ nhận “I'll draft the message tonight” → chị sẽ viết email xin tập huấn. Buổi demo 20 phút là chuyện đã qua."),
        L(C_THESIS, "Why did the woman change her thesis topic?", ["Her original topic had already been studied extensively", "Her supervisor disapproves of social media", "She could not find teenagers to interview", "Her aunt suggested a different topic"], "Người hướng dẫn nói đề tài “has been done to death” (bị nghiên cứu quá nhiều), người đàn ông thêm “hundreds of studies”. Bẫy: người dì chỉ giúp liên hệ hiệu trưởng, không gợi ý đề tài."),
        L(C_THESIS, "What is the man's opinion of the new topic?", ["It is original but could be hard to research", "It is too similar to existing studies", "It is too broad for a master's thesis", "It is unlikely to receive approval"], "“That's much more original. But won't it be hard to collect data?” → mới mẻ nhưng khó thu thập dữ liệu. Câu này kiểm tra thái độ hai mặt: khen trước, lo ngại sau. Đề tài mới hẹp hơn chứ không rộng."),
        L(C_THESIS, "What does the man advise the woman to do?", ["Obtain ethical approval before contacting participants", "Discuss the topic with her supervisor again", "Choose schools closer to the city", "Ask her aunt to collect the data"], "“Just make sure you get ethical approval before contacting anyone” → xin phê duyệt đạo đức trước khi liên hệ. Các phương án khác là chi tiết có xuất hiện (supervisor, city, aunt) nhưng không phải lời khuyên của anh."),
      ],
    },
    {
      title: "Bài giảng Part 3: ghi chú bằng ký hiệu và nhận diện cấu trúc",
      type: "VIDEO",
      skill: "LISTENING",
      durationMin: 22,
      summary: "Part 3 là các bài giảng, bài nói học thuật dài. Bài học dạy hệ ký hiệu ghi chú nhanh, cách dựa vào từ tín hiệu (First, Now why does this matter, That said, In our next session) để dựng khung bài và xử lý câu NOT mentioned.",
      knowledge: `# Kỹ năng
Ký hiệu ghi chú nhanh | ↑ tăng, ↓ giảm, → dẫn đến, = nghĩa là, ≠ khác, ∵ vì, ∴ vì vậy, e.g. ví dụ, w/ với, w/o không có | Chỉ ghi danh từ, số liệu và động từ chính; bỏ mạo từ, trợ động từ | cities ↑ temp ∵ concrete, ↓ trees, waste heat
Dựng khung bài giảng theo từ tín hiệu | Mở đề (Today I'd like to look at…), liệt kê (First, Second, Third), chuyển ý (Now, why does this matter?), nhượng bộ (That said…), giải pháp (The good news is…), kết (In our next session…) | Mỗi từ tín hiệu là một dòng mới trong vở ghi | First… Second… Third… → 3 nguyên nhân, đánh số 1-2-3
Câu hỏi NOT mentioned | Đánh dấu từng ý nghe được vào danh sách; phương án không được đánh dấu là đáp án | Phương án sai thường là ý nghe hợp lý nhưng người giảng không hề nói | 3 nguyên nhân được nêu → phương án thứ tư là đáp án
Câu hỏi về buổi sau | Người giảng thường giới thiệu nội dung buổi sau ở câu cuối: In our next session / Next time we'll… | Đừng nhầm nội dung đã giảng hôm nay với nội dung buổi sau | Next session: whether the measures are cost-effective

# Từ vựng
phenomenon | /fəˈnɒmɪnən/ | n | hiện tượng | Urban heat islands are a well-documented phenomenon.
absorb | /əbˈzɔːb/ | v | hấp thụ | Dark surfaces absorb more heat.
evaporation | /ɪˌvæpəˈreɪʃn/ | n | sự bay hơi | Trees cool the air through evaporation.
cost-effective | /ˌkɒst ɪˈfektɪv/ | adj | hiệu quả về chi phí | Planting trees is a cost-effective measure.
retrieve | /rɪˈtriːv/ | v | truy xuất, gợi lại | Retrieving information strengthens memory.
misleading | /ˌmɪsˈliːdɪŋ/ | adj | gây hiểu lầm | The feeling of fluency can be misleading.
cram | /kræm/ | v | học nhồi | Many students cram the night before an exam.`,
      items: [
        L(T_HEAT, "What is the lecture mainly about?", ["Why cities are warmer than rural areas and how to address it", "How air conditioners damage the environment", "The cost of planting trees in cities", "Temperature differences between day and night in villages"], "Bài giảng giới thiệu hiện tượng đảo nhiệt đô thị, nêu 3 nguyên nhân, tác hại và giải pháp → ý tổng quát là phương án đầu. Điều hoà chỉ là một ví dụ trong nguyên nhân thứ ba; chi phí trồng cây là nội dung buổi sau."),
        L(T_HEAT, "Which of the following is NOT mentioned as a cause?", ["Increased rainfall over cities", "Heat-absorbing building materials", "A lack of trees", "Waste heat from machines and vehicles"], "Ba nguyên nhân: (1) bê tông, nhựa đường hấp thụ nhiệt, (2) ít cây, (3) nhiệt thải từ xe, điều hoà, nhà máy. Lượng mưa không hề được nhắc đến."),
        L(T_HEAT, "What will the next session focus on?", ["Whether the solutions are worth their cost", "How to paint roofs white", "Health risks for elderly people", "The history of urban planning"], "“In our next session, we'll examine whether these measures are actually cost-effective” → các giải pháp có đáng chi phí không. Sơn mái trắng và nguy cơ với người già đã được nói trong buổi này."),
        L(T_SPACING, "What is the lecturer's main point?", ["Spreading study over time improves long-term memory", "Studying the night before is the most efficient method", "Students should simply study for longer hours", "Memory declines rapidly after a month"], "Thông điệp chính là spacing effect: chia nhỏ thời gian học giúp nhớ lâu hơn. Bẫy: tổng thời gian học trong thí nghiệm bằng nhau (“the same total time”), nên không phải “học lâu hơn”."),
        L(T_SPACING, "Why does the lecturer mention that spaced sessions \"seem harder\"?", ["To explain why students may doubt the method's effectiveness", "To argue that spacing is too difficult for most learners", "To show that cramming requires more effort", "To suggest that short sessions should be avoided"], "Người giảng nói học viên “feel they are learning less because the sessions seem harder” → giải thích vì sao người học nghi ngờ phương pháp dù nó hiệu quả. Đây là câu hỏi mục đích (why mention), cần hiểu vai trò của chi tiết trong lập luận."),
        L(T_SPACING, "What is the lecturer's attitude toward cramming?", ["Sceptical, because it can create a false sense of learning", "Supportive, because it suits busy students", "Neutral, because it works as well as spacing", "Enthusiastic, because it reduces exam stress"], "“Research, however, suggests otherwise” và “the feeling of fluency during cramming can be misleading” → hoài nghi, vì cảm giác thuộc bài khi học nhồi là ảo tưởng."),
      ],
    },
    {
      title: "Suy luận hàm ý và thái độ người nói trong Part 2–3",
      type: "VIDEO",
      skill: "LISTENING",
      durationMin: 20,
      summary: "Câu hỏi B2 thường hỏi điều người nói ngụ ý, mục đích bài nói và ý nghĩa của một câu được trích. Bài học luyện thang thái độ (enthusiastic → opposed), cách đọc hàm ý từ ngữ cảnh và loại phương án suy diễn quá xa.",
      knowledge: `# Kỹ năng
Suy luận từ hàm ý | Câu hỏi imply / suggest / infer: đáp án không được nói thẳng nhưng suy ra trực tiếp từ một câu cụ thể | Loại phương án suy diễn quá xa hoặc thêm thông tin bài không có | That's something many listeners will envy → nhiều người thấy họp quá dài
Xác định mục đích người nói | Tự hỏi: người nói đang thông báo, thuyết phục, cảnh báo hay so sánh? Chú ý câu I want to draw your attention to… | Mục đích nằm ở ý chủ đạo cả bài, không nằm ở ví dụ | I want to draw your attention to a less visible cost → nêu mặt trái
Câu hỏi What does the speaker mean by… | Nghe ngữ cảnh trước và sau cụm được trích; chọn cách diễn đạt lại ý, không hiểu theo nghĩa đen | Phương án lặp từ của cụm trích thường là bẫy | the very authenticity… begins to disappear → bản sắc địa phương mất dần
Thang thái độ | enthusiastic > supportive > neutral > cautious / sceptical > critical > opposed | I think they're partly right = đồng ý một phần, không phải phản đối | still an open question, but doing nothing is not an option → thận trọng nhưng ủng hộ hành động

# Từ vựng
turnover | /ˈtɜːnəʊvə(r)/ | n | tỷ lệ nghỉ việc | Staff turnover has fallen sharply.
sector | /ˈsektə(r)/ | n | lĩnh vực, ngành | The policy may not suit every sector.
authenticity | /ˌɔːθenˈtɪsəti/ | n | tính chân thực, bản sắc | Mass tourism can destroy a town's authenticity.
affordable | /əˈfɔːdəbl/ | adj | vừa túi tiền | Housing is no longer affordable for local families.
ironically | /aɪˈrɒnɪkli/ | adv | trớ trêu thay | Ironically, the attraction disappears because of its popularity.
productivity | /ˌprɒdʌkˈtɪvəti/ | n | năng suất | Productivity has not dropped since the change.

# Mẫu câu
Đồng ý một phần | I think they're partly right, but… | Thái độ cân bằng | I think critics are partly right, but the benefits are clear.
Nêu vấn đề còn bỏ ngỏ | Whether… is still an open question. | Thái độ thận trọng | Whether these rules work is still an open question.`,
      items: [
        L(C_FOURDAY, "What has happened since the company changed its schedule?", ["Fewer employees have left the company", "Productivity has decreased slightly", "The company has hired more staff", "Meetings have become longer"], "“staff turnover has fallen sharply. People simply don't want to leave” → ít người nghỉ việc hơn. Năng suất “hasn't dropped at all”; thuê thêm người là điều cần ở bệnh viện, nhà hàng; cuộc họp bị rút ngắn chứ không dài hơn."),
        L(C_FOURDAY, "How does the man respond to the critics?", ["He partly agrees with them", "He rejects their view completely", "He says they misunderstand office work", "He refuses to comment"], "“I think they're partly right” rồi giải thích bệnh viện, nhà hàng không thể nghỉ thứ Sáu → đồng ý một phần. Đây là bẫy thang thái độ: không phải bác bỏ hoàn toàn."),
        L(C_FOURDAY, "What does the woman imply in her final comment?", ["Many people find their meetings too long", "Listeners should apply to work at the company", "Twenty-five minutes is too short for a meeting", "She disagrees with the man's approach"], "“That's something many listeners will envy” → nhiều thính giả sẽ ghen tị với các cuộc họp chỉ 25 phút, tức là họ thường phải họp lâu hơn. Đây là hàm ý, không được nói thẳng."),
        L(T_TOURISM, "What is the speaker's main purpose?", ["To highlight a hidden social cost of tourism", "To encourage investment in holiday rentals", "To compare tourism in different countries", "To explain how tourism creates jobs"], "“I want to draw your attention to a less visible cost” → mục đích là chỉ ra cái giá xã hội ít được thấy của du lịch. Việc làm từ du lịch chỉ là ý được thừa nhận ở đầu bài trước khi chuyển hướng bằng “But”."),
        L(T_TOURISM, "What does the speaker mean by \"the very authenticity that attracted visitors begins to disappear\"?", ["Tourism can destroy the local character that made a place appealing", "Tourists prefer modern shops to traditional ones", "Local people are leaving because of noise", "Historic buildings are being replaced by hotels"], "Ngữ cảnh: dân địa phương rời đi, trường đóng cửa, cửa hàng bán đồ lưu niệm thay vì thực phẩm → chính nét sống địa phương thu hút du khách bị mất. Tiếng ồn và khách sạn không được nhắc đến."),
        L(T_TOURISM, "What is the speaker's view on limiting the number of rental nights?", ["It may not be sufficient, but some action is necessary", "It is a perfect solution to the problem", "It is unfair to property owners", "It will reduce the number of local jobs"], "“Whether such rules go far enough is… still an open question, but doing nothing is clearly not an option” → có thể chưa đủ nhưng cần hành động. Thái độ thận trọng, không khen tuyệt đối cũng không phản đối."),
      ],
    },
    {
      title: "Kiểm tra chương 1: Nghe học thuật",
      type: "QUIZ",
      skill: "LISTENING",
      durationMin: 25,
      summary: "Bài kiểm tra 10 câu theo cấu trúc Part 1–3: 2 thông báo, 1 hội thoại, 1 bài giảng. Tập trung vào mục đích, thông tin thay đổi, thái độ người nói và suy luận.",
      items: [
        L(A_MUSEUM, "Why will the museum close early today?", ["To prepare for a new exhibition", "Because of a staff shortage", "Because the east wing needs repairs", "To hold a private event"], "“the east wing is being prepared for tomorrow's opening of the new exhibition” → chuẩn bị triển lãm mới. Bẫy: “being prepared” không có nghĩa là sửa chữa."),
        L(A_MUSEUM, "What is offered to visitors with today's tickets?", ["Free entry on another day this week", "A full refund", "A discount on the new exhibition", "A guided tour of the east wing"], "“Tickets purchased for today can be used again free of charge at any time this week” → được vào lại miễn phí trong tuần. Không có hoàn tiền hay giảm giá."),
        L(A_EMAIL, "What will happen during the upgrade?", ["Email will be temporarily unavailable", "All old emails will be deleted", "Staff will have to change their passwords", "The IT help desk will be closed"], "“you will not be able to send or receive messages” trong khoảng nửa đêm đến 6 giờ sáng → tạm thời không dùng được email. Thư gửi đến vẫn được chuyển sau đó, không bị xoá."),
        L(A_EMAIL, "What should staff do if they have problems after Saturday?", ["Call the IT help desk", "Resend all their messages", "Wait until the next upgrade", "Visit the IT office on Saturday night"], "“please contact the IT help desk on extension 2045” → gọi số máy lẻ của bộ phận IT. Không cần gửi lại thư vì thư sẽ tự được chuyển."),
        L(C_GROUP, "How does the woman feel about Tuan?", ["Irritated but willing to give him a chance", "Completely indifferent to the situation", "Furious and determined to remove him from the group", "Pleased with the work he has done so far"], "Chị nói “I'm starting to get annoyed” nhưng lại cho rằng có thể anh ấy gặp chuyện riêng và đồng ý gọi điện trước → bực nhưng vẫn cho cơ hội. Không có ý loại Tuấn khỏi nhóm."),
        L(C_GROUP, "Why does the woman not want to contact the lecturer immediately?", ["It might suggest the group cannot solve its own problems", "The lecturer is too busy to help", "She believes Tuan has already finished his part", "The deadline has been extended"], "“It might look like we can't manage our own group” → sợ bị đánh giá là nhóm không tự giải quyết được việc. Hạn nộp vẫn là thứ Năm."),
        L(C_GROUP, "What will the man do this evening?", ["Phone Tuan", "Divide Tuan's part between them", "Fill in the peer evaluation form", "Email the lecturer"], "“I'll call him after dinner” → gọi cho Tuấn. Việc chia phần chỉ xảy ra nếu đến trưa mai vẫn không có tin; phiếu đánh giá chéo làm ở cuối kỳ."),
        L(T_PLASTIC, "What is the main idea of the talk?", ["Recycling alone cannot solve the plastic problem", "Recycling plastic is completely pointless", "Oil prices are rising rapidly", "Most plastic is recycled several times"], "Người giảng nói tỉ lệ tái chế dưới 10%, nêu lý do và kết luận tái chế không nên được xem là giải pháp chính. Bẫy: “I'm not saying recycling is pointless” phủ nhận phương án “hoàn toàn vô ích”."),
        L(T_PLASTIC, "According to the lecturer, why is recycled plastic often uneconomical?", ["New plastic is cheaper to produce", "Recycling plants are located too far away", "Consumers refuse to buy recycled products", "Recycling uses more oil than making new plastic"], "“recycled plastic is often more expensive to produce than new plastic, because oil prices are relatively low” → nhựa mới rẻ hơn. Phương án cuối đảo lộn quan hệ nguyên nhân với giá dầu."),
        L(T_PLASTIC, "What does the lecturer recommend?", ["Using less plastic in the first place", "Installing more recycling bins", "Mixing plastic with other materials", "Recycling each item more often"], "“Reducing the amount of plastic we use in the first place is far more effective” → giảm lượng nhựa sử dụng. Trộn nhựa với vật liệu khác là nguyên nhân khó tái chế; nhựa chỉ tái chế được 2–3 lần."),
      ],
    },
  ],
};

// =====================================================================
// CHƯƠNG 2 — ĐỌC
// =====================================================================
const R_HAND: Psg = {
  title: "Why Handwriting Still Matters",
  content: `Over the past decade, many schools have quietly reduced the time devoted to handwriting. With laptops and tablets now common in classrooms, teaching children to form letters by hand can seem like a nostalgic luxury. Some education authorities have gone further, removing cursive writing from the curriculum altogether on the grounds that typing is the skill students will actually need at work.

Yet a growing body of research suggests that abandoning handwriting may carry hidden costs. In one frequently cited study, university students who took lecture notes by hand performed better on conceptual questions than those who typed. The researchers argued that because writing by hand is slower, students cannot record every word; instead, they are forced to select, summarise and rephrase, which requires them to process the content more deeply. Typists, by contrast, tended to transcribe lectures almost word for word.

Brain-imaging studies point in a similar direction. When young children practise forming letters, areas of the brain associated with reading become more active than when they simply select letters on a keyboard. This may help explain why early handwriting practice appears to support later reading development.

None of this means that schools should reject technology. Typing is undeniably faster for producing long documents, and for students with certain motor difficulties, keyboards can remove a serious barrier to expression. The point is rather that the two skills are not interchangeable. Handwriting appears to shape how we think and learn, not merely how we record information.

Perhaps the most sensible approach, then, is balance. Short, regular handwriting practice in the early years, combined with keyboard skills later on, would allow students to benefit from both. Treating handwriting as obsolete simply because a faster alternative exists risks discarding a tool whose value we are only beginning to understand.`,
};
const R_CITIZEN: Psg = {
  title: "Citizen Science",
  content: `When a retired teacher in a small English village began photographing the moths that gathered around her porch light each night, she did not imagine her pictures would end up in a scientific journal. Yet her records, uploaded to an online database along with those of thousands of other volunteers, helped researchers demonstrate that several moth species were shifting their range northwards as winters grew milder.

She is one of a growing number of so-called citizen scientists: members of the public who collect or analyse data for research projects. Some count birds in their gardens; others classify galaxies from telescope images on their laptops or measure rainfall with homemade gauges. The scale of their contribution is remarkable. One astronomy platform alone has attracted more than two million participants since its launch.

For professional scientists, the appeal is obvious. No research team could afford to send staff to monitor thousands of locations every week, but volunteers do so for free. Critics, however, have questioned whether data gathered by amateurs can be trusted. A volunteer may misidentify a species or record a measurement incorrectly.

In practice, well-designed projects have found ways to address this concern. Many show the same image to several volunteers and accept a classification only when most of them agree. Others ask participants to submit photographs so that experts can verify unusual sightings. Studies comparing volunteer and professional data have often found the differences to be surprisingly small.

Perhaps the greatest benefit, though, is not the data itself. Participants frequently report that taking part changed how they see the natural world, and some go on to campaign for local conservation. In this sense, citizen science may be producing not only knowledge but also a more scientifically engaged public.`,
};
const R_FOOD: Psg = {
  title: "Rethinking Food Miles",
  content: `For years, environmentally conscious shoppers have been urged to "buy local". The logic seems straightforward: food that travels shorter distances, or fewer "food miles", must generate fewer greenhouse gas emissions. Supermarkets have even experimented with labels showing how far a product has travelled.

The reality, however, is considerably more complex. Transport typically accounts for only a small fraction of a food's total carbon footprint; far more emissions arise from how it is produced. A frequently quoted example compares tomatoes grown in heated greenhouses in northern Europe with those grown outdoors in Spain and shipped north by lorry. Despite the longer journey, the Spanish tomatoes can have a smaller footprint, because heating a greenhouse through a cold winter consumes enormous amounts of energy.

The mode of transport matters, too. Shipping goods by sea is remarkably efficient per kilogram, whereas air freight is extremely carbon-intensive. A pineapple carried thousands of kilometres by container ship may therefore have less impact than green beans flown in from a neighbouring continent.

None of this renders local food pointless. Buying from nearby farms can support rural economies, preserve farmland and give consumers a clearer picture of how their food is produced. These are worthwhile goals in their own right. The problem arises only when distance is treated as a reliable proxy for environmental impact.

For consumers who want to reduce their footprint, researchers offer a less catchy but more accurate message: what you eat matters far more than where it comes from. Shifting even a few meals a week from red meat to plant-based foods tends to cut emissions far more than any change in sourcing.`,
};
const R_NIGHT: Psg = {
  title: "Losing the Night Sky",
  content: `For most of human history, a clear night revealed thousands of stars. Today, an estimated one third of the world's population can no longer see the Milky Way from where they live. The cause is artificial light: streetlamps, illuminated advertisements and office buildings that remain lit long after their occupants have gone home.

Astronomers were among the first to raise the alarm, since light pollution makes observing faint objects almost impossible. Their concerns, however, are only part of the story. Many animals rely on natural patterns of light and darkness. Newly hatched sea turtles, for example, find the ocean by moving towards the brightest horizon; near illuminated coastlines, they often crawl inland instead. Migrating birds can become disoriented by brightly lit towers, sometimes circling them until they are exhausted.

Humans are affected as well. Exposure to bright light at night suppresses the production of melatonin, a hormone that regulates sleep. Researchers are still investigating the long-term consequences, but disrupted sleep has been linked to a range of health problems.

Unlike many environmental issues, this one is relatively easy to reverse. Shielded streetlights that direct light downwards, sensors that dim lamps when roads are empty and warmer-coloured bulbs can all reduce the problem considerably without compromising safety. Several towns have even been certified as "dark-sky communities" after adopting such measures, and some now attract visitors who come specifically to see the stars.`,
};
const R_REPAIR: Psg = {
  title: "The Rise of Repair Cafés",
  content: `In many cities, a quiet revolution is taking place in community halls and libraries. Once a month, volunteers with soldering irons, sewing machines and screwdrivers gather at so-called repair cafés, where anyone can bring a broken toaster, a torn jacket or a wobbly chair and have it fixed for free. The first such event was held in Amsterdam in 2009; today there are thousands worldwide.

The movement emerged partly in response to what critics call a "throwaway culture". Many modern products are difficult or expensive to repair. Batteries are glued in place, spare parts are unavailable, and manufacturers sometimes restrict access to repair manuals. As a result, replacing an item is often cheaper and more convenient than fixing it, even when the fault is minor.

Organisers stress that their goal is not simply to save money. They argue that every repaired item represents materials and energy that do not have to be used to make a replacement, and waste that does not end up in landfill. Equally important, they say, is the exchange of skills. Visitors are encouraged to sit beside the volunteer and learn how to carry out the repair themselves, so that next time they may not need help at all.

Governments have begun to take notice. The European Union has introduced "right to repair" rules requiring manufacturers to make spare parts available for a number of years after a product is sold. Supporters see this as a significant victory, although some argue the rules still exclude too many types of product.

Whether repair cafés can meaningfully reduce global consumption remains uncertain; their total impact is modest compared with the scale of industrial production. Their value, however, may lie as much in changing attitudes as in the number of items they rescue. By making repair visible and social, they challenge the assumption that broken means finished.`,
};

const CH2: NcSection = {
  title: "Đọc – Bài đọc dài, suy luận & từ vựng ngữ cảnh",
  lessons: [
    {
      title: "Đọc lướt tìm ý chính và mục đích tác giả",
      type: "READING",
      skill: "READING",
      durationMin: 20,
      summary: "Bài đọc VSTEP gồm 4 đoạn × 10 câu, độ khó tăng dần. Học cách skimming câu đầu đoạn, nhận diện từ chuyển ý đảo hướng (Yet, None of this means) để tìm quan điểm thật của tác giả và phân bổ 60 phút hợp lý.",
      contentMd: `## Đọc lướt để nắm khung bài

1. Đọc **tiêu đề** và **đoạn mở** để biết chủ đề.
2. Đọc **câu đầu mỗi đoạn**: đây thường là câu chủ đề.
3. Đọc **đoạn kết**: tác giả thường chốt quan điểm hoặc đề xuất ở đây.
4. Chỉ sau đó mới đọc câu hỏi chi tiết và quay lại tìm thông tin.

## Động từ mô tả mục đích tác giả

- **argue / recommend**: bài có lập luận và đề xuất ở cuối.
- **explain / describe**: bài trình bày thông tin, không bày tỏ lập trường rõ.
- **compare / contrast**: bài đặt hai đối tượng cạnh nhau.
- **criticise / warn**: giọng điệu tiêu cực, cảnh báo hậu quả.`,
      knowledge: `# Kỹ năng
Skimming tìm ý chính | Đọc đoạn mở, câu đầu mỗi đoạn và đoạn kết; gạch các từ lặp lại nhiều lần | Ý chính phải bao quát toàn bài, không quá rộng và không chỉ nói về một đoạn | Câu đầu đoạn 2: Yet a growing body of research suggests… → luận điểm chính
Xác định mục đích tác giả | Dùng động từ mục đích: argue, explain, describe, compare, criticise, warn; dựa vào giọng điệu và kết luận | Bài có lập luận và đề xuất ở cuối thường là argue / recommend | Perhaps the most sensible approach is balance → tác giả lập luận cho sự cân bằng
Nhận diện từ chuyển ý đảo hướng | Yet, However, Nevertheless, None of this means… thường mở ra quan điểm thật của tác giả | Ý đứng trước từ đảo hướng thường là quan điểm của người khác | None of this means schools should reject technology → tác giả không cực đoan
Quản lý thời gian | 60 phút cho 4 bài × 10 câu: bài 1 khoảng 12 phút, bài 4 khoảng 18 phút | Không kẹt quá 2 phút ở một câu; đánh dấu và quay lại sau | Làm nhanh bài 1–2 để dành thời gian cho bài 3–4

# Từ vựng
curriculum | /kəˈrɪkjələm/ | n | chương trình giảng dạy | Cursive was removed from the national curriculum.
obsolete | /ˈɒbsəliːt/ | adj | lỗi thời | Some people regard handwriting as obsolete.
transcribe | /trænˈskraɪb/ | v | chép lại nguyên văn | Typists tend to transcribe lectures word for word.
conceptual | /kənˈseptʃuəl/ | adj | thuộc về khái niệm | Conceptual questions test real understanding.
interchangeable | /ˌɪntəˈtʃeɪndʒəbl/ | adj | có thể thay thế cho nhau | The two skills are not interchangeable.
a body of research | /ə ˈbɒdi əv rɪˈsɜːtʃ/ | n | tập hợp các nghiên cứu | A growing body of research supports this view.`,
      items: [
        R(R_HAND, "What is the main purpose of the passage?", ["To argue that handwriting still has educational value alongside typing", "To call for a ban on laptops in classrooms", "To describe how cursive writing developed historically", "To prove that typing damages students' memory"], "Tác giả đưa nghiên cứu ủng hộ việc viết tay rồi kết luận “the most sensible approach is balance” → lập luận rằng viết tay vẫn có giá trị bên cạnh đánh máy. Bài nói rõ “None of this means that schools should reject technology”, nên không kêu gọi cấm laptop; “prove… damages” là phóng đại."),
        R(R_HAND, "According to the passage, why might handwritten notes lead to better understanding?", ["Writers must select and rephrase rather than copy every word", "Handwritten notes are easier to read later", "Students who write by hand attend more lectures", "Writing by hand is faster than typing"], "Đoạn 2: viết tay chậm hơn nên người học “are forced to select, summarise and rephrase”, xử lý nội dung sâu hơn. Phương án cuối sai hoàn toàn vì bài nói viết tay chậm hơn."),
        R(R_HAND, "The word \"interchangeable\" in paragraph 4 is closest in meaning to", ["able to replace each other", "equally difficult to learn", "used at different ages", "changing over time"], "“the two skills are not interchangeable” → hai kỹ năng không thể thay thế cho nhau (inter + change + able). Câu tiếp theo giải thích viết tay ảnh hưởng đến cách tư duy, điều đánh máy không làm được."),
        R(R_HAND, "What can be inferred about the author's view of removing cursive writing from the curriculum?", ["The author considers it a possibly hasty decision", "The author fully supports the decision", "The author believes it makes no difference", "The author thinks it should happen sooner"], "Câu kết: coi viết tay là lỗi thời chỉ vì có cách nhanh hơn “risks discarding a tool whose value we are only beginning to understand” → tác giả thấy quyết định này có thể vội vàng. Đây là suy luận từ giọng điệu, không được nói thẳng."),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
    {
      title: "Câu hỏi suy luận và mục đích của chi tiết",
      type: "READING",
      skill: "READING",
      durationMin: 20,
      summary: "Luyện câu hỏi infer / imply / suggest và Why does the author mention…: tìm câu gốc, chọn hệ quả trực tiếp, loại phương án tuyệt đối hoá; tách ý kiến phê bình với phản hồi của tác giả.",
      contentMd: `## Ba bước làm câu suy luận

1. Xác định **câu gốc** trong bài liên quan đến câu hỏi.
2. Hỏi: điều gì **chắc chắn đúng** nếu câu gốc đúng?
3. Loại phương án: có từ tuyệt đối (*always, never, all, only*), thêm thông tin bài không có, hoặc ngược ý.

## Câu hỏi "Why does the author mention X?"

Đáp án mô tả **chức năng** của X trong lập luận: *to illustrate…, to contrast…, to support the claim that…*, không lặp lại nội dung của X.`,
      knowledge: `# Kỹ năng
Câu hỏi suy luận (infer / imply / suggest) | Tìm câu gốc chứa thông tin, rồi chọn phương án là hệ quả trực tiếp của câu đó | Loại phương án có từ tuyệt đối (always, never, all) hoặc thông tin bài không nói | she did not imagine her pictures would end up in a journal → ban đầu bà không định đóng góp cho nghiên cứu
Câu hỏi Why does the author mention… | Xem chi tiết đó dùng để minh hoạ, đối chiếu hay phản bác ý nào đứng ngay trước nó | Đáp án mô tả chức năng của chi tiết, không mô tả nội dung của chi tiết | two million participants → minh hoạ quy mô lớn
Tách ý phê bình và phản hồi | Ghi chú lề: Critics say… / In practice… để tách quan điểm phản đối với cách tác giả đáp lại | Câu hỏi về quan điểm tác giả thường nằm ở phần phản hồi | Critics question data quality → In practice, projects verify data
Đọc giọng điệu đoạn kết | Đoạn cuối thường chứa đánh giá của tác giả (Perhaps the greatest benefit…) | Tác giả dùng may, perhaps thì đáp án cũng phải thận trọng tương ứng | may be producing a more engaged public → đáp án dùng can / may

# Từ vựng
volunteer | /ˌvɒlənˈtɪə(r)/ | n | tình nguyện viên | Volunteers collect data in thousands of locations.
verify | /ˈverɪfaɪ/ | v | xác minh | Experts verify unusual sightings.
misidentify | /ˌmɪsaɪˈdentɪfaɪ/ | v | nhận dạng sai | A beginner may misidentify a species.
remarkable | /rɪˈmɑːkəbl/ | adj | đáng chú ý | The scale of the project is remarkable.
engaged | /ɪnˈɡeɪdʒd/ | adj | quan tâm, tham gia tích cực | An engaged public supports conservation.
range | /reɪndʒ/ | n | vùng phân bố (sinh vật) | Several species are shifting their range northwards.`,
      items: [
        R(R_CITIZEN, "What can be inferred about the retired teacher?", ["She did not originally intend to contribute to research", "She was a trained biologist", "She was paid for her photographs", "She wrote the journal article herself"], "“she did not imagine her pictures would end up in a scientific journal” → ban đầu bà không có ý định đóng góp cho nghiên cứu. Bài không nói bà là nhà sinh học, được trả tiền hay tự viết bài báo."),
        R(R_CITIZEN, "Why does the author mention \"more than two million participants\"?", ["To illustrate the large scale of citizen science", "To show that astronomy is more popular than biology", "To criticise the quality of online platforms", "To explain how galaxies are classified"], "Câu ngay trước là “The scale of their contribution is remarkable” → con số hai triệu minh hoạ quy mô lớn. Bài không so sánh mức độ phổ biến giữa các ngành."),
        R(R_CITIZEN, "Which method of improving data quality is mentioned in the passage?", ["Accepting a classification only when most volunteers agree", "Paying volunteers who make fewer mistakes", "Training volunteers at universities", "Limiting projects to experienced amateurs"], "Đoạn 4: “show the same image to several volunteers and accept a classification only when most of them agree”. Ba phương án còn lại nghe hợp lý nhưng không có trong bài."),
        R(R_CITIZEN, "What does the author suggest in the final paragraph?", ["Taking part can make people more interested in science and nature", "Volunteer data is more accurate than professional data", "Most volunteers quickly lose interest", "Conservation campaigns slow down research"], "Người tham gia nói việc này “changed how they see the natural world”, một số còn vận động bảo tồn → tạo ra công chúng quan tâm khoa học hơn. Đoạn 4 chỉ nói khác biệt dữ liệu “surprisingly small”, không nói chính xác hơn chuyên gia."),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
    {
      title: "Từ vựng trong ngữ cảnh và bẫy từ nhiều nghĩa",
      type: "READING",
      skill: "READING",
      durationMin: 20,
      summary: "Câu hỏi từ vựng B2 thường hỏi nghĩa trong ngữ cảnh của từ nhiều nghĩa (render, modest, straightforward). Học cách thay phương án vào câu, dùng tín hiệu tương phản, giải thích và cấu tạo từ để đoán nghĩa.",
      knowledge: `# Kỹ năng
Đoán nghĩa từ ngữ cảnh | Đọc câu chứa từ và câu trước, câu sau; thay từng phương án vào vị trí của từ, chọn phương án giữ nguyên ý câu | Đáp án là nghĩa trong ngữ cảnh, không phải nghĩa phổ biến nhất | None of this renders local food pointless → renders = makes
Bẫy từ nhiều nghĩa | Phương án sai thường là một nghĩa có thật khác của từ (modest = khiêm tốn / hạn chế) | Luôn xem danh từ đi kèm: a modest impact khác a modest person | straightforward logic = đơn giản, không phải thẳng thắn
Dùng tín hiệu tương phản và giải thích | However, whereas, despite báo hiệu nghĩa trái; that is, in other words, dấu hai chấm báo hiệu giải thích | Từ lạ thường được giải thích ngay sau dấu phẩy hoặc dấu hai chấm | Sea transport is efficient, whereas air freight is carbon-intensive → carbon-intensive = thải nhiều carbon
Phân tích cấu tạo từ | Tiền tố, hậu tố gợi nghĩa: inter- (giữa), -able (có thể), mis- (sai), -ify (làm cho) | Chỉ dùng để hỗ trợ; vẫn phải kiểm tra lại bằng ngữ cảnh | interchangeable = inter + change + able

# Từ vựng
footprint | /ˈfʊtprɪnt/ | n | lượng phát thải (dấu chân carbon) | Food production has a large carbon footprint.
proxy | /ˈprɒksi/ | n | thước đo thay thế | Distance is a poor proxy for environmental impact.
render | /ˈrendə(r)/ | v | làm cho trở nên | The new law rendered the old system useless.
fraction | /ˈfrækʃn/ | n | phần nhỏ | Transport is only a fraction of the total emissions.
carbon-intensive | /ˌkɑːbən ɪnˈtensɪv/ | adj | thải nhiều carbon | Air freight is extremely carbon-intensive.
catchy | /ˈkætʃi/ | adj | dễ nhớ, bắt tai | Buy local is a catchy slogan.`,
      items: [
        R(R_FOOD, "The word \"straightforward\" in paragraph 1 is closest in meaning to", ["simple and easy to understand", "honest and direct in manner", "moving in a straight line", "widely criticised"], "“The logic seems straightforward” rồi giải thích bằng một lập luận đơn giản → dễ hiểu. Bẫy: “honest and direct” là nghĩa khi straightforward mô tả con người, không hợp với “logic”."),
        R(R_FOOD, "The word \"renders\" in paragraph 4 is closest in meaning to", ["makes", "translates", "delivers", "performs"], "“None of this renders local food pointless” = không điều gì trong số này làm cho thực phẩm địa phương trở nên vô nghĩa. Render + tân ngữ + tính từ = make. Translate, deliver, perform là các nghĩa khác của render nhưng không hợp cấu trúc."),
        R(R_FOOD, "The word \"proxy\" in paragraph 4 is closest in meaning to", ["something used to represent something else", "a legal document", "a method of transport", "an exact calculation"], "“when distance is treated as a reliable proxy for environmental impact” → quãng đường bị dùng như thước đo thay thế cho tác động môi trường. “Proxy” trong luật nghĩa là uỷ quyền, nhưng ngữ cảnh ở đây là đo lường."),
        R(R_FOOD, "What is the main point of the passage?", ["Distance travelled is a poor measure of food's environmental impact", "Consumers should avoid buying local food", "Sea transport is the main source of food emissions", "Greenhouse vegetables are healthier than imported ones"], "Bài dùng ví dụ cà chua, dứa để chứng minh quãng đường không phản ánh đúng lượng phát thải, và kết luận “what you eat matters far more than where it comes from”. Đoạn 4 khẳng định thực phẩm địa phương vẫn có lợi, nên không khuyên tránh mua."),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
    {
      title: "Từ quy chiếu, liên kết đoạn và bài đọc khó Passage 3–4",
      type: "READING",
      skill: "READING",
      durationMin: 25,
      summary: "Passage 3–4 dài và trừu tượng hơn, thường có câu hỏi quy chiếu (it, their, this one, such measures). Học cách thay danh từ vào để kiểm tra, theo dõi chuỗi liên kết và chia đoạn theo thứ tự câu hỏi.",
      knowledge: `# Kỹ năng
Câu hỏi quy chiếu (reference) | Với it, they, their, this, which, this one: tìm danh từ phía trước hợp về số ít / số nhiều và nghĩa; thay vào câu để kiểm tra | Danh từ gần nhất chưa chắc là đáp án | after their occupants have gone home → their = office buildings
Theo dõi chuỗi liên kết | Đánh dấu cụm thay thế: this issue, such measures, the former / the latter | Những cụm này tóm tắt cả ý phía trước, không chỉ một từ | adopting such measures → đèn có chụp, cảm biến, bóng màu ấm
Chia đoạn theo thứ tự câu hỏi | Đọc câu hỏi trước; câu hỏi chi tiết thường đi theo trình tự bài | Với bài khó, làm câu chi tiết và quy chiếu trước, câu ý chính làm sau cùng | Câu 1–3 → đoạn 1–2; câu 8–10 → đoạn cuối

# Từ vựng
illuminated | /ɪˈluːmɪneɪtɪd/ | adj | được chiếu sáng | Illuminated billboards stay on all night.
disoriented | /dɪsˈɔːrientɪd/ | adj | mất phương hướng | Birds become disoriented by brightly lit towers.
suppress | /səˈpres/ | v | ức chế | Bright light at night suppresses melatonin.
regulate | /ˈreɡjuleɪt/ | v | điều hoà | Melatonin regulates sleep.
compromise | /ˈkɒmprəmaɪz/ | v | làm tổn hại | The measures do not compromise safety.
reverse | /rɪˈvɜːs/ | v | đảo ngược | Light pollution is relatively easy to reverse.`,
      items: [
        R(R_NIGHT, "The word \"their\" in paragraph 1 (\"after their occupants have gone home\") refers to", ["office buildings", "streetlamps", "the world's population", "illuminated advertisements"], "Người ở trong (occupants) chỉ có thể là của toà văn phòng: “office buildings that remain lit long after their occupants have gone home”. Đèn đường và biển quảng cáo không có “occupants”."),
        R(R_NIGHT, "The phrase \"Their concerns\" in paragraph 2 refers to the concerns of", ["astronomers", "sea turtles", "migrating birds", "town planners"], "Câu trước: “Astronomers were among the first to raise the alarm…” → Their concerns = mối lo của các nhà thiên văn. Rùa biển và chim di cư xuất hiện sau, là phần “only part of the story” mở rộng ra."),
        R(R_NIGHT, "The phrase \"this one\" in paragraph 4 refers to", ["light pollution", "disrupted sleep", "melatonin production", "a dark-sky community"], "“Unlike many environmental issues, this one is relatively easy to reverse” → this one = this environmental issue = ô nhiễm ánh sáng, chủ đề cả bài. Giấc ngủ bị gián đoạn chỉ là hệ quả nêu ở đoạn 3."),
      ],
      bank: [{ source: "P7", passages: 2, kind: "b2" }],
    },
    {
      title: "Kiểm tra chương 2: Đọc hiểu B2",
      type: "QUIZ",
      skill: "READING",
      durationMin: 30,
      summary: "Bài kiểm tra gồm một bài đọc soạn riêng và hai bài đọc nâng cao, kiểm tra ý chính, chi tiết, suy luận, từ vựng trong ngữ cảnh và quy chiếu.",
      items: [
        R(R_REPAIR, "What is the passage mainly about?", ["Community events that fix broken items and the ideas behind them", "The history of household appliances", "How manufacturers design long-lasting products", "Why Amsterdam leads Europe in recycling"], "Bài giới thiệu repair café, nguyên nhân ra đời, mục tiêu, chính sách liên quan và giá trị của phong trào → phương án đầu. Amsterdam chỉ là nơi tổ chức sự kiện đầu tiên."),
        R(R_REPAIR, "Which of the following is given as a reason why modern products are hard to repair?", ["Batteries are often glued in place", "Repair cafés charge high fees", "Volunteers lack proper tools", "Modern products rarely break"], "Đoạn 2: “Batteries are glued in place, spare parts are unavailable…”. Repair café sửa miễn phí (“for free”), nên phương án phí cao là sai."),
        R(R_REPAIR, "Why are visitors encouraged to sit beside the volunteers?", ["So that they can learn to carry out repairs themselves", "So that the volunteers can check payment", "Because there are not enough tables", "Because it makes repairs faster"], "“learn how to carry out the repair themselves, so that next time they may not need help at all” → học cách tự sửa. Đây là mục tiêu “exchange of skills”."),
        R(R_REPAIR, "The word \"modest\" in the last paragraph is closest in meaning to", ["limited", "humble", "polite", "inexpensive"], "“their total impact is modest compared with the scale of industrial production” → tác động còn hạn chế. Bẫy từ nhiều nghĩa: “humble” (khiêm tốn) là nghĩa khi nói về con người."),
        R(R_REPAIR, "What can be inferred about some critics of the EU's right-to-repair rules?", ["They believe the rules should cover more products", "They want the rules to be abolished", "They think spare parts are too cheap", "They are opposed to repair cafés"], "“some argue the rules still exclude too many types of product” → họ muốn quy định áp dụng cho nhiều loại sản phẩm hơn, tức là chê quy định chưa đủ chứ không phản đối."),
        R(R_REPAIR, "The word \"they\" in paragraph 3 (\"so that next time they may not need help\") refers to", ["visitors", "volunteers", "organisers", "manufacturers"], "Chủ ngữ của mệnh đề trước là “Visitors are encouraged to sit beside the volunteer and learn…” → người không cần giúp lần sau là khách đến sửa đồ. Volunteers là người giúp, không phải người cần giúp."),
      ],
      bank: [{ source: "P7", passages: 2, kind: "b2" }],
    },
  ],
};

// =====================================================================
// CHƯƠNG 3 — VIẾT
// =====================================================================
const WP_WORKSHOP: Psg = {
  title: "Task 1",
  content: "You recently attended a professional development workshop organised by the Provincial Department of Education. Write a letter to the organiser. In your letter:\n- give feedback on the workshop\n- explain one problem you experienced\n- suggest how future workshops could be improved.\nWrite at least 120 words.",
};
const WP_TUITION: Psg = {
  title: "Task 2",
  content: "Some people believe that university education should be free for all students, while others think students should pay at least part of the cost. Discuss both views and give your own opinion. Write at least 250 words.",
};
const WP_SUGAR: Psg = {
  title: "Task 2",
  content: "Some people think that governments should tax sugary drinks in order to reduce obesity. Do you agree or disagree? Write at least 250 words.",
};
const WP_PEEL: Psg = {
  title: "Câu trong đoạn thân bài (chưa sắp xếp)",
  content: "(A) For example, after Mexico introduced a tax on sugary drinks, purchases of these drinks fell significantly within two years.\n(B) Taxing sugary drinks is an effective way to change consumer behaviour.\n(C) This shows that price signals can steer people towards healthier choices, which strengthens the case for such a tax.\n(D) When the price of a product rises, people generally buy less of it.",
};
const WP_OFFTOPIC: Psg = {
  title: "Đoạn thân bài",
  content: "(1) A second benefit of a sugar tax is the revenue it generates. (2) This money can be reinvested in public health, for instance by funding school nutrition programmes. (3) Many fast-food restaurants also offer vegetarian options nowadays. (4) In this way, the tax not only discourages unhealthy consumption but also pays for healthier alternatives.",
};
const WP_WORK: Psg = {
  title: "Task 2",
  content: "Many young people now work part-time while studying at university. Do the advantages of this outweigh the disadvantages? Write at least 250 words.",
};
const WP_WORKPARA: Psg = {
  title: "Đoạn thân bài",
  content: "(1) Part-time work also gives students a degree of financial independence. (2) By covering some of their own living costs, they rely less on their parents and learn to manage a budget. (3) Many universities now have modern libraries with long opening hours. (4) Such experience is likely to prove valuable when they begin full-time employment.",
};

const CH3: NcSection = {
  title: "Viết – Thư trang trọng & bài luận nghị luận",
  lessons: [
    {
      title: "Thư trang trọng Task 1: mục đích, giọng văn và bố cục",
      type: "VIDEO",
      skill: "WRITING",
      durationMin: 22,
      summary: "Task 1 yêu cầu thư ít nhất 120 từ, trả lời đủ mọi ý của đề. Bài học hướng dẫn bố cục 4 phần, câu nêu mục đích, chào và kết đúng chuẩn, giọng văn trang trọng khi phản hồi, phàn nàn và đề xuất.",
      knowledge: `# Kỹ năng
Bố cục thư trang trọng 4 phần | Mở (lý do viết) → Thân 1 (ý 1 của đề) → Thân 2 (ý 2 và ý 3) → Kết (mong hồi âm) | Mỗi gạch đầu dòng của đề phải được trả lời; thiếu một ý sẽ mất điểm hoàn thành nhiệm vụ | Phản hồi → vấn đề → đề xuất → lời kết
Câu nêu mục đích | I am writing to + động từ (express, enquire about, request, share my feedback on) + chi tiết cụ thể (ngày, tên sự kiện) | Không mở đầu bằng phần giới thiệu bản thân dài dòng | I am writing to enquire about the scholarship advertised on your website.
Giọng văn trang trọng | Không viết tắt (don't → do not), tránh tiếng lóng, dùng câu đề nghị gián tiếp (I would be grateful if…, It might be worth…) | Phàn nàn lịch sự: Unfortunately…, I was disappointed to find that… | I would be grateful if you could look into this matter.
Diễn đạt lại đề bài | Đổi từ loại và dùng từ đồng nghĩa: suggest how… could be improved → propose a few changes | Chép nguyên câu đề bị coi là không thể hiện vốn từ | explain a problem → I would like to draw your attention to one issue

# Mẫu câu
Chào và kết khi không biết tên | Dear Sir or Madam, … Yours faithfully, | Biết tên người nhận: Dear Ms Lan, … Yours sincerely, | Dear Sir or Madam, I am writing to…
Đề xuất lịch sự | It might be worth + V-ing / I would suggest that + S + V | Tránh You must… | It might be worth providing materials in advance.
Kết thư | I look forward to hearing from you. / Thank you for considering my suggestions. | Không dùng Write back soon trong thư trang trọng | I look forward to your reply.

# Từ vựng
enquire | /ɪnˈkwaɪə(r)/ | v | hỏi thông tin | I am writing to enquire about the course fees.
participant | /pɑːˈtɪsɪpənt/ | n | người tham gia | Each participant received a certificate.
overcrowded | /ˌəʊvəˈkraʊdɪd/ | adj | quá đông | The room was rather overcrowded.
beneficial | /ˌbenɪˈfɪʃl/ | adj | có lợi | The session was highly beneficial.
practical | /ˈpræktɪkl/ | adj | thiết thực | The trainer shared practical techniques.
look into | /lʊk ˈɪntuː/ | phr v | xem xét, tìm hiểu | Could you look into this matter?`,
      items: [
        W("Which opening sentence best states the purpose of the letter?", ["I am writing to share my feedback on the teaching workshop held on 12 October and to suggest some improvements for future sessions.", "Hi there! Just wanted to tell you what I thought about the workshop.", "I am writing because I want to complain about everything in the workshop.", "My name is Hoa and I have been a teacher at a secondary school in Hue for eight years."], "Câu đúng nêu rõ mục đích (phản hồi + đề xuất), có chi tiết cụ thể (ngày 12/10) và giọng trang trọng. Câu “Hi there!” quá thân mật; câu “complain about everything” tiêu cực, phóng đại và bỏ qua yêu cầu phản hồi; câu giới thiệu tên chưa nêu mục đích.", WP_WORKSHOP),
        W("You do not know the organiser's name. Which salutation and closing are correct?", ["Dear Sir or Madam, … Yours faithfully,", "Dear Sir or Madam, … Yours sincerely,", "Dear Mr Organiser, … Best wishes,", "Hello, … Cheers,"], "Theo quy ước Anh – Anh: không biết tên → Dear Sir or Madam đi với Yours faithfully; biết tên → Yours sincerely. “Mr Organiser” không phải cách xưng hô; “Hello / Cheers” chỉ dùng trong thư thân mật.", WP_WORKSHOP),
        W("Which sentence explains the problem in the most appropriate register?", ["Unfortunately, the room was rather overcrowded, which made it difficult for participants to take part in group activities.", "The room was way too crowded and it was a total nightmare.", "You guys put far too many people in one room.", "Crowded room. Couldn't do group work."], "Câu đúng dùng Unfortunately, rather (giảm nhẹ) và nêu hậu quả cụ thể bằng mệnh đề quan hệ. “way too”, “total nightmare”, “You guys” là văn nói thông tục; câu cuối là câu cụt, viết tắt."),
        W("Which is the most diplomatic way to make a suggestion?", ["It might be worth limiting the number of participants to around thirty per session.", "You must limit participants to thirty next time.", "Limit the participants next time.", "Why didn't you think of limiting the number of participants?"], "“It might be worth + V-ing” là đề xuất lịch sự, gián tiếp. “You must” và câu mệnh lệnh quá áp đặt với người tổ chức; câu hỏi “Why didn't you…” mang tính trách móc."),
        W("Which sentence best paraphrases the instruction \"suggest how future workshops could be improved\"?", ["I would also like to propose a few changes that could make future sessions even more beneficial.", "I suggest how future workshops could be improved.", "Future workshops could be improved, I suggest how.", "I want to say that the workshop was bad."], "Câu đúng đổi suggest → propose, improved → more beneficial, workshops → sessions. Câu 2 chép nguyên đề (và sai ngữ pháp vì “suggest how…” không đứng một mình như vậy trong thư); câu 3 sai trật tự; câu 4 lạc ý và tiêu cực."),
        W("Which detail best supports positive feedback on the workshop?", ["In particular, the session on formative assessment gave me practical techniques that I have already used with my Grade 10 classes.", "The workshop was good and I liked it.", "I think workshops are important for everyone in the world.", "The coffee served during the break was hot."], "Ý phản hồi cần chi tiết cụ thể và kết quả thực tế (đã áp dụng cho lớp 10). Câu 2 mơ hồ; câu 3 khái quát quá mức; chi tiết cà phê không liên quan đến chất lượng chuyên môn."),
        W("Which closing sentence is most appropriate for this letter?", ["Thank you for considering my suggestions. I look forward to attending future events organised by your department.", "Write back soon!", "That's all for now. Bye.", "I hope you do better next time, or I will not attend again."], "Câu kết trang trọng cảm ơn và thể hiện thiện chí. “Write back soon!”, “Bye” thuộc thư thân mật; câu cuối mang tính đe doạ, không phù hợp với thư góp ý."),
      ],
    },
    {
      title: "Bài luận Task 2: dạng đề, mở bài và thesis statement",
      type: "VIDEO",
      skill: "WRITING",
      durationMin: 22,
      summary: "Task 2 cần ít nhất 250 từ với lập trường rõ ràng. Bài học giúp nhận diện dạng đề, viết mở bài 2–3 câu (diễn đạt lại đề + thesis), xây thesis có nhượng bộ và giữ lập trường nhất quán đến kết luận.",
      knowledge: `# Kỹ năng
Xác định dạng đề Task 2 | Discuss both views + opinion / To what extent do you agree / Advantages – disadvantages / Problem – solution | Sai dạng đề là lỗi nặng nhất về hoàn thành nhiệm vụ | To what extent do you agree → phải nêu rõ mức độ đồng ý
Công thức thesis statement | While / Although + ý đối lập, I believe + quan điểm + because / as + lý do chính | Thesis phải cụ thể, có lập trường và báo trước nội dung 2 thân bài | While free tuition widens access, I believe a shared-cost model is fairer and more sustainable.
Mở bài 2–3 câu | Câu bối cảnh (diễn đạt lại đề) → thesis | Không mở đầu bằng câu hỏi tu từ hay câu quá chung (In today's society…) | There is ongoing debate about whether… This essay argues that…
Giữ lập trường nhất quán | Thesis, câu chủ đề mỗi đoạn và kết luận phải cùng một quan điểm | Kết luận trái ý mở bài làm mất điểm mạch lạc | Mở bài ủng hộ chia sẻ chi phí → kết luận cũng ủng hộ chia sẻ chi phí

# Mẫu câu
Nêu lập trường | This essay argues that… / I would argue that… | Đặt ở cuối mở bài | This essay argues that students should pay part of the cost.
Nhượng bộ trong thesis | Although X, I believe Y because… | Cho thấy người viết đã cân nhắc hai phía | Although online learning is convenient, I believe classrooms remain essential.

# Từ vựng
tuition | /tjuˈɪʃn/ | n | học phí, việc giảng dạy | Tuition fees have risen sharply.
sustainable | /səˈsteɪnəbl/ | adj | bền vững | A shared-cost model is more sustainable.
access | /ˈækses/ | n | sự tiếp cận | Free tuition would widen access to education.
fund | /fʌnd/ | v | cấp vốn | Universities are partly funded by the state.
scholarship | /ˈskɒləʃɪp/ | n | học bổng | Generous scholarships support poorer students.
prompt | /prɒmpt/ | v | thúc đẩy, khiến | Rising costs have prompted a debate.`,
      items: [
        W("Which is the strongest thesis statement for this essay?", ["While free tuition would widen access to higher education, I believe a shared-cost model supported by generous scholarships is fairer and more sustainable.", "University education is a very important topic in today's society.", "In this essay, I will talk about free university.", "Free university education has good points and bad points."], "Thesis tốt có nhượng bộ (While…), lập trường rõ (I believe…) và lý do (fairer, more sustainable). Ba câu còn lại không có quan điểm, quá chung hoặc chỉ báo chủ đề.", WP_TUITION),
        W("Which thesis statement is too broad to develop in a 250-word essay?", ["Education has always been the most important factor in human history.", "Charging moderate fees encourages students to take their studies more seriously.", "Free tuition would allow talented students from poor families to attend university.", "A combination of fees and scholarships balances fairness with financial sustainability."], "Câu đầu bao trùm cả lịch sử nhân loại, không thể chứng minh trong 250 từ và lệch khỏi câu hỏi về học phí. Ba câu còn lại đều cụ thể, gắn với đề.", WP_TUITION),
        W("Which sentence paraphrases the prompt most effectively for the introduction?", ["There is ongoing debate about whether higher education should be funded entirely by the state or partly by the students who benefit from it.", "Some people believe that university education should be free for all students.", "University is free or it is not free.", "Many people go to university nowadays."], "Câu đúng diễn đạt lại cả hai quan điểm bằng từ khác (funded by the state, students who benefit). Câu 2 chép nguyên đề; câu 3 thô và không học thuật; câu 4 lạc trọng tâm.", WP_TUITION),
        W("The prompt says: \"Online learning will eventually replace traditional classrooms. To what extent do you agree or disagree?\" What does this essay type require?", ["A clear position on how far you agree, maintained throughout the essay", "A neutral description of both views without any opinion", "A list of problems and their solutions", "A description of a chart or graph"], "Dạng To what extent yêu cầu nêu rõ mức độ đồng ý (hoàn toàn / một phần) và giữ nhất quán. Trình bày trung lập không có ý kiến là lỗi hoàn thành nhiệm vụ; mô tả biểu đồ không thuộc VSTEP Writing."),
        W("Which background sentence is most appropriate in an academic introduction?", ["In recent years, the rising cost of higher education has prompted many governments to reconsider how universities are funded.", "Have you ever thought about how much money university costs?", "Everyone knows universities are really expensive, right?", "I remember when my cousin started university in 2015."], "Câu đúng khách quan, nêu bối cảnh và dẫn vào chủ đề. Câu hỏi tu từ và “right?” mang tính văn nói; giai thoại cá nhân không phù hợp mở bài học thuật.", WP_TUITION),
        W("Which outline best matches the thesis \"Although free tuition widens access, a shared-cost model is fairer\"?", ["Body 1: benefits of free tuition; Body 2: why sharing costs is fairer, with scholarships; Conclusion: restate support for shared costs", "Body 1: the history of universities; Body 2: student accommodation; Conclusion: universities are useful", "Body 1 and Body 2: only the benefits of free tuition; Conclusion: support for shared costs", "Body 1: problems of online learning; Body 2: solutions to online learning"], "Thesis có hai vế → Body 1 thừa nhận lợi ích miễn học phí, Body 2 chứng minh chia sẻ chi phí công bằng hơn, kết luận nhắc lại lập trường. Phương án 3 có thân bài mâu thuẫn với kết luận; các phương án khác lạc đề."),
        W("A draft introduction says \"I strongly believe university should be free\", but the conclusion says \"In conclusion, students should pay part of their fees.\" What is the main problem?", ["The conclusion contradicts the position stated in the introduction", "The conclusion is too short", "The essay contains too many linking words", "The introduction does not contain statistics"], "Lập trường đổi giữa mở bài và kết luận làm hỏng tính mạch lạc và hoàn thành nhiệm vụ. Mở bài không bắt buộc có số liệu; độ dài kết luận không phải lỗi chính ở đây."),
      ],
    },
    {
      title: "Đoạn thân bài PEEL, phản biện và bác bỏ",
      type: "VIDEO",
      skill: "WRITING",
      durationMin: 22,
      summary: "Đoạn thân bài B2 cần câu chủ đề rõ, giải thích, ví dụ thuyết phục và câu nối về luận điểm. Bài học luyện mô hình PEEL, cách nêu ý phản đối rồi bác bỏ, chọn bằng chứng mạnh và loại câu lạc đề.",
      knowledge: `# Kỹ năng
Đoạn thân bài PEEL | Point (câu chủ đề) → Explain (giải thích) → Example (ví dụ, số liệu) → Link (nối về luận điểm / thesis) | Mỗi đoạn chỉ một ý chính; khoảng 80–110 từ cho bài 250 từ | Point: thuế thay đổi hành vi → Explain: giá tăng thì mua ít → Example: Mexico → Link: ủng hộ đánh thuế
Phản biện và bác bỏ | Nêu ý phản đối (Critics argue that…) → thừa nhận một phần (Admittedly…) → bác bỏ (however, this can be offset if…) | Chỉ thừa nhận mà không bác bỏ sẽ làm yếu lập trường | Critics argue the tax is unfair to the poor; however, the revenue can subsidise fresh food.
Chọn ví dụ thuyết phục | Ưu tiên báo cáo, nghiên cứu, chính sách cụ thể; tránh kể chuyện bạn bè hay khẳng định ai cũng biết | Ví dụ giả định cần điều kiện rõ: If…, for instance | A government health report shows that… thuyết phục hơn My friend…
Loại câu lạc đề | Mỗi câu phải phục vụ câu chủ đề; đọc lại từng câu và hỏi nó chứng minh điều gì | Câu đúng sự thật nhưng không liên quan vẫn làm mất điểm mạch lạc | Đoạn về thuế đồ uống có đường không cần câu về món chay ở nhà hàng

# Mẫu câu
Nêu ý phản đối | Critics argue that… / It could be argued that… | Mở phần counter-argument | It could be argued that the tax limits personal freedom.
Bác bỏ | However, this argument overlooks… / This concern can be addressed by… | Luôn đi sau phần phản đối | However, this argument overlooks the long-term health costs.

# Từ vựng
revenue | /ˈrevənjuː/ | n | nguồn thu | The tax generates significant revenue.
subsidise | /ˈsʌbsɪdaɪz/ | v | trợ giá | The revenue could subsidise fresh vegetables.
offset | /ˈɒfset/ | v | bù đắp | The cost can be offset by lower medical bills.
obesity | /əʊˈbiːsəti/ | n | béo phì | Childhood obesity is a growing concern.
consumption | /kənˈsʌmpʃn/ | n | sự tiêu thụ | Consumption of sugary drinks fell.
overlook | /ˌəʊvəˈlʊk/ | v | bỏ qua, xem nhẹ | This view overlooks the benefits.`,
      items: [
        W("What is the best order for these sentences to form a PEEL paragraph?", ["B – D – A – C", "D – B – C – A", "A – B – D – C", "B – A – C – D"], "B là Point (câu chủ đề), D là Explain (giá tăng thì mua ít), A là Example (Mexico), C là Link (This shows… strengthens the case). Đặt ví dụ trước câu chủ đề hoặc kết luận trước ví dụ sẽ phá vỡ logic đoạn.", WP_PEEL),
        W("Which sentence presents a counter-argument and rebuts it effectively?", ["Critics argue that such taxes hit low-income families hardest; however, this effect can be offset if the revenue is used to subsidise fresh fruit and vegetables.", "Some people disagree with this tax, but they are simply wrong.", "Critics argue that such taxes hit low-income families hardest, and this is completely true.", "However, sugary drinks are delicious and popular."], "Câu đúng nêu ý phản đối cụ thể rồi bác bỏ bằng giải pháp. Câu 2 bác bỏ không có lý do; câu 3 thừa nhận mà không phản hồi, làm yếu lập trường; câu 4 không phải lập luận.", WP_SUGAR),
        W("Which sentence is off-topic in this paragraph?", ["Sentence 3", "Sentence 1", "Sentence 2", "Sentence 4"], "Đoạn bàn về nguồn thu từ thuế đồ uống có đường; câu 3 nói nhà hàng có món chay, không liên quan đến luận điểm. Câu 1 là Point, câu 2 là Example, câu 4 là Link.", WP_OFFTOPIC),
        W("After the example about Mexico, which sentence best links the evidence back to the main point?", ["This suggests that even a modest price increase can lead to a meaningful reduction in consumption.", "Mexico is a large country in Latin America.", "Prices are very important in every economy.", "In addition, many people enjoy soft drinks."], "Câu Link phải rút ra ý nghĩa của ví dụ cho luận điểm (giá tăng → tiêu thụ giảm). Thông tin địa lý về Mexico, câu khái quát về kinh tế và câu thêm ý mới đều không nối về luận điểm."),
        W("Which piece of evidence would be most convincing in an academic essay?", ["A government health report showing that teenagers get most of their added sugar from soft drinks", "My friend drinks cola every day and he has gained weight.", "Everybody knows that sugar is bad for you.", "Some people say that sugary drinks are tasty."], "Báo cáo của cơ quan chính phủ là bằng chứng khách quan, có nguồn. Chuyện của một người bạn là giai thoại; “everybody knows” là khẳng định không chứng minh; ý về khẩu vị không phục vụ lập luận."),
        W("Which sentence introduces a concession correctly?", ["Admittedly, a tax alone cannot solve the obesity problem, but it can form part of a wider strategy.", "Although a tax alone cannot solve the problem, but it can help.", "Despite a tax alone cannot solve the problem, it can help.", "Admittedly, a tax alone can solve every problem, so nothing else is needed."], "Admittedly + thừa nhận hạn chế + but + khẳng định lại là cấu trúc nhượng bộ chuẩn. Câu 2 sai vì dùng cả Although và but; câu 3 sai vì Despite phải đi với danh từ / V-ing; câu 4 không phải nhượng bộ và phóng đại."),
        W("Which is the best topic sentence for a paragraph about the economic benefits of the tax?", ["Another advantage of a sugar tax is that it generates revenue which can be reinvested in public health.", "Sugar is produced from sugar cane and sugar beet.", "There are many things to say about money.", "In conclusion, taxes are good for society."], "Câu chủ đề tốt nêu rõ ý chính của đoạn (nguồn thu tái đầu tư cho y tế) và có từ chuyển ý (Another advantage). Các phương án khác lạc đề, quá mơ hồ hoặc dùng sai “In conclusion” ở thân bài."),
      ],
    },
    {
      title: "Liên kết, đa dạng câu và từ ngữ học thuật",
      type: "VIDEO",
      skill: "WRITING",
      durationMin: 20,
      summary: "Tiêu chí B2 đòi hỏi liên kết mạch lạc, cấu trúc câu đa dạng và từ ngữ học thuật chính xác. Bài học luyện chọn từ nối đúng logic, kết hợp câu tránh lỗi comma splice, danh từ hoá và rào đón khi đưa ra nhận định.",
      knowledge: `# Kỹ năng
Từ nối đúng quan hệ logic | Thêm ý: Furthermore, Moreover; đối lập: However, Nevertheless; kết quả: Therefore, As a result; ví dụ: For instance | Mỗi đoạn 2–3 từ nối là đủ; dùng sai quan hệ logic còn tệ hơn không dùng | Online courses are flexible. However, they require self-discipline.
Đa dạng cấu trúc câu | Kết hợp câu đơn, câu ghép, câu phức, cụm phân từ, mệnh đề quan hệ | Tránh lỗi comma splice (nối hai câu bằng dấu phẩy) và câu cụt | Lacking training, many teachers struggle with technology.
Từ ngữ học thuật | Thay cụm thông tục: go up a lot → rise considerably, get → obtain, big → significant | Không dùng từ hoa mỹ sai ngữ cảnh | The number of students has risen considerably.
Rào đón (hedging) khi viết | may, might, tend to, is likely to, some, to some extent | Tránh khẳng định tuyệt đối (all, always, definitely) khi không có bằng chứng | Social media may contribute to loneliness among some teenagers.

# Ngữ pháp
Danh từ hoá | Động từ / tính từ → danh từ: grow → growth, decide → decision, available → availability | Giúp câu trang trọng, cô đọng | The rapid growth of cities has led to a housing shortage.
Cụm phân từ đầu câu | V-ing / V3 + …, S + V (hai vế cùng chủ ngữ) | Khác chủ ngữ sẽ thành lỗi dangling modifier | Faced with rising costs, many families cut spending.

# Từ vựng
considerably | /kənˈsɪdərəbli/ | adv | đáng kể | Costs have risen considerably.
self-discipline | /ˌself ˈdɪsəplɪn/ | n | tính kỷ luật tự giác | Online learning requires self-discipline.
contribute to | /kənˈtrɪbjuːt tə/ | v | góp phần gây ra | Stress may contribute to poor sleep.
vocational | /vəʊˈkeɪʃənl/ | adj | thuộc về nghề | Vocational training addresses skills shortages.
shortage | /ˈʃɔːtɪdʒ/ | n | sự thiếu hụt | There is a shortage of affordable housing.
address | /əˈdres/ | v | giải quyết | Governments must address the problem.`,
      items: [
        W("Online courses offer students a great deal of flexibility. _____, they require a high level of self-discipline.", ["However", "Therefore", "For instance", "In addition"], "Hai câu đối lập (ưu điểm linh hoạt ↔ đòi hỏi kỷ luật) → However. Therefore chỉ kết quả, For instance chỉ ví dụ, In addition thêm ý cùng chiều."),
        W("The number of Vietnamese students studying abroad has _____ over the last decade.", ["risen considerably", "gone up a lot", "got bigger and bigger", "become very much"], "“risen considerably” là cách diễn đạt học thuật chuẩn cho xu hướng tăng. “gone up a lot”, “got bigger and bigger” mang tính văn nói; “become very much” sai ngữ pháp."),
        W("Which sentence best combines \"Many teachers lack training. They cannot use technology effectively.\"?", ["Lacking adequate training, many teachers are unable to use technology effectively.", "Many teachers lack training, they cannot use technology effectively.", "Because many teachers lack training. They cannot use technology effectively.", "Many teachers lack training and they cannot and use technology."], "Cụm phân từ Lacking… cùng chủ ngữ “many teachers” tạo câu phức gọn và đa dạng. Câu 2 là lỗi comma splice; câu 3 có mệnh đề Because đứng một mình (câu cụt); câu 4 sai cấu trúc."),
        W("Which revision avoids repeating \"smartphones\" correctly? Original: \"Smartphones are useful for learning. However, smartphones can also distract students.\"", ["Smartphones are useful for learning. However, these devices can also distract students.", "Smartphones are useful for learning. However, it can also distract students.", "Smartphones are useful for learning. However, they phones can also distract students.", "Smartphones are useful for learning. However, this can also distract students."], "“these devices” thay thế số nhiều chính xác và tăng liên kết. “it” và “this” không hợp số với smartphones (số nhiều); “they phones” sai ngữ pháp."),
        W("Which sentence is most suitable for an academic essay?", ["Governments should invest more in vocational training to address skills shortages.", "Governments gotta put more cash into job training.", "I reckon the government should do loads more about training.", "Vocational training is, like, super important."], "Câu đúng dùng từ học thuật (invest, vocational, address, skills shortages). “gotta”, “cash”, “reckon”, “loads”, “like, super” đều là văn nói thông tục."),
        W("Which sentence makes the claim appropriately cautious?", ["Social media may contribute to feelings of loneliness among some teenagers.", "Social media definitely causes loneliness in all teenagers.", "Social media is the only cause of loneliness.", "Every teenager who uses social media is lonely."], "may contribute to + some là rào đón phù hợp khi bằng chứng chưa tuyệt đối. Các câu còn lại dùng definitely, all, the only, every: khẳng định quá mức, dễ bị phản bác."),
        W("Which sentence uses nominalisation to create a formal style?", ["The rapid growth of cities has led to a shortage of affordable housing.", "Cities are growing fast, so there isn't enough cheap housing.", "Cities grow and houses are not cheap.", "Because cities grow fast, so housing is not enough."], "growth (từ grow) và shortage là danh từ hoá, làm câu cô đọng, trang trọng. Câu 2 đúng nhưng thông tục; câu 3 rời rạc; câu 4 sai vì dùng cả Because và so."),
      ],
    },
    {
      title: "Kiểm tra chương 3: Viết thư và bài luận",
      type: "QUIZ",
      skill: "WRITING",
      durationMin: 25,
      summary: "10 câu kiểm tra các quyết định quan trọng khi viết Task 1 và Task 2: câu mục đích, giọng văn, thesis, bác bỏ, liên kết, câu lạc đề, kết luận và yêu cầu số từ.",
      items: [
        W("You bought an online course, but some materials were missing. Which sentence best states the purpose of your letter to the company?", ["I am writing to express my dissatisfaction with the online course I purchased on 3 May and to request a partial refund.", "I am writing to you because of the course.", "Your course is the worst I have ever seen in my life.", "I purchased a course from your website on 3 May."], "Câu đúng nêu rõ hai mục đích (bày tỏ không hài lòng + yêu cầu hoàn tiền một phần) kèm chi tiết. Câu 2 quá mơ hồ; câu 3 xúc phạm, phóng đại; câu 4 chỉ kể sự việc, chưa nêu mục đích."),
        W("Which request is appropriately formal?", ["I would be grateful if you could send me the missing materials by the end of this week.", "Send me the missing stuff ASAP.", "Can u send the materials?", "I demand that you send them now, or else."], "“I would be grateful if you could…” là yêu cầu lịch sự chuẩn trong thư trang trọng. “stuff”, “ASAP”, “u” là văn nói / viết tắt; “or else” mang tính đe doạ."),
        W("Task 1 asks you to reply to a close friend. Which opening is most natural?", ["Thanks so much for your last email. It was great to hear about your new job!", "I am writing to acknowledge receipt of your correspondence.", "Dear Sir or Madam, thank you for your letter.", "To whom it may concern, how are you?"], "Thư cho bạn thân cần giọng thân mật, tự nhiên. Ba phương án còn lại dùng công thức thư trang trọng, không phù hợp người nhận."),
        W("Which is the best thesis statement for this essay?", ["Although working while studying can affect academic performance, I would argue that the practical experience and financial independence it provides outweigh this drawback.", "Working is something that many people do.", "There are both advantages and disadvantages of working.", "This essay is about young people and jobs."], "Đề hỏi lợi có lớn hơn hại không → thesis phải trả lời rõ (outweigh) và nêu lý do. Câu 3 chỉ nhắc lại rằng có cả lợi và hại mà không trả lời câu hỏi.", WP_WORK),
        W("Which sentence best rebuts the argument that part-time jobs leave students too tired to study?", ["This risk can be minimised if students limit their working hours to around ten per week.", "Students are always tired anyway.", "This is true, so students should stop studying.", "Some jobs take place at night."], "Bác bỏ hiệu quả là đưa ra điều kiện giảm rủi ro (giới hạn giờ làm). “always tired anyway” không có lý lẽ; câu 3 phi logic; câu 4 lại củng cố ý phản đối.", WP_WORK),
        W("Part-time work helps students develop time-management skills. _____, it allows them to build a network of professional contacts.", ["Furthermore", "Nevertheless", "As a result", "In contrast"], "Hai lợi ích cùng chiều → Furthermore (thêm ý). Nevertheless và In contrast báo đối lập; As a result sai vì mạng lưới quan hệ không phải hệ quả của kỹ năng quản lý thời gian."),
        W("Which sentence is off-topic in this paragraph?", ["Sentence 3", "Sentence 1", "Sentence 2", "Sentence 4"], "Đoạn nói về sự độc lập tài chính khi đi làm thêm; câu 3 về thư viện hiện đại không liên quan. Câu 1 là câu chủ đề, câu 2 giải thích, câu 4 nối về luận điểm.", WP_WORKPARA),
        W("Which is the most effective concluding sentence for this essay?", ["In conclusion, provided that working hours are kept reasonable, part-time employment offers students benefits that extend well beyond their degree.", "In conclusion, there are many different jobs in the world.", "In conclusion, I will now discuss a new idea: online learning.", "To sum up, work is work."], "Kết luận tốt nhắc lại lập trường kèm điều kiện đã nêu ở thân bài. Không đưa ý mới ở kết luận; câu chung chung hoặc lặp từ vô nghĩa không có giá trị.", WP_WORK),
        W("The government should _____ effective measures to reduce youth unemployment.", ["implement", "make up", "do on", "put off"], "Collocation học thuật: implement measures (thực hiện biện pháp). “make up” = bịa ra / bù lại, “put off” = trì hoãn, “do on” không tồn tại."),
        W("A candidate writes only 190 words for Task 2. What is the most likely result?", ["The essay will probably be penalised for not meeting the 250-word requirement", "The essay will get a higher score for being concise", "The word count will have no effect on the score", "The essay will be marked as a Task 1 letter"], "Task 2 yêu cầu tối thiểu 250 từ; viết thiếu thường bị trừ điểm hoàn thành nhiệm vụ vì ý không được phát triển đủ. Ngắn gọn không được cộng điểm khi chưa đạt yêu cầu."),
      ],
    },
  ],
};

// =====================================================================
// CHƯƠNG 4 — NÓI
// =====================================================================
const SP_ENGLISH: Psg = {
  title: "Part 2 – Solution discussion",
  content: "Situation: Your school wants to improve students' English speaking skills. Three options have been suggested: hiring native-speaker teaching assistants, setting up an English-speaking club after class, or using an AI speaking app at home. Which option do you think is the best?",
};
const SP_TRAFFIC: Psg = {
  title: "Part 2 – Solution discussion",
  content: "Situation: A medium-sized town is suffering from serious traffic congestion. Three solutions have been proposed: building a new ring road, improving the bus network, or encouraging flexible working hours. Which solution do you think is the best?",
};
const SP_TECH: Psg = {
  title: "Part 3 – Topic development",
  content: "Topic: Technology has changed the way we learn.\nSuggested ideas: access to information; online courses; distraction; [your own ideas]",
};
const SP_HEALTH: Psg = {
  title: "Part 2 – Solution discussion",
  content: "Situation: Your company wants to help its employees stay healthy. Three options are being considered: free gym membership, weekly yoga sessions in the office, or healthier food in the staff canteen. Which option do you think is the best?",
};
const SP_TOURISM: Psg = {
  title: "Part 3 – Topic development",
  content: "Topic: Tourism brings both benefits and problems to local communities.\nSuggested ideas: jobs; the environment; local culture; [your own ideas]",
};

const CH4: NcSection = {
  title: "Nói – Thảo luận giải pháp & phát triển chủ đề",
  lessons: [
    {
      title: "Part 1 – Tương tác xã hội: trả lời mở rộng tự nhiên",
      type: "VIDEO",
      skill: "SPEAKING",
      durationMin: 18,
      summary: "Part 1 gồm các câu hỏi về bản thân và đời sống. Ở mức B2, mỗi câu trả lời cần 2–4 câu theo công thức Answer – Reason – Example, mở đầu tự nhiên, chia thì đúng câu hỏi và biết hỏi lại khi chưa nghe rõ.",
      knowledge: `# Kỹ năng
Công thức trả lời Part 1: A + R + E | Answer (trả lời trực tiếp) → Reason (lý do) → Example / Detail (ví dụ cụ thể); 2–4 câu mỗi câu hỏi | Không trả lời một từ, cũng không nói quá dài lạc sang ý khác | Not very often. I usually ride my motorbike because… but I take the train when…
Mở đầu tự nhiên | To be honest, …; It depends, really; Quite a lot, I'd say; Not really, … | Dùng một cụm mở đầu rồi vào nội dung ngay; tránh lặp nguyên câu hỏi | To be honest, it depends on what I'm studying.
Xin nhắc lại câu hỏi | Sorry, could you say that again, please? / Do you mean…? | Hỏi lại một lần không bị trừ điểm; im lặng mới bị đánh giá thấp | Sorry, do you mean reading books or reading online?
Chia thì theo câu hỏi | Câu hỏi hiện tại → thói quen; How has… changed → hiện tại hoàn thành và so sánh quá khứ; Would you like… → would / I'd love to | Sai thì cơ bản ảnh hưởng tiêu chí ngữ pháp | A decade ago most people read newspapers, whereas now…

# Mẫu câu
Nêu sở thích | I'm really into… / I'm quite keen on… | Tự nhiên hơn I like… very much | I'm really into acoustic music.
So sánh trước và nay | A decade ago…, whereas now… | Dùng cho câu hỏi về sự thay đổi | A decade ago people wrote letters, whereas now they text.

# Từ vựng
at my own pace | /ət maɪ əʊn peɪs/ | phrase | theo tốc độ của riêng mình | I prefer working alone at my own pace.
perspective | /pəˈspektɪv/ | n | góc nhìn | Group study helps me see other perspectives.
clear my head | /klɪə(r) maɪ hed/ | idiom | thư giãn đầu óc | A walk helps me clear my head.
dramatically | /drəˈmætɪkli/ | adv | mạnh mẽ, đáng kể | Reading habits have changed dramatically.
eventually | /ɪˈventʃuəli/ | adv | cuối cùng | I'd probably come back eventually.
appreciate | /əˈpriːʃieɪt/ | v | trân trọng | Young people should appreciate peace.`,
      items: [
        S("Examiner: \"Do you prefer studying alone or with other people?\" Which answer is the best?", ["To be honest, it depends on what I'm studying. For vocabulary I prefer working alone at my own pace, but when I'm preparing for a discussion, studying with friends helps me see other perspectives.", "Alone.", "I prefer studying alone or with other people.", "Studying is very important for everyone in the world, and we must study hard every day."], "Câu đúng trả lời trực tiếp, có lý do và so sánh hai tình huống cụ thể. “Alone.” quá ngắn; câu 3 lặp nguyên câu hỏi; câu 4 là câu học thuộc chung chung, không trả lời."),
        S("Examiner: \"How has the way people read changed in your country?\" Which answer is the best?", ["Quite dramatically, I'd say. A decade ago most people read printed newspapers, whereas now the majority get their news from their phones, often in short articles or videos.", "People read.", "I like reading history books very much.", "Yes, it has changed."], "Câu hỏi về sự thay đổi → cần so sánh trước (A decade ago) và nay (whereas now). Câu 3 nói sở thích cá nhân, không trả lời sự thay đổi; câu 2 và 4 quá ngắn."),
        S("Examiner: \"What do you usually do to relax after work?\" Which answer is the best?", ["I usually go for a walk along the river near my house. It helps me clear my head after a day of teaching, and sometimes I listen to a podcast at the same time.", "I relax.", "Relaxing after work is an activity which is done by many people in many countries.", "I usually relaxed after I had worked."], "Câu đúng dùng hiện tại đơn cho thói quen, có chi tiết và lý do. Câu 3 nghe như học thuộc, không nói về bản thân; câu 4 sai thì (thói quen hiện tại phải dùng hiện tại đơn)."),
        S("You did not catch the examiner's question. What is the most appropriate thing to say?", ["Sorry, could you say that again, please?", "What?", "I don't know.", "(Stay silent and wait for the next question.)"], "Hỏi lại lịch sự là chiến lược hợp lệ và không bị trừ điểm. “What?” cộc lốc; “I don't know” và im lặng làm mất cơ hội ghi điểm."),
        S("Examiner: \"Would you like to live in another country in the future?\" Which answer is the best?", ["Possibly, yes. I'd love to spend a year or two in Australia, mainly to experience a different education system, although I'd probably come back to Vietnam eventually.", "No.", "I would like to living in another country.", "Australia is a country in the Southern Hemisphere with many kangaroos."], "Câu đúng dùng I'd love to + V, có lý do và ý cân nhắc (although…). Câu 3 sai ngữ pháp (would like to + V nguyên mẫu); câu 4 là thông tin địa lý, không trả lời câu hỏi."),
        S("Examiner: \"Do you think it's important to learn about history?\" Which answer follows the Answer – Reason – Example pattern?", ["Yes, definitely. Knowing history helps us understand why society is the way it is today. For example, learning about past wars helps young people appreciate peace.", "Yes, it is important, it is important.", "History. School. Teacher. Book.", "No, because history."], "Câu đúng có đủ Answer (Yes, definitely), Reason (helps us understand…) và Example (past wars…). Các phương án khác lặp từ, nói rời rạc hoặc lý do không hoàn chỉnh."),
        S("Examiner: \"How often do you use public transport?\" Which answer is the best?", ["Not very often, to be honest. I usually ride my motorbike because buses in my city don't run to a fixed schedule, but I take the train when I visit my hometown.", "Public transport means buses and trains.", "Sometimes, sometimes not, it depends, maybe.", "I am use it every day."], "Câu đúng trả lời tần suất, giải thích lý do và thêm ngoại lệ. Câu 2 định nghĩa thay vì trả lời; câu 3 vòng vo không có nội dung; câu 4 sai ngữ pháp (I use)."),
      ],
    },
    {
      title: "Part 2 – Thảo luận giải pháp: chọn, so sánh và loại phương án",
      type: "VIDEO",
      skill: "SPEAKING",
      durationMin: 22,
      summary: "Part 2 đưa ra một tình huống và ba giải pháp; thí sinh có 1 phút chuẩn bị, 2 phút trình bày. Bài học hướng dẫn chọn một phương án, đưa 2 lý do, so sánh và loại lịch sự hai phương án còn lại, rồi chốt lại.",
      knowledge: `# Kỹ năng
Khung trả lời Part 2 | Chọn 1 phương án → 2 lý do có ví dụ → so sánh và loại 2 phương án còn lại → chốt lại | Đề yêu cầu chọn một; nói cả ba đều tốt là không hoàn thành nhiệm vụ | I'd go for the club, mainly because… The app is convenient, but… So, all things considered…
Ghi chú trong 1 phút chuẩn bị | Ghi phương án chọn, 2 lý do và 1 điểm yếu của mỗi phương án còn lại, dạng từ khoá | Không viết cả câu vì không có thời gian đọc lại | club: cheap, regular practice / NS: costly / app: low motivation
Loại phương án lịch sự | X is convenient, but I'm not convinced it would… / X would be ideal, but… | Thừa nhận ưu điểm trước khi chỉ ra hạn chế thể hiện tư duy B2 | A ring road would help in the long run, but it would take years to build.
Tiêu chí so sánh | Chi phí, tốc độ có hiệu quả, số người hưởng lợi, tính bền vững | Dùng 1–2 tiêu chí xuyên suốt giúp lập luận chặt chẽ | better buses: cheaper, faster results, benefit more people

# Mẫu câu
Chọn phương án | I'd go for… / In my view, the most effective option would be… | Mở đầu phần trả lời | Having considered all three options, I'd go for the English club.
So sánh | Although X would…, it would be far more… than Y | So sánh hơn với far / much / considerably | Although a ring road is a long-term solution, it would be far more costly than better buses.
Chốt lại | So, all things considered, … offers the best balance between… | Dùng ở câu cuối | All things considered, better buses offer the best balance between cost and speed.

# Từ vựng
congestion | /kənˈdʒestʃən/ | n | tắc nghẽn | Traffic congestion is a serious problem.
feasible | /ˈfiːzəbl/ | adj | khả thi | The club is the most feasible option.
drawback | /ˈdrɔːbæk/ | n | nhược điểm | The main drawback is the cost.
in the long run | /ɪn ðə lɒŋ rʌn/ | phrase | về lâu dài | It will save money in the long run.
peer | /pɪə(r)/ | n | bạn cùng trang lứa | Students practise with their peers.
motivation | /ˌməʊtɪˈveɪʃn/ | n | động lực | Young learners may lack motivation.`,
      items: [
        S("Which answer gives the strongest justification?", ["I'd go for the English club, mainly because it gives students regular speaking practice with their peers at almost no cost. Native-speaker assistants would be ideal, but they're expensive, so the school could only afford a few hours a week.", "I choose the club because I like clubs.", "All three options are good, so I can't really choose one.", "The AI app is the best because technology is the future and everybody uses technology."], "Câu đúng nêu lựa chọn, lý do cụ thể (luyện thường xuyên, gần như miễn phí) và so sánh với phương án khác. Câu 3 không hoàn thành yêu cầu chọn; câu 2 và 4 có lý do chủ quan hoặc chung chung.", SP_ENGLISH),
        S("Which is the best way to reject the AI app option?", ["The AI app is convenient, but I'm not convinced it would work for younger students, who may lack the motivation to practise alone at home.", "The AI app is bad.", "I don't like phones, so the app is terrible.", "The AI app? No."], "Thừa nhận ưu điểm (convenient) rồi nêu hạn chế có lý do (thiếu động lực khi tự học) là cách loại phương án thuyết phục. Các câu khác thiếu lý do hoặc chỉ dựa vào sở thích cá nhân.", SP_ENGLISH),
        S("Which is the most natural way to begin your Part 2 answer?", ["Well, having considered all three options, I think the English club would be the most effective choice.", "Number two.", "Option one, option two and option three are suggested by the school.", "I will choose. Wait. Okay."], "Câu mở đầu tốt nêu ngay lựa chọn với cụm chuyển tiếp tự nhiên. “Number two.” cộc lốc; câu 3 chỉ đọc lại đề; câu 4 rời rạc, mất trôi chảy.", SP_ENGLISH),
        S("Which justification compares the options most effectively?", ["Improving the bus network seems the most practical solution. A ring road would take years to build and might simply attract more cars, whereas better buses could reduce the number of vehicles quite quickly.", "Buses are big and they carry people.", "I think the ring road, because roads are good for cars.", "Flexible working hours, because I like sleeping late."], "Câu đúng chọn phương án và đối chiếu trực tiếp với phương án khác bằng whereas (thời gian, hiệu quả). Câu 3 lý do lòng vòng; câu 4 dựa trên sở thích cá nhân.", SP_TRAFFIC),
        S("Which sentence compares two options most accurately?", ["Although a ring road would offer a long-term solution, it would be far more costly than improving the existing bus network.", "Ring road is more expensive than bus, more more.", "Ring road costly, bus cheap.", "A ring road is as more expensive as buses."], "Câu đúng dùng Although + so sánh hơn với far more… than. Câu 4 trộn sai as… as với more; câu 2 và 3 thiếu cấu trúc câu hoàn chỉnh.", SP_TRAFFIC),
        S("Which is the best way to sum up your choice at the end of Part 2?", ["So, all things considered, better buses offer the best balance between cost, speed and environmental impact.", "That's it.", "I don't know what else to say.", "So the ring road is good, the buses are good and the hours are also good."], "Câu chốt nhắc lại lựa chọn và tiêu chí so sánh. “That's it.” và “I don't know…” kết thúc yếu; câu cuối quay lại khen cả ba, mâu thuẫn với việc đã chọn.", SP_TRAFFIC),
        S("During the one-minute preparation time, what is the most useful thing to note down?", ["Your chosen option, two reasons for it and one weakness of each of the other options", "A full script of everything you are going to say", "Nothing, because it is better to improvise completely", "A list of difficult words that are not related to the topic"], "Ghi từ khoá theo khung (chọn – lý do – điểm yếu phương án khác) giúp nói mạch lạc trong 2 phút. Viết cả bài không kịp và dễ thành đọc; bỏ qua chuẩn bị dễ bị bí ý."),
      ],
    },
    {
      title: "Part 3 – Phát triển chủ đề: lý do, ví dụ, hệ quả",
      type: "VIDEO",
      skill: "SPEAKING",
      durationMin: 22,
      summary: "Part 3 yêu cầu nói về một chủ đề với các ý gợi ý, sau đó trả lời câu hỏi phụ. Bài học luyện chuỗi Reason – Example – Consequence, dàn ý có thêm ý riêng, từ tín hiệu chuyển ý và cách trả lời câu hỏi phụ có lập luận.",
      knowledge: `# Kỹ năng
Phát triển một ý: R + E + C | Reason (vì sao) → Example (ví dụ cụ thể, có tên, nơi chốn) → Consequence (hệ quả) | Mỗi ý gợi ý nói khoảng 30–40 giây; ví dụ cụ thể thuyết phục hơn câu khái quát | Online courses are accessible → a teacher in a remote province… → so she can improve her qualifications
Dàn ý Part 3 | Mở (giới thiệu chủ đề) → các ý gợi ý → 1 ý riêng → tóm tắt | Thêm ý riêng thể hiện khả năng mở rộng chủ đề | Introduce → access → online courses → distraction → my idea: instant feedback → summary
Từ tín hiệu chuyển ý | First of all…, Another point worth mentioning is…, Moving on to the downside…, Apart from the points mentioned… | Giúp giám khảo theo dõi bố cục, tăng điểm mạch lạc | Moving on to the downside, technology can be distracting.
Trả lời câu hỏi phụ | Nêu quan điểm → lý do → giới hạn hoặc ngoại lệ (That said…) | Câu hỏi phụ thường mở rộng chủ đề theo hướng xã hội; cần lập luận, không cần dài | I doubt it… Teachers motivate students… So their role will change rather than disappear.

# Mẫu câu
Thêm ý riêng | Apart from the points mentioned, I'd also like to add that… | Dùng sau khi đã nói hết các ý gợi ý | Apart from the points mentioned, I'd like to add that teachers can give instant feedback.
Nêu hệ quả | As a result, … / This means that… | Hoàn thiện chuỗi R + E + C | This means she can study without leaving her job.

# Từ vựng
accessible | /əkˈsesəbl/ | adj | dễ tiếp cận | Online courses make education more accessible.
qualification | /ˌkwɒlɪfɪˈkeɪʃn/ | n | bằng cấp | She wants to improve her qualifications.
distraction | /dɪˈstrækʃn/ | n | sự xao nhãng | Phones are a major distraction.
instant feedback | /ˈɪnstənt ˈfiːdbæk/ | n | phản hồi tức thì | Apps give learners instant feedback.
evaluate | /ɪˈvæljueɪt/ | v | đánh giá | Students must learn to evaluate sources.
supervised | /ˈsuːpəvaɪzd/ | adj | có giám sát | Supervised use may be acceptable.`,
      items: [
        S("Which is the best extension of the point \"Online courses make education more accessible\"?", ["Online courses make education far more accessible. For instance, a teacher in a remote province can now take a master's course from a university in Hanoi without leaving her job, which means she can improve her qualifications while still supporting her family.", "Online courses are accessible. Yes, very accessible.", "Online courses are accessible, and online courses are good, and online courses are popular.", "My brother has a new laptop."], "Câu đúng có đủ lý do, ví dụ cụ thể (giáo viên ở tỉnh xa học thạc sĩ) và hệ quả (vừa học vừa đi làm). Các câu khác lặp ý, không phát triển hoặc lạc đề.", SP_TECH),
        S("Which plan is the most effective for Part 3?", ["Introduce the topic, develop each suggested idea with reasons and examples, add an idea of your own, then summarise", "Talk only about the first idea for the whole time", "List all the ideas in one sentence and then stop", "Recite a memorised essay on a different topic"], "Dàn ý đầy đủ (mở – các ý – ý riêng – tóm tắt) giúp nói đủ thời gian và mạch lạc. Chỉ nói một ý hoặc liệt kê rồi dừng không phát triển chủ đề; bài học thuộc lạc đề bị đánh giá rất thấp.", SP_TECH),
        S("Which phrase moves to the next idea most effectively?", ["Moving on to the downside, technology can also be a major source of distraction.", "And, and, distraction.", "Next is distraction. Finish.", "I think that's all about technology."], "“Moving on to the downside” báo hiệu chuyển sang mặt trái, giúp người nghe theo dõi bố cục. Các phương án khác rời rạc hoặc kết thúc quá sớm.", SP_TECH),
        S("Which sentence best introduces an idea of your own?", ["Apart from the points mentioned, I'd also like to add that technology allows teachers to give students instant feedback.", "I don't have any other ideas.", "The suggested ideas are access, online courses and distraction.", "Another idea is that technology is technology."], "Cụm “Apart from the points mentioned…” dẫn vào ý mới (phản hồi tức thì) một cách tự nhiên. Câu 3 chỉ đọc lại đề; câu 4 vô nghĩa.", SP_TECH),
        S("Examiner: \"Do you think online learning will ever replace teachers completely?\" Which answer is the best?", ["I doubt it, at least not completely. Technology can deliver information efficiently, but teachers do much more than that: they motivate students and notice when someone is struggling. So I'd say the teacher's role will change rather than disappear.", "No.", "Yes, because computers are very clever.", "Online learning is learning on the internet."], "Câu đúng có quan điểm có rào đón (I doubt it), lý do cụ thể và kết luận cân bằng. “Yes, because computers are clever” lý do hời hợt; câu cuối chỉ định nghĩa."),
        S("Examiner: \"Should children under ten be allowed to use smartphones at school?\" Which answer is the best?", ["Generally speaking, I don't think so. Young children find it hard to control their screen time, and phones could stop them interacting with classmates. That said, supervised use for specific activities might be acceptable.", "Smartphones are quite expensive.", "No, never, absolutely never, phones are evil.", "I have a smartphone and I use it every day."], "Câu đúng nêu quan điểm, hai lý do và ngoại lệ (That said…), thể hiện tư duy B2. Câu 3 cực đoan, không lý do; câu 2 và 4 lạc trọng tâm."),
        S("Which sentence adds a consequence to the point \"Students can find information instantly online\"?", ["As a result, they may rely less on memorising facts and more on evaluating sources.", "For example, Google.", "Information is information.", "In addition, the internet was invented in the twentieth century."], "“As a result…” nêu hệ quả hợp lý của việc tìm thông tin nhanh. “For example, Google.” chỉ là ví dụ cụt; câu cuối thêm thông tin lịch sử không liên quan.", SP_TECH),
      ],
    },
    {
      title: "Câu hỏi phụ, rào đón và giữ mạch nói trôi chảy",
      type: "VIDEO",
      skill: "SPEAKING",
      durationMin: 18,
      summary: "Học các cụm câu giờ tự nhiên, rào đón quan điểm (I'd say, I suspect, on the whole), đồng ý hoặc phản đối một phần, hỏi lại để làm rõ, tự sửa lỗi nhanh và diễn đạt vòng khi quên từ để giữ độ trôi chảy.",
      knowledge: `# Kỹ năng
Câu giờ tự nhiên | That's an interesting question. Let me think… / I've never really thought about that, but… | Dùng tối đa một lần mỗi câu hỏi; tránh ừm, à kéo dài | That's a tricky one. I suppose…
Rào đón quan điểm | I'd say…, On the whole…, I suspect…, It's hard to say for sure, but…, To some extent… | Giúp ý kiến nghe chín chắn, tránh khẳng định tuyệt đối | It's hard to say for sure, but I suspect printed books will survive.
Đồng ý hoặc phản đối một phần | I can see why…, but I wouldn't go as far as… / Absolutely, and… / I'm not entirely convinced… | Luôn kèm lý do sau cụm đồng ý hoặc phản đối | I can see why people feel that way, but I wouldn't go as far as banning it.
Tự sửa lỗi và diễn đạt vòng | Sửa nhanh rồi nói tiếp (Sorry, I mean…); quên từ thì diễn đạt vòng (the process of…, when people…) | Dừng lâu hoặc chuyển sang tiếng Việt bị đánh giá thấp về độ trôi chảy | when large areas of forest are cut down (= deforestation)

# Mẫu câu
Hỏi lại để làm rõ | Sorry, do you mean…? | Thể hiện tương tác, không bị trừ điểm | Sorry, do you mean people moving to cities?
Dẫn ví dụ cá nhân | To give you an example from my own experience, … | Làm câu trả lời cụ thể, thuyết phục | To give you an example from my own experience, when I started teaching…

# Từ vựng
consolidate | /kənˈsɒlɪdeɪt/ | v | củng cố | Homework helps students consolidate learning.
urbanisation | /ˌɜːbənaɪˈzeɪʃn/ | n | đô thị hoá | Urbanisation affects family life.
on the whole | /ɒn ðə həʊl/ | phrase | nhìn chung | On the whole, cities offer more opportunities.
tricky | /ˈtrɪki/ | adj | khó, hóc búa | That's a tricky question.
suspect | /səˈspekt/ | v | đoán là, ngờ rằng | I suspect printed books will survive.
convinced | /kənˈvɪnst/ | adj | tin chắc | I'm not entirely convinced.`,
      items: [
        S("Which is the most natural way to buy time before answering a difficult question?", ["That's an interesting question. Let me think about it for a moment.", "Ummmmm… ummmm…", "I don't want to answer that.", "Next question, please."], "Cụm câu giờ tự nhiên cho thấy đang suy nghĩ mà vẫn giữ tương tác. Ừm kéo dài làm mất điểm trôi chảy; từ chối trả lời làm mất điểm nội dung."),
        S("Examiner: \"Is it better to live in a city or in the countryside?\" Which answer gives an opinion with appropriate hedging?", ["I'd say that, on the whole, cities offer more opportunities, although the countryside is probably better for raising young children.", "City. Definitely. Always.", "The countryside is one hundred percent better for everyone in every situation.", "I don't know anything about cities."], "“I'd say”, “on the whole”, “probably” giúp ý kiến chừng mực, có cân nhắc hai phía. Các phương án khác tuyệt đối hoá hoặc né tránh câu hỏi."),
        S("Examiner: \"Some people say homework should be banned. What do you think?\" Which answer is the best?", ["I can see why some people feel that way, but I wouldn't go as far as banning it. A small amount of well-designed homework can help students consolidate what they've learnt.", "Yes.", "That's a stupid idea.", "Homework is work that you do at home."], "Câu đúng đồng ý một phần rồi phản đối có lý do, giọng lịch sự. “That's a stupid idea” thiếu lịch sự; câu cuối chỉ định nghĩa từ."),
        S("While speaking, you say \"Yesterday I go to a conference.\" What should you do?", ["Quickly correct yourself, for example \"Sorry, I went to a conference yesterday\", and carry on", "Stop and apologise at length for the mistake", "Ignore it and keep using the same tense to sound consistent", "Ask the examiner to explain the grammar rule"], "Tự sửa nhanh cho thấy khả năng kiểm soát ngôn ngữ mà không ảnh hưởng độ trôi chảy. Xin lỗi dài dòng hoặc hỏi giám khảo làm gián đoạn bài nói; lặp lỗi làm mất điểm ngữ pháp."),
        S("Examiner: \"How do you think urbanisation affects family life?\" You are not sure what \"urbanisation\" means. What is the best response?", ["Sorry, do you mean the way more and more people are moving from the countryside to cities?", "I don't know this word, so I can't answer.", "Urbanisation? Pass.", "Talk about a completely different topic instead."], "Hỏi lại để xác nhận nghĩa là chiến lược giao tiếp hợp lệ. Từ chối hoặc nói lạc đề làm mất điểm nội dung."),
        S("Which phrase best introduces a personal example?", ["To give you an example from my own experience, when I started teaching, I…", "Example: me.", "For example, there are many examples.", "Examples are very important in speaking."], "Cụm dẫn ví dụ cá nhân tự nhiên, dẫn vào một trải nghiệm cụ thể. Các phương án còn lại không đưa ra ví dụ thật."),
        S("Examiner: \"Will people still buy printed books in twenty years?\" Which answer is the best?", ["It's hard to say for sure, but I suspect printed books will survive, perhaps as something people buy for pleasure rather than for study.", "Yes.", "Books will definitely disappear completely next year.", "I bought a book last week."], "Câu hỏi về tương lai nên dùng rào đón (hard to say, I suspect, perhaps) và có ý phát triển. Câu 3 khẳng định phi thực tế; câu 4 nói về quá khứ, không trả lời."),
      ],
    },
    {
      title: "Kiểm tra chương 4: Nói theo 3 phần VSTEP",
      type: "QUIZ",
      skill: "SPEAKING",
      durationMin: 25,
      summary: "10 câu kiểm tra cả 3 phần thi Nói: trả lời Part 1 tự nhiên, chọn và loại phương án ở Part 2, phát triển ý và trả lời câu hỏi phụ ở Part 3, cùng các chiến lược giữ mạch nói.",
      items: [
        S("Which answer gives the strongest justification?", ["I'd recommend healthier canteen food, since almost every employee eats there daily, so the benefits would reach everyone. A gym membership sounds attractive, but many people sign up and rarely go.", "The gym, because a gym is a gym.", "Yoga, because my sister does yoga.", "I think the company should do nothing at all."], "Câu đúng chọn rõ, lý do dựa trên số người hưởng lợi và loại phương án khác có căn cứ. Các câu khác lặp từ, dựa vào chuyện cá nhân hoặc không chọn phương án nào.", SP_HEALTH),
        S("Which is the most appropriate way to reject the yoga option?", ["Yoga sessions are a nice idea, but I'm not sure they would suit everyone, especially staff who work different shifts.", "Yoga is boring and stupid.", "Yoga? No way.", "Yoga comes from India."], "Thừa nhận ưu điểm rồi nêu hạn chế cụ thể (nhân viên làm ca khác nhau) là cách loại lịch sự và thuyết phục. Các câu khác thiếu lý do hoặc không liên quan.", SP_HEALTH),
        S("Which is the best extension of the idea \"Tourism creates jobs\"?", ["Tourism creates a wide range of jobs, not only in hotels but also for local farmers and craftspeople. In Hoi An, for instance, many families earn a living by making lanterns, which helps keep traditional skills alive.", "Tourism creates jobs, many jobs, a lot of jobs.", "Hoi An is a very beautiful town.", "Jobs are important for the economy of every country in the world."], "Câu đúng có lý do, ví dụ cụ thể (làm đèn lồng ở Hội An) và hệ quả (giữ nghề truyền thống). Các câu khác lặp từ, chỉ miêu tả hoặc quá chung.", SP_TOURISM),
        S("Which phrase moves to the problems of tourism most effectively?", ["Turning to the drawbacks, mass tourism can put serious pressure on the local environment.", "Problems now.", "Okay, environment, so, yes.", "That is everything about tourism."], "“Turning to the drawbacks” báo hiệu chuyển ý rõ ràng và đi kèm một luận điểm cụ thể. Các phương án khác rời rạc hoặc kết thúc quá sớm.", SP_TOURISM),
        S("Examiner: \"Should the government limit the number of tourists visiting popular sites?\" Which answer is the best?", ["In some cases, yes. For fragile places like Ha Long Bay, a daily limit could protect the environment, although it should be combined with fair pricing so that ordinary people can still visit.", "Yes, ban all tourists.", "Tourists like taking photos.", "No idea."], "Câu đúng có rào đón (In some cases), ví dụ cụ thể và điều kiện cân bằng. Câu 2 cực đoan; câu 3 lạc đề; câu 4 bỏ lỡ cơ hội ghi điểm."),
        S("Examiner: \"What kind of music do you enjoy?\" Which answer is the best?", ["I'm really into acoustic music, especially Vietnamese singer-songwriters. I find it relaxing, and the lyrics are often quite meaningful, so I listen to it while I'm marking papers.", "Music.", "I enjoy music. Music is enjoyable.", "I am enjoying music when I am a child."], "Câu đúng có cụm tự nhiên (I'm really into), lý do và tình huống cụ thể. Câu 4 sai thì (khi còn nhỏ phải dùng quá khứ); câu 3 lặp từ, không có nội dung."),
        S("Which sentence gives a cautious opinion most naturally?", ["As far as I can tell, most young people prefer shopping online.", "It is one hundred percent certain that all young people prefer shopping online.", "Young people online shopping prefer.", "Online shopping, young people, yes."], "“As far as I can tell” là rào đón tự nhiên khi đưa ra nhận định chung. Câu 2 tuyệt đối hoá; câu 3 sai trật tự từ; câu 4 không thành câu."),
        S("Examiner: \"Many people believe teachers deserve higher salaries. Do you agree?\" Which answer is the best?", ["Absolutely. Teachers shape the next generation, yet in many places their pay doesn't reflect the responsibility they carry. Higher salaries would also attract more talented graduates into the profession.", "Agree.", "Teachers teach students in schools.", "Yes, but no, but maybe yes."], "Câu đúng đồng ý mạnh (Absolutely) kèm hai lý do rõ ràng. “Agree.” quá ngắn; câu 3 chỉ mô tả; câu 4 mâu thuẫn, không có lập trường."),
        S("You suddenly forget the word \"deforestation\" while speaking. What is the best strategy?", ["Paraphrase it, for example \"when large areas of forest are cut down\"", "Stop speaking until you remember the word", "Switch to Vietnamese for that word", "Change the topic completely"], "Diễn đạt vòng giúp giữ mạch nói và vẫn truyền đạt đúng ý. Dừng lâu, chuyển tiếng Việt hoặc đổi chủ đề đều làm giảm điểm trôi chảy và nội dung."),
        S("Which sentence is the best way to conclude Part 3?", ["Overall, I believe tourism does more good than harm, provided it is managed carefully and local people share in the benefits.", "That's all I know.", "Tourism. Thank you.", "Now I would like to talk about education."], "Câu kết tốt tóm lại quan điểm và điều kiện. Các phương án khác kết thúc yếu hoặc chuyển sang chủ đề khác.", SP_TOURISM),
      ],
    },
  ],
};

// =====================================================================
// CHƯƠNG 5 — NGỮ PHÁP & TỪ VỰNG
// =====================================================================
const CH5: NcSection = {
  title: "Ngữ pháp & từ vựng nâng cao cho 4 kỹ năng",
  lessons: [
    {
      title: "Rút gọn mệnh đề quan hệ và cụm phân từ trong văn học thuật",
      type: "VIDEO",
      skill: "GRAMMAR",
      durationMin: 18,
      summary: "Mệnh đề quan hệ rút gọn (V-ing, V3) và cụm phân từ (Having V3) giúp câu viết cô đọng, đa dạng, rất hay gặp trong bài đọc và thông báo B2. Bài học phân biệt chủ động / bị động và lỗi chủ ngữ của cụm phân từ.",
      knowledge: `# Ngữ pháp
Rút gọn mệnh đề quan hệ chủ động | N + V-ing (thay cho who / which + động từ chủ động) | Dùng khi danh từ tự thực hiện hành động; hay gặp trong thông báo và văn học thuật | Candidates wishing to change their exam date must contact the office.
Rút gọn mệnh đề quan hệ bị động | N + V3 (thay cho who / which + be + V3) | Students interviewed = students who were interviewed | Students interviewed in the survey preferred blended learning.
Cụm phân từ hoàn thành | Having + V3, S + V | Hành động trong cụm xảy ra trước hành động chính; hai vế cùng chủ ngữ | Having read the report, the committee postponed the project.
Mệnh đề quan hệ không xác định | N, which / who / whose …, | Có dấu phẩy, không dùng that; whose + danh từ chỉ sở hữu | The teacher, whose methods were innovative, won an award.

# Kỹ năng
Nhận diện chủ động hay bị động | Hỏi: danh từ tự làm hành động (V-ing) hay bị tác động (V3)? | Bẫy thường đưa cả V-ing và V3 vào phương án | Built in 1908 → cây cầu được xây, nên dùng V3
Kiểm tra chủ ngữ của cụm phân từ | Chủ ngữ của mệnh đề chính phải là người / vật thực hiện hành động trong cụm phân từ | Lỗi dangling: Walking home, the rain started (sai) | Walking home, I got caught in the rain.

# Từ vựng
blended learning | /ˈblendɪd ˈlɜːnɪŋ/ | n | học kết hợp | Many universities now offer blended learning.
innovative | /ˈɪnəveɪtɪv/ | adj | đổi mới, sáng tạo | Her teaching methods are innovative.
committee | /kəˈmɪti/ | n | uỷ ban, hội đồng | The committee approved the proposal.
in advance | /ɪn ədˈvɑːns/ | phrase | trước, sớm | Please register in advance.
survey | /ˈsɜːveɪ/ | n | cuộc khảo sát | Over 500 teachers took part in the survey.`,
      items: [
        G("Students _____ in the survey said they preferred blended learning.", ["interviewed", "interviewing", "who interviewed", "were interviewed"], "Học sinh “được phỏng vấn” → bị động → rút gọn thành V3 “interviewed” (= who were interviewed). “interviewing / who interviewed” mang nghĩa chủ động (học sinh đi phỏng vấn người khác); “were interviewed” tạo hai động từ chính trong một câu."),
        G("_____ the report carefully, the committee decided to postpone the project.", ["Having read", "Having been read", "To read", "Read"], "Hội đồng đọc báo cáo trước rồi mới quyết định → Having + V3 (chủ động, xảy ra trước). “Having been read” là bị động, sai vì hội đồng là người đọc; “Read” đứng đầu câu thành câu mệnh lệnh."),
        G("The teacher, _____ methods were considered innovative, received a national award.", ["whose", "who", "which", "whom"], "Cần đại từ sở hữu đứng trước danh từ “methods” → whose (phương pháp của giáo viên). who / whom không đi trực tiếp với danh từ; which dùng cho vật."),
        G("Any candidate _____ to change their exam date must contact the office in advance.", ["wishing", "wished", "wishes", "to wish"], "Thí sinh tự “mong muốn” → chủ động → rút gọn V-ing “wishing” (= who wishes). “wishes” tạo thêm động từ chính; “wished” mang nghĩa bị động."),
        G("_____ in 1908, the bridge is one of the oldest in the city.", ["Built", "Building", "Having built", "To build"], "Cây cầu “được xây” → V3 “Built” (= The bridge, which was built in 1908…). “Building / Having built” là chủ động, ngụ ý cây cầu tự xây; “To build” chỉ mục đích."),
      ],
      bank: [{ source: "P5", tags: ["grammar-participle-phrases", "grammar-menh-de-quan-he"], count: 2 }],
    },
    {
      title: "Câu điều kiện hỗn hợp, thể giả định và đảo ngữ",
      type: "VIDEO",
      skill: "GRAMMAR",
      durationMin: 20,
      summary: "Các cấu trúc nâng cao giúp đạt điểm range ngữ pháp B2: điều kiện hỗn hợp, đảo ngữ Had / Should / Were, thể giả định sau essential, recommend, đảo ngữ Not only / Seldom và wish ở hiện tại.",
      knowledge: `# Ngữ pháp
Câu điều kiện hỗn hợp | If + S + had V3, S + would + V nguyên mẫu | Điều kiện trái với quá khứ → kết quả trái với hiện tại | If she had accepted the scholarship, she would be studying abroad now.
Đảo ngữ câu điều kiện | Had + S + V3, … / Should + S + V, … / Were + S + to V, … | Bỏ if, đưa trợ động từ lên đầu; văn phong trang trọng | Had I known earlier, I would have registered.
Thể giả định | It is essential / vital / important that + S + V nguyên mẫu; suggest / recommend that + S + V nguyên mẫu | Không thêm -s, không lùi thì | It is essential that every candidate bring an ID card.
Đảo ngữ với trạng từ phủ định | Not only / Seldom / Rarely / Never + trợ động từ + S + V | Tăng nhấn mạnh trong bài viết B2 | Not only did they finish on time, but they also saved money.
Wish ở hiện tại | S + wish + S + V2 (quá khứ đơn) | Diễn tả mong ước trái với hiện tại | I wish the government invested more in public transport.

# Kỹ năng
Xác định mốc thời gian của hai vế | Gạch các trạng từ (last year, now, today) để chọn đúng loại câu điều kiện | last year + now → điều kiện hỗn hợp | If he had studied harder last year, he would be at university now.
Dùng đảo ngữ trong bài viết | Mỗi bài luận 1–2 câu đảo ngữ là đủ để thể hiện range | Lạm dụng khiến văn gượng gạo | Rarely has a policy caused such debate.

# Từ vựng
essential | /ɪˈsenʃl/ | adj | thiết yếu | It is essential that students attend.
register | /ˈredʒɪstə(r)/ | v | đăng ký | You must register before Friday.
budget | /ˈbʌdʒɪt/ | n | ngân sách | The project stayed under budget.
valid | /ˈvælɪd/ | adj | còn hiệu lực | Please bring a valid ID card.
invest | /ɪnˈvest/ | v | đầu tư | The city invested heavily in public transport.`,
      items: [
        G("If she had accepted the scholarship last year, she _____ in Melbourne now.", ["would be studying", "would have studied", "will study", "had studied"], "Vế if nói về quá khứ (last year), vế chính nói về hiện tại (now) → điều kiện hỗn hợp: would + V (ở đây would be studying). “would have studied” là kết quả trong quá khứ, mâu thuẫn với “now”."),
        G("It is essential that every candidate _____ a valid ID card to the exam.", ["bring", "brings", "brought", "will bring"], "Sau “It is essential that” dùng thể giả định: động từ nguyên mẫu không chia, kể cả với chủ ngữ số ít. “brings” là lỗi phổ biến của người học."),
        G("_____ I known about the workshop earlier, I would have registered.", ["Had", "If", "Should", "Were"], "Đảo ngữ điều kiện loại 3: Had + S + V3 (= If I had known). “If I known” sai ngữ pháp; Should dùng cho loại 1, Were cho loại 2."),
        G("Not only _____ the project on time, but they also stayed under budget.", ["did they complete", "they completed", "they did complete", "completed they"], "Not only đứng đầu câu → đảo trợ động từ: Not only did + S + V. “they completed” không đảo; “completed they” đảo sai cách."),
        G("I wish the government _____ more in public transport instead of building new roads.", ["invested", "invests", "will invest", "has invested"], "Mong ước trái với hiện tại: wish + S + V2 (quá khứ đơn) → invested. Thì hiện tại, tương lai hay hiện tại hoàn thành không dùng sau wish theo nghĩa này."),
      ],
      bank: [{ source: "P5", tags: ["grammar-cau-truc-cau-gia-dinh-subjunctive-mood", "grammar-mood"], count: 2 }],
    },
    {
      title: "Collocation học thuật và từ vựng theo ngữ cảnh",
      type: "VIDEO",
      skill: "VOCABULARY",
      durationMin: 18,
      summary: "Điểm từ vựng B2 phụ thuộc nhiều vào collocation chính xác: conduct a study, tackle an issue, outweigh the drawbacks, be attributed to. Bài học hướng dẫn học từ theo cụm, phân biệt cặp dễ nhầm và luyện bài đọc nâng cao.",
      knowledge: `# Kỹ năng
Học từ theo cụm (collocation) | Ghi cả cụm động từ + danh từ: conduct a study, tackle an issue, raise awareness, have an effect on | Biết nghĩa từ đơn chưa đủ; sai collocation bị trừ điểm từ vựng | make an effect (sai) → have an effect (đúng)
Phân biệt cặp dễ nhầm | raise / rise / arise, outweigh / outnumber, affect / effect | Xem cấu trúc câu: raise cần tân ngữ, rise không có tân ngữ | raise awareness; prices rise
Sổ collocation theo chủ đề | Mỗi chủ đề (giáo dục, môi trường, y tế, công nghệ) ghi khoảng 10 cụm kèm ví dụ dùng được trong bài viết và bài nói | Ôn bằng cách tự đặt câu về chính mình | Giáo dục: bridge the gap, raise standards, drop out of school

# Từ vựng
conduct a study | /kənˈdʌkt ə ˈstʌdi/ | v | tiến hành nghiên cứu | Researchers conducted a study on sleep.
tackle | /ˈtækl/ | v | giải quyết (vấn đề khó) | We must tackle youth unemployment.
outweigh | /ˌaʊtˈweɪ/ | v | lớn hơn, vượt trội hơn | The benefits outweigh the drawbacks.
attribute to | /əˈtrɪbjuːt tə/ | v | quy cho | The decline is attributed to social media.
raise awareness | /reɪz əˈweənəs/ | v | nâng cao nhận thức | The campaign raises awareness of mental health.
viable | /ˈvaɪəbl/ | adj | khả thi | Online learning is a viable alternative.
voice concerns | /vɔɪs kənˈsɜːnz/ | v | bày tỏ lo ngại | Experts have voiced concerns about AI.`,
      items: [
        V("The new policy is expected to _____ a significant effect on rural schools.", ["have", "make", "do", "give"], "Collocation đúng: have an effect on (có tác động đến). “make an effect” và “do an effect” không tự nhiên; “give an effect” sai collocation."),
        V("Researchers have _____ a large-scale study into the effects of screen time on sleep.", ["conducted", "made", "played", "held up"], "conduct a study = tiến hành nghiên cứu (văn học thuật). “make a study” ít dùng theo nghĩa này; “played / held up” sai nghĩa."),
        V("The government must _____ the issue of youth unemployment before it gets worse.", ["tackle", "beat", "hit", "push"], "tackle an issue / a problem = giải quyết một vấn đề khó. beat, hit, push không kết hợp với “issue” theo nghĩa giải quyết."),
        V("Despite the high cost, the benefits of the programme far _____ the drawbacks.", ["outweigh", "overcome", "overtake", "outnumber"], "outweigh = có giá trị lớn hơn. Bẫy: outnumber chỉ vượt về số lượng; overcome là vượt qua khó khăn; overtake là vượt lên (xe, doanh số)."),
        V("The decline in reading habits has been _____ to the rise of social media.", ["attributed", "blamed", "caused", "resulted"], "be attributed to = được quy cho. “blamed” phải đi với on (blamed on); “caused” không đi với to; “resulted” là nội động từ, không dùng bị động."),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
    {
      title: "Câu bị động, danh từ hoá và giọng văn khách quan",
      type: "VIDEO",
      skill: "GRAMMAR",
      durationMin: 18,
      summary: "Văn học thuật ưa dùng bị động khách quan (It is estimated that…), bị động với to-infinitive và danh từ hoá. Bài học ôn các dạng bị động nâng cao, cách chọn từ loại và luyện nhận diện lỗi sai trong câu.",
      knowledge: `# Ngữ pháp
Bị động khách quan | It is said / believed / estimated that + mệnh đề | Nêu nhận định chung mà không cần chủ thể | It is estimated that the law will cut waste by 30%.
Bị động với to-infinitive | S + is believed / thought + to V / to have been V3 | to have been V3 cho sự việc bị động trong quá khứ | The results are believed to have been caused by a software error.
Bị động tương lai hoàn thành | will have been + V3 | Việc sẽ được hoàn tất trước một mốc tương lai | The bridge will have been completed by next year.
Bị động tiếp diễn | am / is / are being + V3 | Việc đang được thực hiện | A new curriculum is being introduced.
Danh từ hoá | decide → decision, increase (v) → an increase (n), fail → failure | Tạo câu cô đọng: The government's decision to… thay cho The government decided to… | There has been a sharp increase in applications.

# Kỹ năng
Chọn từ loại cho chỗ trống | Sau mạo từ, tính từ, sở hữu cách → danh từ; sau trợ động từ → động từ | Đọc cả cụm trước và sau chỗ trống | a sharp ___ in → danh từ increase
Giữ giọng văn khách quan | Hạn chế I / you; dùng bị động, danh từ hoá, cấu trúc It is… that | Vẫn nêu ý kiến cá nhân ở mở bài và kết luận Task 2 | It is widely believed that… thay cho Everybody thinks…

# Từ vựng
estimate | /ˈestɪmeɪt/ | v | ước tính | It is estimated that 30% of waste is plastic.
widespread | /ˈwaɪdspred/ | adj | lan rộng | The decision caused widespread protests.
protest | /ˈprəʊtest/ | n | cuộc phản đối | There were protests in several cities.
application | /ˌæplɪˈkeɪʃn/ | n | đơn đăng ký | Applications for vocational courses rose.
objective | /əbˈdʒektɪv/ | adj | khách quan | Academic writing should sound objective.`,
      items: [
        G("It _____ that the new law will reduce plastic waste by thirty percent.", ["is estimated", "estimates", "is estimating", "has estimate"], "Cấu trúc bị động khách quan: It is estimated that + mệnh đề. “It estimates” vô nghĩa vì “it” không thể ước tính; “has estimate” sai dạng động từ."),
        G("The new bridge _____ by the end of next year.", ["will have been completed", "will have completed", "will be completing", "has been completed"], "Cây cầu “được hoàn thành” trước mốc tương lai (by the end of next year) → bị động tương lai hoàn thành. “will have completed” là chủ động; “has been completed” là hiện tại hoàn thành, không hợp mốc tương lai."),
        G("The government's _____ to raise taxes caused widespread protests.", ["decision", "decide", "decisive", "decided"], "Sau sở hữu cách “The government's” cần danh từ → decision (danh từ hoá của decide). decisive là tính từ; decide / decided là động từ."),
        G("A new curriculum _____ in primary schools at the moment.", ["is being introduced", "is introducing", "has introduced", "introduces"], "“at the moment” → tiếp diễn; chương trình “được đưa vào” → bị động: is being + V3. Các phương án còn lại đều là chủ động."),
        G("There has been a sharp _____ in the number of students applying for vocational courses.", ["increase", "increasing", "increased", "increasingly"], "Sau mạo từ + tính từ (a sharp) cần danh từ → increase. increasingly là trạng từ; increased / increasing là phân từ."),
        G("The errors are believed _____ by a fault in the software.", ["to have been caused", "to cause", "being caused", "to be causing"], "Lỗi “được gây ra” trong quá khứ → bị động với to-infinitive hoàn thành: be believed to have been V3. “to cause / to be causing” mang nghĩa chủ động (lỗi gây ra cái khác)."),
      ],
      bank: [{ source: "P5", tags: ["grammar-error-recognition-advanced-level", "grammar-error-recognition-intermediate-level"], count: 2 }],
    },
    {
      title: "Kiểm tra chương 5: Ngữ pháp và từ vựng B2",
      type: "QUIZ",
      skill: "GRAMMAR",
      durationMin: 20,
      summary: "Bài kiểm tra tổng hợp các cấu trúc nâng cao (nhượng bộ, đảo ngữ, điều kiện hỗn hợp, mệnh đề quan hệ, giả định) và collocation học thuật dùng cho cả bài viết lẫn bài nói.",
      items: [
        G("_____ the economic downturn, many companies continued to invest in staff training.", ["Despite", "Although", "Because of", "However"], "Theo sau là cụm danh từ (the economic downturn) và hai vế đối lập → Despite. Although cần mệnh đề; Because of sai nghĩa; However là trạng từ nối câu, không đứng trước cụm danh từ."),
        G("Seldom _____ such a well-organised conference.", ["have I attended", "I have attended", "I attended", "attended I"], "Seldom đứng đầu câu → đảo ngữ: Seldom + trợ động từ + S + V3. Không đảo hoặc đảo động từ chính (attended I) đều sai."),
        G("If the city had invested in public transport twenty years ago, traffic _____ so bad today.", ["would not be", "would not have been", "will not be", "had not been"], "Điều kiện quá khứ (twenty years ago) → kết quả hiện tại (today) → câu điều kiện hỗn hợp: would + V nguyên mẫu. “would not have been” là kết quả trong quá khứ, mâu thuẫn với “today”."),
        G("The proposal, _____ was submitted last week, is still under review.", ["which", "that", "what", "who"], "Mệnh đề quan hệ không xác định (có dấu phẩy) chỉ vật → which. “that” không dùng sau dấu phẩy; “what” không làm đại từ quan hệ sau danh từ; “who” chỉ người."),
        G("_____ by the unexpected results, the researchers decided to repeat the experiment.", ["Surprised", "Surprising", "Having surprised", "To surprise"], "Các nhà nghiên cứu “bị làm cho ngạc nhiên” → V3 Surprised. “Surprising” nghĩa là gây ngạc nhiên cho người khác; “Having surprised” là chủ động."),
        G("The committee recommended that the deadline _____ by two weeks.", ["be extended", "is extended", "extends", "was extending"], "Sau recommend that dùng thể giả định với động từ nguyên mẫu; hạn chót “được gia hạn” → be extended. “is extended” chia thì, không phải giả định."),
        V("The campaign aims to _____ awareness of mental health issues among teenagers.", ["raise", "rise", "arise", "grow"], "raise awareness = nâng cao nhận thức (raise là ngoại động từ, có tân ngữ). rise và arise là nội động từ, không có tân ngữ; grow awareness không phải collocation chuẩn."),
        V("For working adults, online learning has become a _____ alternative to traditional classes.", ["viable", "vivid", "visible", "various"], "viable alternative = lựa chọn khả thi. vivid (sống động), visible (nhìn thấy được), various (đa dạng) không phù hợp nghĩa và collocation."),
        V("The survey _____ a clear link between sleep quality and academic performance.", ["revealed", "told", "spoke", "said"], "A survey revealed / showed a link = khảo sát cho thấy mối liên hệ. told cần tân ngữ chỉ người; spoke và said không dùng với chủ ngữ “survey” theo cách này."),
        V("Many experts have _____ concerns about the impact of artificial intelligence on employment.", ["voiced", "talked", "spoken", "said"], "voice concerns = bày tỏ lo ngại (collocation học thuật). talked, spoken không đi trực tiếp với concerns; said concerns không tự nhiên."),
      ],
      bank: [{ source: "P5", tags: ["grammar-the-same-meaning-sentences", "grammar-total-english-grammar-intermediate-level", "grammar-infinitives", "grammar-gerunds"], count: 2 }],
    },
  ],
};

// =====================================================================
// CHƯƠNG 6 — CHIẾN LƯỢC & TỔNG ÔN
// =====================================================================
const T_GIG = `Lecturer: Let's turn now to what is often called the gig economy, where people work on short-term tasks, usually arranged through apps, rather than holding permanent jobs. Supporters point to flexibility: a student can deliver food between classes, and a parent can choose hours that fit around childcare. However, the picture is less attractive when we look more closely. Most gig workers have no sick pay, no paid holidays and no pension contributions. Their income can also change dramatically from one week to the next, depending on demand and on how the app's algorithm distributes tasks. Some governments have started to respond. In a few countries, courts have ruled that drivers for ride-hailing apps should be classified as employees rather than independent contractors. Whether this will become the norm is unclear, but it certainly signals a shift in how we define work.`;
const A_EXCHANGE = `Good afternoon, everyone. This is a reminder that the deadline for applications to the overseas teacher exchange programme has been extended by one week, to the twentieth of May. Applicants must include a copy of their B2 certificate and a letter of recommendation from their head teacher. Interviews will take place online in early June.`;
const T_FARM = `Lecturer: Urban farming is often presented as a way to feed growing cities. Rooftop gardens and vertical farms are certainly impressive, and they can supply fresh vegetables to nearby restaurants. But we should be realistic. Most urban farms grow leafy greens and herbs, which are light and quick to harvest. Staple crops such as rice and wheat need far more space than any city can offer. So rather than replacing traditional agriculture, urban farming is better seen as a complement to it. Its real value may lie elsewhere: in education, in bringing neighbours together, and in reconnecting city children with where their food comes from.`;
const A_FLIGHT = `Attention, passengers on flight VN 214 to Singapore. Due to a technical inspection, departure has been delayed by approximately ninety minutes. The new boarding time is eleven fifteen at gate twelve, not gate eight as previously shown. Passengers may collect a meal voucher from the service desk opposite gate ten.`;
const C_EXTENSION = `W: Thank you for agreeing to meet, Professor Hai. I wanted to ask about the possibility of extending my research deadline.
M: Of course. What's the situation?
W: Well, I've collected most of the survey data, but the response rate from the second school was much lower than expected. I'd like another three weeks to run a follow-up survey.
M: I see. Three weeks is quite a lot, given that the committee meets in early July. Could you manage with two?
W: Possibly, if I start the follow-up immediately. I've already drafted the questions.
M: Good. In that case, I'll support a two-week extension. But please send me a short progress report every Friday so I can show the committee you're on track.
W: That's very fair. Thank you.`;
const T_MULTI = `Lecturer: Today I want to challenge a common assumption: that multitasking makes us more productive. In fact, what we call multitasking is usually rapid task-switching. Each time we switch, the brain needs a moment to refocus, and these small delays add up. Studies have found that people who frequently switch between email and a main task can take significantly longer to finish, and they also make more errors. Interestingly, those who consider themselves skilled multitaskers often perform worst on such tests. The practical lesson is to group similar tasks together, for example by checking email at set times rather than constantly. It may feel less efficient, but the results suggest otherwise.`;
const R_MICRO: Psg = {
  title: "Microcredentials",
  content: `Universities have traditionally offered learning in large packages: a three- or four-year degree, followed perhaps by a master's programme. Increasingly, however, they are also selling much smaller units known as microcredentials: short, focused courses that certify a specific skill, such as data analysis or project management, and that can often be completed online in a few weeks.

Advocates argue that microcredentials suit a labour market in which skills become outdated quickly. A mid-career accountant, for example, may not want to return to university for two years but might happily spend a month learning to use new analytical software. Employers, too, are said to value evidence of up-to-date, practical skills.

Yet the picture is not entirely positive. Because there is no common standard, the quality of microcredentials varies enormously, and employers may struggle to judge what a particular certificate actually represents. Some critics also worry that the trend could fragment education, encouraging people to collect narrow skills while neglecting the broader critical thinking that longer programmes aim to develop.

Several countries are now trying to address the first of these concerns by creating national frameworks that specify the workload and level of each credential. If these efforts succeed, microcredentials could become a trusted complement to traditional degrees rather than a confusing alternative.`,
};
const WP_LANG: Psg = {
  title: "Task 2",
  content: "Some people think that children should start learning a foreign language at primary school, while others believe it is better to start at secondary school. Discuss both views and give your own opinion. Write at least 250 words.",
};
const SP_PARK: Psg = {
  title: "Part 2 – Solution discussion",
  content: "Situation: The park in your neighbourhood is often full of litter. Three solutions have been suggested: installing more rubbish bins, fining people who drop litter, or organising monthly volunteer clean-up days. Which solution do you think is the best?",
};
const WP_LIBRARY: Psg = {
  title: "Task 2",
  content: "Some people think governments should spend more money on public libraries, while others believe the money should go to digital services instead. Discuss both views and give your own opinion. Write at least 250 words.",
};
const SP_STRESS: Psg = {
  title: "Part 2 – Solution discussion",
  content: "Situation: Your university wants to reduce student stress before exams. Three options have been proposed: longer library opening hours, free counselling sessions, or a week without classes before the exams. Which option do you think is the best?",
};

const CH6: NcSection = {
  title: "Chiến lược đạt B2 & tổng ôn",
  lessons: [
    {
      title: "Chiến lược thời gian và xử lý câu khó trong bài Nghe – Đọc",
      type: "VIDEO",
      skill: "READING",
      durationMin: 20,
      summary: "Tổng hợp chiến lược phân bổ thời gian cho bài Nghe và bài Đọc, cách loại trừ phương án khi gặp câu khó, không để trống đáp án và luyện dạng câu hỏi mục đích của chi tiết trong bài giảng.",
      knowledge: `# Kỹ năng
Phân bổ thời gian bài Nghe | Dùng khoảng nghỉ giữa các phần để đọc trước câu hỏi phần sau; chọn đáp án ngay khi nghe, không chờ hết bài | Lỡ một câu thì đoán nhanh rồi chuyển sang câu tiếp theo để không mất cả cụm câu | Part 3: đọc 4–5 câu hỏi của bài giảng trước khi audio bắt đầu
Phân bổ thời gian bài Đọc | 60 phút cho 40 câu: khoảng 12 – 14 – 16 – 18 phút cho 4 bài | Ghi đáp án vào phiếu ngay sau mỗi bài, không dồn đến cuối giờ | Xong bài 1 trước phút 12, bài 2 trước phút 26
Xử lý câu khó bằng loại trừ | Loại trước phương án sai chắc chắn (thông tin không có trong bài, tuyệt đối hoá, sai đối tượng), rồi chọn trong các phương án còn lại | Không để trống: câu sai không bị trừ điểm | Còn 2 phương án → chọn phương án diễn đạt lại sát câu gốc nhất
Câu hỏi Why mention trong bài Nghe | Xác định chi tiết được nhắc đến để minh hoạ, phản bác hay chuyển ý | Tương tự dạng Why does the author mention ở bài Đọc | courts have ruled… → cho thấy cơ quan chức năng đang thay đổi cách nhìn

# Từ vựng
gig economy | /ˈɡɪɡ iˌkɒnəmi/ | n | nền kinh tế việc làm tự do ngắn hạn | The gig economy has grown rapidly.
algorithm | /ˈælɡərɪðəm/ | n | thuật toán | The app's algorithm distributes tasks.
contractor | /kənˈtræktə(r)/ | n | người làm theo hợp đồng độc lập | Drivers are treated as independent contractors.
pension | /ˈpenʃn/ | n | lương hưu | Gig workers rarely receive pension contributions.
norm | /nɔːm/ | n | điều phổ biến, chuẩn mực | Remote work may become the norm.
rule | /ruːl/ | v | phán quyết | The court ruled that the drivers were employees.`,
      items: [
        L(T_GIG, "What is the lecturer's main concern about the gig economy?", ["Workers lack job security and benefits", "The apps are difficult to use", "Students are working too many hours", "Customers have to pay too much"], "Sau “However, the picture is less attractive…”, người giảng nêu: không có lương ốm, nghỉ phép, lương hưu và thu nhập bấp bênh → thiếu an toàn việc làm và phúc lợi. Sinh viên giao đồ ăn chỉ là ví dụ về tính linh hoạt."),
        L(T_GIG, "Why does the lecturer mention court rulings?", ["To show that some authorities are reconsidering the status of gig workers", "To prove that all gig workers are now employees", "To criticise the prices charged by ride-hailing companies", "To explain how algorithms distribute tasks"], "Phán quyết của toà án được nêu sau “Some governments have started to respond” → minh hoạ việc một số nơi đang nhìn nhận lại tư cách người lao động. Chỉ “a few countries”, nên “all gig workers” là phóng đại."),
        L(T_GIG, "What does the lecturer imply about the future?", ["It is uncertain whether this change will spread", "All countries will soon ban gig work", "Gig work will disappear within a few years", "Courts will stop intervening in employment"], "“Whether this will become the norm is unclear” → chưa chắc thay đổi này có lan rộng không. Các phương án còn lại là dự đoán chắc chắn mà người giảng không đưa ra."),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
    {
      title: "Tự chấm bài Viết theo tiêu chí VSTEP B2",
      type: "VIDEO",
      skill: "WRITING",
      durationMin: 20,
      summary: "Hiểu 4 tiêu chí chấm Viết (hoàn thành nhiệm vụ, tổ chức – liên kết, từ vựng, ngữ pháp), phân bổ 20 phút cho Task 1 và 40 phút cho Task 2, cùng danh sách soát lỗi 5 phút cuối giờ.",
      knowledge: `# Kỹ năng
Bốn tiêu chí chấm Viết | Hoàn thành nhiệm vụ; Tổ chức và liên kết; Từ vựng; Ngữ pháp | Task 2 có trọng số gấp đôi Task 1 nên cần nhiều thời gian hơn | Trả lời thiếu ý của đề → mất điểm hoàn thành nhiệm vụ dù ngữ pháp tốt
Phân bổ 60 phút | Task 1 khoảng 20 phút; Task 2 khoảng 40 phút (5 phút dàn ý, 30 phút viết, 5 phút soát lỗi) | Có thể làm Task 2 trước nếu hay bị thiếu giờ | 5 phút dàn ý: thesis + 2 câu chủ đề + ví dụ
Danh sách soát lỗi 5 phút | Hoà hợp chủ ngữ – động từ; thì; mạo từ; số ít / số nhiều; dấu câu (comma splice) | Soát theo từng loại lỗi, không đọc lướt cả bài | The number of students … has (không phải have)
Nâng điểm từ vựng | Thay từ chung (good, bad, very) bằng từ chính xác (beneficial, detrimental, highly); dùng collocation | Không chèn từ khó sai ngữ cảnh | very useful → highly beneficial

# Từ vựng
streamline | /ˈstriːmlaɪn/ | v | đơn giản hoá, tối ưu | Technology streamlines everyday tasks.
detrimental | /ˌdetrɪˈmentl/ | adj | có hại | Excessive screen time is detrimental to sleep.
coherent | /kəʊˈhɪərənt/ | adj | mạch lạc | A coherent essay is easy to follow.
proofread | /ˈpruːfriːd/ | v | soát lỗi | Always proofread your essay before submitting it.
criterion | /kraɪˈtɪəriən/ | n | tiêu chí (số nhiều: criteria) | Task fulfilment is an important criterion.`,
      items: [
        W("Which revision most improves the vocabulary of this sentence: \"Many people think that technology is very good because it is very useful\"?", ["Many people believe that technology is highly beneficial because it streamlines everyday tasks.", "Many many people think technology is very very good.", "Many people think technology good because useful.", "People think tech is good, useful and nice."], "Câu đúng thay think → believe, very good → highly beneficial và đưa lý do cụ thể (streamlines everyday tasks). Các phương án khác lặp từ, sai ngữ pháp hoặc dùng từ thông tục (tech, nice)."),
        W("A Task 2 essay answers only one of the two questions in the prompt. Which criterion is most affected?", ["Task fulfilment", "Pronunciation", "Spelling", "Handwriting"], "Bỏ sót một phần yêu cầu của đề ảnh hưởng trực tiếp đến tiêu chí hoàn thành nhiệm vụ. Phát âm không thuộc bài Viết; chính tả thuộc tiêu chí từ vựng nhưng không phải vấn đề ở đây."),
        W("Which sentence is grammatically correct?", ["The number of students who own a laptop has increased significantly.", "The number of students who owns a laptop have increased significantly.", "The number of student who own laptop has increase significantly.", "A number of students has increased significantly their laptops."], "“The number of + N số nhiều” đi với động từ số ít (has), còn “students who own” chia theo students (số nhiều). Câu 2 đảo ngược cả hai; câu 3 thiếu -s, thiếu mạo từ, sai dạng increase; câu 4 sai cấu trúc."),
        W("A body paragraph lists three different ideas without explaining any of them. What is the best revision?", ["Focus on one main idea and develop it with an explanation and an example", "Add a fourth idea to make the paragraph richer", "Delete the topic sentence to make the paragraph shorter", "Move all the ideas to the conclusion"], "Đoạn văn B2 cần một ý chính được phát triển sâu (PEEL), không liệt kê nhiều ý hời hợt. Thêm ý hoặc bỏ câu chủ đề làm đoạn rời rạc hơn; đưa ý mới vào kết luận là sai bố cục."),
        W("In the last five minutes of the writing test, what should you check first?", ["Subject–verb agreement, verb tenses and articles", "Copy the whole essay again in neater handwriting", "Count every single word one by one", "Add new arguments to the conclusion"], "Lỗi hoà hợp chủ – vị, thì và mạo từ phổ biến và sửa nhanh được. Chép lại cả bài không kịp giờ; thêm luận điểm mới vào kết luận làm hỏng bố cục."),
        W("How should you divide the 60 minutes of the writing test?", ["About 20 minutes for Task 1 and 40 minutes for Task 2", "30 minutes for each task", "40 minutes for Task 1 and 20 minutes for Task 2", "10 minutes for Task 1 and 50 minutes for Task 2"], "Task 2 dài hơn (250 từ so với 120 từ) và có trọng số lớn hơn, nên phân bổ khoảng 20/40. Chia đều hoặc dành quá ít cho Task 1 (10 phút) khó viết đủ ý và đủ số từ."),
      ],
    },
    {
      title: "Tự đánh giá bài Nói: trôi chảy, phát âm và độ đa dạng",
      type: "VIDEO",
      skill: "SPEAKING",
      durationMin: 18,
      summary: "Nắm 4 tiêu chí chấm Nói và cách tự luyện hiệu quả: nhấn trọng âm từ nội dung, ngắt theo nhóm ý, tự ghi âm để sửa lỗi lặp, mở rộng cấu trúc câu và xử lý khi cạn ý ở Part 3.",
      knowledge: `# Kỹ năng
Bốn tiêu chí chấm Nói | Ngữ pháp; Từ vựng; Phát âm; Độ trôi chảy và phát triển ý (kèm tương tác) | Câu dài nhưng ngắt quãng nhiều vẫn bị đánh giá thấp về độ trôi chảy | Nói 3 câu mạch lạc tốt hơn 6 câu ngập ngừng
Nhấn trọng âm và ngắt nhóm ý | Nhấn từ mang nội dung (danh từ, động từ chính, tính từ); ngắt ngắn sau mỗi nhóm ý | Không đọc đều đều mọi từ | Cities offer far MORE JOB opportunities / especially in SERvices
Tự ghi âm và sửa lỗi lặp | Ghi âm câu trả lời, nghe lại, ghi 3 lỗi lặp nhiều nhất và luyện riêng | Học thuộc nguyên bài mẫu dễ bị nhận ra và trừ điểm | Lỗi hay gặp: quên -s, sai thì quá khứ, sai trọng âm từ dài
Khi cạn ý ở Part 3 | Thêm ý riêng, ví dụ cá nhân hoặc so sánh Việt Nam với nước khác | Không dừng sớm; không lặp nguyên văn ý đã nói | In Vietnam, for example, … whereas in Japan…

# Từ vựng
intelligibility | /ɪnˌtelɪdʒəˈbɪləti/ | n | mức độ dễ hiểu | Clear word stress improves intelligibility.
recurring | /rɪˈkɜːrɪŋ/ | adj | lặp đi lặp lại | Make a list of your recurring errors.
hesitation | /ˌhezɪˈteɪʃn/ | n | sự ngập ngừng | Too much hesitation lowers your fluency score.
worthwhile | /ˌwɜːθˈwaɪl/ | adj | đáng giá | Seeing students progress makes it worthwhile.
on top of that | /ɒn tɒp əv ðæt/ | phrase | thêm vào đó | On top of that, cities have better hospitals.`,
      items: [
        S("Which strategy best improves how easily the examiner understands you?", ["Stress the key content words and pause briefly between groups of ideas", "Speak as fast as possible to sound fluent", "Give every word exactly the same stress", "Lower your voice so that mistakes are less noticeable"], "Nhấn từ nội dung và ngắt theo nhóm ý giúp người nghe theo dõi dễ dàng. Nói quá nhanh, đều đều hoặc nói nhỏ đều làm giảm mức độ dễ hiểu."),
        S("Examiner: \"Why do people move to cities?\" Which answer shows the best fluency and coherence?", ["Mainly for work, I think. Cities offer far more job opportunities, especially in services and technology. On top of that, there are better schools and hospitals, which attracts young families.", "Because… um… job… and… um… school…", "People move to cities. Cities. Many people.", "Because, because, because of work."], "Câu đúng có ý chính, ví dụ và từ nối (On top of that, which) nên mạch lạc, trôi chảy. Các phương án khác ngập ngừng, lặp từ, không thành câu hoàn chỉnh."),
        S("Which sentence shows the widest grammatical range?", ["If I had known how useful English would be, I would have started learning it much earlier.", "I learn English. It is useful.", "English is useful and I like English.", "I am learn English since three years."], "Câu đúng dùng câu điều kiện loại 3 và mệnh đề danh từ (how useful English would be), thể hiện range ngữ pháp. Câu 4 sai cấu trúc (phải là I have been learning English for three years)."),
        S("What is the most useful way to practise speaking between lessons?", ["Record your answers, listen back and note recurring errors to fix", "Memorise model answers word for word", "Only read aloud from a textbook", "Practise silently in your head"], "Tự ghi âm giúp phát hiện lỗi lặp lại về phát âm, ngữ pháp và độ trôi chảy. Học thuộc bài mẫu dễ bị giám khảo nhận ra; đọc to hoặc nói thầm không luyện được phản xạ."),
        S("In Part 3, you run out of ideas after about a minute. What is the best thing to do?", ["Add an idea of your own or a personal example related to the topic", "Stop and say that you have finished", "Repeat what you have already said word for word", "Switch to an unrelated topic that you prepared"], "Thêm ý riêng hoặc ví dụ cá nhân giúp tiếp tục phát triển chủ đề. Dừng sớm làm mất điểm phát triển ý; lặp lại hoặc lạc đề đều bị đánh giá thấp."),
        S("Which syllable carries the main stress in the word \"development\"? (Capital letters show the stressed syllable.)", ["Syllable 2: de-VEL-op-ment", "Syllable 1: DE-vel-op-ment", "Syllable 3: de-vel-OP-ment", "Syllable 4: de-vel-op-MENT"], "development /dɪˈveləpmənt/ có trọng âm ở âm tiết thứ hai (VEL). Người Việt hay nhấn sai vào âm đầu hoặc âm cuối, làm từ khó nhận ra."),
      ],
    },
    {
      title: "Đề luyện tổng hợp 4 kỹ năng theo cấu trúc VSTEP",
      type: "READING",
      skill: "READING",
      durationMin: 30,
      summary: "Bài luyện kết hợp cả 4 kỹ năng: nghe thông báo, chọn thesis cho Task 2, trả lời tình huống Part 2 và đọc một bài nâng cao. Kèm cách làm đề đúng giờ và phân tích lỗi sau khi làm.",
      contentMd: `## Thời lượng các phần thi VSTEP

| Kỹ năng | Thời gian | Nội dung |
| --- | --- | --- |
| Nghe | khoảng 40 phút | 3 phần, 35 câu |
| Đọc | 60 phút | 4 bài, 40 câu |
| Viết | 60 phút | Task 1 thư (≥ 120 từ), Task 2 luận (≥ 250 từ) |
| Nói | khoảng 12 phút | 3 phần |

## Sau mỗi đề luyện

Phân loại từng câu sai: **không biết từ**, **hiểu sai câu hỏi**, **bị bẫy diễn đạt lại**, **thiếu thời gian**. Mỗi loại lỗi cần cách luyện riêng.`,
      knowledge: `# Kỹ năng
Làm đề tổng hợp đúng thời gian | Nghe khoảng 40 phút, Đọc 60 phút, Viết 60 phút, Nói khoảng 12 phút; luyện liền một buổi để quen áp lực | Bấm giờ từng phần và ghi lại phần mất nhiều thời gian nhất | Đọc vượt giờ → lần sau giới hạn 18 phút cho bài 4
Phân tích lỗi sau khi làm đề | Phân loại câu sai: không biết từ, hiểu sai câu hỏi, bị bẫy diễn đạt lại, thiếu thời gian | Mỗi loại lỗi có cách luyện riêng; không chỉ xem đáp án | Sai vì chọn thông tin cũ → luyện nghe từ báo hiệu thay đổi
Mục tiêu điểm B2 | Bậc 4 (B2) tương ứng điểm trung bình 4 kỹ năng từ 6.0 đến 8.0 trên thang 10 | Không để kỹ năng nào quá thấp kéo điểm trung bình xuống | Nghe 6.0, Đọc 6.5, Viết 6.0, Nói 6.5 → trung bình 6.25

# Từ vựng
extend | /ɪkˈstend/ | v | gia hạn | The deadline has been extended by a week.
recommendation | /ˌrekəmenˈdeɪʃn/ | n | sự giới thiệu, thư giới thiệu | Please include a letter of recommendation.
enforce | /ɪnˈfɔːs/ | v | thực thi | Fines are hard to enforce without patrols.
acquire | /əˈkwaɪə(r)/ | v | tiếp thu, đạt được | Young learners acquire pronunciation naturally.
litter | /ˈlɪtə(r)/ | v | xả rác | The park is often littered with plastic bags.`,
      items: [
        L(A_EXCHANGE, "What is the main purpose of the announcement?", ["To announce a later deadline for applications", "To introduce a new exchange programme", "To invite teachers to interviews this week", "To explain how to obtain a B2 certificate"], "“the deadline… has been extended by one week” → thông báo gia hạn nộp hồ sơ. Chương trình đã có từ trước (“a reminder”); phỏng vấn diễn ra đầu tháng Sáu, không phải tuần này."),
        L(A_EXCHANGE, "What must applicants include with their application?", ["A letter of recommendation from their head teacher", "A recorded video interview", "A copy of their passport", "A sample lesson plan"], "Hồ sơ gồm “a copy of their B2 certificate and a letter of recommendation from their head teacher”. Phỏng vấn trực tuyến là bước sau, không phải tài liệu nộp kèm."),
        W("Which is the best thesis statement for this essay?", ["Although starting later allows children to master their mother tongue first, I believe introducing a foreign language at primary school is more beneficial, as young learners acquire pronunciation more naturally.", "Learning languages is something that many children do.", "There are two views about when children should learn languages.", "Foreign languages are languages from other countries."], "Thesis tốt thừa nhận quan điểm đối lập (Although…), nêu rõ lập trường và lý do chính. Các câu còn lại không có quan điểm hoặc chỉ định nghĩa.", WP_LANG),
        S("Which answer gives the strongest justification?", ["I'd choose volunteer clean-up days, because they not only clean the park but also make residents feel responsible for it. Fines might work, but they're hard to enforce without staff to patrol the area.", "More bins, because bins are useful.", "All three solutions sound fine to me.", "Fines, because people who drop litter are terrible."], "Câu đúng chọn rõ, có lý do hai tầng (not only… but also) và loại phương án khác có căn cứ (khó thực thi). Các câu còn lại lý do lòng vòng, cảm tính hoặc không chọn.", SP_PARK),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
    {
      title: "Kiểm tra chương 6: Tổng ôn 4 kỹ năng",
      type: "QUIZ",
      durationMin: 30,
      summary: "Bài kiểm tra tổng ôn với câu hỏi từ cả 4 kỹ năng cùng ngữ pháp, từ vựng: bài giảng, bài đọc nâng cao, thư và bài luận, tình huống nói và câu hỏi phụ.",
      items: [
        L(T_FARM, "What is the speaker's view of urban farming?", ["It is useful but cannot replace traditional agriculture", "It will soon be able to feed entire cities", "It is a waste of valuable urban space", "It should focus on growing rice and wheat"], "“rather than replacing traditional agriculture, urban farming is better seen as a complement to it” → có ích nhưng không thay thế được nông nghiệp truyền thống. Lúa gạo, lúa mì cần quá nhiều diện tích nên không phù hợp."),
        L(T_FARM, "According to the speaker, where may the real value of urban farming lie?", ["In its social and educational benefits", "In growing staple crops for the city", "In supplying supermarkets across the country", "In significantly reducing food prices"], "“Its real value may lie elsewhere: in education, in bringing neighbours together, and in reconnecting city children…” → lợi ích giáo dục và xã hội. Bài chỉ nói cung cấp rau cho nhà hàng gần đó, không nói siêu thị toàn quốc hay giá thực phẩm."),
        W("Which sentence is most appropriate in a formal letter of complaint to a hotel manager?", ["I was disappointed to find that the room I had booked was not available on arrival.", "Your hotel totally ruined my holiday!!!", "Hey, the room thing was a complete mess.", "Rooms bad. Not happy."], "Câu đúng dùng giọng trang trọng (I was disappointed to find that…) và nêu sự việc cụ thể. Các câu khác cảm tính, thông tục hoặc không thành câu."),
        W("_____, the advantages of remote work appear to outweigh its disadvantages for most office employees.", ["All things considered", "For instance", "In contrast", "Moreover"], "Câu tổng kết, cân nhắc hai phía → All things considered (xét mọi mặt). For instance dẫn ví dụ; In contrast báo đối lập; Moreover thêm ý, không dùng để kết luận."),
        S("Examiner: \"Do you think social media has made people less sociable?\" Which answer is the best?", ["To some extent, yes. People often scroll through their phones instead of talking to those around them. On the other hand, social media helps people keep in touch with friends who live far away, so I'd say it has changed how we socialise rather than simply reduced it.", "Yes, social media is bad.", "Facebook was founded in 2004.", "I have a lot of friends on social media, maybe five hundred."], "Câu đúng có rào đón (To some extent), lập luận hai chiều và kết luận tinh tế. Các câu khác hời hợt, nêu dữ kiện không liên quan hoặc chỉ kể về bản thân."),
        S("Situation: a city must choose between banning old motorbikes, planting more trees or expanding the metro to reduce air pollution. Which opening is the best?", ["Having weighed up the three options, I'd say expanding the metro would make the biggest difference, mainly because it tackles the main source of pollution: private vehicles.", "Trees.", "There are three options in the question.", "I really don't like pollution."], "Câu mở đầu tốt chọn rõ phương án và nêu ngay lý do then chốt. “Trees.” cộc lốc; câu 3 chỉ đọc lại đề; câu 4 không trả lời yêu cầu chọn."),
        G("By the time the inspectors arrived, the staff _____ all the necessary documents.", ["had prepared", "have prepared", "prepare", "were prepared"], "By the time + quá khứ đơn → hành động hoàn tất trước đó dùng quá khứ hoàn thành: had prepared. “were prepared” mang nghĩa bị động hoặc trạng thái sẵn sàng, không có tân ngữ “documents” theo nghĩa này."),
        V("The latest findings _____ doubt on the effectiveness of the current policy.", ["cast", "threw up", "put", "made"], "cast doubt on = làm dấy lên nghi ngờ về. “threw up” là cụm động từ khác nghĩa; “put doubt / made doubt” không phải collocation đúng."),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
    {
      title: "Bài kiểm tra cuối khoá",
      type: "CHECKPOINT",
      durationMin: 60,
      passScorePct: 70,
      summary: "Bài kiểm tra cuối khoá đánh giá cả 4 kỹ năng theo định dạng VSTEP B2: thông báo, hội thoại, bài giảng; bài đọc học thuật; quyết định khi viết thư và bài luận; trả lời các phần thi Nói.",
      items: [
        L(A_FLIGHT, "Why has the flight been delayed?", ["A technical check is being carried out", "There is bad weather in Singapore", "The crew arrived late", "The gate is being repaired"], "“Due to a technical inspection” → đang kiểm tra kỹ thuật (diễn đạt lại inspection = check). Thời tiết, phi hành đoàn và sửa cửa ra máy bay không được nhắc đến."),
        L(A_FLIGHT, "Where should passengers go to board the flight?", ["Gate twelve", "Gate eight", "Gate ten", "Gate eleven"], "“at gate twelve, not gate eight as previously shown” → cửa 12. Bẫy: cửa 8 là thông tin cũ; cửa 10 là nơi nhận phiếu ăn; “eleven” là giờ lên máy bay (11:15)."),
        L(C_EXTENSION, "Why does the woman want an extension?", ["She needs to collect more survey responses", "She has not started her research yet", "She has been ill recently", "The committee has changed her topic"], "Tỉ lệ phản hồi ở trường thứ hai thấp nên cô muốn “run a follow-up survey” → cần thu thêm phản hồi khảo sát. Cô đã thu được phần lớn dữ liệu, không phải chưa bắt đầu."),
        L(C_EXTENSION, "What does the professor agree to?", ["A shorter extension than she asked for, with weekly progress reports", "The full three-week extension with no conditions", "No extension at all", "A meeting with the committee next week"], "Cô xin 3 tuần, giáo sư đồng ý 2 tuần kèm điều kiện “send me a short progress report every Friday”. Hội đồng họp đầu tháng Bảy, không phải tuần sau."),
        L(T_MULTI, "What is the main idea of the lecture?", ["Switching between tasks reduces efficiency", "Multitasking is a skill everyone should develop", "Email is the main cause of stress at work", "People should work longer hours"], "Người giảng phản bác giả định rằng làm nhiều việc cùng lúc hiệu quả hơn: chuyển việc liên tục làm chậm và tăng lỗi. Email chỉ là ví dụ về việc chuyển đổi nhiệm vụ."),
        L(T_MULTI, "What does the lecturer find surprising about people who consider themselves skilled multitaskers?", ["They often perform worst in such tests", "They make fewer errors than other people", "They rarely check their email", "They work slowly but very accurately"], "“Interestingly, those who consider themselves skilled multitaskers often perform worst on such tests” → chính họ lại làm kém nhất. “Interestingly” báo hiệu thông tin bất ngờ."),
        R(R_MICRO, "What is the main purpose of the passage?", ["To discuss the benefits and drawbacks of short certified courses", "To persuade readers to abandon university degrees", "To explain how to become an accountant", "To compare universities in different countries"], "Bài nêu ưu điểm (đoạn 2), hạn chế (đoạn 3) và hướng giải quyết (đoạn 4) của microcredentials. Câu kết coi chúng là phần bổ sung cho bằng cấp truyền thống, không khuyên bỏ bằng đại học."),
        R(R_MICRO, "Why does the author mention a mid-career accountant?", ["To illustrate why short courses may appeal to working adults", "To show that accountants dislike universities", "To prove that analytical software is difficult to use", "To criticise employers' attitudes to training"], "Ví dụ kế toán viên minh hoạ cho ý “microcredentials suit a labour market in which skills become outdated quickly”: người đi làm không muốn học lại 2 năm nhưng sẵn sàng học 1 tháng."),
        R(R_MICRO, "The word \"fragment\" in paragraph 3 is closest in meaning to", ["break into separate parts", "strengthen", "simplify", "make more expensive"], "Ngữ cảnh: người học gom nhặt kỹ năng hẹp, bỏ qua tư duy phản biện rộng → giáo dục bị chia nhỏ, rời rạc. Đây là động từ fragment /fræɡˈment/."),
        R(R_MICRO, "The phrase \"the first of these concerns\" in paragraph 4 refers to", ["the inconsistent quality of microcredentials", "the neglect of critical thinking", "the high cost of university degrees", "the speed of technological change"], "Đoạn 3 nêu hai mối lo: (1) chất lượng không đồng đều do không có chuẩn chung, (2) giáo dục bị chia nhỏ. Khung quốc gia quy định khối lượng và cấp độ giải quyết mối lo thứ nhất."),
        W("You are writing to a university to ask about a master's programme. Which sentence is most appropriate?", ["I would be grateful if you could provide information about the entry requirements and tuition fees.", "Tell me the fees.", "What's the deal with the fees?", "I want information about the fees now."], "“I would be grateful if you could…” là cách yêu cầu lịch sự chuẩn trong thư trang trọng, nêu rõ thông tin cần biết. Các phương án khác cộc lốc, thông tục hoặc áp đặt."),
        W("Which is the best thesis statement for this essay?", ["While digital services can reach more people at a lower cost, I believe public libraries deserve continued investment because they provide free study space and support those without internet access.", "Libraries and digital services are both things that exist.", "In this essay I will write about libraries.", "Digital services are digital and libraries have books."], "Thesis tốt thừa nhận quan điểm đối lập, nêu lập trường rõ và hai lý do. Các câu còn lại không có quan điểm hoặc chỉ mô tả hiển nhiên.", WP_LIBRARY),
        W("Which sentence introduces a counter-argument most appropriately?", ["It could be argued that libraries are becoming less relevant in the digital age.", "Libraries are relevant, end of story.", "Some people, they say, libraries, not relevant.", "In conclusion, libraries are old-fashioned."], "“It could be argued that…” là cụm học thuật để nêu ý phản đối trước khi bác bỏ. Câu 2 thông tục, khép lại tranh luận; câu 3 sai cấu trúc; câu 4 dùng sai “In conclusion”.", WP_LIBRARY),
        W("Many rural areas still lack reliable internet access. _____, public libraries remain essential for people living there.", ["Consequently", "Nevertheless", "For example", "Similarly"], "Thiếu internet là nguyên nhân, thư viện vẫn thiết yếu là kết quả → Consequently. Nevertheless báo đối lập; For example dẫn ví dụ; Similarly so sánh tương đồng."),
        S("Examiner: \"What do you like most about your job?\" Which answer is the best?", ["What I enjoy most is seeing my students make progress. When a shy learner finally gives a presentation confidently, it makes all the hard work worthwhile.", "My job.", "I like my job, I like it, yes.", "I am liking my job since I was graduated."], "Câu đúng dùng câu chẻ (What I enjoy most is…) và ví dụ cụ thể, thể hiện range ngữ pháp. Câu 4 sai thì và sai bị động (since I graduated, I have liked…)."),
        S("Which answer gives the strongest justification?", ["Free counselling seems the most effective option, because it addresses the causes of stress rather than just giving students more time. Longer library hours could actually encourage students to study late and sleep less.", "The library, because it has books.", "All of them are good ideas, really.", "A week off, because I like holidays."], "Câu đúng chọn rõ, lý do đi vào bản chất (giải quyết nguyên nhân) và chỉ ra mặt trái của phương án khác. Các câu còn lại hời hợt, không chọn hoặc dựa trên sở thích cá nhân.", SP_STRESS),
        S("Which is the best extension of the point \"Working from home saves time\"?", ["Working from home saves a great deal of time. In big cities like Ho Chi Minh City, commuting can take over an hour each way, so employees who work from home gain extra time for exercise or family, which may improve their well-being.", "Working from home saves time. Time is important.", "Working from home is working at home.", "I worked from home once in 2021."], "Câu đúng có lý do, ví dụ cụ thể (đi lại hơn 1 giờ mỗi chiều ở TP.HCM) và hệ quả (thêm thời gian, cải thiện sức khoẻ tinh thần). Các câu khác lặp ý, định nghĩa hoặc kể chuyện không phát triển."),
        S("Examiner: \"Should English be compulsory for all university students?\" Which answer is the best?", ["On the whole, yes, because English opens up access to research and international jobs. That said, the rule should be flexible, perhaps allowing students in certain fields to choose another foreign language.", "Yes.", "English is a language spoken in many countries.", "No, never, because English is hard."], "Câu đúng có quan điểm rào đón (On the whole), lý do và giới hạn (That said…). “Yes.” quá ngắn; câu 3 nêu dữ kiện chung; câu 4 cực đoan, lý do yếu."),
      ],
      bank: [{ source: "P7", passages: 1, kind: "b2" }],
    },
  ],
};

export const COURSE: NcCourse = {
  slug: "vstep-b2-4-ky-nang",
  title: "VSTEP B2 – Chuyên sâu 4 kỹ năng",
  description: "Khoá luyện chuyên sâu đồng đều cả Nghe, Đọc, Viết, Nói theo định dạng VSTEP bậc 4 (B2), dành cho giáo viên, học viên cao học và người cần chứng chỉ B2. Học cách nghe bài giảng học thuật, đọc suy luận, viết thư và bài luận nghị luận chặt chẽ, nói phát triển chủ đề có lập luận.",
  track: "VSTEP",
  level: "B2",
  trackGroup: "4 kỹ năng B2",
  classPrefix: "U",
  coverUrl: "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?w=1000&q=75&auto=format&fit=crop",
  sections: [CH1, CH2, CH3, CH4, CH5, CH6],
};
