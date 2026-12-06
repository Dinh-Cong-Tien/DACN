-- Đợt 2 (rà soát): trigger phiên bản câu hỏi
--  1) câu nằm trong lượt ĐANG LÀM (chưa lưu đáp án nào) cũng chốt phiên bản khi bị sửa → chấm đúng bản học viên đã thấy
--  2) đổi đáp án đúng → thống kê hiệu chỉnh cũ (đếm trên đáp án sai) bỏ, đếm lại; irt_b do dữ liệu cũ (≥ 20 lượt) về trung bình
CREATE OR REPLACE FUNCTION questions_versioning_attempted() RETURNS trigger AS $$
BEGIN
  IF NEW.correct_answer IS DISTINCT FROM OLD.correct_answer AND OLD.calibrated_n > 0 THEN
    IF OLD.calibrated_n >= 20 AND NEW.irt_b = OLD.irt_b THEN NEW.irt_b := 0; END IF;
    NEW.calibrated_n := 0;
    NEW.correct_rate := NULL;
  END IF;
  IF NEW.version = OLD.version
     AND (NEW.stem, NEW.options, NEW.correct_answer, NEW.explanation_md)
         IS DISTINCT FROM (OLD.stem, OLD.options, OLD.correct_answer, OLD.explanation_md)
     AND (EXISTS (SELECT 1 FROM attempt_answers a WHERE a.question_id = OLD.id)
          OR EXISTS (SELECT 1 FROM exam_attempts e WHERE e.status = 'IN_PROGRESS'
                     AND e.question_order @> jsonb_build_array(jsonb_build_object('questionId', OLD.id::text)))) THEN
    INSERT INTO question_versions (question_id, version, snapshot, changed_by_id)
    VALUES (OLD.id, OLD.version, jsonb_build_object('stem', OLD.stem, 'options', OLD.options,
            'correctAnswer', OLD.correct_answer, 'explanationMd', OLD.explanation_md), NEW.author_id)
    ON CONFLICT (question_id, version) DO NOTHING;
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
