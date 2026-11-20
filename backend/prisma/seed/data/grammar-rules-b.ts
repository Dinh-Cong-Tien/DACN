// Nội dung quy tắc ngữ pháp (nhóm B: cấu trúc câu, mệnh đề, cụm động từ, phối hợp thì).
export type GrammarRule = { title: string; detailMd: string; example: string; commonErrors: string[] };

export const GRAMMAR_RULES_B: Record<string, GrammarRule[]> = {
  "cau-truc-cau-so-sanh-comparison": [
    {
      title: "So sánh bằng",
      detailMd: "Dùng `as + adj/adv + as` để nói hai đối tượng ngang nhau; phủ định dùng `not as/so + adj + as`.",
      example: "The new printer is as fast as the old one. → Máy in mới nhanh bằng máy cũ.",
      commonErrors: ["Dùng dạng so sánh hơn trong cấu trúc bằng: as faster as", "Quên chữ as thứ hai: as fast the old one"],
    },
    {
      title: "So sánh hơn",
      detailMd: "Tính từ ngắn: `adj-er + than`; tính từ dài: `more + adj + than`. Có thể nhấn mạnh bằng much, far, significantly, considerably.",
      example: "This quarter's sales were significantly higher than last year's. → Doanh số quý này cao hơn đáng kể so với năm ngoái.",
      commonErrors: ["Dùng very để nhấn mạnh so sánh hơn: very higher", "Dùng cả more và -er: more cheaper"],
    },
    {
      title: "So sánh nhất",
      detailMd: "Tính từ ngắn: `the + adj-est`; tính từ dài: `the most + adj`. Thường đi kèm in/of + nhóm hoặc mệnh đề hiện tại hoàn thành (ever).",
      example: "It is the most comprehensive report we have ever received. → Đây là bản báo cáo toàn diện nhất chúng tôi từng nhận.",
      commonErrors: ["Thiếu mạo từ the trước so sánh nhất"],
    },
    {
      title: "So sánh kép",
      detailMd: "`The + so sánh hơn + S + V, the + so sánh hơn + S + V` diễn tả hai sự việc thay đổi song song: càng... càng...",
      example: "The earlier you book, the lower the room rate will be. → Đặt càng sớm, giá phòng càng thấp.",
      commonErrors: ["Bỏ mạo từ the ở một vế", "Dùng dạng nguyên thể thay vì so sánh hơn: the early you book"],
    },
    {
      title: "Dấu hiệu trong TOEIC Part 5",
      detailMd: "Thấy `than` → chọn dạng so sánh hơn; thấy `the ... of/in` hoặc `ever` → so sánh nhất; thấy `as ... as` → dạng nguyên. Từ nhấn mạnh much/far/even/still chỉ đi với so sánh hơn.",
      example: "Our shipping costs are even lower than those of our competitors. → Chi phí vận chuyển của chúng tôi còn thấp hơn cả đối thủ.",
      commonErrors: ["Bỏ qua than ở cuối câu nên chọn dạng nguyên"],
    },
  ],

  "cau-truc-cau-dieu-kien-conditionals": [
    {
      title: "Câu điều kiện loại 1",
      detailMd: "Diễn tả điều có thể xảy ra ở hiện tại/tương lai: `If + S + V(hiện tại đơn), S + will/can + V`.",
      example: "If the shipment arrives today, we will start production tomorrow. → Nếu lô hàng đến hôm nay, mai chúng ta sẽ bắt đầu sản xuất.",
      commonErrors: ["Dùng will trong mệnh đề if: If it will arrive"],
    },
    {
      title: "Câu điều kiện loại 2",
      detailMd: "Diễn tả điều không có thật ở hiện tại: `If + S + V2/were, S + would/could + V`. Với to be, dùng were cho mọi ngôi trong văn trang trọng.",
      example: "If we had a bigger budget, we would hire two more designers. → Nếu có ngân sách lớn hơn, chúng tôi sẽ thuê thêm hai nhà thiết kế.",
      commonErrors: ["Dùng will thay vì would ở mệnh đề chính"],
    },
    {
      title: "Câu điều kiện loại 3",
      detailMd: "Diễn tả điều không có thật trong quá khứ: `If + S + had + V3, S + would/could have + V3`.",
      example: "If the client had signed the contract earlier, we would have met the deadline. → Nếu khách ký hợp đồng sớm hơn, chúng tôi đã kịp hạn.",
      commonErrors: ["Dùng would have trong mệnh đề if"],
    },
    {
      title: "Unless, provided that, in case",
      detailMd: "`Unless` = if... not; `provided (that)/as long as` = miễn là; `in case` = phòng khi. Các liên từ này vẫn theo quy tắc thì như mệnh đề if.",
      example: "Unless you submit the form by Friday, your request will not be processed. → Trừ khi nộp đơn trước thứ Sáu, yêu cầu của bạn sẽ không được xử lý.",
      commonErrors: ["Dùng unless kèm phủ định thừa: Unless you don't submit"],
    },
    {
      title: "Bẫy thường gặp trong Part 5",
      detailMd: "Nhìn động từ ở mệnh đề còn lại để xác định loại: would have V3 → had V3; would V → V2/were. Dạng đảo ngữ `Should/Were/Had + S` thay cho if rất hay xuất hiện.",
      example: "Should you have any questions, please contact our front desk. → Nếu có câu hỏi, xin liên hệ quầy lễ tân.",
      commonErrors: ["Không nhận ra Should đầu câu là câu điều kiện đảo ngữ"],
    },
  ],

  "cau-truc-cau-bi-dong-passive-voice": [
    {
      title: "Cấu trúc cơ bản",
      detailMd: "`S + be + V3 (+ by O)`. Thì của câu thể hiện qua động từ be; tác nhân by O thường lược bỏ khi không quan trọng.",
      example: "All invoices are processed within three business days. → Mọi hoá đơn được xử lý trong vòng ba ngày làm việc.",
      commonErrors: ["Dùng V2 thay vì V3 sau be", "Quên chia be theo chủ ngữ"],
    },
    {
      title: "Bị động với các thì",
      detailMd: "Hiện tại tiếp diễn: `am/is/are being + V3`; hoàn thành: `have/has/had been + V3`; tương lai/modal: `will/can/must be + V3`.",
      example: "The conference room is being renovated this week. → Phòng hội nghị đang được sửa sang trong tuần này.",
      commonErrors: ["Thiếu been ở thì hoàn thành: has renovated (nghĩa chủ động)"],
    },
    {
      title: "Bị động với động từ hai tân ngữ",
      detailMd: "Động từ như give, send, offer, award có thể lấy người hoặc vật làm chủ ngữ bị động: `S(người) + be + V3 + vật`.",
      example: "Ms. Tran was offered the position of regional manager. → Cô Trần được đề nghị vị trí quản lý khu vực.",
      commonErrors: [],
    },
    {
      title: "Bị động khách quan",
      detailMd: "`It is said/believed/expected that + mệnh đề` hoặc `S + is expected/said + to V` dùng để nêu thông tin chung, khách quan.",
      example: "The merger is expected to be completed by the end of the year. → Thương vụ sáp nhập dự kiến hoàn tất vào cuối năm.",
      commonErrors: ["Dùng V-ing sau is expected: is expected completing"],
    },
    {
      title: "Chủ động hay bị động trong Part 5",
      detailMd: "Nếu sau chỗ trống không có tân ngữ và chủ ngữ là vật chịu tác động → chọn bị động. Nếu có tân ngữ theo sau → thường là chủ động.",
      example: "The new safety guidelines were distributed to all employees yesterday. → Hướng dẫn an toàn mới đã được phát cho mọi nhân viên hôm qua.",
      commonErrors: ["Chọn chủ động khi chủ ngữ là vật không thể tự thực hiện hành động"],
    },
  ],

  "cau-truc-cau-gian-tiep-reported-speech": [
    {
      title: "Lùi thì trong câu gián tiếp",
      detailMd: "Khi động từ tường thuật ở quá khứ, lùi một thì: hiện tại → quá khứ, quá khứ/hiện tại hoàn thành → quá khứ hoàn thành, will → would.",
      example: "The manager said that the report was ready. → Quản lý nói rằng báo cáo đã sẵn sàng.",
      commonErrors: ["Giữ nguyên thì hiện tại khi động từ tường thuật ở quá khứ (với thông tin không còn đúng)"],
    },
    {
      title: "Đổi trạng từ và đại từ",
      detailMd: "Đổi đại từ theo người nói, và trạng từ thời gian/nơi chốn: today → that day, tomorrow → the next day, here → there, ago → before.",
      example: "She said she would send the samples the next day. → Cô ấy nói sẽ gửi mẫu vào ngày hôm sau.",
      commonErrors: ["Giữ nguyên tomorrow, here trong câu gián tiếp"],
    },
    {
      title: "Câu hỏi gián tiếp",
      detailMd: "Dùng `if/whether` cho câu hỏi Yes/No và từ để hỏi cho câu hỏi Wh-; sau đó là trật tự câu khẳng định `S + V`, không đảo trợ động từ.",
      example: "The client asked whether the hotel offered airport shuttle service. → Khách hỏi liệu khách sạn có xe đưa đón sân bay không.",
      commonErrors: ["Giữ trật tự câu hỏi: asked where was the office", "Giữ dấu chấm hỏi ở cuối"],
    },
    {
      title: "Mệnh lệnh và lời khuyên gián tiếp",
      detailMd: "`tell/ask/advise/remind + O + (not) to V` dùng để tường thuật mệnh lệnh, yêu cầu, lời khuyên.",
      example: "The supervisor reminded us to lock the storage room. → Giám sát nhắc chúng tôi khoá kho.",
      commonErrors: ["Dùng say + O + to V: said us to lock", "Đặt not sai chỗ: to not lock / don't to lock"],
    },
    {
      title: "Say và tell trong Part 5",
      detailMd: "`tell` cần tân ngữ chỉ người (tell someone that...), `say` không cần (say that..., say to someone). Động từ tường thuật như explain, announce, mention cũng không đi trực tiếp với tân ngữ người.",
      example: "The director told the staff that the office would close early on Friday. → Giám đốc báo nhân viên văn phòng sẽ đóng cửa sớm thứ Sáu.",
      commonErrors: ["Dùng said the staff that", "Dùng explained us that"],
    },
  ],

  "cau-truc-cau-uoc-wish": [
    {
      title: "Ước ở hiện tại",
      detailMd: "Diễn tả mong muốn trái với hiện tại: `S + wish + S + V2/were`.",
      example: "I wish our office were closer to the train station. → Ước gì văn phòng gần ga tàu hơn.",
      commonErrors: ["Dùng thì hiện tại sau wish: I wish our office is"],
    },
    {
      title: "Ước ở quá khứ",
      detailMd: "Hối tiếc về điều đã xảy ra: `S + wish + S + had + V3`.",
      example: "The team wishes it had tested the software before the launch. → Nhóm ước đã kiểm thử phần mềm trước khi ra mắt.",
      commonErrors: ["Dùng V2 thay vì had V3 cho sự việc quá khứ"],
    },
    {
      title: "Ước ở tương lai",
      detailMd: "Mong ai/điều gì thay đổi (thường kèm phàn nàn): `S + wish + S + would + V`. Không dùng khi hai chủ ngữ trùng nhau.",
      example: "I wish the supplier would respond to our emails more quickly. → Mong nhà cung cấp trả lời email nhanh hơn.",
      commonErrors: ["Dùng I wish I would..."],
    },
    {
      title: "If only",
      detailMd: "`If only` có nghĩa và cấu trúc giống wish nhưng nhấn mạnh hơn: If only + S + V2/had V3/would V.",
      example: "If only we had reserved the meeting room in advance. → Giá mà chúng ta đặt phòng họp trước.",
      commonErrors: [],
    },
  ],

  "cau-truc-cau-gia-dinh-subjunctive-mood": [
    {
      title: "Giả định với động từ đề nghị",
      detailMd: "Sau recommend, suggest, request, require, insist, ask, demand: `S + V + that + S + (should) + V nguyên mẫu`, cho mọi ngôi và mọi thì.",
      example: "The auditor recommended that the company update its records monthly. → Kiểm toán viên đề nghị công ty cập nhật sổ sách hằng tháng.",
      commonErrors: ["Chia động từ theo ngôi: that the company updates", "Lùi thì: that the company updated"],
    },
    {
      title: "Giả định với tính từ",
      detailMd: "Sau `It is essential/important/necessary/imperative/vital that + S + (should) + V nguyên mẫu`.",
      example: "It is essential that every visitor sign in at the reception desk. → Điều cần thiết là mọi khách đến phải ký tên ở quầy lễ tân.",
      commonErrors: ["Dùng signs thay vì sign"],
    },
    {
      title: "Giả định với danh từ",
      detailMd: "Danh từ như recommendation, requirement, request, suggestion + that cũng kéo theo động từ nguyên mẫu.",
      example: "The client made a request that the delivery be postponed until Monday. → Khách yêu cầu hoãn giao hàng đến thứ Hai.",
      commonErrors: ["Dùng is postponed ở dạng bị động thay vì be postponed"],
    },
    {
      title: "It's time và would rather",
      detailMd: "`It's (high) time + S + V2` = đã đến lúc; `S + would rather + S khác + V2` = muốn người khác làm gì ở hiện tại.",
      example: "It's time we reviewed our pricing strategy. → Đã đến lúc chúng ta xem lại chiến lược giá.",
      commonErrors: ["Dùng hiện tại: It's time we review"],
    },
    {
      title: "Nhận diện trong Part 5",
      detailMd: "Khi thấy that sau recommend/require/essential..., chọn đáp án V nguyên mẫu (be + V3 nếu bị động). Các đáp án chia -s, will hoặc V2 thường là bẫy.",
      example: "Management requires that all expense reports be submitted by the fifth of each month. → Ban quản lý yêu cầu nộp báo cáo chi phí trước ngày 5 mỗi tháng.",
      commonErrors: ["Chọn are submitted vì thấy chủ ngữ số nhiều"],
    },
  ],

  "cau-truc-cau-dao-ngu-inversion": [
    {
      title: "Đảo ngữ với trạng từ phủ định",
      detailMd: "Never, Rarely, Seldom, Hardly, Little, Not only... đứng đầu câu → `Trạng từ + trợ động từ + S + V`.",
      example: "Rarely does the CEO attend department meetings. → Hiếm khi CEO dự họp phòng ban.",
      commonErrors: ["Không đảo trợ động từ: Rarely the CEO attends"],
    },
    {
      title: "Not only... but also",
      detailMd: "Khi Not only đứng đầu, vế đầu đảo ngữ: `Not only + trợ ĐT + S + V, but S + also + V`.",
      example: "Not only did the hotel upgrade our room, but it also provided free breakfast. → Khách sạn không chỉ nâng hạng phòng mà còn tặng bữa sáng.",
      commonErrors: ["Đảo ngữ cả vế but"],
    },
    {
      title: "Hardly/No sooner",
      detailMd: "Diễn tả hai việc nối tiếp ngay: `Hardly/Scarcely + had + S + V3 + when + S + V2`; `No sooner + had + S + V3 + than + S + V2`.",
      example: "No sooner had the meeting started than the projector broke down. → Cuộc họp vừa bắt đầu thì máy chiếu hỏng.",
      commonErrors: ["Dùng when sau No sooner", "Dùng than sau Hardly"],
    },
    {
      title: "Only + trạng ngữ",
      detailMd: "Only after/when/if/then/by... đứng đầu câu → đảo ngữ ở mệnh đề chính, không đảo ở mệnh đề phụ.",
      example: "Only after the payment is confirmed will the order be shipped. → Chỉ sau khi xác nhận thanh toán, đơn hàng mới được gửi đi.",
      commonErrors: ["Đảo ngữ ở mệnh đề after thay vì mệnh đề chính"],
    },
    {
      title: "Đảo ngữ câu điều kiện trong Part 5",
      detailMd: "Bỏ if và đảo: `Should + S + V` (loại 1), `Were + S + to V/adj` (loại 2), `Had + S + V3` (loại 3). Rất hay gặp trong email và thông báo.",
      example: "Had we known about the delay, we would have informed the client. → Nếu biết về sự chậm trễ, chúng tôi đã báo khách.",
      commonErrors: ["Thêm if vào câu đã đảo ngữ: If had we known"],
    },
  ],

  "cau-truc-menh-lenh-yeu-cau": [
    {
      title: "Câu mệnh lệnh trực tiếp",
      detailMd: "Bắt đầu bằng V nguyên mẫu, phủ định với `Do not/Don't + V`. Thêm please để lịch sự hơn.",
      example: "Please turn off all electronic devices during the presentation. → Vui lòng tắt thiết bị điện tử trong buổi thuyết trình.",
      commonErrors: ["Thêm chủ ngữ hoặc chia động từ: Please turns off"],
    },
    {
      title: "Let's và Let + O",
      detailMd: "`Let's + V` đề xuất cùng làm; `Let + O + V` cho phép hoặc đề nghị. Phủ định: Let's not + V.",
      example: "Let's review the budget before we meet the client. → Hãy cùng xem lại ngân sách trước khi gặp khách.",
      commonErrors: ["Dùng to V sau let: Let's to review"],
    },
    {
      title: "Yêu cầu lịch sự",
      detailMd: "Could/Would you + V...?; Would you mind + V-ing...?; I would appreciate it if you could + V.",
      example: "Would you mind sending me the updated schedule? → Phiền bạn gửi tôi lịch cập nhật được không?",
      commonErrors: ["Dùng to V sau mind: Would you mind to send"],
    },
    {
      title: "Mệnh lệnh trong thông báo và Part 6",
      detailMd: "Thông báo, email thường dùng câu mệnh lệnh mở đầu bằng V nguyên mẫu (Note, Remember, Contact...). Chỗ trống đầu câu không có chủ ngữ → chọn V nguyên mẫu.",
      example: "Contact the IT department if you experience any login problems. → Liên hệ phòng IT nếu gặp sự cố đăng nhập.",
      commonErrors: ["Chọn V-ing hoặc to V ở đầu câu mệnh lệnh"],
    },
  ],

  "cau-truc-cau-hoi-questions": [
    {
      title: "Câu hỏi Yes/No",
      detailMd: "Đảo trợ động từ hoặc be lên trước chủ ngữ: `Do/Does/Did/Is/Have/Can + S + V...?`.",
      example: "Has the package been delivered to the warehouse? → Kiện hàng đã được giao tới kho chưa?",
      commonErrors: ["Thiếu trợ động từ: The package delivered?"],
    },
    {
      title: "Câu hỏi Wh-",
      detailMd: "`Wh- + trợ ĐT + S + V?`. Nếu từ để hỏi là chủ ngữ (Who, What) thì không cần trợ động từ: Who called?",
      example: "When does the training session begin? → Buổi đào tạo bắt đầu khi nào?",
      commonErrors: ["Thêm did khi hỏi chủ ngữ: Who did call the client?"],
    },
    {
      title: "Câu hỏi đuôi",
      detailMd: "Mệnh đề khẳng định → đuôi phủ định và ngược lại; dùng lại trợ động từ của mệnh đề chính, đại từ thay chủ ngữ.",
      example: "You attended the workshop last week, didn't you? → Bạn đã dự hội thảo tuần trước phải không?",
      commonErrors: ["Dùng sai trợ động từ: You attended..., weren't you?"],
    },
    {
      title: "Câu hỏi gián tiếp lịch sự",
      detailMd: "`Could you tell me / Do you know + Wh-/if + S + V?` – phần sau giữ trật tự câu khẳng định.",
      example: "Could you tell me where the accounting office is? → Bạn chỉ giúp tôi phòng kế toán ở đâu?",
      commonErrors: ["Đảo ngữ trong phần nhúng: where is the accounting office"],
    },
  ],

  "cau-truc-cau-nguyen-nhan-ket-qua": [
    {
      title: "Because/Since/As + mệnh đề",
      detailMd: "Các liên từ chỉ nguyên nhân đi với mệnh đề `S + V`. Since/As thường đặt đầu câu khi lý do đã rõ.",
      example: "Because the flight was delayed, the meeting was rescheduled. → Vì chuyến bay bị hoãn, cuộc họp được dời lịch.",
      commonErrors: ["Dùng because + danh từ: because the delay"],
    },
    {
      title: "Because of/Due to + cụm danh từ",
      detailMd: "Because of, due to, owing to, on account of là giới từ, theo sau là danh từ/V-ing, không phải mệnh đề.",
      example: "Due to heavy rain, the outdoor event was canceled. → Do mưa lớn, sự kiện ngoài trời bị huỷ.",
      commonErrors: ["Dùng due to + mệnh đề: due to it rained heavily"],
    },
    {
      title: "So/Therefore/As a result",
      detailMd: "`so` là liên từ nối hai mệnh đề (có dấu phẩy); `therefore, as a result, consequently` là trạng từ liên kết, thường đứng sau dấu chấm hoặc chấm phẩy.",
      example: "Demand increased sharply; therefore, the factory added a night shift. → Nhu cầu tăng mạnh; do đó nhà máy thêm ca đêm.",
      commonErrors: ["Dùng therefore như liên từ nối hai mệnh đề chỉ bằng dấu phẩy"],
    },
    {
      title: "So/Such... that",
      detailMd: "`so + adj/adv + that` và `such + (a/an) + adj + N + that` diễn tả quá... đến nỗi.",
      example: "The demand was so high that the product sold out in two days. → Nhu cầu cao đến nỗi sản phẩm bán hết trong hai ngày.",
      commonErrors: ["Dùng such với tính từ đứng một mình: such high that"],
    },
    {
      title: "Phân biệt trong Part 5",
      detailMd: "Nhìn phía sau chỗ trống: có mệnh đề (S + V) → because/since/as; chỉ có cụm danh từ → because of/due to. Đây là dạng bẫy kinh điển.",
      example: "The store closed early because of a power outage. → Cửa hàng đóng cửa sớm vì mất điện.",
      commonErrors: ["Chọn because khi sau chỗ trống chỉ là cụm danh từ"],
    },
  ],

  "cau-truc-cau-muc-dich": [
    {
      title: "To V / In order to / So as to",
      detailMd: "Chỉ mục đích khi cùng chủ ngữ: `to V`, `in order to V`, `so as to V`. Phủ định: in order not to / so as not to.",
      example: "We hired a consultant in order to improve our customer service. → Chúng tôi thuê chuyên gia để cải thiện dịch vụ khách hàng.",
      commonErrors: ["Dùng for + V nguyên mẫu: for improve", "Phủ định sai: in order to not"],
    },
    {
      title: "So that / In order that",
      detailMd: "Dùng khi có mệnh đề (thường khác chủ ngữ): `so that + S + can/could/will/would + V`.",
      example: "Please arrive early so that we can start on time. → Vui lòng đến sớm để chúng ta bắt đầu đúng giờ.",
      commonErrors: ["Dùng so that + to V"],
    },
    {
      title: "For + danh từ/V-ing",
      detailMd: "`for + N` chỉ mục đích (for a meeting); `for + V-ing` chỉ công dụng của vật (This tool is used for cutting).",
      example: "This room is reserved for client meetings. → Phòng này dành cho các cuộc họp với khách hàng.",
      commonErrors: [],
    },
    {
      title: "Nhận diện trong Part 5",
      detailMd: "Sau chỗ trống là V nguyên mẫu → in order to/so as to; là mệnh đề → so that/in order that; là danh từ → for.",
      example: "The manual was revised so that new employees could understand it easily. → Sổ tay được sửa để nhân viên mới dễ hiểu.",
      commonErrors: ["Chọn in order to khi phía sau là mệnh đề"],
    },
  ],

  "cau-truc-cau-nhuong-bo-clause-sentence-of-concession": [
    {
      title: "Although/Though/Even though",
      detailMd: "Theo sau là mệnh đề `S + V`, nghĩa là mặc dù. Không dùng but trong cùng câu.",
      example: "Although the hotel was fully booked, the manager found us a room. → Dù khách sạn kín phòng, quản lý vẫn tìm cho chúng tôi một phòng.",
      commonErrors: ["Dùng cả although và but trong một câu"],
    },
    {
      title: "Despite/In spite of",
      detailMd: "Là giới từ, theo sau là danh từ/V-ing hoặc `the fact that + mệnh đề`.",
      example: "Despite the high cost, the company decided to upgrade its servers. → Bất chấp chi phí cao, công ty quyết định nâng cấp máy chủ.",
      commonErrors: ["Dùng despite of", "Dùng despite + mệnh đề"],
    },
    {
      title: "However/Nevertheless",
      detailMd: "Trạng từ liên kết chỉ sự tương phản giữa hai câu, thường đứng sau dấu chấm/chấm phẩy và có dấu phẩy theo sau.",
      example: "Sales fell in March. However, profits remained stable. → Doanh số giảm trong tháng Ba. Tuy nhiên lợi nhuận vẫn ổn định.",
      commonErrors: ["Dùng however nối hai mệnh đề chỉ bằng dấu phẩy"],
    },
    {
      title: "Adj/Adv + as/though + S + V",
      detailMd: "Dạng nhấn mạnh: `Adj/Adv + as/though + S + V` = mặc dù rất... Ngoài ra `No matter how/what` và `However + adj` cũng mang nghĩa nhượng bộ.",
      example: "Busy as she was, the director answered every email. → Dù rất bận, giám đốc vẫn trả lời mọi email.",
      commonErrors: [],
    },
    {
      title: "Bẫy trong Part 5",
      detailMd: "Phía sau là cụm danh từ → despite/in spite of; là mệnh đề → although/even though. Even if mang nghĩa giả định (cho dù), khác even though (sự thật).",
      example: "Even though the deadline was tight, the team delivered the project on time. → Dù hạn gấp, nhóm vẫn giao dự án đúng hạn.",
      commonErrors: ["Chọn although trước cụm danh từ"],
    },
  ],

  "cau-truc-cau-song-song-parallel-structure": [
    {
      title: "Song song với and/or/but",
      detailMd: "Các thành phần nối bằng liên từ đẳng lập phải cùng dạng ngữ pháp: N – N, V-ing – V-ing, adj – adj.",
      example: "The position requires planning, organizing, and supervising staff. → Vị trí này yêu cầu lập kế hoạch, tổ chức và giám sát nhân viên.",
      commonErrors: ["Trộn dạng: planning, to organize, and supervise"],
    },
    {
      title: "Liên từ tương quan",
      detailMd: "both... and, either... or, neither... nor, not only... but also: hai vế phải tương đương về cấu trúc.",
      example: "The software is both reliable and affordable. → Phần mềm vừa đáng tin cậy vừa có giá phải chăng.",
      commonErrors: ["Không cân xứng: both reliable and it is affordable"],
    },
    {
      title: "Song song trong so sánh",
      detailMd: "Hai đối tượng so sánh phải cùng loại; dùng that of/those of để tránh so sánh sai đối tượng.",
      example: "Our prices are lower than those of our main competitor. → Giá của chúng tôi thấp hơn giá của đối thủ chính.",
      commonErrors: ["So sánh giá với đối thủ: lower than our main competitor"],
    },
    {
      title: "Ứng dụng trong Part 5/6",
      detailMd: "Khi chỗ trống nằm sau and/or/but, nhìn từ loại của thành phần phía trước để chọn đúng dạng (tính từ, danh từ, động từ cùng thì).",
      example: "Customers praised the staff for being friendly and efficient. → Khách khen nhân viên thân thiện và hiệu quả.",
      commonErrors: ["Chọn trạng từ efficiently vì đứng gần động từ being"],
    },
  ],

  "menh-de-doc-lap": [
    {
      title: "Khái niệm mệnh đề độc lập",
      detailMd: "Mệnh đề độc lập có đủ chủ ngữ và động từ chia, diễn đạt ý trọn vẹn và có thể đứng một mình thành câu.",
      example: "The client approved the proposal. → Khách hàng đã duyệt đề xuất.",
      commonErrors: [],
    },
    {
      title: "Nối bằng liên từ đẳng lập",
      detailMd: "Hai mệnh đề độc lập nối bằng FANBOYS (for, and, nor, but, or, yet, so), thường có dấu phẩy trước liên từ.",
      example: "The shipment arrived late, but the customer did not complain. → Hàng đến trễ nhưng khách không phàn nàn.",
      commonErrors: ["Bỏ liên từ, chỉ dùng dấu phẩy (comma splice)"],
    },
    {
      title: "Nối bằng dấu chấm phẩy",
      detailMd: "Có thể nối hai mệnh đề độc lập liên quan bằng dấu chấm phẩy, có hoặc không kèm trạng từ liên kết (however, therefore, moreover).",
      example: "The printer is out of toner; moreover, the scanner needs repair. → Máy in hết mực; hơn nữa máy quét cần sửa.",
      commonErrors: ["Dùng dấu phẩy trước however khi nối hai mệnh đề"],
    },
    {
      title: "Lỗi câu chạy",
      detailMd: "Hai mệnh đề độc lập đặt liền nhau không có liên từ hay dấu câu phù hợp là lỗi run-on. Sửa bằng dấu chấm, chấm phẩy hoặc thêm liên từ.",
      example: "The office will close at noon, so please finish your tasks early. → Văn phòng đóng cửa lúc trưa nên hãy hoàn thành việc sớm.",
      commonErrors: ["Viết: The office will close at noon please finish early"],
    },
  ],

  "menh-de-phu-thuoc": [
    {
      title: "Khái niệm mệnh đề phụ thuộc",
      detailMd: "Mệnh đề phụ thuộc có S + V nhưng bắt đầu bằng liên từ phụ thuộc hoặc đại từ quan hệ, không thể đứng một mình.",
      example: "When the contract expires, we will negotiate new terms. → Khi hợp đồng hết hạn, chúng ta sẽ đàm phán điều khoản mới.",
      commonErrors: ["Viết mệnh đề phụ thuộc thành câu riêng: When the contract expires."],
    },
    {
      title: "Ba loại mệnh đề phụ thuộc",
      detailMd: "Gồm mệnh đề danh từ (that, whether, what), mệnh đề tính từ (who, which, that) và mệnh đề trạng ngữ (because, although, when, if).",
      example: "The candidate who interviewed yesterday has strong sales experience. → Ứng viên phỏng vấn hôm qua có kinh nghiệm bán hàng tốt.",
      commonErrors: [],
    },
    {
      title: "Vị trí và dấu phẩy",
      detailMd: "Mệnh đề trạng ngữ đứng đầu câu thì có dấu phẩy ngăn cách; đứng sau mệnh đề chính thường không cần dấu phẩy.",
      example: "We will ship the order as soon as payment is received. → Chúng tôi sẽ gửi hàng ngay khi nhận thanh toán.",
      commonErrors: [],
    },
    {
      title: "Một câu chỉ một liên từ cho hai mệnh đề",
      detailMd: "Hai mệnh đề chỉ cần một liên từ nối. Không dùng đồng thời although... but hay because... so.",
      example: "Because the budget was cut, the project was delayed. → Vì ngân sách bị cắt, dự án bị trì hoãn.",
      commonErrors: ["Because the budget was cut, so the project was delayed"],
    },
    {
      title: "Liên từ hay giới từ trong Part 5",
      detailMd: "Chỗ trống đứng trước một mệnh đề → chọn liên từ phụ thuộc (while, once, unless); trước cụm danh từ → giới từ (during, despite, because of).",
      example: "Once the renovation is complete, the lobby will reopen to guests. → Khi việc sửa chữa hoàn tất, sảnh sẽ mở lại cho khách.",
      commonErrors: ["Chọn during trước mệnh đề có S + V"],
    },
  ],

  "menh-de-danh-tu": [
    {
      title: "Mệnh đề that",
      detailMd: "`that + S + V` làm tân ngữ (sau know, believe, announce) hoặc chủ ngữ/bổ ngữ. Làm tân ngữ có thể lược that.",
      example: "The company announced that it would open a new branch in Da Nang. → Công ty thông báo sẽ mở chi nhánh mới ở Đà Nẵng.",
      commonErrors: ["Dùng what thay cho that khi mệnh đề đã đủ thành phần"],
    },
    {
      title: "Mệnh đề whether/if",
      detailMd: "`whether/if + S + V` = liệu có... hay không. Sau giới từ, đầu câu hoặc trước to V chỉ dùng whether.",
      example: "We have not decided whether we will attend the trade fair. → Chúng tôi chưa quyết định có dự hội chợ không.",
      commonErrors: ["Dùng if sau giới từ: depends on if"],
    },
    {
      title: "Mệnh đề với từ để hỏi",
      detailMd: "`what/who/when/where/why/how + S + V` theo trật tự câu khẳng định. `what` = the thing that, mệnh đề sau what thiếu tân ngữ hoặc chủ ngữ.",
      example: "What the client needs is a faster delivery service. → Điều khách cần là dịch vụ giao hàng nhanh hơn.",
      commonErrors: ["Đảo trợ động từ: I don't know when does the train leave"],
    },
    {
      title: "Mệnh đề danh từ làm chủ ngữ",
      detailMd: "Khi mệnh đề danh từ làm chủ ngữ, động từ chính chia số ít.",
      example: "Whether the merger will succeed remains uncertain. → Việc thương vụ sáp nhập có thành công hay không vẫn chưa chắc chắn.",
      commonErrors: ["Chia động từ số nhiều sau mệnh đề chủ ngữ"],
    },
    {
      title: "That hay what trong Part 5",
      detailMd: "Nếu mệnh đề sau chỗ trống đã đầy đủ S + V + O → that; nếu thiếu chủ ngữ hoặc tân ngữ → what.",
      example: "The survey shows that most guests prefer online check-in. → Khảo sát cho thấy hầu hết khách thích làm thủ tục trực tuyến.",
      commonErrors: ["Chọn what khi mệnh đề phía sau đầy đủ thành phần"],
    },
  ],

  "menh-de-trang-ngu": [
    {
      title: "Mệnh đề trạng ngữ chỉ thời gian",
      detailMd: "Dùng when, while, before, after, as soon as, until, once. Không dùng will trong mệnh đề thời gian chỉ tương lai; dùng hiện tại đơn/hoàn thành.",
      example: "Please call me as soon as the delivery arrives. → Gọi tôi ngay khi hàng đến.",
      commonErrors: ["Dùng will: as soon as the delivery will arrive"],
    },
    {
      title: "Chỉ nguyên nhân, điều kiện, nhượng bộ",
      detailMd: "Nguyên nhân: because, since, as; điều kiện: if, unless, provided that; nhượng bộ: although, even though, whereas (tương phản).",
      example: "Since the report is confidential, only managers may read it. → Vì báo cáo mật nên chỉ quản lý được đọc.",
      commonErrors: [],
    },
    {
      title: "Rút gọn mệnh đề trạng ngữ",
      detailMd: "Khi cùng chủ ngữ, có thể rút gọn: chủ động → V-ing, bị động → V3; có thể giữ liên từ (when, after, while, once, if).",
      example: "After reviewing the contract, the lawyer suggested several changes. → Sau khi xem hợp đồng, luật sư đề xuất vài thay đổi.",
      commonErrors: ["Rút gọn khi hai mệnh đề khác chủ ngữ (dangling modifier)"],
    },
    {
      title: "Nhận diện trong Part 5",
      detailMd: "Chọn liên từ theo nghĩa giữa hai mệnh đề; nếu sau liên từ là V-ing/V3 thì đó là dạng rút gọn (When submitting..., Once approved...).",
      example: "Once approved, the budget will be sent to the finance department. → Khi được duyệt, ngân sách sẽ được gửi phòng tài chính.",
      commonErrors: ["Chọn V-ing thay vì V3 khi chủ ngữ chịu tác động"],
    },
  ],

  "menh-de-tinh-tu": [
    {
      title: "Đại từ quan hệ who, which, that",
      detailMd: "`who` thay cho người, `which` thay cho vật, `that` thay cho cả hai trong mệnh đề xác định. Mệnh đề đứng ngay sau danh từ nó bổ nghĩa.",
      example: "The engineer who designed the system will lead the training. → Kỹ sư thiết kế hệ thống sẽ phụ trách đào tạo.",
      commonErrors: ["Dùng which cho người"],
    },
    {
      title: "Whose, whom, where, when",
      detailMd: "`whose + N` chỉ sở hữu; `whom` làm tân ngữ (trang trọng); `where` = in/at which (nơi chốn); `when` = thời gian.",
      example: "We contacted the supplier whose products had the best reviews. → Chúng tôi liên hệ nhà cung cấp có sản phẩm được đánh giá tốt nhất.",
      commonErrors: ["Dùng who's thay cho whose"],
    },
    {
      title: "Mệnh đề xác định và không xác định",
      detailMd: "Mệnh đề không xác định bổ sung thông tin, đặt giữa dấu phẩy và không dùng that. Mệnh đề xác định cần thiết để xác định danh từ, không có dấu phẩy.",
      example: "Mr. Park, who joined us in May, manages the Seoul office. → Ông Park, người gia nhập vào tháng Năm, quản lý văn phòng Seoul.",
      commonErrors: ["Dùng that sau dấu phẩy"],
    },
    {
      title: "Rút gọn mệnh đề quan hệ",
      detailMd: "Chủ động → V-ing; bị động → V3; sau the first/the only/so sánh nhất → to V.",
      example: "Applicants interested in the position should submit a résumé. → Ứng viên quan tâm vị trí nên nộp sơ yếu lý lịch.",
      commonErrors: ["Giữ be khi rút gọn: Applicants are interested in"],
    },
    {
      title: "Chọn đại từ quan hệ trong Part 5",
      detailMd: "Sau chỗ trống là V → who/which/that (chủ ngữ); là S + V → whom/which/that (tân ngữ) hoặc where/when; là danh từ không mạo từ → whose. Giới từ + which/whom, không + that.",
      example: "The hotel at which the conference was held offers free parking. → Khách sạn tổ chức hội nghị có chỗ đỗ xe miễn phí.",
      commonErrors: ["Dùng giới từ + that: at that the conference was held"],
    },
  ],

  "cum-dong-tu-phrasal-verb": [
    {
      title: "Khái niệm và tính tách được",
      detailMd: "Phrasal verb = động từ + tiểu từ (up, out, off, into...) mang nghĩa mới. Loại tách được: tân ngữ là đại từ phải đứng giữa (fill it out).",
      example: "Please fill out this form and return it to the front desk. → Vui lòng điền mẫu này và nộp lại cho lễ tân.",
      commonErrors: ["Đặt đại từ sau tiểu từ: fill out it"],
    },
    {
      title: "Carry out, set up",
      detailMd: "`carry out` = tiến hành, thực hiện (survey, plan, inspection); `set up` = thành lập, lắp đặt, sắp xếp (company, meeting, equipment).",
      example: "The team carried out a customer satisfaction survey last month. → Nhóm đã tiến hành khảo sát mức độ hài lòng khách hàng tháng trước.",
      commonErrors: ["Nhầm carry out với carry on (tiếp tục)"],
    },
    {
      title: "Look into, turn down",
      detailMd: "`look into` = điều tra, xem xét (không tách được); `turn down` = từ chối (offer, request) hoặc vặn nhỏ.",
      example: "The manager promised to look into the customer's complaint. → Quản lý hứa sẽ xem xét khiếu nại của khách.",
      commonErrors: ["Tách look into: look the complaint into"],
    },
    {
      title: "Các cụm hay gặp khác",
      detailMd: "put off = hoãn; call off = huỷ; take over = tiếp quản; deal with = giải quyết; run out of = hết; follow up on = theo dõi tiếp.",
      example: "The board decided to put off the product launch until spring. → Hội đồng quyết định hoãn ra mắt sản phẩm đến mùa xuân.",
      commonErrors: ["Dùng to V sau put off: put off to launch (đúng là put off launching)"],
    },
    {
      title: "Phrasal verb trong Part 5",
      detailMd: "Đề thường cho sẵn động từ và hỏi tiểu từ, hoặc cho tiểu từ và hỏi động từ. Cần học theo cụm cùng tân ngữ đi kèm (carry out a study, set up an account).",
      example: "Customers can set up an online account in just a few minutes. → Khách hàng có thể tạo tài khoản trực tuyến chỉ trong vài phút.",
      commonErrors: ["Chọn tiểu từ theo nghĩa đen thay vì học cả cụm"],
    },
  ],

  "su-phoi-hop-thi-trong-tieng-anh-sequence-of-tenses": [
    {
      title: "Nguyên tắc chung",
      detailMd: "Khi mệnh đề chính ở quá khứ, mệnh đề phụ thường ở một thì quá khứ tương ứng. Khi mệnh đề chính ở hiện tại/tương lai, mệnh đề phụ dùng thì phù hợp với nghĩa.",
      example: "She knew that the client was waiting in the lobby. → Cô ấy biết khách đang đợi ở sảnh.",
      commonErrors: ["Dùng hiện tại trong mệnh đề phụ khi mệnh đề chính ở quá khứ"],
    },
    {
      title: "Mệnh đề thời gian chỉ tương lai",
      detailMd: "Mệnh đề chính ở tương lai → mệnh đề thời gian (when, before, after, until, as soon as) dùng hiện tại đơn hoặc hiện tại hoàn thành.",
      example: "We will send the invoice after we have received the goods. → Chúng tôi sẽ gửi hoá đơn sau khi nhận hàng.",
      commonErrors: ["Dùng will trong mệnh đề after/when"],
    },
    {
      title: "Hành động trước – sau trong quá khứ",
      detailMd: "Hành động xảy ra trước dùng quá khứ hoàn thành, hành động sau dùng quá khứ đơn: `By the time/When + S + V2, S + had + V3`.",
      example: "By the time the manager arrived, the meeting had already started. → Lúc quản lý đến, cuộc họp đã bắt đầu.",
      commonErrors: ["Dùng quá khứ đơn cho cả hai hành động khi cần nhấn trước – sau"],
    },
    {
      title: "Since và thì hoàn thành",
      detailMd: "`S + have/has + V3 + since + S + V2` – mệnh đề chính hiện tại hoàn thành, mệnh đề since ở quá khứ đơn.",
      example: "Sales have increased steadily since we launched the new website. → Doanh số tăng đều từ khi ra mắt website mới.",
      commonErrors: ["Dùng hiện tại hoàn thành trong mệnh đề since chỉ mốc thời gian"],
    },
    {
      title: "Phối hợp thì trong Part 5/6",
      detailMd: "Dựa vào dấu hiệu thời gian (by next month, last week, since) và thì của mệnh đề còn lại để chọn đáp án. Chân lý, sự thật hiển nhiên có thể giữ thì hiện tại.",
      example: "By the end of next month, the company will have opened three new stores. → Đến cuối tháng sau, công ty sẽ mở được ba cửa hàng mới.",
      commonErrors: ["Bỏ qua by + mốc tương lai nên không chọn tương lai hoàn thành"],
    },
  ],
};
