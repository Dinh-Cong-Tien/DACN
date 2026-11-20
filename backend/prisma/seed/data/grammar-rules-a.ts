// Nội dung quy tắc ngữ pháp (nhóm A): thì, từ loại, đại từ, tính từ, trạng từ, động từ, giới từ, liên từ.
export type GrammarRule = { title: string; detailMd: string; example: string; commonErrors: string[] };

const r = (title: string, detailMd: string, example: string, commonErrors: string[] = []): GrammarRule => ({
  title,
  detailMd,
  example,
  commonErrors,
});

export const GRAMMAR_RULES_A: Record<string, GrammarRule[]> = {
  'present-simple': [
    r(
      "Cấu trúc",
      "Khẳng định: `S + V(s/es)`; phủ định: `S + do/does + not + V`; nghi vấn: `Do/Does + S + V?`. Chủ ngữ ngôi thứ ba số ít (he, she, it, danh từ số ít) thêm -s/-es.",
      "The manager reviews all expense reports on Fridays. → Quản lý duyệt mọi báo cáo chi phí vào thứ Sáu.",
      ["Quên thêm -s với chủ ngữ số ít: 'The company offer…'", "Dùng 'does' rồi vẫn chia động từ: 'Does she works…?'"],
    ),
    r(
      "Cách dùng",
      "Diễn tả thói quen, sự việc lặp lại, sự thật hiển nhiên và lịch trình cố định (tàu xe, sự kiện theo thời gian biểu).",
      "The shuttle bus leaves the hotel at 7 a.m. every day. → Xe đưa đón rời khách sạn lúc 7 giờ sáng mỗi ngày.",
    ),
    r(
      "Dấu hiệu nhận biết",
      "Trạng từ tần suất (always, usually, often, sometimes, rarely, never) và cụm every day/week, once a month, on Mondays. Trạng từ tần suất đứng trước động từ thường, sau 'be'.",
      "Our technicians usually respond to service requests within an hour.",
      ["Đặt trạng từ tần suất sau động từ thường: 'She checks always her email'"],
    ),
    r(
      "Hiện tại đơn trong mệnh đề thời gian/điều kiện",
      "Sau when, before, after, as soon as, until, if, unless dùng hiện tại đơn dù nói về tương lai.",
      "Please call Ms. Tran as soon as the shipment arrives. → Hãy gọi cô Trần ngay khi lô hàng đến.",
      ["Dùng 'will' sau 'as soon as/when': 'when the shipment will arrive'"],
    ),
    r(
      "Bẫy thường gặp trong Part 5",
      "Xác định chủ ngữ thật để chọn V hay V-s; cụm 'of + danh từ' xen giữa không quyết định số. Chủ ngữ là danh động từ/mệnh đề hoặc 'each/every' luôn chia số ít.",
      "The list of approved vendors is updated every quarter.",
      ["Chia theo danh từ gần nhất: 'The list of vendors are…'"],
    ),
  ],

  'tu-loai-trong-toeic-parts-of-speech': [
    r(
      "Vị trí danh từ",
      "Danh từ đứng sau mạo từ (a/an/the), tính từ sở hữu (my, their), tính từ, giới từ, và làm chủ ngữ/tân ngữ. Mẫu thường gặp: `the + (adj) + N + of`.",
      "The approval of the budget took longer than expected.",
      ["Chọn động từ 'approve' sau 'the'"],
    ),
    r(
      "Vị trí tính từ",
      "Tính từ đứng trước danh từ hoặc sau động từ nối (be, become, seem, remain, look). Đuôi hay gặp: -able, -ive, -ful, -ous, -al, -ent.",
      "The new software is remarkably reliable. → Phần mềm mới cực kỳ ổn định.",
      ["Dùng trạng từ sau 'be': 'The results are successfully'"],
    ),
    r(
      "Vị trí trạng từ",
      "Trạng từ (thường đuôi -ly) bổ nghĩa cho động từ, tính từ, trạng từ khác hoặc cả câu; hay đứng giữa trợ động từ và động từ chính, hoặc trước tính từ.",
      "Sales have increased significantly since the campaign started.",
      ["Dùng tính từ bổ nghĩa động từ: 'increased significant'"],
    ),
    r(
      "Vị trí động từ",
      "Mỗi mệnh đề cần một động từ chia thì phù hợp sau chủ ngữ. Sau to/động từ khiếm khuyết dùng V nguyên mẫu; sau giới từ dùng V-ing.",
      "Employees must submit their timesheets before noon.",
      ["Dùng V-ing sau động từ khiếm khuyết: 'must submitting'"],
    ),
    r(
      "Chiến lược Part 5",
      "Với câu hỏi từ loại (các đáp án cùng gốc: decide/decision/decisive/decisively), chỉ cần nhìn từ ngay trước và sau chỗ trống để xác định vị trí, không cần dịch cả câu.",
      "Ms. Lee made a decisive contribution to the merger talks.",
      ["Chọn theo nghĩa mà bỏ qua vị trí ngữ pháp"],
    ),
  ],

  'thi-hien-tai-tiep-dien-present-continuous': [
    r(
      "Cấu trúc",
      "`S + am/is/are + V-ing`; phủ định thêm 'not' sau 'be'; nghi vấn đảo 'be' lên đầu.",
      "The IT team is updating the server right now. → Nhóm IT đang cập nhật máy chủ ngay lúc này.",
      ["Thiếu 'be': 'The team updating…'"],
    ),
    r(
      "Cách dùng",
      "Diễn tả hành động đang xảy ra tại thời điểm nói hoặc quanh hiện tại, và xu hướng đang thay đổi.",
      "More customers are choosing online payment these days.",
    ),
    r(
      "Kế hoạch tương lai đã sắp xếp",
      "Dùng cho kế hoạch cá nhân đã lên lịch chắc chắn, thường có mốc thời gian tương lai.",
      "We are meeting the new client at 3 p.m. tomorrow. → Chúng tôi sẽ gặp khách hàng mới lúc 3 giờ chiều mai.",
    ),
    r(
      "Động từ trạng thái",
      "Các động từ chỉ trạng thái/cảm nhận (know, believe, own, belong, need, prefer, seem) thường không dùng ở dạng tiếp diễn.",
      "This laptop belongs to the marketing department.",
      ["Viết 'is belonging' hoặc 'am knowing'"],
    ),
    r(
      "Dấu hiệu trong Part 5",
      "now, right now, at the moment, currently, at present, this week/month, Look!/Listen!. 'Currently' là tín hiệu mạnh cho thì tiếp diễn.",
      "The company is currently seeking an experienced accountant.",
    ),
  ],

  'thi-hien-tai-hoan-thanh-tiep-dien-present-perfect-continuous': [
    r(
      "Cấu trúc",
      "`S + have/has + been + V-ing`; phủ định: `have/has not been + V-ing`.",
      "Mr. Kim has been working on the proposal all morning.",
      ["Thiếu 'been': 'has working'"],
    ),
    r(
      "Cách dùng",
      "Nhấn mạnh quá trình kéo dài của hành động bắt đầu trong quá khứ, vẫn tiếp diễn đến hiện tại hoặc vừa dừng và để lại dấu vết.",
      "The engineers have been testing the new system since Monday. → Các kỹ sư đã và đang thử hệ thống mới từ thứ Hai.",
    ),
    r(
      "So sánh với hiện tại hoàn thành",
      "Hiện tại hoàn thành nhấn mạnh kết quả/số lượng đã xong; hoàn thành tiếp diễn nhấn mạnh thời lượng. Có số lượng cụ thể thì dùng hoàn thành.",
      "She has written five reports today, and she has been writing since 8 a.m.",
      ["Dùng tiếp diễn khi có số lượng: 'has been writing five reports'"],
    ),
    r(
      "Dấu hiệu nhận biết",
      "for + khoảng thời gian, since + mốc thời gian, all day/morning, how long, lately, recently.",
      "How long have you been waiting for the shipment?",
      ["Dùng 'since' với khoảng thời gian: 'since three hours'"],
    ),
  ],

  'thi-qua-khu-don-past-simple': [
    r(
      "Cấu trúc",
      "Khẳng định: `S + V2/V-ed`; phủ định: `S + did not + V`; nghi vấn: `Did + S + V?`. Động từ bất quy tắc phải học thuộc cột 2.",
      "The board approved the new budget last week.",
      ["Chia V2 sau 'did': 'didn't approved'"],
    ),
    r(
      "Cách dùng",
      "Diễn tả hành động đã xảy ra và kết thúc tại thời điểm xác định trong quá khứ, hoặc chuỗi hành động nối tiếp trong quá khứ.",
      "She arrived at the hotel, checked in, and went to the conference room.",
    ),
    r(
      "Dấu hiệu nhận biết",
      "yesterday, last + thời gian, … ago, in + năm đã qua, when I was…, on + ngày cụ thể trong quá khứ.",
      "Our office moved to the new building two years ago. → Văn phòng chuyển sang tòa nhà mới hai năm trước.",
      ["Dùng hiện tại hoàn thành với 'ago': 'has moved two years ago'"],
    ),
    r(
      "Bẫy trong Part 5",
      "Có mốc thời gian quá khứ xác định (last month, in 2020) thì loại hiện tại hoàn thành. Chú ý động từ bất quy tắc hay bị nhầm: lead–led, rise–rose, lay–laid.",
      "Profits rose by 10 percent last quarter.",
      ["Nhầm 'raised' (ngoại động từ) với 'rose' (nội động từ)"],
    ),
  ],

  'thi-hien-tai-hoan-thanh-present-perfect': [
    r(
      "Cấu trúc",
      "`S + have/has + V3/V-ed`; phủ định: `have/has not + V3`; nghi vấn: `Have/Has + S + V3?`.",
      "The client has already signed the contract. → Khách hàng đã ký hợp đồng rồi.",
      ["Dùng V2 thay V3: 'has wrote'"],
    ),
    r(
      "Cách dùng",
      "Hành động xảy ra trong quá khứ không rõ thời điểm nhưng có kết quả liên quan hiện tại; hoặc kéo dài từ quá khứ đến nay; hoặc trải nghiệm.",
      "Ms. Park has worked for the firm since 2018.",
    ),
    r(
      "Dấu hiệu nhận biết",
      "already, yet, just, ever, never, recently, lately, so far, since, for, up to now, over the past/last + thời gian.",
      "Over the past five years, the company has opened twelve new branches.",
      ["Dùng quá khứ đơn với 'over the past five years'"],
    ),
    r(
      "Since và For",
      "'since' + mốc thời gian (since May, since 2020, since + mệnh đề quá khứ); 'for' + khoảng thời gian (for three months).",
      "We have used this supplier since we opened the store.",
      ["Nhầm 'since three months' và 'for 2020'"],
    ),
    r(
      "Bẫy trong Part 5",
      "Không dùng hiện tại hoàn thành với mốc quá khứ xác định (yesterday, last year, ago). 'yet' thường ở câu phủ định/nghi vấn, 'already' ở câu khẳng định.",
      "Has the marketing team finished the report yet?",
    ),
  ],

  'thi-qua-khu-tiep-dien-past-continuous': [
    r(
      "Cấu trúc",
      "`S + was/were + V-ing`; was với I/he/she/it, were với you/we/they.",
      "At 9 a.m. yesterday, the staff were preparing for the inspection.",
      ["Dùng 'was' với chủ ngữ số nhiều"],
    ),
    r(
      "Cách dùng",
      "Diễn tả hành động đang diễn ra tại một thời điểm xác định trong quá khứ, hoặc hai hành động song song.",
      "While the manager was presenting, the assistants were taking notes.",
    ),
    r(
      "Hành động bị xen ngang",
      "Hành động dài dùng quá khứ tiếp diễn, hành động ngắn xen vào dùng quá khứ đơn: `When + S + V2, S + was/were + V-ing`.",
      "The power went out while we were holding the video conference. → Mất điện khi chúng tôi đang họp trực tuyến.",
      ["Đảo ngược: 'while we held… the power was going out'"],
    ),
    r(
      "Dấu hiệu nhận biết",
      "at + giờ + thời điểm quá khứ, at this time yesterday, while, when, all day yesterday.",
      "At this time last week, I was flying to Singapore for the trade fair.",
    ),
  ],

  'thi-qua-khu-hoan-thanh-past-perfect': [
    r(
      "Cấu trúc",
      "`S + had + V3/V-ed` cho mọi chủ ngữ; phủ định: `had not + V3`.",
      "The meeting had started before I reached the office.",
      ["Dùng 'have/has' trong ngữ cảnh quá khứ"],
    ),
    r(
      "Cách dùng",
      "Diễn tả hành động xảy ra và hoàn tất trước một hành động hoặc mốc khác trong quá khứ (quá khứ của quá khứ).",
      "By the time the technician arrived, we had already fixed the printer. → Khi kỹ thuật viên đến, chúng tôi đã sửa xong máy in.",
    ),
    r(
      "Dấu hiệu nhận biết",
      "before, after, by the time + quá khứ đơn, by + mốc quá khứ, already, until then, no sooner… than, hardly… when.",
      "By the end of 2023, the company had expanded into three new markets.",
      ["Dùng quá khứ đơn sau 'By the end of + năm đã qua' khi cần hành động hoàn tất trước đó"],
    ),
    r(
      "Đảo ngữ thường gặp",
      "`No sooner had + S + V3 + than + S + V2` và `Hardly had + S + V3 + when + S + V2`: vừa mới… thì…",
      "No sooner had the shipment arrived than the customers called to order more.",
      ["Không đảo trợ động từ: 'No sooner the shipment had arrived'"],
    ),
  ],

  'thi-qua-khu-hoan-thanh-tiep-dien-past-perfect-continuous': [
    r(
      "Cấu trúc",
      "`S + had + been + V-ing` cho mọi chủ ngữ.",
      "She had been working at the bank for ten years before she joined our firm.",
      ["Viết 'had being working'"],
    ),
    r(
      "Cách dùng",
      "Nhấn mạnh quá trình kéo dài liên tục của hành động diễn ra trước một thời điểm/hành động khác trong quá khứ.",
      "The clients had been waiting for over an hour when the flight finally landed. → Khách đã chờ hơn một tiếng khi máy bay hạ cánh.",
    ),
    r(
      "Nguyên nhân của tình trạng quá khứ",
      "Dùng để giải thích một kết quả nhìn thấy được trong quá khứ.",
      "The floor was wet because the cleaners had been mopping the lobby.",
    ),
    r(
      "Dấu hiệu nhận biết",
      "for/since + thời gian kết hợp với before, when, by the time, until + mệnh đề quá khứ đơn.",
      "By the time the merger was announced, the two firms had been negotiating for months.",
      ["Dùng với động từ trạng thái: 'had been knowing'"],
    ),
  ],

  'thi-tuong-lai-don-future-simple': [
    r(
      "Cấu trúc",
      "`S + will + V`; phủ định: `will not (won't) + V`; nghi vấn: `Will + S + V?`.",
      "The new branch will open next month.",
      ["Chia động từ sau 'will': 'will opens'"],
    ),
    r(
      "Cách dùng",
      "Quyết định tức thời lúc nói, lời hứa, đề nghị, dự đoán không có căn cứ rõ ràng.",
      "I'll send you the invoice right away. → Tôi sẽ gửi hóa đơn cho anh ngay.",
    ),
    r(
      "Will và Be going to",
      "'be going to' dùng cho dự định đã có từ trước hoặc dự đoán có căn cứ hiện tại; 'will' cho quyết định ngay lúc nói.",
      "Look at the sales figures; we are going to exceed our target this year.",
    ),
    r(
      "Dấu hiệu và bẫy trong Part 5",
      "tomorrow, next + thời gian, soon, in + khoảng thời gian (in two days), upcoming. Không dùng 'will' trong mệnh đề when/if/as soon as.",
      "The package will be delivered in two business days.",
      ["Dùng 'will' sau 'if/when': 'If the client will call…'"],
    ),
  ],

  'thi-tuong-lai-tiep-dien-future-continuous': [
    r(
      "Cấu trúc",
      "`S + will + be + V-ing`.",
      "This time tomorrow, Mr. Lopez will be meeting with investors in Tokyo.",
      ["Thiếu 'be': 'will meeting'"],
    ),
    r(
      "Cách dùng",
      "Diễn tả hành động sẽ đang diễn ra tại một thời điểm xác định trong tương lai.",
      "At 10 a.m. on Monday, we will be interviewing candidates. → 10 giờ sáng thứ Hai chúng tôi sẽ đang phỏng vấn ứng viên.",
    ),
    r(
      "Kế hoạch thường lệ và hỏi lịch sự",
      "Dùng cho việc sẽ xảy ra theo lịch trình bình thường, hoặc hỏi kế hoạch người khác một cách lịch sự.",
      "Will you be using the conference room this afternoon?",
    ),
    r(
      "Dấu hiệu nhận biết",
      "at this time tomorrow/next week, at + giờ + mốc tương lai, all day tomorrow, when + mệnh đề hiện tại đơn.",
      "When you arrive, the team will be setting up the booth.",
    ),
  ],

  'thi-tuong-lai-hoan-thanh-future-perfect': [
    r(
      "Cấu trúc",
      "`S + will + have + V3/V-ed`.",
      "The contractors will have completed the renovation by June.",
      ["Dùng 'will has': chủ ngữ nào cũng là 'will have'"],
    ),
    r(
      "Cách dùng",
      "Diễn tả hành động sẽ hoàn tất trước một thời điểm hoặc hành động khác trong tương lai.",
      "By the time you read this email, I will have left for the airport. → Khi bạn đọc email này, tôi đã rời đi sân bay.",
    ),
    r(
      "Dấu hiệu nhận biết",
      "by + mốc tương lai (by next Friday, by the end of the year), by the time + hiện tại đơn, before + mốc tương lai.",
      "By the end of this year, the firm will have hired 200 new employees.",
      ["Dùng tương lai đơn khi có 'by the end of…' và ý hoàn tất"],
    ),
    r(
      "Bẫy trong Part 5",
      "'by the time' + hiện tại đơn → mệnh đề chính tương lai hoàn thành; + quá khứ đơn → quá khứ hoàn thành. Đừng dùng 'will' ngay sau 'by the time'.",
      "By the time the CEO arrives, the staff will have prepared the presentation.",
      ["Viết 'By the time the CEO will arrive'"],
    ),
  ],

  'thi-tuong-lai-hoan-thanh-tiep-dien-future-perfect-continuous': [
    r(
      "Cấu trúc",
      "`S + will + have + been + V-ing`.",
      "Next month, Ms. Chen will have been working here for fifteen years.",
      ["Thiếu 'been': 'will have working'"],
    ),
    r(
      "Cách dùng",
      "Nhấn mạnh thời lượng liên tục của hành động tính đến một thời điểm trong tương lai.",
      "By 5 p.m., the auditors will have been reviewing the accounts for eight hours. → Đến 5 giờ chiều, kiểm toán viên sẽ đã rà soát sổ sách tròn tám tiếng.",
    ),
    r(
      "Dấu hiệu nhận biết",
      "by + mốc tương lai kết hợp với for + khoảng thời gian; by the time + hiện tại đơn.",
      "By the time the project ends, we will have been collaborating with them for two years.",
    ),
    r(
      "Phân biệt với tương lai hoàn thành",
      "Có số lượng/kết quả cụ thể → tương lai hoàn thành; nhấn mạnh quá trình kéo dài với 'for' → hoàn thành tiếp diễn.",
      "By Friday, the team will have answered 500 customer emails.",
      ["Dùng tiếp diễn khi có số lượng kết quả"],
    ),
  ],

  'danh-tu-nouns': [
    r(
      "Danh từ đếm được và không đếm được",
      "Danh từ đếm được có số ít/số nhiều (a report, reports); không đếm được không thêm -s và không đi với 'a/an'. Trong TOEIC hay gặp không đếm được: information, equipment, furniture, advice, luggage, baggage, feedback.",
      "We need more information about the new equipment.",
      ["Viết 'informations', 'equipments', 'an advice'"],
    ),
    r(
      "Từ chỉ lượng",
      "many/few/a few/a number of + danh từ đếm được số nhiều; much/little/a little/an amount of + không đếm được; a lot of/some/any dùng cho cả hai.",
      "A number of applicants have little experience in sales.",
      ["Dùng 'much' với danh từ đếm được: 'much clients'"],
    ),
    r(
      "Đuôi danh từ thường gặp",
      "-tion/-sion, -ment, -ness, -ity, -ance/-ence chỉ sự vật/khái niệm; -er/-or, -ant/-ent, -ist, -ee chỉ người (employer–employee, applicant, consultant).",
      "The applicant submitted the application before the deadline. → Ứng viên đã nộp đơn trước hạn.",
      ["Nhầm danh từ chỉ người với danh từ chỉ vật: 'application' thay 'applicant'"],
    ),
    r(
      "Danh từ ghép",
      "Danh từ đứng trước bổ nghĩa cho danh từ chính và thường ở dạng số ít: safety regulations, sales department, customer satisfaction.",
      "The customer satisfaction survey will be sent next week.",
      ["Chọn tính từ thay vì danh từ trong cụm cố định: 'safe regulations'"],
    ),
    r(
      "Bẫy trong Part 5",
      "Chỗ trống sau 'a/an' cần danh từ số ít đếm được; không có mạo từ trước chỗ trống thì xét danh từ số nhiều hoặc không đếm được. Phân biệt danh từ người/vật bằng nghĩa và mạo từ.",
      "The firm hired an accountant to handle its accounting.",
    ),
  ],

  'dai-tu-pronouns': [
    r(
      "Đại từ nhân xưng",
      "Chủ ngữ: I, you, he, she, it, we, they; tân ngữ: me, you, him, her, it, us, them. Sau động từ và giới từ dùng dạng tân ngữ.",
      "Please forward the agenda to Mr. Ito and me.",
      ["Dùng chủ ngữ sau giới từ: 'between you and I'"],
    ),
    r(
      "Tính từ sở hữu và đại từ sở hữu",
      "Tính từ sở hữu (my, your, his, her, its, our, their) đứng trước danh từ; đại từ sở hữu (mine, yours, his, hers, ours, theirs) đứng một mình thay cho cụm danh từ.",
      "Our proposal was shorter than theirs. → Đề xuất của chúng tôi ngắn hơn của họ.",
      ["Nhầm 'its' (sở hữu) với 'it's' (it is)", "Dùng 'their' thay cho 'they're'"],
    ),
    r(
      "Đại từ phản thân",
      "myself, yourself, himself, herself, itself, ourselves, themselves: dùng khi chủ ngữ và tân ngữ là một, hoặc để nhấn mạnh. 'by + oneself' = tự mình, một mình.",
      "The director reviewed the contract herself.",
      ["Dùng phản thân làm chủ ngữ: 'Myself will call the client'"],
    ),
    r(
      "Đại từ chỉ định",
      "this/that + danh từ số ít, these/those + số nhiều. 'those who' = những người mà; 'that of/those of' thay cho danh từ đã nhắc để tránh lặp khi so sánh.",
      "Prices this year are higher than those of last year.",
      ["Dùng 'that of' cho danh từ số nhiều"],
    ),
    r(
      "Đại từ trong Part 5",
      "Đáp án thường là 4 dạng của cùng một ngôi (they/them/their/themselves). Trước danh từ → tính từ sở hữu; sau động từ/giới từ → tân ngữ hoặc phản thân; chỗ trống làm chủ ngữ → đại từ chủ ngữ.",
      "Employees who wish to attend should register their names by Friday.",
    ),
  ],

  'tinh-tu-adjectives': [
    r(
      "Vị trí của tính từ",
      "Đứng trước danh từ (a reliable supplier) hoặc sau động từ nối: be, become, seem, appear, remain, stay, look, sound, keep, find + O + adj.",
      "Customers found the new interface confusing.",
      ["Dùng trạng từ sau 'remain/seem': 'remain stably'"],
    ),
    r(
      "Tính từ đuôi -ed và -ing",
      "-ing mô tả tính chất gây ra cảm xúc (an interesting report); -ed mô tả cảm xúc của người (the staff were interested).",
      "The attendees were impressed by the speaker's presentation. → Người tham dự ấn tượng với bài trình bày.",
      ["Nhầm 'I am boring' khi muốn nói 'I am bored'"],
    ),
    r(
      "So sánh hơn và nhất",
      "Tính từ ngắn: adj-er than / the adj-est; tính từ dài: more/most + adj. Bất quy tắc: good–better–best, bad–worse–worst, far–farther/further.",
      "This is the most efficient model we have ever produced.",
      ["Dùng kép: 'more cheaper'"],
    ),
    r(
      "Đuôi tính từ thường gặp",
      "-able/-ible, -ive, -ful, -less, -ous, -al, -ic, -ent/-ant. Lưu ý một số từ đuôi -ly là tính từ: friendly, costly, timely, likely.",
      "We appreciate your timely response to our inquiry.",
      ["Coi 'costly/timely' là trạng từ"],
    ),
    r(
      "Bẫy trong Part 5",
      "Chỗ trống giữa mạo từ/tính từ sở hữu và danh từ → tính từ. Phân biệt các cặp dễ nhầm: considerable (đáng kể) – considerate (chu đáo), economic (kinh tế) – economical (tiết kiệm).",
      "The company made a considerable investment in new technology.",
      ["Chọn 'considerate' vì nhầm nghĩa"],
    ),
  ],

  'trang-tu-adverbs': [
    r(
      "Chức năng và cách thành lập",
      "Trạng từ bổ nghĩa cho động từ, tính từ, trạng từ khác hoặc cả câu; thường thành lập bằng `adj + -ly` (careful → carefully).",
      "Please read the safety instructions carefully.",
      ["Dùng tính từ bổ nghĩa động từ: 'read careful'"],
    ),
    r(
      "Vị trí trạng từ",
      "Đứng giữa trợ động từ và động từ chính (has recently opened), trước tính từ/phân từ (highly qualified, newly renovated), hoặc cuối câu sau tân ngữ.",
      "The newly renovated hotel has recently reopened. → Khách sạn mới được cải tạo vừa mở cửa lại.",
    ),
    r(
      "Trạng từ đặc biệt",
      "hard, fast, late, early vừa là tính từ vừa là trạng từ; 'hardly' = hầu như không, 'lately' = gần đây, 'nearly' = gần như. 'good' là tính từ, trạng từ là 'well'.",
      "The team worked hard and hardly took any breaks.",
      ["Dùng 'hardly' với nghĩa 'chăm chỉ'"],
    ),
    r(
      "Trạng từ tần suất và mức độ",
      "always, usually, often, seldom, never đứng trước động từ thường, sau 'be'/trợ động từ. Trạng từ mức độ: very, extremely, highly, quite đứng trước tính từ/trạng từ.",
      "The shipments are always inspected before they leave the warehouse.",
    ),
    r(
      "Bẫy trong Part 5",
      "Câu đã đủ thành phần (S + V + O) mà còn chỗ trống → trạng từ. Mẫu `be + ___ + V3/V-ing` hoặc `___ + adj` thường chọn trạng từ.",
      "The workshop was extremely well attended.",
      ["Chọn tính từ trước phân từ: 'was successful completed'"],
    ),
  ],

  'dong-tu-verbs': [
    r(
      "Nội động từ và ngoại động từ",
      "Ngoại động từ cần tân ngữ (discuss the plan, reach an agreement); nội động từ không có tân ngữ trực tiếp (arrive, occur, rise). Chỉ ngoại động từ mới có dạng bị động.",
      "We discussed the budget at the meeting. → Chúng tôi đã thảo luận ngân sách trong cuộc họp.",
      ["Thêm giới từ sau ngoại động từ: 'discuss about', 'reach to'"],
    ),
    r(
      "V-ing hay to V",
      "Sau avoid, consider, suggest, recommend, finish, postpone, mind dùng V-ing; sau decide, plan, agree, hope, offer, refuse, expect dùng to V.",
      "The consultant recommended hiring additional staff.",
      ["Viết 'suggest to do' hoặc 'decide doing'"],
    ),
    r(
      "Chủ động và bị động",
      "Bị động: `S + be + V3 (+ by O)`, dùng khi chủ thể không quan trọng hoặc đối tượng chịu tác động làm chủ ngữ. Sau chỗ trống có tân ngữ → chủ động; không có tân ngữ (với ngoại động từ) → bị động.",
      "All orders are processed within 24 hours.",
      ["Dùng chủ động khi không có tân ngữ: 'orders process within…'"],
    ),
    r(
      "Hòa hợp chủ ngữ – động từ",
      "Động từ chia theo chủ ngữ chính. 'Each/Every/Neither of + N' → số ít; 'A number of' → số nhiều, 'The number of' → số ít.",
      "The number of complaints has decreased since January.",
      ["Chia số nhiều với 'The number of'"],
    ),
    r(
      "Động từ trong Part 5",
      "Đáp án chia nhiều dạng (submit/submits/submitted/submitting): kiểm tra chủ ngữ số ít/nhiều, thì (dấu hiệu thời gian), chủ động/bị động, và câu đã có động từ chính chưa.",
      "Applications submitted after the deadline will not be considered.",
      ["Thêm động từ chia thì khi câu đã có động từ chính"],
    ),
  ],

  'gioi-tu-prepositions': [
    r(
      "Giới từ chỉ thời gian",
      "at + giờ/thời điểm (at 5 p.m., at noon); on + ngày/thứ (on Monday, on May 3); in + tháng/năm/mùa/buổi (in June, in the morning). by = trước hoặc muộn nhất vào; until = kéo dài đến.",
      "Please submit the report by Friday; the office is open until 6 p.m.",
      ["Nhầm 'by' và 'until'", "Viết 'in Monday'"],
    ),
    r(
      "Giới từ chỉ nơi chốn",
      "at + điểm cụ thể (at the reception desk); in + không gian bao quanh (in the warehouse); on + bề mặt/tầng (on the third floor).",
      "The meeting will be held in Room 305 on the third floor. → Cuộc họp tổ chức ở phòng 305, tầng ba.",
    ),
    r(
      "Giới từ + V-ing",
      "Sau giới từ dùng danh từ hoặc V-ing. Lưu ý 'to' là giới từ trong look forward to, be committed to, be used to, object to.",
      "We look forward to working with you.",
      ["Viết 'look forward to work'"],
    ),
    r(
      "Giới từ và liên từ cùng nghĩa",
      "despite/in spite of, because of/due to, during + danh từ/V-ing; although, because, while + mệnh đề (S + V).",
      "Despite the heavy rain, the outdoor event went ahead as planned.",
      ["Dùng 'despite' trước mệnh đề: 'despite it rained'"],
    ),
    r(
      "Bẫy trong Part 5",
      "Ghi nhớ cụm cố định: in charge of, on behalf of, in accordance with, prior to, according to, responsible for, eligible for. Nhìn sau chỗ trống: cụm danh từ → giới từ, mệnh đề → liên từ.",
      "Ms. Nguyen is in charge of the recruitment process.",
    ),
  ],

  'lien-tu-conjunctions': [
    r(
      "Liên từ kết hợp (FANBOYS)",
      "for, and, nor, but, or, yet, so nối hai thành phần cùng loại; khi nối hai mệnh đề độc lập thường có dấu phẩy trước liên từ.",
      "The hotel is fully booked, so we reserved rooms at a nearby inn.",
      ["Nối hai thành phần khác loại: 'efficient and quickly'"],
    ),
    r(
      "Liên từ tương quan",
      "both… and, either… or, neither… nor, not only… but also. Với either/or và neither/nor, động từ chia theo chủ ngữ gần nhất.",
      "Neither the manager nor the assistants were informed of the change.",
      ["Ghép sai cặp: 'neither… or', 'both… or'"],
    ),
    r(
      "Liên từ phụ thuộc",
      "Mở đầu mệnh đề phụ: because, since, although, even though, while, whereas, if, unless, once, as soon as, so that. Theo sau luôn là mệnh đề `S + V`.",
      "Although sales fell in March, overall revenue increased. → Dù doanh số tháng Ba giảm, tổng doanh thu vẫn tăng.",
      ["Dùng 'although… but' trong cùng một câu"],
    ),
    r(
      "Phân biệt liên từ và trạng từ liên kết",
      "however, therefore, moreover, otherwise là trạng từ liên kết, không nối hai mệnh đề bằng dấu phẩy; dùng dấu chấm phẩy hoặc tách câu.",
      "The shipment was delayed; however, the client received it before the deadline.",
      ["Viết 'The shipment was delayed, however the client…'"],
    ),
    r(
      "Liên từ trong Part 5/6",
      "Xét quan hệ nghĩa giữa hai vế: tương phản (although, while), nguyên nhân (because, since), điều kiện (if, unless, provided that), mục đích (so that). Kiểm tra sau chỗ trống là mệnh đề hay cụm danh từ để loại giới từ.",
      "Unless you register by Monday, you cannot attend the seminar.",
      ["Dùng 'unless… not' gây phủ định kép"],
    ),
  ],
};
