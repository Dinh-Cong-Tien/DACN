/**
 * English — bổ sung 12/2026 (phần C): hướng dẫn theo trang (tours.ts, PageTour), trang Nghe & nói theo
 * (chữ chỉ hiện khi thao tác: ghi âm, chấm, hộp thoại, thông báo) và thông báo lỗi của API /learner/shadowing.
 */
export const EXTRA_DEC26_C: Record<string, string> = {
  // ---------- khung hướng dẫn ----------
  'Hướng dẫn · {i}/{n}': 'Guide · {i}/{n}',
  'Bước {i}/{n}': 'Step {i}/{n}',
  'Đóng hướng dẫn': 'Close guide',
  'Bước trước': 'Previous step',
  'Xem hướng dẫn': 'Show me around',
  'Xem hướng dẫn trang này': 'Show the guide for this page',
  'Bắt đầu': 'Get started',
  'Bỏ qua': 'Skip',
  'Xong': 'Done',

  // ---------- màn chào ----------
  'Chào mừng đến OrbiLingo': 'Welcome to OrbiLingo',
  'Bạn muốn luyện gì hôm nay?': 'What would you like to practise today?',
  'Luyện TOEIC & VSTEP theo lộ trình riêng: bài giảng, luyện từng Part, đề thi thử, từ vựng và sổ tay lỗi sai. Mỗi khu vực đều có hướng dẫn ngắn khi bạn mở lần đầu.':
    'Prepare for TOEIC & VSTEP on your own study path: lectures, Part-by-Part practice, mock tests, vocabulary and a mistake notebook. Each area shows a short guide the first time you open it.',
  'Lộ trình': 'Study path',
  'Thi thử': 'Mock tests',
  'Từ điển': 'Dictionary',
  'Lỗi sai': 'Mistakes',

  // ---------- header ----------
  'Khu TOEIC': 'TOEIC area',
  'Giới thiệu kỳ thi, luyện Reading, từ vựng TOEIC, luyện bổ trợ và đề thi thử chuẩn ETS — rê chuột vào để mở menu.':
    'Exam overview, Reading practice, TOEIC vocabulary, extra practice and ETS-format mock tests — hover to open the menu.',
  'Khu VSTEP': 'VSTEP area',
  'Luyện Nghe – Đọc theo dạng bài, Viết – Nói có giáo viên chấm, từ vựng 49 chủ đề và đề thi thử VSTEP.':
    'Listening & Reading practice by task type, teacher-graded Writing & Speaking, vocabulary in 49 topics and VSTEP mock tests.',
  'Các khoá có lộ trình bài giảng video, bài tập và flashcard. Khoá của lớp bạn tham gia sẽ mở để học.':
    'Courses with video lectures, exercises and flashcards. Courses of the classes you join are unlocked for you.',
  'Công cụ học tập': 'Study tools',
  'Lộ trình cá nhân, Sổ tay lỗi sai, lịch ôn tập, tiến độ, Từ điển Anh – Việt và quy đổi điểm.':
    'Personal study path, mistake notebook, review schedule, progress, English–Vietnamese Dictionary and score converter.',
  'Tìm nhanh mọi thứ': 'Find anything fast',
  'Bấm hoặc nhấn Ctrl + K để tìm bài học, đề thi, từ vựng và mở nhanh bất kỳ trang nào.':
    'Click or press Ctrl + K to search lessons, tests and vocabulary, or jump to any page.',
  'Bài tập giáo viên giao, kết quả chấm Viết – Nói, nhắc lịch học và huy hiệu mới hiện ở đây.':
    'Homework from your teacher, Writing & Speaking results, study reminders and new badges appear here.',
  'Góc học tập của bạn': 'Your study corner',
  'Hồ sơ, mục tiêu, lớp học, từ đã lưu, cài đặt — và nút "Xem hướng dẫn trang này" nếu muốn xem lại.':
    'Profile, goals, classes, saved words, settings — plus "Show the guide for this page" whenever you want to see it again.',

  // ---------- trang chủ học viên ----------
  'Học tiếp ngay': 'Continue learning',
  'Mở lại đúng bài bạn đang học dở, hoặc vào làm một đề thi thử.': 'Pick up the lesson you left off, or start a mock test.',
  'Số liệu hôm nay': "Today's stats",
  'Chuỗi ngày học liên tục, điểm đề gần nhất và số mục cần ôn hôm nay theo lịch ôn ngắt quãng.':
    'Your study streak, latest test score and how many items are due for spaced review today.',
  'Hệ thống tự xếp việc cần làm mỗi ngày theo mục tiêu và ngày thi của bạn. Làm hết là giữ được nhịp.':
    'Daily tasks are scheduled automatically from your goal and exam date. Finish them to stay on track.',
  'Đề hợp với mục tiêu của bạn. Nộp bài là có điểm quy đổi, câu sai tự vào Sổ tay lỗi sai.':
    'Tests that match your goal. Submit to get a converted score; wrong answers go straight into your mistake notebook.',
  'Gợi ý theo khoá bạn đã xem, đang học hoặc theo dõi.': "Based on courses you've viewed, are studying or follow.",
  'Trợ lý Orbi': 'Orbi assistant',
  'Hỏi về ngữ pháp, nghĩa từ, cách làm bài hay cách dùng web — trả lời ngay, cần thì chuyển cho đội hỗ trợ.':
    'Ask about grammar, word meanings, test strategies or how to use the site — instant answers, with hand-off to our support team when needed.',

  // ---------- luyện tập / thi thử / từ vựng / khoá học / từ điển / bài học ----------
  'Chọn kỳ thi': 'Choose an exam',
  'Chuyển giữa TOEIC và VSTEP — danh sách phần thi bên dưới đổi theo.': 'Switch between TOEIC and VSTEP — the sections below update to match.',
  'Bức tranh luyện tập': 'Your practice at a glance',
  'Số câu có sẵn, độ chính xác trung bình, số câu đã luyện và lỗi sai đang chờ ôn.': 'Questions available, average accuracy, questions practised and mistakes waiting for review.',
  'Điểm Reading ước tính, Part 5 theo chủ điểm và luyện tốc độ — đúng chỗ đang mất điểm.': 'Estimated Reading score, Part 5 by topic and speed drills — right where you are losing points.',
  'Bấm một Part để làm: có phản hồi ngay, giải thích chi tiết và lưu câu sai tự động.': 'Pick a Part to start: instant feedback, detailed explanations and wrong answers saved automatically.',
  'Lọc đề': 'Filter tests',
  'Chọn Full Test 200 câu, đề Mini / theo Part hoặc chỉ đề miễn phí. Với VSTEP, lọc theo trường và kỹ năng.':
    'Choose 200-question Full Tests, Mini / Part tests or free tests only. For VSTEP, filter by university and skill.',
  'Vào thi như thật': 'Take it like the real exam',
  'Bấm giờ thật, audio phát một lần. Nộp bài có điểm quy đổi, xem lại từng câu kèm giải thích.':
    'Real timing and audio played once. Submit for a converted score, then review each question with explanations.',
  'Ôn thẻ đến hạn': 'Review due cards',
  'Thuật toán ôn ngắt quãng FSRS báo đúng lúc cần ôn từng từ — mỗi ngày ôn hết thẻ đến hạn là nhớ lâu.':
    'The FSRS spaced-repetition algorithm tells you exactly when to review each word — clear your due cards daily to remember for longer.',
  'Sổ từ của bạn': 'Your word list',
  'Tổng số từ, số từ đã thuộc, số thẻ cần ôn hôm nay và chuỗi ngày học.': 'Total words, words mastered, cards due today and your study streak.',
  'Chọn cách học': 'Choose how to learn',
  'Bộ từ TOEIC / VSTEP theo chủ đề, từ trong đề thi, từ bạn đã lưu, tự thêm từ hay nghe chép chính tả.':
    'TOEIC / VSTEP word sets by topic, words from real tests, words you saved, your own words or dictation.',
  'Khoá hợp với bạn, dựa trên khoá đã xem, đang học và theo dõi.': "Courses that suit you, based on what you've viewed, are studying and follow.",
  'Chọn mảng': 'Choose a track',
  'Lọc khoá theo TOEIC, VSTEP hay tiếng Anh phổ thông.': 'Filter courses by TOEIC, VSTEP or general English.',
  'Danh sách khoá': 'Course list',
  'Bấm vào khoá để xem lộ trình bài học. Khoá của lớp bạn mở để học ngay; khoá khác có thể bấm Theo dõi.':
    "Open a course to see its lesson path. Your class's courses are unlocked right away; you can follow other courses.",
  'Tra từ': 'Look up',
  'Gõ từ tiếng Anh hoặc nghĩa tiếng Việt. Gõ sai chính tả cũng tra được — từ điển tự hiểu từ bạn muốn tìm.':
    'Type an English word or a Vietnamese meaning. Typos are fine — the dictionary works out the word you mean.',
  'Thử ngay': 'Try it now',
  'Mỗi mục từ có phát âm UK/US, ví dụ song ngữ, hình ảnh, cách dùng, lỗi hay gặp và câu thật trong đề thi.':
    'Every entry has UK/US pronunciation, bilingual examples, a picture, usage notes, common mistakes and real test sentences.',
  '3 bước của một bài': 'The 3 steps of a lesson',
  'Xem bài giảng → làm bài tập → ôn flashcard. Đạt bài tập là hoàn thành bài và mở bài tiếp theo.':
    'Watch the lecture → do the exercise → review flashcards. Pass the exercise to complete the lesson and unlock the next one.',
  'Video hoặc nội dung lý thuyết của bài. Hệ thống nhớ chỗ bạn đang xem để lần sau xem tiếp.':
    'The video or theory for this lesson. Your position is saved so you can resume next time.',
  'Nội dung khoá học': 'Course content',
  'Toàn bộ bài theo từng chương, kèm tiến độ. Bấm một bài để chuyển nhanh.': 'All lessons by chapter with your progress. Click a lesson to jump to it.',

  // ---------- Nghe & nói theo: danh sách ----------
  'Nghe & nói theo': 'Listen & Repeat',
  'nói theo': 'Repeat',
  'Luyện nói theo': 'Speak along',
  'Luyện tiếp': 'Continue',
  'Chọn video có phụ đề, nghe từng câu rồi nói đuổi theo người bản xứ. Máy nhận giọng nói và chấm độ khớp từng từ.':
    'Pick a subtitled video, listen sentence by sentence and repeat after native speakers. Speech recognition scores how closely each word matches.',
  'Thêm video YouTube': 'Add a YouTube video',
  'Tất cả video': 'All videos',
  'Video của tôi': 'My videos',
  'Video của tôi ({n})': 'My videos ({n})',
  'Đang luyện': 'In progress',
  'Đang luyện ({n})': 'In progress ({n})',
  'Trình độ:': 'Level:',
  'Kênh:': 'Channel:',
  'Tìm video, kênh…': 'Search videos, channels…',
  'Của tôi': 'Mine',
  '{n} câu · Sẵn sàng luyện': '{n} sentences · Ready to practise',
  'Đã nói theo {done}/{n} câu': 'Repeated {done}/{n} sentences',
  'Xem thêm {n} video': 'Show {n} more videos',
  'AI đang chép phụ đề…': 'AI is transcribing…',
  'Thường mất 15–60 giây, bạn cứ làm việc khác.': 'Usually takes 15–60 seconds — feel free to do something else.',
  'Chọn video': 'Choose a video',
  'Lọc theo trình độ A2 → C1, theo kênh, hoặc xem video bạn tự thêm và video đang luyện dở.':
    "Filter by level A2 → C1 or channel, or see the videos you added and the ones you're working on.",
  'Bấm một video để luyện': 'Open a video to practise',
  'Mỗi video đã có phụ đề theo câu kèm bản dịch. Thanh xanh cho biết bạn đã nói theo được bao nhiêu câu.':
    'Every video has sentence-by-sentence subtitles with translations. The green bar shows how many sentences you have repeated.',
  'Thêm video bạn thích': 'Add videos you like',
  'Dán link YouTube tiếng Anh bất kỳ — AI nghe và chép phụ đề theo câu trong khoảng 1 phút.':
    'Paste any English YouTube link — AI listens and transcribes it sentence by sentence in about a minute.',
  'Dán link video tiếng Anh bất kỳ. AI sẽ nghe và chép phụ đề theo từng câu kèm bản dịch (tối đa 15 phút đầu).':
    'Paste a link to any English video. AI will transcribe it sentence by sentence with translations (first 15 minutes max).',
  'Thêm video': 'Add video',
  '• Nên chọn video nói rõ ràng: bài giảng, phỏng vấn, vlog, TED, tin tức.': '• Choose clearly spoken videos: lectures, interviews, vlogs, TED talks, news.',
  '• Video bị chủ kênh chặn nhúng sẽ không phát được trên web.': '• Videos whose owners block embedding cannot be played on the site.',
  'Đã thêm video': 'Video added',
  'AI đang chép phụ đề — video sẽ sẵn sàng sau ít phút.': 'AI is transcribing — the video will be ready in a few minutes.',
  'Bạn chưa thêm video nào': "You haven't added any videos yet",
  'Chưa luyện video nào': "You haven't practised any videos yet",
  'Không có video phù hợp': 'No matching videos',
  'Dán link YouTube tiếng Anh bạn thích — AI chép phụ đề để bạn luyện theo từng câu.': 'Paste an English YouTube link you like — AI transcribes it so you can practise sentence by sentence.',
  'Thử bỏ bớt bộ lọc.': 'Try removing some filters.',
  'Xoá video': 'Delete video',
  'Xoá video này?': 'Delete this video?',
  '«{title}» và tiến độ luyện của video sẽ bị xoá.': '«{title}» and your practice progress for it will be deleted.',
  'Chưa xoá được': "Couldn't delete",
  'Chưa thử lại được': "Couldn't retry",

  // ---------- Nghe & nói theo: trang luyện ----------
  'Về danh sách video': 'Back to videos',
  'Mở trên YouTube': 'Open on YouTube',
  '· Mở trên YouTube': '· Open on YouTube',
  '· {n} câu': '· {n} sentences',
  'Câu {i}/{n}': 'Sentence {i}/{n}',
  'Tốt nhất {n}%': 'Best {n}%',
  '{done}/{n} câu': '{done}/{n} sentences',
  '{done}/{n} câu · TB {avg}%': '{done}/{n} sentences · avg {avg}%',
  'Nghe câu': 'Listen',
  'Nghe câu này': 'Play this sentence',
  'Nói theo': 'Speak',
  'Nói theo (M)': 'Speak (M)',
  'Dừng': 'Stop',
  'Dừng ({n}s)': 'Stop ({n}s)',
  'Tạm dừng': 'Pause',
  'Đang chấm…': 'Scoring…',
  'Câu trước (←)': 'Previous sentence (←)',
  'Câu sau (→)': 'Next sentence (→)',
  'Câu trước': 'Previous sentence',
  'Câu sau': 'Next sentence',
  'Mẫu': 'Model',
  'Giọng bạn': 'Your voice',
  'Máy nghe được:': 'We heard:',
  'Rất tốt — gần như khớp hoàn toàn!': 'Excellent — almost a perfect match!',
  'Khá ổn — chú ý các từ tô đỏ.': 'Pretty good — watch the words in red.',
  'Nghe lại mẫu rồi nói chậm, rõ từng từ.': 'Listen to the model again, then speak slowly and clearly.',
  'Trình duyệt này chưa nhận giọng nói — hãy tự so giọng bạn với mẫu.': "This browser can't recognise speech — compare your recording with the model yourself.",
  'Đang ghi âm… nói to, rõ theo câu mẫu': 'Recording… say the sentence loudly and clearly',
  'Dùng Chrome hoặc Edge để máy chấm độ khớp phát âm.': 'Use Chrome or Edge to get pronunciation match scores.',
  'Nghe chay — bấm để hiện câu': 'Listening only — click to show the sentence',
  'Nghe chay: câu hiện ra sau khi bạn nói theo.': 'Listening only: each sentence appears after you repeat it.',
  'Tốc độ': 'Speed',
  'Phụ đề': 'Subtitles',
  'Anh + Việt': 'English + Vietnamese',
  'Tiếng Anh': 'English',
  'Nghe chay': 'Listening only',
  'Lặp câu': 'Loop sentence',
  'Lặp lại câu (L)': 'Loop sentence (L)',
  'Tự động nghe → nói': 'Auto listen → speak',
  'Đang tự động — bấm để dừng': 'Auto mode on — click to stop',
  'Tự động: nghe → nói theo → chấm → câu tiếp': 'Auto: listen → speak → score → next sentence',
  'nghe câu ·': 'listen ·',
  'nói theo ·': 'speak ·',
  'đổi câu': 'change sentence',
  'Phát liên tục': 'Play continuously',
  'Dừng phát': 'Stop playback',
  'Bạn đã nói theo hết video này!': "You've repeated every sentence in this video!",
  'Câu đang luyện': 'Current sentence',
  'Nghe câu mẫu, rồi bấm "Nói theo" và nói đuổi. Từ nói đúng hiện xanh, từ sai hoặc sót hiện đỏ, kèm điểm khớp.':
    'Listen to the model, then click "Speak" and repeat it. Correct words turn green, wrong or missed words turn red, with a match score.',
  'Nghe – nói – đổi câu': 'Listen – speak – next',
  'Phím tắt: Space nghe câu, M nói theo / dừng, ← → đổi câu. Nghe lại giọng mình để so với mẫu.':
    'Shortcuts: Space to listen, M to speak / stop, ← → to change sentence. Play back your voice to compare with the model.',
  'Tuỳ chỉnh cách luyện': 'Customise your practice',
  'Chậm lại 0.5×–0.75×, ẩn phụ đề để nghe chay, lặp một câu, hoặc bật Tự động: nghe → nói → chấm → sang câu tiếp.':
    'Slow down to 0.5×–0.75×, hide subtitles to listen only, loop a sentence, or turn on Auto: listen → speak → score → next sentence.',
  'Toàn bộ phụ đề': 'Full transcript',
  'Bấm câu bất kỳ để nghe ngay. "Phát liên tục" cho video chạy và phụ đề sáng theo. Điểm tốt nhất từng câu được lưu lại.':
    'Click any sentence to hear it. "Play continuously" runs the video with highlighted subtitles. Your best score for each sentence is saved.',
  'Không tìm thấy video': 'Video not found',
  'Video có thể đã bị xoá.': 'The video may have been deleted.',
  'AI đang chép phụ đề video…': 'AI is transcribing the video…',
  'Chưa xử lý được video này': "This video couldn't be processed",
  'Trang tự mở khi xong, thường mất 15–60 giây.': 'This page opens automatically when ready, usually within 15–60 seconds.',
  'Video không phát được (chủ kênh chặn nhúng hoặc đã gỡ).': "The video can't be played (embedding blocked by the owner, or it was removed).",
  'Video đang tải': 'Video is loading',
  'Đợi một chút rồi bấm lại.': 'Wait a moment, then try again.',
  'Máy chưa nghe được giọng bạn': "We couldn't hear you",
  'Kiểm tra micro rồi nói to, rõ hơn.': 'Check your microphone and speak louder and more clearly.',
  'Chưa bật được micro': "Couldn't turn on the microphone",
  'Hãy cho phép trình duyệt dùng micro (biểu tượng ổ khoá cạnh địa chỉ web).': 'Allow the browser to use your microphone (padlock icon next to the address bar).',

  // ---------- thông báo lỗi từ API /learner/shadowing ----------
  'Xử lý quá lâu — bấm thử lại': 'Processing took too long — click retry',
  'Không kết nối được YouTube, thử lại sau': "Couldn't reach YouTube, please try again later",
  'Chủ kênh không cho phép nhúng video này ở web khác — hãy chọn video khác': "The owner doesn't allow this video to be embedded on other sites — please choose another video",
  'Không tìm thấy video (link sai, video riêng tư hoặc đã bị gỡ)': 'Video not found (wrong link, private or removed)',
  'Video không phải tiếng Anh': 'This video is not in English',
  'Không nhận ra lời nói trong video': 'No speech detected in this video',
  'AI đã hết lượt xử lý hôm nay — thử lại sau 15:00': "AI has reached today's limit — try again after 15:00",
  'AI chưa chép được phụ đề video này — thử lại sau': "AI couldn't transcribe this video — please try again later",
  'Link YouTube không hợp lệ — dán link dạng youtube.com/watch?v=… hoặc youtu.be/…': 'Invalid YouTube link — paste a link like youtube.com/watch?v=… or youtu.be/…',
  'Chưa bật AI chép phụ đề trên máy chủ': 'AI transcription is not enabled on the server',
  'Mỗi tài khoản lưu tối đa {n} video — xoá bớt video cũ để thêm mới': 'Each account can save up to {n} videos — delete some old ones to add more',
  'Đang xử lý 2 video — đợi xong rồi thêm tiếp': 'Already processing 2 videos — wait until they finish to add more',
  'Câu không tồn tại': 'Sentence does not exist',
  // ---------- câu đã gộp lại thành 1 chuỗi trong code (12/2026) ----------
  'Vào phòng thi thử': 'Go to the mock test room',
  'Số phần:': 'Number of parts:',
  'Số câu hỏi:': 'Number of questions:',
  '{n} ý tưởng': '{n} ideas',
  'Luyện nhớ · đã lật {a}/{b} ý': 'Recall practice · {a}/{b} ideas revealed',
  'Đề số {n}': 'Prompt {n}',
  '✓ Đề số {n}': '✓ Prompt {n}',
  'Nghe chép chính tả · Ngữ pháp Part 5–6 · Luyện điểm yếu': 'Dictation · Grammar for Part 5–6 · Weak-spot practice',
  'Nghe chép chính tả · Luyện dịch · Mindmap chủ đề': 'Dictation · Translation practice · Topic mind maps',
  // câu nhắc thăng giải: tên giải nằm giữa câu → khoá riêng từng giải
  'Thêm {n} XP tuần này để tuần sau lên giải Đồng.': 'Earn {n} more XP this week to move up to the Bronze League next week.',
  'Đã đủ XP để tuần sau lên giải Đồng!': 'You have enough XP to move up to the Bronze League next week!',
  'Thêm {n} XP tuần này để tuần sau lên giải Bạc.': 'Earn {n} more XP this week to move up to the Silver League next week.',
  'Đã đủ XP để tuần sau lên giải Bạc!': 'You have enough XP to move up to the Silver League next week!',
  'Thêm {n} XP tuần này để tuần sau lên giải Vàng.': 'Earn {n} more XP this week to move up to the Gold League next week.',
  'Đã đủ XP để tuần sau lên giải Vàng!': 'You have enough XP to move up to the Gold League next week!',
  'Thêm {n} XP tuần này để tuần sau lên giải Bạch kim.': 'Earn {n} more XP this week to move up to the Platinum League next week.',
  'Đã đủ XP để tuần sau lên giải Bạch kim!': 'You have enough XP to move up to the Platinum League next week!',
  'Thêm {n} XP tuần này để tuần sau lên giải Kim cương.': 'Earn {n} more XP this week to move up to the Diamond League next week.',
  'Đã đủ XP để tuần sau lên giải Kim cương!': 'You have enough XP to move up to the Diamond League next week!',
  'Tiếp theo': 'Next',
  'Bảng vinh danh': 'Leaderboard',
  // từ loại trong từ điển (chữ thường) — khác tiêu đề nhóm "Động từ" → "Verbs"
  'danh từ': 'noun',
  'động từ': 'verb',
  'tính từ': 'adjective',
  'trạng từ': 'adverb',
  'giới từ': 'preposition',
  'liên từ': 'conjunction',
  'đại từ': 'pronoun',
  'cụm từ': 'phrase',
  'thán từ': 'interjection',
  'hạn định từ': 'determiner',
};
