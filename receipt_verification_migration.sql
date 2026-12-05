SET @receipt_verification_ddl = IF(
  EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'fee_collections' AND COLUMN_NAME = 'verification_code'
  ),
  'DO 0',
  'ALTER TABLE fee_collections
    ADD COLUMN verification_code CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD UNIQUE KEY uq_receipt_verification_code (verification_code)'
);
PREPARE receipt_verification_stmt FROM @receipt_verification_ddl;
EXECUTE receipt_verification_stmt;
DEALLOCATE PREPARE receipt_verification_stmt;
