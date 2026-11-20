// TOEIC Reading Part 6 (Text Completion) — bộ đề luyện tập tự soạn.
export type P6Kind = 'GRAMMAR' | 'VOCAB' | 'CONNECTOR' | 'SENTENCE';
export type P6Question = {
  blank: number;
  options: [string, string, string, string];
  answer: 'A' | 'B' | 'C' | 'D';
  kind: P6Kind;
  explanation: string;
  translationVi: string;
};
export type P6Set = { slug: string; title: string; label: string; text: string; questions: P6Question[] };

export const P6_SETS: P6Set[] = [
  // ───────────────────────── Set 1 — E-mail ─────────────────────────
  {
    slug: 'p6-email-01',
    title: 'Questions 131-134 refer to the following e-mail.',
    label: 'E-mail',
    text: `To: All Staff
From: Margaret Lin, Facilities Manager
Date: March 3
Subject: Parking garage repairs

Dear Staff,

Beginning Monday, March 10, the east section of the parking garage will be closed for repairs. The work -- (1) -- approximately two weeks. During this period, employees who normally park in the east section should use the visitor lot on Harlow Street. -- (2) --, a shuttle will run between the visitor lot and the main entrance every fifteen minutes from 7:00 A.M. to 9:30 A.M. Employees who arrive later in the day may also use the street parking spaces on Cole Avenue at no charge.

We understand that this change may cause some -- (3) --. However, the repairs are necessary to keep the garage safe for everyone. -- (4) --

Thank you for your patience.

Margaret Lin`,
    questions: [
      {
        blank: 1,
        options: ['took', 'is expected to take', 'has taken', 'was taking'],
        answer: 'B',
        kind: 'GRAMMAR',
        explanation: `E-mail gửi ngày March 3, việc sửa chữa "Beginning Monday, March 10" (bắt đầu từ thứ Hai 10/3) — tức là chưa diễn ra → cần dạng tương lai/dự kiến "is expected to take" (dự kiến kéo dài). (A) took, (C) has taken, (D) was taking đều diễn tả việc đã xảy ra, mâu thuẫn với mốc thời gian tương lai.`,
        translationVi: `A. đã mất (thời gian)\n\nB. dự kiến sẽ mất\n\nC. đã mất (đến nay)\n\nD. đang mất (trong quá khứ)`,
      },
      {
        blank: 2,
        options: ['In addition', 'Instead', 'Otherwise', 'Nevertheless'],
        answer: 'A',
        kind: 'CONNECTOR',
        explanation: `Câu trước nêu một sắp xếp hỗ trợ (dùng bãi xe khách), câu sau bổ sung thêm một hỗ trợ khác: "a shuttle will run…" (sẽ có xe đưa đón) → "In addition" (ngoài ra). (B) Instead (thay vào đó) sai vì xe đưa đón không thay thế việc đỗ ở bãi khách mà đi kèm với nó; (D) Nevertheless chỉ sự tương phản, không phù hợp.`,
        translationVi: `A. Ngoài ra\n\nB. Thay vào đó\n\nC. Nếu không thì\n\nD. Tuy nhiên`,
      },
      {
        blank: 3,
        options: ['appointment', 'attendance', 'agreement', 'inconvenience'],
        answer: 'D',
        kind: 'VOCAB',
        explanation: `Câu sau "However, the repairs are necessary…" (Tuy nhiên, việc sửa chữa là cần thiết) cho thấy câu trước nói về điều bất lợi → "may cause some inconvenience" (có thể gây ra chút bất tiện). Các từ appointment (cuộc hẹn), attendance (sự tham dự), agreement (sự đồng ý) không hợp nghĩa với "cause".`,
        translationVi: `A. cuộc hẹn\n\nB. sự tham dự\n\nC. sự đồng ý\n\nD. sự bất tiện`,
      },
      {
        blank: 4,
        options: [
          'The garage was built more than thirty years ago.',
          'Please contact my office if you have any questions about these arrangements.',
          'The visitor lot will be closed during the repairs.',
          'Our new employees will receive parking permits next week.',
        ],
        answer: 'B',
        kind: 'SENTENCE',
        explanation: `Ngay trước lời cảm ơn kết thư, câu mời liên hệ nếu có thắc mắc về "these arrangements" (các sắp xếp này — tức bãi đỗ tạm và xe đưa đón) là tự nhiên nhất. (C) mâu thuẫn vì nhân viên được yêu cầu dùng "the visitor lot"; (A) và (D) là thông tin lạc đề.`,
        translationVi: `A. Nhà để xe được xây cách đây hơn ba mươi năm.\n\nB. Vui lòng liên hệ văn phòng tôi nếu bạn có câu hỏi về các sắp xếp này.\n\nC. Bãi đỗ xe dành cho khách sẽ đóng cửa trong thời gian sửa chữa.\n\nD. Nhân viên mới của chúng ta sẽ nhận thẻ đỗ xe vào tuần tới.`,
      },
    ],
  },

  // ───────────────────────── Set 2 — Memo ─────────────────────────
  {
    slug: 'p6-memo-01',
    title: 'Questions 135-138 refer to the following memo.',
    label: 'Memo',
    text: `MEMO
To: All Department Heads
From: Daniel Okafor, Finance Director
Date: June 12
Re: New expense reporting system

As announced at last month's management meeting, the company will switch to a new online expense reporting system on July 1. Starting on that date, all employees must submit their travel and meal receipts -- (1) -- the new system rather than on paper forms.

To help staff adjust, the finance team -- (2) -- training sessions throughout the last two weeks of June. Each session lasts about forty-five minutes. -- (3) -- Please make sure that everyone in your department attends at least one session.

The new system will allow us to process reimbursements much more -- (4) --. In most cases, employees will receive payment within five business days.`,
    questions: [
      {
        blank: 1,
        options: ['through', 'among', 'between', 'without'],
        answer: 'A',
        kind: 'VOCAB',
        explanation: `"submit … receipts through the new system rather than on paper forms" (nộp hóa đơn qua hệ thống mới thay vì trên mẫu giấy) → "through" = thông qua (phương tiện). (D) without (không có) trái nghĩa hoàn toàn; among/between dùng cho nhóm người/vật, không chỉ phương tiện.`,
        translationVi: `A. thông qua\n\nB. giữa (nhiều)\n\nC. giữa (hai)\n\nD. không có`,
      },
      {
        blank: 2,
        options: ['held', 'will be holding', 'has held', 'was holding'],
        answer: 'B',
        kind: 'GRAMMAR',
        explanation: `Memo đề ngày June 12, các buổi đào tạo diễn ra "throughout the last two weeks of June" (suốt hai tuần cuối tháng 6) → chưa diễn ra, cần thì tương lai "will be holding". (A) held và (C) has held chỉ việc đã xong, sai với mốc thời gian.`,
        translationVi: `A. đã tổ chức\n\nB. sẽ tổ chức\n\nC. đã tổ chức (đến nay)\n\nD. đang tổ chức (trong quá khứ)`,
      },
      {
        blank: 3,
        options: [
          'A schedule of the sessions has been posted on the company intranet.',
          'Paper forms have been used for many years.',
          'The management meeting was held in the main conference room.',
          'Receipts for meals must be signed by a manager.',
        ],
        answer: 'A',
        kind: 'SENTENCE',
        explanation: `Đoạn văn đang nói về "training sessions" và câu sau yêu cầu "make sure that everyone … attends at least one session" (đảm bảo mọi người dự ít nhất một buổi) → cần câu cho biết lịch các buổi ở đâu. (D) nói về hóa đơn, không liên quan đến đào tạo; (B), (C) lạc chủ đề.`,
        translationVi: `A. Lịch các buổi đào tạo đã được đăng trên mạng nội bộ công ty.\n\nB. Mẫu giấy đã được sử dụng trong nhiều năm.\n\nC. Cuộc họp ban quản lý được tổ chức tại phòng hội nghị chính.\n\nD. Hóa đơn ăn uống phải có chữ ký của quản lý.`,
      },
      {
        blank: 4,
        options: ['quick', 'quickness', 'quicker', 'quickly'],
        answer: 'D',
        kind: 'GRAMMAR',
        explanation: `Chỗ trống bổ nghĩa cho động từ "process" (xử lý) → cần trạng từ: "process reimbursements much more quickly" (xử lý hoàn tiền nhanh hơn nhiều). (C) quicker đã là so sánh hơn nên không đi với "more"; (A) quick là tính từ, không bổ nghĩa cho động từ.`,
        translationVi: `A. nhanh (tính từ)\n\nB. sự nhanh chóng\n\nC. nhanh hơn (tính từ so sánh)\n\nD. một cách nhanh chóng`,
      },
    ],
  },

  // ───────────────────────── Set 3 — Notice ─────────────────────────
  {
    slug: 'p6-notice-01',
    title: 'Questions 139-142 refer to the following notice.',
    label: 'Notice',
    text: `NOTICE TO ALL TENANTS

The management office of the Brightwater Business Center would like to inform tenants that the building's main elevators will undergo scheduled maintenance on Saturday, April 19. The work will begin at 8:00 A.M. and is expected to be finished by 4:00 P.M. -- (1) -- this time, the service elevator at the rear of the building will remain available for tenants and visitors.

Tenants who are planning to receive deliveries on that day should inform their suppliers -- (2) --. Delivery staff will need to use the loading entrance on Pine Avenue.

-- (3) -- Should the maintenance take longer than expected, we will post updates in the lobby and send an e-mail to all office managers.

We apologize for any trouble this may cause and appreciate your -- (4) --.`,
    questions: [
      {
        blank: 1,
        options: ['While', 'During', 'Since', 'Until'],
        answer: 'B',
        kind: 'GRAMMAR',
        explanation: `Sau chỗ trống là cụm danh từ "this time" (không có động từ) → cần giới từ "During" (trong suốt). (A) While là liên từ, phải đi với mệnh đề có chủ ngữ + động từ. (D) Until (cho đến khi) sai nghĩa vì thang máy phụ hoạt động trong lúc bảo trì, không phải đến lúc đó.`,
        translationVi: `A. Trong khi (liên từ)\n\nB. Trong suốt\n\nC. Kể từ\n\nD. Cho đến`,
      },
      {
        blank: 2,
        options: ['according to', 'accordingly', 'accord', 'accorded'],
        answer: 'B',
        kind: 'GRAMMAR',
        explanation: `Câu "should inform their suppliers ___." đã đủ thành phần, chỗ trống ở cuối câu cần trạng từ bổ nghĩa cho "inform" → "accordingly" (cho phù hợp). (A) according to là giới từ, phải có danh từ theo sau; (C) accord là danh từ/động từ, (D) accorded là quá khứ phân từ — đều sai vị trí.`,
        translationVi: `A. theo như\n\nB. một cách tương ứng / cho phù hợp\n\nC. sự thỏa thuận; ban cho\n\nD. được ban cho`,
      },
      {
        blank: 3,
        options: [
          'We thank you for attending last week\'s tenant meeting.',
          'Parking fees will increase next month.',
          'Most of the work should be completed on schedule.',
          'The rear entrance is closed on weekends.',
        ],
        answer: 'C',
        kind: 'SENTENCE',
        explanation: `Câu sau "Should the maintenance take longer than expected…" (Nếu việc bảo trì kéo dài hơn dự kiến…) là ý tương phản với một nhận định rằng công việc sẽ đúng tiến độ → (C). (D) mâu thuẫn vì thông báo nói thang máy phía sau vẫn dùng được vào thứ Bảy; (A), (B) lạc đề.`,
        translationVi: `A. Chúng tôi cảm ơn quý vị đã tham dự cuộc họp người thuê tuần trước.\n\nB. Phí đỗ xe sẽ tăng vào tháng tới.\n\nC. Phần lớn công việc sẽ hoàn thành đúng tiến độ.\n\nD. Lối vào phía sau đóng cửa vào cuối tuần.`,
      },
      {
        blank: 4,
        options: ['cooperation', 'operation', 'location', 'preparation'],
        answer: 'A',
        kind: 'VOCAB',
        explanation: `Câu kết thông báo "We apologize for any trouble … and appreciate your cooperation" (cảm ơn sự hợp tác của quý vị) là cụm cố định. (B) operation (sự vận hành) gần âm nhưng sai nghĩa; (D) preparation (sự chuẩn bị) không phải điều ban quản lý cảm ơn.`,
        translationVi: `A. sự hợp tác\n\nB. sự vận hành\n\nC. vị trí\n\nD. sự chuẩn bị`,
      },
    ],
  },

  // ───────────────────────── Set 4 — Advertisement ─────────────────────────
  {
    slug: 'p6-advertisement-01',
    title: 'Questions 143-146 refer to the following advertisement.',
    label: 'Advertisement',
    text: `Are you looking for a reliable partner to handle your company's catering needs? For more than fifteen years, Greenleaf Catering -- (1) -- delicious and affordable meals to businesses across the Riverside area. Whether you are planning a small breakfast meeting or a large awards dinner, our experienced team will take care of every detail.

All of our dishes are prepared with fresh, locally grown ingredients. -- (2) --, we offer a wide range of vegetarian and gluten-free options for guests with special dietary needs.

-- (3) -- Simply call us at 555-0182 or fill out the request form on our Web site, and one of our event coordinators will contact you within 24 hours. New corporate clients who book before May 31 will receive a 10 percent -- (4) -- on their first order.`,
    questions: [
      {
        blank: 1,
        options: ['provides', 'will provide', 'has been providing', 'is provided'],
        answer: 'C',
        kind: 'GRAMMAR',
        explanation: `Dấu hiệu "For more than fifteen years" (hơn mười lăm năm qua) → hành động kéo dài từ quá khứ đến hiện tại: hiện tại hoàn thành tiếp diễn "has been providing". (A) provides là hiện tại đơn, không đi với "for + khoảng thời gian"; (D) is provided là bị động, sai vì có tân ngữ "meals" phía sau.`,
        translationVi: `A. cung cấp\n\nB. sẽ cung cấp\n\nC. đã và đang cung cấp\n\nD. được cung cấp`,
      },
      {
        blank: 2,
        options: ['However', 'Otherwise', 'For instance', 'Moreover'],
        answer: 'D',
        kind: 'CONNECTOR',
        explanation: `Câu trước nêu một ưu điểm (nguyên liệu tươi), câu sau thêm ưu điểm khác "we offer a wide range of vegetarian and gluten-free options" → "Moreover" (hơn nữa). (A) However chỉ sự đối lập, không có; (C) For instance sai vì món chay không phải ví dụ của "nguyên liệu tươi".`,
        translationVi: `A. Tuy nhiên\n\nB. Nếu không thì\n\nC. Ví dụ\n\nD. Hơn nữa`,
      },
      {
        blank: 3,
        options: [
          'Placing an order with us is easy.',
          'Our restaurant is closed on Mondays.',
          'Many of our ingredients are imported from overseas.',
          'The awards dinner was a great success.',
        ],
        answer: 'A',
        kind: 'SENTENCE',
        explanation: `Câu sau "Simply call us … or fill out the request form" (Chỉ cần gọi cho chúng tôi hoặc điền mẫu yêu cầu) giải thích cách đặt hàng → câu dẫn "Placing an order with us is easy" (Đặt hàng rất dễ dàng) phù hợp nhất. (C) mâu thuẫn với "locally grown ingredients"; (D) nói về một sự kiện cụ thể không được nhắc đến.`,
        translationVi: `A. Đặt hàng với chúng tôi rất dễ dàng.\n\nB. Nhà hàng của chúng tôi đóng cửa vào thứ Hai.\n\nC. Nhiều nguyên liệu của chúng tôi được nhập khẩu từ nước ngoài.\n\nD. Bữa tiệc trao giải đã rất thành công.`,
      },
      {
        blank: 4,
        options: ['deposit', 'discount', 'charge', 'fee'],
        answer: 'B',
        kind: 'VOCAB',
        explanation: `Khách mới đặt trước May 31 "will receive a 10 percent discount" (được giảm giá 10%) — ưu đãi quảng cáo. (C) charge và (D) fee là khoản phí phải trả, không phải thứ khách "receive" như phần thưởng; (A) deposit là tiền đặt cọc.`,
        translationVi: `A. tiền đặt cọc\n\nB. sự giảm giá\n\nC. khoản phí\n\nD. lệ phí`,
      },
    ],
  },

  // ───────────────────────── Set 5 — Letter ─────────────────────────
  {
    slug: 'p6-letter-01',
    title: 'Questions 131-134 refer to the following letter.',
    label: 'Letter',
    text: `Ms. Rachel Moore
48 Elm Street
Fairview, OR 97024

Dear Ms. Moore,

Thank you for your interest in the position of marketing assistant at Halvorsen Publishing. We were very impressed by your application, and we would like to invite you to an interview at our main office on Thursday, October 9, at 10:00 A.M.

The interview will last about one hour. You -- (1) -- with our marketing director, Mr. Paul Grant, and two members of his team. -- (2) -- If possible, please bring a few samples of marketing materials you have created.

When you arrive, please check in at the reception desk on the ground floor. A visitor's pass will be -- (3) -- to you there. Please let us know by Monday, October 6, whether this time is convenient for you. -- (4) --, we will be happy to arrange another date.

Sincerely,
Linda Chavez
Human Resources Manager`,
    questions: [
      {
        blank: 1,
        options: ['have met', 'met', 'were meeting', 'will meet'],
        answer: 'D',
        kind: 'GRAMMAR',
        explanation: `Thư mời phỏng vấn vào "Thursday, October 9" và câu trước "The interview will last about one hour" (buổi phỏng vấn sẽ kéo dài khoảng một giờ) → sự việc trong tương lai, dùng "will meet". (A) have met và (B) met chỉ việc đã xảy ra, sai vì ứng viên chưa đến phỏng vấn.`,
        translationVi: `A. đã gặp (đến nay)\n\nB. đã gặp\n\nC. đang gặp (trong quá khứ)\n\nD. sẽ gặp`,
      },
      {
        blank: 2,
        options: [
          'They will ask you about your previous work experience.',
          'Mr. Grant joined the company last year.',
          'The position has already been filled.',
          'Our office is closed on Thursdays.',
        ],
        answer: 'A',
        kind: 'SENTENCE',
        explanation: `Câu trước giới thiệu những người phỏng vấn (Mr. Grant và hai thành viên), "They" ở (A) thay cho họ và mô tả nội dung buổi phỏng vấn — liền mạch với câu sau về mang theo mẫu sản phẩm. (C) mâu thuẫn vì công ty đang mời phỏng vấn; (D) mâu thuẫn với lịch hẹn vào thứ Năm.`,
        translationVi: `A. Họ sẽ hỏi bạn về kinh nghiệm làm việc trước đây.\n\nB. Ông Grant gia nhập công ty vào năm ngoái.\n\nC. Vị trí này đã có người đảm nhận.\n\nD. Văn phòng chúng tôi đóng cửa vào các ngày thứ Năm.`,
      },
      {
        blank: 3,
        options: ['applied', 'attended', 'issued', 'reserved'],
        answer: 'C',
        kind: 'VOCAB',
        explanation: `"A visitor's pass will be issued to you there" (thẻ khách sẽ được cấp cho bạn tại đó) — "issue a pass" là kết hợp từ chuẩn. (D) reserved (được đặt trước) không đi với "to you" trong ngữ cảnh nhận thẻ tại quầy; (A) applied, (B) attended sai nghĩa.`,
        translationVi: `A. được nộp/áp dụng\n\nB. được tham dự\n\nC. được cấp\n\nD. được đặt trước`,
      },
      {
        blank: 4,
        options: ['Therefore', 'Otherwise', 'Similarly', 'In fact'],
        answer: 'B',
        kind: 'CONNECTOR',
        explanation: `Câu trước hỏi "whether this time is convenient for you" (thời gian này có thuận tiện không); câu sau "we will be happy to arrange another date" (sẽ sắp xếp ngày khác) chỉ xảy ra nếu không thuận tiện → "Otherwise" (nếu không thì). (A) Therefore (vì vậy) sai logic vì không có quan hệ nhân quả.`,
        translationVi: `A. Vì vậy\n\nB. Nếu không thì\n\nC. Tương tự\n\nD. Thực tế là`,
      },
    ],
  },

  // ───────────────────────── Set 6 — Article ─────────────────────────
  {
    slug: 'p6-article-01',
    title: 'Questions 135-138 refer to the following article.',
    label: 'Article',
    text: `RIVERTON (May 2) — Local electronics maker Sanbridge Technologies announced yesterday that it will open a second factory in the Westgate Industrial Park. Construction is scheduled to begin in August, and the facility is expected to be fully -- (1) -- by the end of next year.

The new factory will produce parts for solar panels, a market that has grown rapidly in recent years. According to company president Helen Ruiz, demand for these parts -- (2) -- nearly 40 percent over the past three years. "Our current plant simply cannot keep up," she said.

The expansion is good news for the region. Sanbridge plans to hire about 300 new workers, most of -- (3) -- will come from the Riverton area. -- (4) -- Applications will be accepted on the company's Web site starting in the spring.`,
    questions: [
      {
        blank: 1,
        options: ['cautious', 'satisfied', 'operational', 'occupied'],
        answer: 'C',
        kind: 'VOCAB',
        explanation: `Nhà máy bắt đầu xây vào tháng 8 và "is expected to be fully operational by the end of next year" (dự kiến đi vào hoạt động hoàn toàn vào cuối năm sau). (D) occupied (có người sử dụng) dễ gây nhầm nhưng dùng cho nhà ở/văn phòng, không phải nhà máy; (A), (B) chỉ cảm xúc con người.`,
        translationVi: `A. thận trọng\n\nB. hài lòng\n\nC. đi vào hoạt động\n\nD. có người sử dụng`,
      },
      {
        blank: 2,
        options: ['will increase', 'increases', 'is increasing', 'has increased'],
        answer: 'D',
        kind: 'GRAMMAR',
        explanation: `Dấu hiệu "over the past three years" (trong ba năm qua) → hiện tại hoàn thành "has increased". Câu sau "Our current plant simply cannot keep up" cũng cho thấy nhu cầu đã tăng đến hiện tại. (A) will increase là tương lai, sai với "past three years"; (C) is increasing không đi với khoảng thời gian đã qua.`,
        translationVi: `A. sẽ tăng\n\nB. tăng\n\nC. đang tăng\n\nD. đã tăng`,
      },
      {
        blank: 3,
        options: ['them', 'whom', 'which', 'who'],
        answer: 'B',
        kind: 'GRAMMAR',
        explanation: `Cấu trúc "most of + đại từ quan hệ" nối mệnh đề, thay cho "workers" (người) → "most of whom". (A) them sai vì sẽ tạo hai mệnh đề độc lập chỉ ngăn bằng dấu phẩy; (D) who không đứng sau giới từ "of"; (C) which dùng cho vật.`,
        translationVi: `A. họ (tân ngữ)\n\nB. người mà (sau giới từ)\n\nC. cái mà\n\nD. người mà (chủ ngữ)`,
      },
      {
        blank: 4,
        options: [
          'Most of the new positions will be in manufacturing and quality control.',
          'Solar panels are becoming less popular.',
          'The current plant will close next month.',
          'Ms. Ruiz started the company with her brother.',
        ],
        answer: 'A',
        kind: 'SENTENCE',
        explanation: `Câu trước nói về việc tuyển "about 300 new workers", câu sau nói về nộp đơn "Applications will be accepted…" → câu giữa nên mô tả các vị trí tuyển dụng: (A). (B) mâu thuẫn với "a market that has grown rapidly"; (C) mâu thuẫn vì đây là nhà máy "second" (thứ hai), không thay thế nhà máy cũ.`,
        translationVi: `A. Phần lớn các vị trí mới sẽ thuộc bộ phận sản xuất và kiểm soát chất lượng.\n\nB. Tấm pin mặt trời đang trở nên kém phổ biến.\n\nC. Nhà máy hiện tại sẽ đóng cửa vào tháng tới.\n\nD. Bà Ruiz đã thành lập công ty cùng anh trai.`,
      },
    ],
  },

  // ───────────────────────── Set 7 — Instructions ─────────────────────────
  {
    slug: 'p6-instructions-01',
    title: 'Questions 139-142 refer to the following instructions.',
    label: 'Instructions',
    text: `Instructions for Using the Third-Floor Copier

To make copies, first enter your four-digit employee code on the touch screen. -- (1) --, the machine will not operate. Next, place your original documents face down on the glass or face up in the feeder tray. Select the number of copies and press the green Start button.

If the paper jams, open the front panel and remove the paper -- (2) --. Pulling it out too quickly may damage the rollers. -- (3) -- Do not attempt to repair the machine yourself.

Please note that all copies are recorded under the employee code that was entered. Each department receives a monthly report showing -- (4) -- usage. Color copies should be made only when necessary, as they cost five times more than black-and-white copies.`,
    questions: [
      {
        blank: 1,
        options: ['Therefore', 'Likewise', 'Otherwise', 'Furthermore'],
        answer: 'C',
        kind: 'CONNECTOR',
        explanation: `Câu trước yêu cầu "enter your four-digit employee code" (nhập mã nhân viên), câu sau "the machine will not operate" (máy sẽ không hoạt động) là hậu quả nếu không làm → "Otherwise" (nếu không thì). (A) Therefore sai vì nhập mã không khiến máy ngừng hoạt động; (D) Furthermore chỉ bổ sung thông tin.`,
        translationVi: `A. Vì vậy\n\nB. Tương tự\n\nC. Nếu không thì\n\nD. Hơn nữa`,
      },
      {
        blank: 2,
        options: ['careful', 'care', 'carefulness', 'carefully'],
        answer: 'D',
        kind: 'GRAMMAR',
        explanation: `Chỗ trống bổ nghĩa cho động từ "remove" → cần trạng từ "carefully" (cẩn thận). Câu sau "Pulling it out too quickly may damage the rollers" (kéo ra quá nhanh có thể làm hỏng trục lăn) xác nhận ý nghĩa. (A) careful là tính từ, không bổ nghĩa cho động từ.`,
        translationVi: `A. cẩn thận (tính từ)\n\nB. sự quan tâm; chăm sóc\n\nC. sự cẩn thận\n\nD. một cách cẩn thận`,
      },
      {
        blank: 3,
        options: [
          'If the problem continues, contact the IT help desk at extension 214.',
          'The copier was purchased last year.',
          'Employee codes are changed every month.',
          'Color copies are free of charge.',
        ],
        answer: 'A',
        kind: 'SENTENCE',
        explanation: `Đoạn này hướng dẫn xử lý kẹt giấy và câu sau "Do not attempt to repair the machine yourself" (đừng tự sửa máy) → câu giữa nên chỉ người cần liên hệ khi sự cố vẫn tiếp diễn: (A). (D) mâu thuẫn với "they cost five times more"; (B), (C) lạc đề.`,
        translationVi: `A. Nếu sự cố vẫn tiếp diễn, hãy liên hệ bộ phận hỗ trợ IT qua số máy lẻ 214.\n\nB. Máy photocopy được mua vào năm ngoái.\n\nC. Mã nhân viên được thay đổi hàng tháng.\n\nD. Bản sao màu được miễn phí.`,
      },
      {
        blank: 4,
        options: ['their', 'his', 'its', 'our'],
        answer: 'C',
        kind: 'GRAMMAR',
        explanation: `Đại từ sở hữu thay cho chủ ngữ số ít "Each department" (mỗi phòng ban) → "its usage" (mức sử dụng của phòng ban đó). (A) their dễ gây nhầm vì nghĩ đến nhiều nhân viên, nhưng "each department" là số ít; (B) his chỉ người nam.`,
        translationVi: `A. của họ\n\nB. của anh ấy\n\nC. của nó\n\nD. của chúng tôi`,
      },
    ],
  },

  // ───────────────────────── Set 8 — Press release ─────────────────────────
  {
    slug: 'p6-press-release-01',
    title: 'Questions 143-146 refer to the following press release.',
    label: 'Press release',
    text: `FOR IMMEDIATE RELEASE
Contact: Mark Ellison, Public Relations, 555-0147

TORONTO (September 15) — Northway Airlines today announced that it will begin daily nonstop service between Toronto and Lisbon next spring. The first flight is scheduled to depart on April 3.

The new route is part of the airline's plan to -- (1) -- its presence in Europe. Northway already flies to London, Paris, and Madrid. -- (2) --, it hopes to add at least two more European destinations within the next three years.

Flights will be operated on Northway's newest aircraft, which offer wider seats and free wireless Internet. -- (3) -- Travelers who book before November 30 can take advantage of special introductory fares.

"Lisbon has become one of the most popular destinations among our customers," said CEO Anita Burke. "We are confident that this route -- (4) -- very successful."`,
    questions: [
      {
        blank: 1,
        options: ['remain', 'expand', 'reduce', 'depend'],
        answer: 'B',
        kind: 'VOCAB',
        explanation: `Mở đường bay mới và "hopes to add at least two more European destinations" (muốn thêm ít nhất hai điểm đến) → kế hoạch "expand its presence in Europe" (mở rộng sự hiện diện ở châu Âu). (C) reduce (giảm) trái nghĩa; (A) remain là nội động từ, không có tân ngữ; (D) depend cần "on".`,
        translationVi: `A. duy trì / vẫn còn\n\nB. mở rộng\n\nC. giảm bớt\n\nD. phụ thuộc`,
      },
      {
        blank: 2,
        options: ['Instead', 'Nevertheless', 'For example', 'In addition'],
        answer: 'D',
        kind: 'CONNECTOR',
        explanation: `Câu trước liệt kê các điểm đến hiện có, câu sau bổ sung kế hoạch "add at least two more European destinations" → "In addition" (ngoài ra). (A) Instead (thay vào đó) sai vì các tuyến mới không thay thế tuyến cũ; (C) For example sai vì câu sau không phải ví dụ cho câu trước.`,
        translationVi: `A. Thay vào đó\n\nB. Tuy nhiên\n\nC. Ví dụ\n\nD. Ngoài ra`,
      },
      {
        blank: 3,
        options: [
          "Tickets are now available on the airline's Web site and through travel agents.",
          'The airline was founded in Toronto in 1985.',
          'Flights to Madrid have been canceled.',
          'Wireless Internet is available for an additional fee.',
        ],
        answer: 'A',
        kind: 'SENTENCE',
        explanation: `Câu sau "Travelers who book before November 30…" (khách đặt vé trước 30/11) nói về đặt vé → câu giữa nên thông báo vé đã mở bán: (A). (D) mâu thuẫn với "free wireless Internet"; (C) mâu thuẫn với "Northway already flies to … Madrid".`,
        translationVi: `A. Vé hiện đã được bán trên trang web của hãng và qua các đại lý du lịch.\n\nB. Hãng hàng không được thành lập tại Toronto năm 1985.\n\nC. Các chuyến bay đến Madrid đã bị hủy.\n\nD. Internet không dây được cung cấp với phụ phí.`,
      },
      {
        blank: 4,
        options: ['was', 'has been', 'will be', 'had been'],
        answer: 'C',
        kind: 'GRAMMAR',
        explanation: `Tuyến bay bắt đầu "next spring" (mùa xuân tới), chuyến đầu "April 3" — chưa khai thác, nên CEO dự đoán "this route will be very successful". (B) has been và (A) was sai vì tuyến bay chưa hoạt động nên chưa thể "đã thành công".`,
        translationVi: `A. đã (là)\n\nB. đã (là, đến nay)\n\nC. sẽ (là)\n\nD. đã từng (là, trước đó)`,
      },
    ],
  },
];
