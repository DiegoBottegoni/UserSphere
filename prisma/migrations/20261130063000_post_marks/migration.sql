ALTER TABLE "Post" ADD COLUMN "marks" TEXT;

UPDATE "Post"
SET "marks" = CASE
  WHEN "hasCollar" IS TRUE THEN 'Sí'
  WHEN "hasCollar" IS FALSE THEN 'No'
  ELSE NULL
END;

ALTER TABLE "Post" DROP COLUMN "hasCollar";
