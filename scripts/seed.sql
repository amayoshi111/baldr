-- ローカル開発用の見本データ。実行: bun run db:seed
-- 何度流しても同じ状態になるよう、先に全件を消す(ローカルで登録した塗料も消える)
DELETE FROM paints;

INSERT INTO paints (maker, series, code, name, quantity, memo, purchased_at) VALUES
  -- 公開データと同じ表記で登録した塗料
  ('GSIクレオス', 'Mr Color', 'C1', 'White', 3, '', '2026-10-03T05:12:00Z'),
  ('GSIクレオス', 'Mr Color', 'C2', 'Black', 1, '', '2026-10-03T05:13:00Z'),
  ('GSIクレオス', 'Aqueous Hobby Color', 'H2', 'Black', 1, '', '2026-10-18T02:40:00Z'),
  ('Vallejo', 'Model Color', '70.950', 'Black', 2, '筆塗り用', '2026-11-01T08:05:00Z'),
  -- 品番の無いメーカー。同じ色名でシリーズが違う
  ('Games Workshop', 'Base', '', 'Abaddon Black', 1, '', '2026-11-08T04:30:00Z'),
  ('Games Workshop', 'Base', '', 'Mephiston Red', 1, '', '2026-11-08T04:31:00Z'),
  ('Games Workshop', 'Air', '', 'Mephiston Red', 1, 'エアブラシ用', '2026-11-08T04:32:00Z'),
  -- 日本語の色名で登録した塗料(公開データの色名は英語)
  ('タミヤ', 'Acrylics Mini Flat', 'XF-1', 'フラットブラック', 2, '', '2026-11-15T06:20:00Z'),
  ('タミヤ', 'Acrylics Mini Gloss', 'X-2', 'ホワイト', 1, '', '2026-11-15T06:21:00Z'),
  -- 質感ごとの色の見せ方を確かめる塗料(メタリック、クリア、染め、無色)
  ('GSIクレオス', 'Mr Color', 'C8', 'Silver', 1, '', '2026-11-29T04:00:00Z'),
  ('GSIクレオス', 'Mr Color', 'C47', 'Clear Red', 1, '', '2026-11-29T04:01:00Z'),
  ('GSIクレオス', 'Mr Color', 'C46', 'クリアー', 1, '', '2026-11-29T04:02:00Z'),
  ('Games Workshop', 'Contrast', '', 'Blood Angels Red', 1, '', '2026-11-29T04:03:00Z'),
  -- 公開データに無い塗料(タミヤのエナメルは収録されていない)
  ('タミヤ', 'エナメル', 'XF-1', 'フラットブラック', 1, 'スミ入れ用', '2026-11-22T03:10:00Z'),
  ('GSIクレオス', '', '', 'Mr.カラー うすめ液', 1, 'シリーズも品番も無い登録', '2026-11-22T03:11:00Z');
