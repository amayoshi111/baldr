UPDATE paints
SET maker = CASE maker
  WHEN 'ファレホ' THEN 'Vallejo'
  WHEN 'シタデル' THEN 'Games Workshop'
  WHEN 'ターナー' THEN 'ターナー色彩'
  WHEN 'ホルベイン' THEN 'ホルベイン画材'
END
WHERE maker IN ('ファレホ', 'シタデル', 'ターナー', 'ホルベイン');
