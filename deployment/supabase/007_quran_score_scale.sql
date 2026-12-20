-- Quran halaqat dropped the activity mark on Dec 16, so their maximum is 20.
-- Allow 20 beside the older scales; no rows change.
ALTER TABLE siraj.circle_records DROP CONSTRAINT circle_records_score_max_check;
ALTER TABLE siraj.circle_records ADD CONSTRAINT circle_records_score_max_check CHECK (score_max IN (18,20,25,30));
ALTER TABLE siraj.motivational_scores DROP CONSTRAINT motivational_scores_score_max_check;
ALTER TABLE siraj.motivational_scores ADD CONSTRAINT motivational_scores_score_max_check CHECK (score_max IN (18,20,25,30));
