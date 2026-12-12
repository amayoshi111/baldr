-- メーカー名を各社が名乗る社名に改める(画面の選択肢 MAKERS と同じ値)
UPDATE paints SET maker = 'Vallejo' WHERE maker = 'ファレホ';
UPDATE paints SET maker = 'Games Workshop' WHERE maker = 'シタデル';
UPDATE paints SET maker = 'ターナー色彩' WHERE maker = 'ターナー';
UPDATE paints SET maker = 'ホルベイン画材' WHERE maker = 'ホルベイン';
