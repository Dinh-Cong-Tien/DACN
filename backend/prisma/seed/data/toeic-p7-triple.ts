// TOEIC Reading Part 7 — Triple passages (bộ 3 văn bản, 5 câu hỏi / bộ).
// Nội dung gốc, tên người/công ty đều là hư cấu.

export type P7Type = 'MAIN_IDEA' | 'DETAIL' | 'INFERENCE' | 'NOT_TRUE' | 'VOCAB' | 'INSERT' | 'INTENT' | 'CROSS_REF';
export type P7Question = { stem: string; options: [string, string, string, string]; answer: 'A' | 'B' | 'C' | 'D'; type: P7Type; explanation: string; translationVi: string };
export type P7Set = { slug: string; kind: 'DOUBLE' | 'TRIPLE'; title: string; docs: { label: string; text: string }[]; questions: P7Question[] };

export const P7_TRIPLE: P7Set[] = [
  // ───────────────────────── Set 1 ─────────────────────────
  {
    slug: 'p7t-web-form-email-01',
    kind: 'TRIPLE',
    title: 'Questions 176-180 refer to the following Web page, form, and e-mail.',
    docs: [
      {
        label: 'Web page',
        text: `https://www.brightleafstudio.com/classes\n\nBrightleaf Culinary Studio — June Courses\n\nKnife Skills Basics: Mondays, June 3-24, 6:00-8:00 P.M., $120. Instructor: Paolo Ferri\nThai Street Food: Wednesdays, June 5-26, 6:00-8:30 P.M., $150. Instructor: Mali Chaiyasit\nArtisan Bread: Saturdays, June 8-29, 9:00-11:30 A.M., $140. Instructor: Greta Lindqvist\n\nAll ingredients and equipment are provided. Participants are asked to bring their own apron. Members of the Brightleaf Rewards program receive 10 percent off the course price. Please note that registrations received after May 25 are subject to a $15 late fee. Class sizes are limited to twelve people.`,
      },
      {
        label: 'Form',
        text: `Brightleaf Culinary Studio — Course Registration\n\nName: Daniel Okafor\nE-mail: d.okafor@mailnet.com\nCourse: Saturday morning course\nBrightleaf Rewards member: Yes (Member no. 40218)\nDate submitted: May 28\n\nComments: I have a severe nut allergy, so I would appreciate it if the recipes in my course could be prepared without nuts. Also, I originally hoped to take the Thai cooking course, but I saw it was full. If a place opens up, please let me know.`,
      },
      {
        label: 'E-mail',
        text: `To: Daniel Okafor <d.okafor@mailnet.com>\nFrom: Hye-jin Moon <registration@brightleafstudio.com>\nDate: May 29\nSubject: Your registration\n\nDear Mr. Okafor,\n\nThank you for signing up for one of our June courses. Your payment has been received, and your place is confirmed.\n\nI have shared your allergy information with our kitchen staff, and all recipes in your course will be nut-free. Please be aware that your regular instructor will be away at a baking competition on June 8, so your first session will be led by the instructor of our Monday course. I have also added your name to the waiting list for the Thai course.\n\nBest regards,\nHye-jin Moon`,
      },
    ],
    questions: [
      {
        stem: 'What is indicated about the courses on the Web page?',
        options: [
          'They are held only on weekends.',
          'Participants must bring an apron.',
          'They are taught by the same instructor.',
          'Ingredients cost extra.',
        ],
        answer: 'B',
        type: 'DETAIL',
        explanation: `Dẫn chứng [Đoạn 1]: "Participants are asked to bring their own apron."\n(Học viên được yêu cầu tự mang tạp dề.)\nParaphrase: "asked to bring their own apron" = "must bring an apron". Các phương án khác sai: lớp học cả ngày thường, có 3 giảng viên khác nhau, nguyên liệu đã được cung cấp.`,
        translationVi: `Điều gì được nêu về các khóa học trên trang web?\n\nA. Chúng chỉ được tổ chức vào cuối tuần.\n\nB. Học viên phải mang tạp dề.\n\nC. Chúng do cùng một giảng viên dạy.\n\nD. Nguyên liệu phải trả thêm tiền.`,
      },
      {
        stem: 'Which course did Mr. Okafor register for?',
        options: ['Knife Skills Basics', 'Thai Street Food', 'Artisan Bread', 'A private baking lesson'],
        answer: 'C',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 2]: "Course: Saturday morning course"\n(Khóa học: khóa sáng thứ Bảy.)\nDẫn chứng [Đoạn 1]: "Artisan Bread: Saturdays, June 8-29, 9:00-11:30 A.M., $140."\n(Bánh mì thủ công: các thứ Bảy, 8-29/6, 9:00-11:30 sáng, 140 đô.)\nKết hợp: mẫu đăng ký ghi khóa sáng thứ Bảy, trang web cho biết khóa duy nhất vào sáng thứ Bảy là Artisan Bread.`,
        translationVi: `Ông Okafor đã đăng ký khóa học nào?\n\nA. Kỹ năng dùng dao cơ bản\n\nB. Món ăn đường phố Thái Lan\n\nC. Bánh mì thủ công\n\nD. Một buổi học làm bánh riêng`,
      },
      {
        stem: 'How much did Mr. Okafor most likely pay for his course?',
        options: ['$126', '$140', '$155', '$141'],
        answer: 'D',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "Members of the Brightleaf Rewards program receive 10 percent off the course price. Please note that registrations received after May 25 are subject to a $15 late fee."\n(Thành viên chương trình Brightleaf Rewards được giảm 10% học phí. Đăng ký sau ngày 25/5 phải chịu phí trễ hạn 15 đô.)\nDẫn chứng [Đoạn 2]: "Brightleaf Rewards member: Yes (Member no. 40218)\nDate submitted: May 28"\n(Thành viên Brightleaf Rewards: Có. Ngày nộp: 28/5.)\nKết hợp: khóa Artisan Bread giá 140 đô, giảm 10% còn 126 đô; nộp ngày 28/5 (sau 25/5) nên cộng thêm 15 đô → 141 đô.`,
        translationVi: `Ông Okafor nhiều khả năng đã trả bao nhiêu cho khóa học?\n\nA. 126 đô\n\nB. 140 đô\n\nC. 155 đô\n\nD. 141 đô`,
      },
      {
        stem: 'What is the main purpose of the e-mail?',
        options: [
          'To confirm a registration and provide updates',
          'To request payment for a course',
          'To announce a new course',
          'To apologize for canceling a class',
        ],
        answer: 'A',
        type: 'MAIN_IDEA',
        explanation: `Dẫn chứng [Đoạn 3]: "Your payment has been received, and your place is confirmed."\n(Khoản thanh toán của ông đã được nhận và chỗ của ông đã được xác nhận.)\nPhần còn lại của e-mail cập nhật thông tin về dị ứng, giảng viên buổi đầu và danh sách chờ → mục đích là xác nhận đăng ký và cung cấp thông tin cập nhật.`,
        translationVi: `Mục đích chính của e-mail là gì?\n\nA. Xác nhận việc đăng ký và cung cấp thông tin cập nhật\n\nB. Yêu cầu thanh toán cho một khóa học\n\nC. Thông báo một khóa học mới\n\nD. Xin lỗi vì đã hủy một lớp học`,
      },
      {
        stem: "Who will teach the first session of Mr. Okafor's course?",
        options: ['Greta Lindqvist', 'Paolo Ferri', 'Mali Chaiyasit', 'Hye-jin Moon'],
        answer: 'B',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 3]: "your first session will be led by the instructor of our Monday course"\n(buổi học đầu tiên của ông sẽ do giảng viên của khóa thứ Hai đảm nhận)\nDẫn chứng [Đoạn 1]: "Knife Skills Basics: Mondays, June 3-24, 6:00-8:00 P.M., $120. Instructor: Paolo Ferri"\n(Kỹ năng dùng dao cơ bản: các thứ Hai... Giảng viên: Paolo Ferri)\nKết hợp: e-mail nói giảng viên khóa thứ Hai sẽ dạy thay, trang web cho biết đó là Paolo Ferri.`,
        translationVi: `Ai sẽ dạy buổi đầu tiên trong khóa học của ông Okafor?\n\nA. Greta Lindqvist\n\nB. Paolo Ferri\n\nC. Mali Chaiyasit\n\nD. Hye-jin Moon`,
      },
    ],
  },

  // ───────────────────────── Set 2 ─────────────────────────
  {
    slug: 'p7t-ad-email-review-02',
    kind: 'TRIPLE',
    title: 'Questions 181-185 refer to the following advertisement, e-mail, and online review.',
    docs: [
      {
        label: 'Advertisement',
        text: `Crestline Printing — Quality You Can See\n\nFrom business cards and brochures to large vinyl banners, Crestline Printing handles projects of every size. Our experienced team uses eco-friendly inks and recycled paper whenever possible.\n\nSpecial offers:\n- First-time customers receive 15 percent off any order over $200.\n- Free delivery to all addresses within Millbrook city limits.\n- Need it fast? Our rush service guarantees completion within 24 hours for an additional $30.\n\nVisit our shop at 88 Garner Avenue, Millbrook, or place your order at orders@crestlineprint.com.`,
      },
      {
        label: 'E-mail',
        text: `To: orders@crestlineprint.com\nFrom: Hana Seo <hana@seointeriors.com>\nDate: October 2\nSubject: New order\n\nHello,\n\nI would like to place an order for 500 tri-fold brochures and two large vinyl banners. This will be my company's first order with Crestline. The total, according to your online price calculator, comes to $260.\n\nWe will be exhibiting at the Regional Home Design Fair next week, so I need everything by Friday, October 6. Please deliver the items to our studio at 412 Elm Street, Millbrook. I have attached the design files.\n\nThank you,\nHana Seo\nSeo Interiors`,
      },
      {
        label: 'Online review',
        text: `Rating: 4 out of 5 stars\nReviewer: Hana Seo\nPosted: October 12\n\nI ordered brochures and banners from Crestline for a trade fair. The print quality was excellent, and the colors matched my designs perfectly. One of the banners had a spelling error, but when I called, the staff addressed the problem immediately and delivered a corrected banner the same afternoon at no charge. The delivery driver was also very courteous. My only complaint is that their Web site's price calculator was a bit confusing to use. I will definitely order from them again.`,
      },
    ],
    questions: [
      {
        stem: 'What is NOT mentioned in the advertisement?',
        options: [
          'Crestline prints business cards.',
          'Crestline uses environmentally friendly materials.',
          'Crestline offers design consultations.',
          'Crestline can complete orders quickly.',
        ],
        answer: 'C',
        type: 'NOT_TRUE',
        explanation: `Dẫn chứng [Đoạn 1]: "From business cards and brochures to large vinyl banners"; "uses eco-friendly inks and recycled paper"; "Our rush service guarantees completion within 24 hours"\n(Từ danh thiếp, tờ gấp đến băng rôn lớn; dùng mực thân thiện môi trường và giấy tái chế; dịch vụ gấp đảm bảo hoàn thành trong 24 giờ.)\nA, B, D đều được nhắc đến. Quảng cáo không đề cập dịch vụ tư vấn thiết kế → C.`,
        translationVi: `Điều gì KHÔNG được đề cập trong quảng cáo?\n\nA. Crestline in danh thiếp.\n\nB. Crestline sử dụng vật liệu thân thiện với môi trường.\n\nC. Crestline cung cấp dịch vụ tư vấn thiết kế.\n\nD. Crestline có thể hoàn thành đơn hàng nhanh chóng.`,
      },
      {
        stem: 'Why does Ms. Seo need the printed items?',
        options: [
          'She will display them at an event.',
          'She is opening a new studio.',
          'She is mailing them to clients.',
          'She is redecorating her office.',
        ],
        answer: 'A',
        type: 'DETAIL',
        explanation: `Dẫn chứng [Đoạn 2]: "We will be exhibiting at the Regional Home Design Fair next week"\n(Chúng tôi sẽ trưng bày tại Hội chợ Thiết kế Nhà ở Khu vực vào tuần tới.)\nParaphrase: "exhibiting at the ... Fair" = "display them at an event".`,
        translationVi: `Tại sao cô Seo cần các ấn phẩm in?\n\nA. Cô ấy sẽ trưng bày chúng tại một sự kiện.\n\nB. Cô ấy đang mở một xưởng thiết kế mới.\n\nC. Cô ấy sẽ gửi chúng qua bưu điện cho khách hàng.\n\nD. Cô ấy đang trang trí lại văn phòng.`,
      },
      {
        stem: 'What discount was Ms. Seo most likely eligible for?',
        options: ['$30 off rush service', '10 percent off her order', 'A free banner', '15 percent off her order'],
        answer: 'D',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "First-time customers receive 15 percent off any order over $200."\n(Khách hàng lần đầu được giảm 15% cho đơn hàng trên 200 đô.)\nDẫn chứng [Đoạn 2]: "This will be my company's first order with Crestline. The total, according to your online price calculator, comes to $260."\n(Đây là đơn hàng đầu tiên của công ty tôi với Crestline. Tổng cộng là 260 đô.)\nKết hợp: cô Seo là khách lần đầu và đơn hàng 260 đô (trên 200 đô) → đủ điều kiện giảm 15%.`,
        translationVi: `Cô Seo nhiều khả năng đủ điều kiện nhận ưu đãi nào?\n\nA. Giảm 30 đô cho dịch vụ gấp\n\nB. Giảm 10% cho đơn hàng\n\nC. Một băng rôn miễn phí\n\nD. Giảm 15% cho đơn hàng`,
      },
      {
        stem: "What is suggested about the delivery of Ms. Seo's order?",
        options: [
          'It was made by Ms. Seo herself.',
          'It was provided free of charge.',
          'It was delayed by one day.',
          'It required a signature from a manager.',
        ],
        answer: 'B',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "Free delivery to all addresses within Millbrook city limits."\n(Giao hàng miễn phí đến mọi địa chỉ trong phạm vi thành phố Millbrook.)\nDẫn chứng [Đoạn 2]: "Please deliver the items to our studio at 412 Elm Street, Millbrook."\n(Vui lòng giao hàng đến xưởng của chúng tôi tại 412 phố Elm, Millbrook.)\nKết hợp: địa chỉ giao hàng nằm trong Millbrook nên việc giao hàng được miễn phí.`,
        translationVi: `Điều gì được gợi ý về việc giao đơn hàng của cô Seo?\n\nA. Chính cô Seo tự đi lấy hàng.\n\nB. Việc giao hàng được miễn phí.\n\nC. Việc giao hàng bị trễ một ngày.\n\nD. Cần chữ ký của một quản lý.`,
      },
      {
        stem: 'In the online review, the word "addressed" in line 5 is closest in meaning to',
        options: ['delivered', 'wrote', 'dealt with', 'located'],
        answer: 'C',
        type: 'VOCAB',
        explanation: `Dẫn chứng [Đoạn 3]: "the staff addressed the problem immediately"\n(nhân viên đã xử lý vấn đề ngay lập tức)\n"address a problem" = giải quyết, xử lý vấn đề → "dealt with".`,
        translationVi: `Trong bài đánh giá trực tuyến, từ "addressed" ở dòng 5 gần nghĩa nhất với\n\nA. đã giao\n\nB. đã viết\n\nC. đã xử lý\n\nD. đã định vị`,
      },
    ],
  },

  // ───────────────────────── Set 3 ─────────────────────────
  {
    slug: 'p7t-schedule-email-text-03',
    kind: 'TRIPLE',
    title: 'Questions 186-190 refer to the following schedule, e-mail, and text-message chain.',
    docs: [
      {
        label: 'Schedule',
        text: `Valmont Logistics — New Employee Orientation\nTuesday, September 9\n\n9:00 A.M. Welcome and company overview — Room 101 — Carla Mendes, HR Director\n10:00 A.M. Warehouse safety training — Warehouse B — Tom Becker, Safety Supervisor\n12:00 P.M. Lunch — Main Cafeteria\n1:00 P.M. Computer and e-mail setup — Room 204 — Priya Nair, IT Specialist\n3:00 P.M. Department meetings — Locations to be announced\n\nAll new employees are expected to attend every session. Please contact the HR office if you have any scheduling conflicts.`,
      },
      {
        label: 'E-mail',
        text: `To: New employees\nFrom: Carla Mendes\nDate: Friday, September 5\nSubject: Orientation details\n\nWelcome to Valmont Logistics! I am looking forward to meeting all of you on Tuesday. Please note a few updates to the schedule you received.\n\nBecause of ongoing renovations on the second floor, the afternoon IT session will now take place in Room 101. In addition, please bring a form of photo identification so that we can issue your employee badge. Finally, for safety reasons, closed-toe shoes are required for the session in the warehouse. Anyone wearing sandals will not be permitted to enter.\n\nSee you soon,\nCarla Mendes`,
      },
      {
        label: 'Text-message chain',
        text: `Jun Park [12:50 P.M.]: I'm outside Room 204, but the door is locked. Does anyone know where the IT session is?\nLeila Haddad [12:52 P.M.]: Check Carla's e-mail from Friday. It was moved.\nJun Park [12:53 P.M.]: Oh, I missed that. Thanks!\nLeila Haddad [12:54 P.M.]: Also, Priya just texted me. She's stuck in traffic and will start 15 minutes late.\nJun Park [12:55 P.M.]: I still need to pick up my badge from the security desk.\nJun Park [12:56 P.M.]: That works out for me.\nLeila Haddad [12:57 P.M.]: Great. I'll save you a seat.`,
      },
    ],
    questions: [
      {
        stem: 'What is the purpose of the e-mail?',
        options: [
          'To invite employees to a company dinner',
          'To announce the hiring of a new director',
          'To request feedback on a training program',
          'To inform new staff about changes and requirements',
        ],
        answer: 'D',
        type: 'MAIN_IDEA',
        explanation: `Dẫn chứng [Đoạn 2]: "Please note a few updates to the schedule you received."\n(Xin lưu ý một vài cập nhật đối với lịch trình mà các bạn đã nhận.)\nE-mail thông báo đổi phòng, yêu cầu mang giấy tờ có ảnh và mang giày kín mũi → thông báo thay đổi và yêu cầu cho nhân viên mới.`,
        translationVi: `Mục đích của e-mail là gì?\n\nA. Mời nhân viên đến dự bữa tối của công ty\n\nB. Thông báo việc tuyển một giám đốc mới\n\nC. Xin ý kiến phản hồi về một chương trình đào tạo\n\nD. Thông báo cho nhân viên mới về các thay đổi và yêu cầu`,
      },
      {
        stem: 'What must participants wear to the session led by Mr. Becker?',
        options: ['Closed-toe shoes', 'A company uniform', 'Safety glasses', 'An employee badge'],
        answer: 'A',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "10:00 A.M. Warehouse safety training — Warehouse B — Tom Becker, Safety Supervisor"\n(10 giờ sáng: Đào tạo an toàn kho — Kho B — Tom Becker.)\nDẫn chứng [Đoạn 2]: "closed-toe shoes are required for the session in the warehouse"\n(bắt buộc mang giày kín mũi cho buổi học tại kho)\nKết hợp: lịch cho biết ông Becker phụ trách buổi tại kho; e-mail yêu cầu giày kín mũi cho buổi đó.`,
        translationVi: `Người tham gia phải mang/mặc gì cho buổi do ông Becker hướng dẫn?\n\nA. Giày kín mũi\n\nB. Đồng phục công ty\n\nC. Kính bảo hộ\n\nD. Thẻ nhân viên`,
      },
      {
        stem: 'Where will the computer and e-mail setup session be held?',
        options: ['In Room 204', 'In Warehouse B', 'In Room 101', 'In the Main Cafeteria'],
        answer: 'C',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "1:00 P.M. Computer and e-mail setup — Room 204"\n(1 giờ chiều: Cài đặt máy tính và e-mail — Phòng 204.)\nDẫn chứng [Đoạn 2]: "the afternoon IT session will now take place in Room 101"\n(buổi IT buổi chiều nay sẽ diễn ra tại Phòng 101)\nDẫn chứng [Đoạn 3]: "Check Carla's e-mail from Friday. It was moved."\n(Xem e-mail của Carla hôm thứ Sáu. Nó đã được chuyển chỗ.)\nKết hợp: lịch ban đầu là Phòng 204 nhưng e-mail đã đổi sang Phòng 101, tin nhắn xác nhận việc đổi phòng.`,
        translationVi: `Buổi cài đặt máy tính và e-mail sẽ được tổ chức ở đâu?\n\nA. Tại Phòng 204\n\nB. Tại Kho B\n\nC. Tại Phòng 101\n\nD. Tại Căng tin chính`,
      },
      {
        stem: 'At 12:56 P.M., what does Mr. Park most likely mean when he writes, "That works out for me"?',
        options: [
          'He prefers a different room.',
          'He has time to complete another task.',
          'He has already met Ms. Nair.',
          'He will leave the session early.',
        ],
        answer: 'B',
        type: 'INTENT',
        explanation: `Dẫn chứng [Đoạn 3]: "She's stuck in traffic and will start 15 minutes late." / "I still need to pick up my badge from the security desk."\n(Cô ấy bị kẹt xe và sẽ bắt đầu trễ 15 phút. / Tôi vẫn cần lấy thẻ ở quầy an ninh.)\nViệc buổi học bắt đầu muộn giúp anh Park có thời gian đi lấy thẻ → "That works out for me" nghĩa là anh có thời gian làm việc khác.`,
        translationVi: `Lúc 12:56 chiều, ông Park nhiều khả năng có ý gì khi viết "That works out for me"?\n\nA. Anh ấy thích một phòng khác hơn.\n\nB. Anh ấy có thời gian để hoàn thành một việc khác.\n\nC. Anh ấy đã gặp cô Nair rồi.\n\nD. Anh ấy sẽ rời buổi học sớm.`,
      },
      {
        stem: "What time will Ms. Nair's session most likely begin?",
        options: ['At 12:00 P.M.', 'At 1:00 P.M.', 'At 3:00 P.M.', 'At 1:15 P.M.'],
        answer: 'D',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "1:00 P.M. Computer and e-mail setup — Room 204 — Priya Nair, IT Specialist"\n(1 giờ chiều: Cài đặt máy tính và e-mail — Priya Nair.)\nDẫn chứng [Đoạn 3]: "Priya just texted me. She's stuck in traffic and will start 15 minutes late."\n(Priya vừa nhắn tin cho tôi. Cô ấy bị kẹt xe và sẽ bắt đầu trễ 15 phút.)\nKết hợp: buổi học dự kiến lúc 1:00, trễ 15 phút → 1:15 chiều.`,
        translationVi: `Buổi học của cô Nair nhiều khả năng bắt đầu lúc mấy giờ?\n\nA. Lúc 12 giờ trưa\n\nB. Lúc 1 giờ chiều\n\nC. Lúc 3 giờ chiều\n\nD. Lúc 1 giờ 15 chiều`,
      },
    ],
  },

  // ───────────────────────── Set 4 ─────────────────────────
  {
    slug: 'p7t-notice-email-invoice-04',
    kind: 'TRIPLE',
    title: 'Questions 191-195 refer to the following notice, e-mail, and invoice.',
    docs: [
      {
        label: 'Notice',
        text: `Ridgeway Auto Service — Get Ready for Winter!\n\nThroughout November, we are offering special prices to help drivers prepare for the colder months.\n\n- Seasonal tire change: $60 (regular price $80)\n- Tire storage: $40 per season. We will keep your off-season tires clean and safe until you need them again.\n- Free brake inspection with any service totaling more than $100\n\nAppointments are strongly recommended, as November is our busiest month. Call us at 555-0148 or e-mail service@ridgewayauto.com. Ridgeway Auto Service is open Monday through Saturday, 7:30 A.M. to 6:00 P.M.`,
      },
      {
        label: 'E-mail',
        text: `To: service@ridgewayauto.com\nFrom: Marcus Lindgren <mlindgren@quickpost.net>\nDate: November 10\nSubject: Appointment request\n\nHello,\n\nI would like to schedule an appointment on Saturday, November 18, to have my winter tires put on. I would also like you to store my summer tires, since I no longer have space in my garage.\n\nIn addition, my windshield wipers have been leaving streaks on the glass. Could you check whether they need to be replaced while my car is there? Please let me know what time is available.\n\nThank you,\nMarcus Lindgren`,
      },
      {
        label: 'Invoice',
        text: `Ridgeway Auto Service\nInvoice No. 7734\nDate: November 18\nCustomer: Marcus Lindgren\nVehicle: 2021 Corvan Sedan\n\nSeasonal tire change ........ $60.00\nTire storage (1 season) ..... $40.00\nWiper blades (pair) ......... $25.00\nBrake inspection ............ $0.00\n\nTotal ....................... $125.00\nPaid by credit card\n\nNote: Your stored tires have been tagged #R-2271. Please present this number when you pick them up in the spring. Thank you for choosing Ridgeway Auto Service. We look forward to seeing you again.`,
      },
    ],
    questions: [
      {
        stem: 'What is the purpose of the notice?',
        options: [
          'To announce a change in business hours',
          'To advertise seasonal discounts',
          'To introduce a new mechanic',
          'To explain a vehicle recall',
        ],
        answer: 'B',
        type: 'MAIN_IDEA',
        explanation: `Dẫn chứng [Đoạn 1]: "Throughout November, we are offering special prices to help drivers prepare for the colder months."\n(Suốt tháng 11, chúng tôi đưa ra mức giá đặc biệt để giúp tài xế chuẩn bị cho những tháng lạnh.)\nParaphrase: "special prices ... colder months" = "seasonal discounts".`,
        translationVi: `Mục đích của thông báo là gì?\n\nA. Thông báo thay đổi giờ làm việc\n\nB. Quảng cáo các ưu đãi theo mùa\n\nC. Giới thiệu một thợ máy mới\n\nD. Giải thích việc thu hồi xe`,
      },
      {
        stem: 'What does Mr. Lindgren ask the shop to check?',
        options: ['His windshield wipers', 'His brakes', 'His headlights', 'His car battery'],
        answer: 'A',
        type: 'DETAIL',
        explanation: `Dẫn chứng [Đoạn 2]: "my windshield wipers have been leaving streaks on the glass. Could you check whether they need to be replaced"\n(cần gạt nước của tôi để lại vệt trên kính. Anh có thể kiểm tra xem chúng có cần thay không)`,
        translationVi: `Ông Lindgren yêu cầu cửa hàng kiểm tra gì?\n\nA. Cần gạt nước kính chắn gió\n\nB. Phanh xe\n\nC. Đèn pha\n\nD. Ắc quy xe`,
      },
      {
        stem: 'Why most likely was Mr. Lindgren not charged for the brake inspection?',
        options: [
          'He is a long-time customer.',
          'He made his appointment online.',
          'His total bill was more than $100.',
          'His brakes were inspected recently.',
        ],
        answer: 'C',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "Free brake inspection with any service totaling more than $100"\n(Kiểm tra phanh miễn phí với bất kỳ dịch vụ nào có tổng chi phí trên 100 đô)\nDẫn chứng [Đoạn 3]: "Brake inspection ............ $0.00" / "Total ....................... $125.00"\n(Kiểm tra phanh: 0 đô / Tổng: 125 đô)\nKết hợp: hóa đơn 125 đô vượt mức 100 đô nên ông được kiểm tra phanh miễn phí.`,
        translationVi: `Nhiều khả năng tại sao ông Lindgren không bị tính phí kiểm tra phanh?\n\nA. Ông ấy là khách hàng lâu năm.\n\nB. Ông ấy đặt lịch trực tuyến.\n\nC. Tổng hóa đơn của ông ấy trên 100 đô.\n\nD. Phanh xe của ông ấy mới được kiểm tra gần đây.`,
      },
      {
        stem: "What is indicated about Mr. Lindgren's tire change?",
        options: [
          'It was performed on a weekday.',
          'It took longer than expected.',
          'It required new tires.',
          'It cost $20 less than the regular price.',
        ],
        answer: 'D',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "Seasonal tire change: $60 (regular price $80)"\n(Thay lốp theo mùa: 60 đô, giá thường 80 đô)\nDẫn chứng [Đoạn 3]: "Date: November 18" / "Seasonal tire change ........ $60.00"\n(Ngày 18/11 / Thay lốp theo mùa: 60 đô)\nKết hợp: dịch vụ làm vào tháng 11 nên được giá ưu đãi 60 đô, rẻ hơn giá thường 80 đô là 20 đô. Phương án A sai vì e-mail cho biết ngày 18/11 là thứ Bảy.`,
        translationVi: `Điều gì được nêu về việc thay lốp của ông Lindgren?\n\nA. Việc này được thực hiện vào ngày trong tuần.\n\nB. Việc này mất nhiều thời gian hơn dự kiến.\n\nC. Việc này cần lốp mới.\n\nD. Việc này rẻ hơn giá thường 20 đô.`,
      },
      {
        stem: 'What will Mr. Lindgren need to do in the spring?',
        options: [
          'Provide a tag number',
          'Pay an additional storage fee',
          'Bring his invoice to the shop',
          'Call to confirm his tire size',
        ],
        answer: 'A',
        type: 'DETAIL',
        explanation: `Dẫn chứng [Đoạn 3]: "Your stored tires have been tagged #R-2271. Please present this number when you pick them up in the spring."\n(Lốp xe gửi của ông đã được gắn thẻ số #R-2271. Vui lòng xuất trình số này khi đến lấy vào mùa xuân.)\nParaphrase: "present this number" = "provide a tag number".`,
        translationVi: `Ông Lindgren sẽ cần làm gì vào mùa xuân?\n\nA. Cung cấp số thẻ\n\nB. Trả thêm phí lưu kho\n\nC. Mang hóa đơn đến cửa hàng\n\nD. Gọi điện xác nhận cỡ lốp`,
      },
    ],
  },

  // ───────────────────────── Set 5 ─────────────────────────
  {
    slug: 'p7t-article-memo-email-05',
    kind: 'TRIPLE',
    title: 'Questions 196-200 refer to the following article, memo, and e-mail.',
    docs: [
      {
        label: 'Article',
        text: `EASTON PARK (January 20) — Solvane Pharmaceuticals will officially open its new research center in Easton Park on March 3. — [1] — The four-story facility, located on Calder Road near the Easton Park train station, will bring about 120 jobs to the area. — [2] —\n\nThe building features modern laboratories, a staff fitness room, and a rooftop garden. — [3] — "We wanted a workplace that encourages both innovation and well-being," said Solvane CEO Ingrid Halvorsen.\n\nA second phase of construction, which will add a training center, is planned for 2028. — [4] —`,
      },
      {
        label: 'Memo',
        text: `MEMO\nTo: All Solvane staff\nFrom: Facilities Department\nDate: January 27\nSubject: Relocation to Easton Park\n\nThe move to our new research center will take place in stages:\n- Analytics team: Monday, February 17\n- Laboratory team: Monday, February 24\n- Administration: Saturday, March 1\n\nMoving crates will be delivered to your desk one week before your team's move date. Please pack your personal items and label each crate clearly with your name. Parking passes for the new site can be collected from the front desk. A free shuttle will also run every 20 minutes from Easton Park station.`,
      },
      {
        label: 'E-mail',
        text: `To: facilities@solvane.com\nFrom: Rafael Duarte <rduarte@solvane.com>\nDate: January 29\nSubject: Packing assistance\n\nHello,\n\nI am a member of the laboratory team, and I will be away at a scientific conference in Lisbon for the entire week before my team's move. As a result, I won't be in the office when the crates arrive.\n\nWould it be possible for someone from your department to pack the items on my desk? Alternatively, I could pack everything this Friday if the crates could be delivered early. Please let me know which option works best.\n\nThank you,\nRafael Duarte`,
      },
    ],
    questions: [
      {
        stem: 'What is the article mainly about?',
        options: [
          'The opening of a company facility',
          'The appointment of a new CEO',
          'A new train line in Easton Park',
          'A merger between two companies',
        ],
        answer: 'A',
        type: 'MAIN_IDEA',
        explanation: `Dẫn chứng [Đoạn 1]: "Solvane Pharmaceuticals will officially open its new research center in Easton Park on March 3."\n(Solvane Pharmaceuticals sẽ chính thức khai trương trung tâm nghiên cứu mới tại Easton Park vào ngày 3/3.)`,
        translationVi: `Bài báo chủ yếu nói về điều gì?\n\nA. Việc khai trương một cơ sở của công ty\n\nB. Việc bổ nhiệm một CEO mới\n\nC. Một tuyến tàu mới ở Easton Park\n\nD. Việc sáp nhập giữa hai công ty`,
      },
      {
        stem: 'What is NOT mentioned about the research center in the article?',
        options: [
          'It has a rooftop garden.',
          'It will create about 120 jobs.',
          'It has four floors.',
          'It is located near an airport.',
        ],
        answer: 'D',
        type: 'NOT_TRUE',
        explanation: `Dẫn chứng [Đoạn 1]: "The four-story facility, located on Calder Road near the Easton Park train station, will bring about 120 jobs to the area." / "a rooftop garden"\n(Cơ sở bốn tầng, nằm trên đường Calder gần ga tàu Easton Park, sẽ mang lại khoảng 120 việc làm. / một khu vườn trên sân thượng)\nA, B, C đều được nhắc đến. Tòa nhà nằm gần ga tàu, không phải sân bay → D.`,
        translationVi: `Điều gì KHÔNG được đề cập về trung tâm nghiên cứu trong bài báo?\n\nA. Nó có một khu vườn trên sân thượng.\n\nB. Nó sẽ tạo ra khoảng 120 việc làm.\n\nC. Nó có bốn tầng.\n\nD. Nó nằm gần một sân bay.`,
      },
      {
        stem: "When will Mr. Duarte's team move to the new building?",
        options: ['On February 17', 'On March 1', 'On February 24', 'On March 3'],
        answer: 'C',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 3]: "I am a member of the laboratory team"\n(Tôi là thành viên của nhóm phòng thí nghiệm)\nDẫn chứng [Đoạn 2]: "Laboratory team: Monday, February 24"\n(Nhóm phòng thí nghiệm: thứ Hai, 24/2)\nKết hợp: e-mail cho biết ông Duarte thuộc nhóm phòng thí nghiệm; bản ghi nhớ cho biết nhóm này chuyển vào ngày 24/2.`,
        translationVi: `Khi nào nhóm của ông Duarte sẽ chuyển đến tòa nhà mới?\n\nA. Vào ngày 17/2\n\nB. Vào ngày 1/3\n\nC. Vào ngày 24/2\n\nD. Vào ngày 3/3`,
      },
      {
        stem: 'What can be concluded about the relocation?',
        options: [
          'It will be postponed until 2028.',
          'All teams will move before the official opening.',
          'The administration team will move first.',
          'Staff must arrange their own transportation.',
        ],
        answer: 'B',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "will officially open its new research center in Easton Park on March 3"\n(sẽ chính thức khai trương trung tâm nghiên cứu mới vào ngày 3/3)\nDẫn chứng [Đoạn 2]: "Administration: Saturday, March 1"\n(Bộ phận hành chính: thứ Bảy, 1/3)\nKết hợp: nhóm chuyển cuối cùng là hành chính vào 1/3, trước ngày khai trương chính thức 3/3 → mọi nhóm đều chuyển xong trước khai trương. C sai vì nhóm phân tích chuyển đầu tiên; D sai vì có xe đưa đón miễn phí.`,
        translationVi: `Có thể kết luận điều gì về việc chuyển địa điểm?\n\nA. Nó sẽ bị hoãn đến năm 2028.\n\nB. Tất cả các nhóm sẽ chuyển đến trước ngày khai trương chính thức.\n\nC. Nhóm hành chính sẽ chuyển đầu tiên.\n\nD. Nhân viên phải tự sắp xếp phương tiện đi lại.`,
      },
      {
        stem: 'In which of the positions marked [1], [2], [3], and [4] in the article does the following sentence best belong?\n"Employees will be able to grow herbs and vegetables there during the warmer months."',
        options: ['[1]', '[2]', '[3]', '[4]'],
        answer: 'C',
        type: 'INSERT',
        explanation: `Dẫn chứng [Đoạn 1]: "The building features modern laboratories, a staff fitness room, and a rooftop garden."\n(Tòa nhà có các phòng thí nghiệm hiện đại, phòng tập thể dục cho nhân viên và một khu vườn trên sân thượng.)\nCâu cần chèn có "there" (ở đó) và nói về trồng rau thơm, rau củ → phải đứng ngay sau câu nhắc đến "rooftop garden", tức vị trí [3].`,
        translationVi: `Câu sau phù hợp nhất ở vị trí nào trong các vị trí [1], [2], [3], [4] của bài báo?\n"Nhân viên sẽ có thể trồng rau thơm và rau củ ở đó trong những tháng ấm áp."\n\nA. [1]\n\nB. [2]\n\nC. [3]\n\nD. [4]`,
      },
    ],
  },

  // ───────────────────────── Set 6 ─────────────────────────
  {
    slug: 'p7t-job-email-schedule-06',
    kind: 'TRIPLE',
    title: 'Questions 196-200 refer to the following job posting, e-mail, and interview schedule.',
    docs: [
      {
        label: 'Job posting',
        text: `Marlowe Grand Hotel — Guest Services Supervisor\n\nThe Marlowe Grand Hotel, a 300-room property in downtown Kingsport, is seeking a Guest Services Supervisor to lead our front desk team.\n\nRequirements:\n- At least three years of experience in the hospitality industry\n- Fluency in English and at least one other language\n- Availability to work weekends and holidays\n\nThe successful candidate will train new staff, handle guest concerns, and coordinate with housekeeping. To apply, send a résumé and cover letter to hr@marlowegrand.com by April 10. Shortlisted candidates will be interviewed between April 15 and April 17.`,
      },
      {
        label: 'E-mail',
        text: `To: hr@marlowegrand.com\nFrom: Sofia Brandt <sbrandt@inboxmail.com>\nDate: April 8\nSubject: Application — Guest Services Supervisor\n\nDear Hiring Manager,\n\nI am writing to apply for the Guest Services Supervisor position. For the past four years, I have worked at the front desk of the Linden Inn, where I was promoted to shift leader last year. I speak German and Spanish in addition to English.\n\nPlease note that I will sit for a hospitality management certification exam on April 16, so I would be unavailable for an interview that day. My résumé and cover letter are attached.\n\nSincerely,\nSofia Brandt`,
      },
      {
        label: 'Interview schedule',
        text: `Marlowe Grand Hotel — Interview Schedule\nPosition: Guest Services Supervisor\n\nApril 15\n10:00 A.M. Kenji Watanabe — Interviewer: Owen Clarke, Guest Services Manager\n2:00 P.M. Sofia Brandt — Interviewer: Owen Clarke, Guest Services Manager\n\nApril 16\n10:00 A.M. Amara Osei — Interviewer: Denise Hall, HR Director\n\nApril 17\n11:00 A.M. Lucas Moreau — Interviewer: Denise Hall, HR Director\n\nNote: Candidates interviewed on April 15 will also take a brief tour of the hotel after their interview.`,
      },
    ],
    questions: [
      {
        stem: 'What is a requirement for the position?',
        options: [
          'A degree in hotel management',
          'Experience in housekeeping',
          'Knowledge of accounting software',
          'Willingness to work on weekends',
        ],
        answer: 'D',
        type: 'DETAIL',
        explanation: `Dẫn chứng [Đoạn 1]: "Availability to work weekends and holidays"\n(Có thể làm việc vào cuối tuần và ngày lễ)\nParaphrase: "Availability to work weekends" = "Willingness to work on weekends".`,
        translationVi: `Yêu cầu của vị trí này là gì?\n\nA. Bằng quản lý khách sạn\n\nB. Kinh nghiệm làm buồng phòng\n\nC. Kiến thức về phần mềm kế toán\n\nD. Sẵn sàng làm việc vào cuối tuần`,
      },
      {
        stem: 'What is indicated about Ms. Brandt?',
        options: [
          'She currently works at the Marlowe Grand Hotel.',
          'She has more experience than the position requires.',
          'She submitted her application after the deadline.',
          'She has already earned a management certification.',
        ],
        answer: 'B',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "At least three years of experience in the hospitality industry"\n(Ít nhất ba năm kinh nghiệm trong ngành dịch vụ lưu trú)\nDẫn chứng [Đoạn 2]: "For the past four years, I have worked at the front desk of the Linden Inn"\n(Bốn năm qua, tôi làm việc tại quầy lễ tân của Linden Inn)\nKết hợp: yêu cầu tối thiểu 3 năm, cô Brandt có 4 năm → nhiều hơn yêu cầu. C sai vì cô gửi ngày 8/4, trước hạn 10/4; D sai vì kỳ thi chứng chỉ diễn ra ngày 16/4.`,
        translationVi: `Điều gì được nêu về cô Brandt?\n\nA. Cô ấy hiện đang làm việc tại khách sạn Marlowe Grand.\n\nB. Cô ấy có nhiều kinh nghiệm hơn mức vị trí yêu cầu.\n\nC. Cô ấy nộp hồ sơ sau hạn chót.\n\nD. Cô ấy đã có chứng chỉ quản lý.`,
      },
      {
        stem: 'What qualification mentioned by Ms. Brandt matches a requirement in the job posting?',
        options: [
          'Her ability to speak more than one language',
          'Her experience training housekeeping staff',
          'Her availability on holidays',
          'Her degree in business administration',
        ],
        answer: 'A',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 1]: "Fluency in English and at least one other language"\n(Thông thạo tiếng Anh và ít nhất một ngôn ngữ khác)\nDẫn chứng [Đoạn 2]: "I speak German and Spanish in addition to English."\n(Ngoài tiếng Anh, tôi nói được tiếng Đức và tiếng Tây Ban Nha.)\nKết hợp: tin tuyển dụng yêu cầu biết thêm ngoại ngữ, cô Brandt nói được tiếng Đức và Tây Ban Nha → đáp ứng yêu cầu.`,
        translationVi: `Năng lực nào cô Brandt đề cập khớp với một yêu cầu trong tin tuyển dụng?\n\nA. Khả năng nói nhiều hơn một ngôn ngữ\n\nB. Kinh nghiệm đào tạo nhân viên buồng phòng\n\nC. Khả năng làm việc vào ngày lễ\n\nD. Bằng quản trị kinh doanh`,
      },
      {
        stem: 'In the e-mail, the phrase "sit for" in paragraph 2, line 1, is closest in meaning to',
        options: ['wait for', 'prepare', 'take', 'supervise'],
        answer: 'C',
        type: 'VOCAB',
        explanation: `Dẫn chứng [Đoạn 2]: "I will sit for a hospitality management certification exam on April 16"\n(Tôi sẽ dự thi chứng chỉ quản lý dịch vụ lưu trú vào ngày 16/4)\n"sit for an exam" = tham gia/dự một kỳ thi → "take".`,
        translationVi: `Trong e-mail, cụm từ "sit for" ở đoạn 2, dòng 1 gần nghĩa nhất với\n\nA. chờ đợi\n\nB. chuẩn bị\n\nC. tham dự (thi)\n\nD. giám sát`,
      },
      {
        stem: 'What will Ms. Brandt most likely do on the day of her interview?',
        options: [
          'Meet with Denise Hall',
          'Take a tour of the hotel',
          'Complete a written test',
          'Train new front desk staff',
        ],
        answer: 'B',
        type: 'CROSS_REF',
        explanation: `Dẫn chứng [Đoạn 3]: "2:00 P.M. Sofia Brandt — Interviewer: Owen Clarke" (dưới mục "April 15") / "Candidates interviewed on April 15 will also take a brief tour of the hotel after their interview."\n(2 giờ chiều: Sofia Brandt — người phỏng vấn Owen Clarke / Ứng viên phỏng vấn ngày 15/4 sẽ được tham quan khách sạn sau buổi phỏng vấn.)\nDẫn chứng [Đoạn 2]: "I would be unavailable for an interview that day"\n(tôi không thể tham gia phỏng vấn vào ngày đó — ngày 16/4)\nKết hợp: vì cô Brandt bận ngày 16/4 nên được xếp phỏng vấn ngày 15/4; ứng viên ngày 15/4 sẽ tham quan khách sạn. A sai vì người phỏng vấn cô là Owen Clarke.`,
        translationVi: `Cô Brandt nhiều khả năng sẽ làm gì vào ngày phỏng vấn?\n\nA. Gặp Denise Hall\n\nB. Tham quan khách sạn\n\nC. Làm bài kiểm tra viết\n\nD. Đào tạo nhân viên lễ tân mới`,
      },
    ],
  },
];
